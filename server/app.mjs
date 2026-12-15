// 당근 안심 스캐너 서버의 본체. 요청 하나를 받아 답하는 handle 을 내보낸다.
// - POST /api/scan : 사용자의 기기가 보낸 사진과 글을 살펴보고 결과를 돌려준다. (스캔 본체는 scan.mjs)
// - 그 밖의 경로  : 웹 빌드(../dist)를 그대로 내려 준다.
// 이 서버는 당근 사이트에 접속하지 않는다. 분석 대상은 사용자의 기기가 보낸 것뿐이고, 사진과 글은 저장하지 않는다.
// 저장하는 것은 판매자 점검 기록의 요약(records.mjs)과, 다시 스캔하지 않으려고 둔 스캔 결과(scan-cache.json)뿐이다.
//
// 두 곳에서 쓴다.
//  - 내 PC: index.mjs 가 이 handle 로 서버를 띄운다.
//  - Vercel: api/ 폴더의 파일들이 이 handle 을 그대로 내보낸다. (클라우드에서 상시로 돌릴 때)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import './env.mjs';
import { ScanError, scan } from './scan.mjs';
import { findRecord, saveRecord } from './records.mjs';
import { countAiCall } from './quota.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const MOCK = process.env.SCAN_MOCK === '1';
// Vercel 에서는 코드가 있는 폴더에 쓸 수 없어서 임시 폴더를 쓴다 (서버가 쉬었다 깨면 비워진다).
const DATA_DIR = process.env.VERCEL ? os.tmpdir() : here;
const DIST = path.join(here, '..', 'dist');

const MAX_IMAGES = 6;
const MAX_IMAGE_BYTES = 4.5 * 1024 * 1024; // 한 장
const MAX_BODY_BYTES = 40 * 1024 * 1024;
const MEDIA_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

// 공개 주소로 열어 둘 수 있으니, 스캔 횟수를 제한한다.
// - 10분에 30번까지 (SCAN_WINDOW_MAX 로 바꿀 수 있다)
// - AI를 실제로 부르는 스캔은 하루 80번까지 (SCAN_DAILY_MAX). 저장해 둔 결과를 돌려주는 것은 세지 않는다. (quota.mjs)
const WINDOW_MS = 10 * 60 * 1000;
const WINDOW_MAX = Number(process.env.SCAN_WINDOW_MAX || 30);
let recent = [];

// 터널이나 프록시를 거쳐 바깥에서 들어온 요청인지. (이 PC에서 직접 부른 요청만 false)
function fromOutside(req) {
  const addr = req.socket.remoteAddress || '';
  const local = addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
  return !local || Boolean(req.headers['x-forwarded-for'] || req.headers['cf-connecting-ip']);
}

