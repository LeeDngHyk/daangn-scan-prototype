// AI가 살펴본 결과를 저장해 두는 곳. app.mjs 가 쓴다.
//
// 같은 사진·같은 글을 다시 스캔하면 AI를 다시 부르지 않고 저장해 둔 답을 쓴다.
// AI는 매물 가격을 모르는 채로 답하므로(scan.mjs), 가격은 저장소의 열쇠에 넣지 않는다.
// 그래서 같은 사진에 가격만 바꿔 다시 스캔하면 제품·상태·적정가는 그대로이고 결론만 새로 계산된다.
//
// 저장하는 것은 AI의 답과 그것으로 낸 결과뿐이고, 사진은 저장하지 않는다(사진은 구분용 해시만 쓴다).
// 데이터베이스는 쓰지 않는다. 세 곳에 차례로 둔다.
//  1) 서버의 기억 (가장 빠르다. 서버가 꺼지면 사라진다)
//  2) 파일 scan-cache.json (내 PC에서는 서버를 다시 켜도 남는다. Vercel에서는 임시 폴더라 쉬었다 깨면 사라진다)
//  3) Vercel Blob 의 scan-cache/<열쇠>.json (Vercel에서 쉬었다 깨도 남는다. 저장소가 연결돼 있을 때만 쓴다)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { hidePrice, won } from './scan.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
// Vercel 에서는 코드가 있는 폴더에 쓸 수 없어서 임시 폴더를 쓴다.
const FILE = path.join(process.env.VERCEL ? os.tmpdir() : here, 'scan-cache.json');
const MAX = 60; // 기억과 파일에 두는 개수
const shared = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);
const blobPath = (key) => `scan-cache/${key}.json`;

let cache = {};
try {
  cache = JSON.parse(fs.readFileSync(FILE, 'utf8'));
} catch {
  cache = {};
}

/**
 * 저장소의 열쇠. 사진과, 가격을 가린 제목·설명으로 만든다. 매물 가격은 넣지 않는다.
 * (앞의 v2 는 저장 모양이 바뀐 것을 구분하는 표시다. 예전에 저장한 것과 섞이지 않는다.)
 */
export function blindKey(images, mode, note) {
  const asking = won(note.price);
  const h = crypto.createHash('sha256');
  h.update(`v2\n${mode}\n${hidePrice(note.title, asking)}\n${hidePrice(note.desc, asking)}\n`);
  for (const img of images) h.update(img.data).update('\n');
  return h.digest('hex');
}

function remember(key, entry) {
  cache[key] = entry;
  const keys = Object.keys(cache).sort((a, b) => cache[b].at - cache[a].at);
  for (const k of keys.slice(MAX)) delete cache[k];
  try {
    fs.writeFileSync(FILE, JSON.stringify(cache));
  } catch (e) {
    console.error('스캔 결과를 파일에 저장하지 못했어요:', e.message);
  }
}

/** 저장해 둔 것을 찾는다. 없으면 null. 돌려주는 모양: { at, runs, record, result } */
export async function cacheGet(key) {
  if (cache[key]?.runs) return cache[key];
  if (!shared()) return null;
  try {
    const { get } = await import('@vercel/blob');
    const file = await get(blobPath(key), { access: 'private' });
    if (!file?.stream) return null;
    const entry = JSON.parse(await new Response(file.stream).text());
    if (!Array.isArray(entry?.runs)) return null;
    remember(key, entry);
    return entry;
  } catch (e) {
    console.error('저장해 둔 스캔 결과를 저장소에서 읽지 못했어요:', e.message);
    return null;
  }
}

/** 새로 살펴본 것을 저장한다. 저장소에 쓰지 못해도 스캔은 그대로 끝낸다. */
export async function cachePut(key, entry) {
  remember(key, entry);
  if (!shared()) return;
  try {
    const { put } = await import('@vercel/blob');
    await put(blobPath(key), JSON.stringify(entry), {
      access: 'private',
      allowOverwrite: true,
      addRandomSuffix: false,
      contentType: 'application/json',
    });
  } catch (e) {
    console.error('스캔 결과를 저장소에 적지 못했어요:', e.message);
  }
}

/** 기억하고 있는 것들을 최근 것부터 (내 PC에서 결과 화면을 다시 볼 때 쓴다) */
export function cacheList() {
  return Object.values(cache).sort((a, b) => b.at - a.at);
}
