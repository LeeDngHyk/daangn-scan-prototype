// 웹 체험판의 "내 물건 직접 스캔"을 켠다.
//   1) AI 서버(index.mjs)를 켠다. 이미 켜져 있으면 그대로 쓴다.
//   2) Cloudflare 터널(cloudflared)로 이 PC의 서버를 인터넷 주소로 연다. 주소는 켤 때마다 바뀐다.
//   3) 그 주소를 공개 저장소(.pages/ansim-scan-demo)의 config.json 에 적어 올린다. 1~2분 뒤 체험판에 반영된다.
// 끄려면 이 창에서 Ctrl+C. 주소를 비워서 다시 올리고 끝낸다 (체험판은 샘플 체험만 남는다).
// 창을 그냥 닫아도 큰일은 없다. 체험판이 서버가 꺼진 것을 알아채고 안내문을 보여 준다.
//
// 실행: 프로젝트 폴더에서  node server/open.mjs   (또는 npm run demo:open)
//   OPEN_MINUTES=90  처럼 주면 그 시간이 지나면 알아서 끈다 (발표 뒤에 끄는 것을 잊어도 되게).
import { execFileSync, spawn } from 'node:child_process';
import { Resolver } from 'node:dns/promises';
import fs from 'node:fs';
import https from 'node:https';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const PORT = Number(process.env.PORT || 8787);
const SITE = path.join(root, '.pages', 'ansim-scan-demo');
const CONFIG = path.join(SITE, 'config.json');
const PAGE = 'https://leednghyk.github.io/ansim-scan-demo/';
const LOCAL_TOOL = path.join(root, '.pages', '_tools', 'cloudflared.exe');
const CLOUDFLARED = fs.existsSync(LOCAL_TOOL) ? LOCAL_TOOL : 'cloudflared';
const MINUTES = Number(process.env.OPEN_MINUTES || 0);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const children = [];

async function health(base) {
  try {
    const res = await fetch(`${base}/api/health`, { signal: AbortSignal.timeout(5000) });
    const json = await res.json();
    return json?.ok === true ? json : null;
  } catch {
    return null;
  }
}

// 터널 주소는 방금 만들어진 이름이라, 이 PC의 DNS가 "없는 주소"로 기억해 버리면 한동안 열리지 않는다.
// 그래서 공개 DNS(1.1.1.1, 8.8.8.8)에 직접 물어 본 주소로 접속해 확인한다. 방문자의 휴대폰과는 상관없는 문제다.
const resolver = new Resolver();
resolver.setServers(['1.1.1.1', '8.8.8.8']);
async function tunnelHealth(base) {
  try {
    const [ip] = await resolver.resolve4(new URL(base).hostname);
    return await new Promise((resolve) => {
      const lookup = (_host, opts, cb) => (opts?.all ? cb(null, [{ address: ip, family: 4 }]) : cb(null, ip, 4));
      const req = https.get(`${base}/api/health`, { lookup, timeout: 8000 }, (res) => {
        let body = '';
        res.on('data', (c) => (body += c));
        res.on('end', () => {
          try {
            const json = JSON.parse(body);
            resolve(json?.ok === true ? json : null);
          } catch {
            resolve(null);
          }
        });
      });
      req.on('timeout', () => req.destroy());
      req.on('error', () => resolve(null));
    });
  } catch {
    return null;
  }
}

async function waitFor(check, seconds) {
  for (let i = 0; i < seconds; i += 2) {
    const got = await check();
    if (got) return got;
    await sleep(2000);
  }
  return null;
}

/** config.json 의 api 만 바꿔서 올린다. 바뀐 것이 없으면 아무것도 하지 않는다. */
function publish(api, message) {
  const config = JSON.parse(fs.readFileSync(CONFIG, 'utf8'));
  if ((config.api ?? '') === api) return false;
  config.api = api;
  fs.writeFileSync(CONFIG, `${JSON.stringify(config, null, 2)}\n`);
  const git = (...args) => execFileSync('git', args, { cwd: SITE, stdio: 'pipe' }).toString();
  git('add', 'config.json');
  git('commit', '-m', message);
  git('push');
  return true;
}

// 켜기 전에 설정에 들어 있던 서버 주소. 클라우드에 올려 둔 서버 주소가 있었다면 끌 때 그 주소로 되돌린다.
// (지난번 터널 주소가 남아 있던 경우는 죽은 주소이므로 비운다.)
let previous = '';
function rememberPrevious() {
  try {
    const api = JSON.parse(fs.readFileSync(CONFIG, 'utf8')).api ?? '';
    previous = /trycloudflare\.com/.test(api) ? '' : api;
  } catch {
    previous = '';
  }
}

let closing = false;
function close(reason) {
  if (closing) return;
  closing = true;
  console.log(`\n${reason} 직접 스캔을 끄는 중…`);
  try {
    if (publish(previous, '직접 스캔 끄기')) {
      console.log(
        previous
          ? `체험판 설정을 원래 서버 주소(${previous})로 되돌렸어요. 1~2분 뒤에 반영돼요.`
          : '체험판 설정에서 서버 주소를 비웠어요. 1~2분 뒤부터 샘플 체험만 보여요.',
      );
    }
  } catch (e) {
    console.error('설정을 되돌려 올리지 못했어요. 그래도 체험판은 서버가 꺼진 것을 알아채고 안내문을 보여 줘요.\n', e.message);
  }
  for (const child of children) child.kill();
  process.exit(0);
}