function sendJson(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  // Vercel 은 본문을 미리 읽어 req.body 에 넣어 두기도 한다. 이미 다 읽힌 요청이면 그것을 쓴다.
  if (req.readableEnded && req.body !== undefined) {
    const b = req.body;
    return Promise.resolve(Buffer.isBuffer(b) ? b.toString('utf8') : typeof b === 'string' ? b : JSON.stringify(b));
  }
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY_BYTES) {
        reject(new ScanError(413, '사진이 너무 커요. 장수를 줄여 주세요.'));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function parseRequest(body) {
  let json;
  try {
    json = JSON.parse(body);
  } catch {
    throw new ScanError(400, '요청을 읽지 못했어요.');
  }
  const list = Array.isArray(json.images) ? json.images : [];
  if (list.length === 0) throw new ScanError(400, '사진을 한 장 이상 올려 주세요.');
  if (list.length > MAX_IMAGES) throw new ScanError(400, `사진은 ${MAX_IMAGES}장까지 올릴 수 있어요.`);
  const images = list.map((img) => {
    const mediaType = String(img.mediaType || '');
    const data = String(img.data || '').replace(/\s+/g, '');
    if (!MEDIA_TYPES.has(mediaType)) throw new ScanError(400, 'JPG, PNG, WEBP 사진만 올릴 수 있어요.');
    if (!/^[A-Za-z0-9+/]+=*$/.test(data)) throw new ScanError(400, '사진을 읽지 못했어요.');
    if ((data.length * 3) / 4 > MAX_IMAGE_BYTES) throw new ScanError(413, '사진 한 장이 너무 커요.');
    return { mediaType, data };
  });
  const mode = json.mode === 'seller' ? 'seller' : 'buyer';
  const text = (v, max) => String(v ?? '').slice(0, max);
  const note = {
    title: text(json.note?.title, 120),
    price: text(json.note?.price, 40),
    desc: text(json.note?.desc, 1500),
    // 매물 화면에 보이던 글, 같은 화면의 다른 물품, 직전에 본 화면 (모두 사용자의 기기가 읽어 보낸 것)
    page: text(json.note?.page, 6000),
    similar: (Array.isArray(json.note?.similar) ? json.note.similar : []).slice(0, 40).map((s) => ({
      section: text(s?.section, 30),
      title: text(s?.title, 80),
      price: text(s?.price, 30),
      status: text(s?.status, 12) || '판매중',
    })),
    contexts: (Array.isArray(json.note?.contexts) ? json.note.contexts : []).slice(0, 3).map((c) => text(c, 3000)),
    code: text(json.note?.code, 8).toUpperCase(),
  };
  return { images, mode, note, fresh: json.fresh === true };
}

/* ───────────── 스캔 결과 저장 ─────────────
 * 같은 매물(같은 사진·제목·가격·설명)을 다시 스캔하면 AI를 다시 부르지 않고 저장해 둔 결과를 돌려준다.
 * 저장하는 것은 결과뿐이고 사진은 저장하지 않는다(사진은 구분용 해시만 쓴다). 앱을 껐다 켜도 남는다.
 */
const CACHE_FILE = path.join(DATA_DIR, 'scan-cache.json');
const CACHE_MAX = 60;
let cache = {};
try {
  cache = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
} catch {
  cache = {};
}

function cacheKey(images, mode, note) {
  const h = crypto.createHash('sha256');
  h.update(`${mode}\n${note.title}\n${note.price}\n${note.desc}\n`);
  for (const img of images) h.update(img.data).update('\n');
  return h.digest('hex');
}

function cachePut(key, result) {
  cache[key] = { at: Date.now(), result };
  const keys = Object.keys(cache).sort((a, b) => cache[b].at - cache[a].at);
  for (const k of keys.slice(CACHE_MAX)) delete cache[k];
  try {
    fs.writeFileSync(CACHE_FILE, JSON.stringify(cache));
  } catch (e) {
    console.error('스캔 결과를 저장하지 못했어요:', e.message);
  }
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
  '.map': 'application/json',
};

function serveStatic(req, res) {
  const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let file = path.normalize(path.join(DIST, urlPath));
  if (!file.startsWith(DIST)) file = path.join(DIST, 'index.html'); // 폴더 밖은 내주지 않는다
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, 'index.html');
  if (!fs.existsSync(file)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('웹 빌드가 없어요. 프로젝트 폴더에서 `npx expo export -p web` 을 먼저 실행해 주세요.');
    return;
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}

export async function handle(req, res) {
  const { pathname } = new URL(req.url, 'http://x');

  if (pathname.startsWith('/api/') && req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    res.end();
    return;
  }

  if (pathname === '/api/health') {
    sendJson(res, 200, { ok: true, mock: MOCK });
    return;
  }

  if (pathname === '/api/saved') {
    // 발표자료용: 저장해 둔 스캔 결과를 웹 화면으로 다시 보여 줄 때 쓴다 (결과뿐이고 사진은 없다)
    // 다른 사람이 스캔한 결과가 보이면 안 되므로, 바깥에서 들어온 요청에는 주지 않는다.
    if (fromOutside(req)) {
      sendJson(res, 404, { error: '없는 주소예요.' });
      return;
    }
    const list = Object.values(cache)
      .sort((a, b) => b.at - a.at)
      .map((v) => v.result);
    try {
      list.push(JSON.parse(fs.readFileSync(path.join(here, 'last-test.json'), 'utf8')));
    } catch {
      // 시험 결과 파일이 없으면 넘어간다
    }
    if (MOCK) {
      // 모의 모드에서는 판매자 점검 화면을 볼 수 있게 모의 점검 결과를 맨 앞에 둔다
      const seller = await scan([], 'seller', { price: '89,000원', desc: '' });
      seller.record = { code: 'A7K2Q', at: new Date().toISOString() };
      list.unshift(seller);
    }
    sendJson(res, 200, list);
    return;
  }

  if (pathname === '/api/scan' && req.method === 'POST') {
    // 새로 스캔할 때는 답을 먼저 열어 두고 10초마다 빈칸을 보낸다. 터널(Cloudflare)은 100초 동안 아무것도 오지 않으면
    // 연결을 끊는데, 사진이 많으면 스캔이 그보다 길어질 수 있어서다. 빈칸 뒤에 결과(JSON)가 오므로 앱은 그대로 읽는다.
    // 이때는 상태 코드를 바꿀 수 없으니, 실패는 { error } 로 알린다 (앱은 error 가 있으면 실패로 본다).
    let beat = null;
    const finish = (status, body) => {
      if (beat) clearInterval(beat);
      if (res.headersSent) res.end(JSON.stringify(body));
      else sendJson(res, status, body);
    };
    try {
      const now = Date.now();
      recent = recent.filter((t) => now - t < WINDOW_MS);
      if (recent.length >= WINDOW_MAX) throw new ScanError(429, '스캔을 너무 자주 했어요. 조금 뒤에 다시 해 주세요.');
      recent.push(now);
      const { images, mode, note, fresh } = parseRequest(await readBody(req));
      const key = cacheKey(images, mode, note);
      const hit = !fresh && !MOCK ? cache[key] : null;
      if (!hit && !MOCK) await countAiCall();
      if (!hit) {
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': 'no-store',
          'X-Accel-Buffering': 'no',
        });
        res.write(' ');
        beat = setInterval(() => res.write(' '), 10000);
      }
      const result = hit ? { ...hit.result, cached: true } : await scan(images, mode, note);
      if (!hit && mode === 'seller' && result.status === 'graded') {
        // 판매자: 점검 기록을 남기고 코드를 내준다
        const rec = saveRecord(result);
        result.record = { code: rec.code, at: rec.at };
      }
      if (!hit && !MOCK) cachePut(key, result);
      if (mode === 'buyer') {
        // 구매자: 판매글 본문에 점검 코드가 있으면 그 기록을 찾아 함께 보여 준다
        const rec = findRecord(note.code);
        result.sellerRecord = rec
          ? {
              code: rec.code,
              at: rec.at,
              signal: rec.signal,
              defects: rec.defects.length,
              diff: result.conditionScore === null ? null : result.conditionScore - rec.conditionScore,
            }
          : null;
      }
      finish(200, result);
    } catch (e) {
      if (e instanceof ScanError) finish(e.status, { error: e.message });
      else {
        console.error(e);
        finish(500, { error: '서버에서 문제가 생겼어요. 다시 해 주세요.' });
      }
    }
    return;
  }

  if (pathname.startsWith('/api/')) {
    sendJson(res, 404, { error: '없는 주소예요.' });
    return;
  }

  serveStatic(req, res);
}
