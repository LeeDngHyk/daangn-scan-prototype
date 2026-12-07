// 판매자 사진 점검 기록.
// 판매자가 올리기 전에 점검하면 짧은 코드를 내주고, 결과 요약을 records.json에 적어 둔다.
// 판매자가 그 코드를 당근 판매글 본문에 적으면, 구매자가 그 매물을 스캔할 때 기록을 찾아 함께 보여 준다.
// 사진은 저장하지 않는다. 남기는 것은 등급·찾은 하자·확인하지 못한 곳뿐이다.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'records.json');
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 0/O, 1/I처럼 헷갈리는 글자는 뺀다
export const CODE_PATTERN = /^[A-Z2-9]{5}$/;

function readAll() {
  try {
    return JSON.parse(fs.readFileSync(FILE, 'utf8'));
  } catch {
    return {};
  }
}

function newCode(all) {
  for (;;) {
    const bytes = crypto.randomBytes(5);
    const code = Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
    if (!all[code]) return code;
  }
}

/** 판매자 점검 결과를 적어 두고 기록을 돌려준다. */
export function saveRecord(result) {
  const all = readAll();
  const record = {
    code: newCode(all),
    at: new Date().toISOString(),
    signal: result.signal,
    conditionScore: result.conditionScore,
    product: result.product.name,
    defects: result.defects.map((d) => ({ name: d.name, level: d.level, desc: d.desc })),
    missing: result.missing,
    mock: result.mock === true,
  };
  all[record.code] = record;
  fs.writeFileSync(FILE, JSON.stringify(all, null, 2));
  return record;
}

export function findRecord(code) {
  const key = String(code ?? '').toUpperCase();
  if (!CODE_PATTERN.test(key)) return null;
  return readAll()[key] ?? null;
}