if (!fs.existsSync(CONFIG)) {
  console.error(`공개 저장소 폴더가 없어요: ${SITE}\n(docs/웹-체험판-안내.md 를 보세요)`);
  process.exit(1);
}

// 1) AI 서버
let server = await health(`http://localhost:${PORT}`);
if (server) console.log(`이미 켜져 있는 서버를 써요 (포트 ${PORT}).`);
else {
  const child = spawn(process.execPath, ['index.mjs'], { cwd: here, stdio: 'inherit' });
  children.push(child);
  child.on('exit', () => close('AI 서버가 꺼졌어요.'));
  server = await waitFor(() => health(`http://localhost:${PORT}`), 30);
  if (!server) {
    console.error('AI 서버가 켜지지 않았어요.');
    for (const c of children) c.kill();
    process.exit(1);
  }
}
if (server.mock) console.log('※ 지금 서버는 모의 결과 모드(SCAN_MOCK=1)예요. 방문자에게 실제 AI 결과가 아니라 가짜 결과가 보여요.');

// 2) 터널
process.on('SIGINT', () => close('Ctrl+C.'));
process.on('SIGTERM', () => close('종료 요청.'));

console.log('인터넷 주소를 여는 중…');
let log = '';
let url = '';

/** cloudflared 를 띄워 주소를 받는다. 주소를 받기 전에 끝나면 '' 을 돌려준다. */
function startTunnel() {
  return new Promise((resolve) => {
    log = '';
    const tunnel = spawn(CLOUDFLARED, ['tunnel', '--url', `http://localhost:${PORT}`, '--no-autoupdate'], {
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    children.push(tunnel);
    let found = '';
    const read = (chunk) => {
      log += chunk.toString();
      if (found) return;
      found = log.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/)?.[0] ?? '';
      if (found) resolve(found);
    };
    tunnel.stdout.on('data', read);
    tunnel.stderr.on('data', read);
    tunnel.on('error', (e) => {
      console.error(`cloudflared 를 실행하지 못했어요 (${CLOUDFLARED}).\n`, e.message);
      for (const c of children) c.kill();
      process.exit(1);
    });
    tunnel.on('exit', (code) => {
      children.splice(children.indexOf(tunnel), 1);
      if (!found) return resolve(''); // 주소를 받기 전에 끝남 → 아래에서 다시 시도
      if (!closing) console.error(`cloudflared 가 끝났어요 (코드 ${code}). 마지막 출력:\n${log.split('\n').slice(-8).join('\n')}`);
      close('터널이 끊겼어요.');
    });
  });
}

// Cloudflare 는 짧은 시간에 터널을 여러 번 만들면 잠시 거절한다(429). 같은 와이파이를 여럿이 쓰는 곳에서도 그럴 수 있다.
// 그래서 거절당하면 조금 기다렸다가 다시 해 본다 (최대 약 5분).
for (let attempt = 1; attempt <= 8 && !url; attempt += 1) {
  url = await startTunnel();
  if (!url && attempt < 8) {
    const busy = /429/.test(log);
    console.log(`${busy ? 'Cloudflare 가 잠시 거절했어요.' : '터널을 열지 못했어요.'} 40초 뒤에 다시 해 볼게요… (${attempt}/8)`);
    await sleep(40000);
  }
}
if (!url) {
  console.error('터널 주소를 받지 못했어요. cloudflared 출력:\n', log.slice(-1500));
  for (const c of children) c.kill();
  process.exit(1);
}
if (!(await waitFor(() => tunnelHealth(url), 90))) {
  console.error(`터널 주소(${url})로 서버가 닿지 않아요. cloudflared 출력:\n${log.split('\n').slice(-8).join('\n')}`);
  for (const c of children) c.kill();
  process.exit(1);
}
console.log(`인터넷 주소: ${url}`);

// 3) 체험판 설정에 적어 올리기
rememberPrevious();
publish(url, '직접 스캔 켜기');
console.log('체험판 설정에 주소를 올렸어요. 반영되기를 기다리는 중… (1~2분)');
const live = await waitFor(async () => {
  try {
    const res = await fetch(`${PAGE}config.json?t=${Date.now()}`, { cache: 'no-store', signal: AbortSignal.timeout(5000) });
    return (await res.json()).api === url;
  } catch {
    return false;
  }
}, 240);
console.log(
  live
    ? `\n켜졌어요. ${PAGE} 에서 "내 물건 사진으로 직접 스캔하기"가 됩니다.`
    : `\n주소는 올렸지만 체험판에 반영된 것은 아직 확인하지 못했어요. 조금 뒤 ${PAGE} 에서 확인해 주세요.`,
);
console.log(`이 창과 PC를 켜 둔 동안만 됩니다. 끄려면 Ctrl+C.${MINUTES ? ` (${MINUTES}분 뒤 자동으로 꺼져요)` : ''}`);
if (MINUTES) setTimeout(() => close(`${MINUTES}분이 지났어요.`), MINUTES * 60 * 1000);
