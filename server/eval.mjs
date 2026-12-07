// 정확도 측정: 사람이 미리 등급을 매겨 둔 사례로 스캔을 돌려, 얼마나 맞는지 센다.
//
// 쓰는 법
//   1) server/eval/cases/<사례이름>/ 폴더를 만들고 사진(jpg·png·webp)을 넣는다.
//   2) 같은 폴더에 expected.json 을 둔다:
//        { "grade": "상급" | "중급" | "하급", "defects": ["변색", "긁힘"], "mode": "buyer" }
//      grade 는 사람이 실물(또는 사진)을 보고 매긴 정답, defects 는 실제로 있는 하자 종류.
//   3) server 폴더에서  node eval.mjs  (AI를 부르므로 비용이 든다. 사례 하나에 두 번씩 살펴본다.)
//
// 결과: 사례별 정답/예측, 등급 일치율, 한 단계 넘게 틀린 건수, 하자 종류 재현율, 판단 보류 건수.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import './env.mjs';
import { scan } from './scan.mjs';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'eval', 'cases');
const LABEL = { green: '상급', yellow: '중급', red: '하급' };
const RANK = { 상급: 2, 중급: 1, 하급: 0 };
const MEDIA = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };

if (!fs.existsSync(dir)) {
  console.log(`사례 폴더가 없어요: ${dir}\n이 파일 맨 위의 "쓰는 법"대로 사례를 넣어 주세요.`);
  process.exit(1);
}

const rows = [];
for (const name of fs.readdirSync(dir).sort()) {
  const folder = path.join(dir, name);
  const expectedPath = path.join(folder, 'expected.json');
  if (!fs.statSync(folder).isDirectory() || !fs.existsSync(expectedPath)) continue;
  const expected = JSON.parse(fs.readFileSync(expectedPath, 'utf8'));
  const images = fs
    .readdirSync(folder)
    .filter((f) => MEDIA[path.extname(f).toLowerCase()])
    .sort()
    .slice(0, 6)
    .map((f) => ({ mediaType: MEDIA[path.extname(f).toLowerCase()], data: fs.readFileSync(path.join(folder, f)).toString('base64') }));
  if (images.length === 0) continue;

  process.stdout.write(`${name} ... `);
  try {
    const r = await scan(images, expected.mode === 'seller' ? 'seller' : 'buyer');
    const predicted = r.signal ? LABEL[r.signal] : '보류';
    const found = new Set(r.defects.map((d) => d.name));
    const wanted = expected.defects ?? [];
    rows.push({
      name,
      expected: expected.grade,
      predicted,
      score: r.conditionScore,
      consistent: r.agreement.consistent,
      hit: wanted.filter((d) => found.has(d)).length,
      wanted: wanted.length,
    });
    console.log(`${expected.grade} → ${predicted}${r.agreement.consistent ? '' : ' (두 번의 판단이 엇갈림)'}`);
  } catch (e) {
    rows.push({ name, expected: expected.grade, predicted: '오류', error: e.message });
    console.log(`오류: ${e.message}`);
  }
}

if (rows.length === 0) {
  console.log('돌릴 사례가 없어요.');
  process.exit(1);
}

const graded = rows.filter((r) => r.predicted in RANK);
const exact = graded.filter((r) => r.predicted === r.expected).length;
const far = graded.filter((r) => Math.abs(RANK[r.predicted] - RANK[r.expected]) > 1).length;
const hit = rows.reduce((s, r) => s + (r.hit ?? 0), 0);
const wanted = rows.reduce((s, r) => s + (r.wanted ?? 0), 0);
const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}% (${a}/${b})` : '해당 없음');

console.log('\n── 요약 ──');
console.log(`사례 ${rows.length}건 · 등급을 낸 것 ${graded.length}건 · 판단 보류 ${rows.filter((r) => r.predicted === '보류').length}건 · 오류 ${rows.filter((r) => r.predicted === '오류').length}건`);
console.log(`등급 일치율: ${pct(exact, graded.length)}`);
console.log(`두 단계 틀림(상급↔하급): ${far}건`);
console.log(`하자 종류 재현율: ${pct(hit, wanted)}`);
console.log(`두 번의 판단이 엇갈린 사례: ${rows.filter((r) => r.consistent === false).length}건`);

fs.writeFileSync(path.join(dir, '..', 'last-result.json'), JSON.stringify(rows, null, 2));
console.log(`\n자세한 결과: ${path.join(dir, '..', 'last-result.json')}`);
