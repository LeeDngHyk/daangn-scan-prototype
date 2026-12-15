// 하루에 AI를 실제로 부르는 스캔 횟수를 센다. (기본 80번, SCAN_DAILY_MAX 로 바꿀 수 있다)
// QR이나 주소로 누구나 들어올 수 있으니, AI 사용료가 끝없이 나가지 않게 하는 장치다.
//
// - 내 PC: 서버가 기억만 한다. 서버를 다시 켜면 0부터 다시 센다.
// - Vercel: 서버가 쉬었다 깨면 기억이 사라지므로, 저장소(Vercel Blob)에 { date, count } 를 적어 둔다.
//   저장소가 연결돼 있으면(BLOB_READ_WRITE_TOKEN) 알아서 그쪽을 쓴다.
//   저장소를 읽거나 쓰지 못하면 스캔을 막지 않고 기억만으로 센다.
// 날짜는 UTC 기준이라 한국 시간으로는 오전 9시에 0으로 돌아간다.
import { ScanError } from './scan.mjs';

const DAILY_MAX = Number(process.env.SCAN_DAILY_MAX || 80);
const PATHNAME = 'quota/daily.json';
let today = { date: '', count: 0 };

async function readSaved() {
  const { get } = await import('@vercel/blob');
  const file = await get(PATHNAME, { access: 'private' });
  if (!file) return null;
  return JSON.parse(await new Response(file.stream).text());
}

async function writeSaved(value) {
  const { put } = await import('@vercel/blob');
  await put(PATHNAME, JSON.stringify(value), {
    access: 'private',
    allowOverwrite: true,
    addRandomSuffix: false,
    contentType: 'application/json',
  });
}

/** AI를 부르기 직전에 부른다. 오늘 횟수가 다 찼으면 ScanError(429)를 던진다. */
export async function countAiCall() {
  const date = new Date().toISOString().slice(0, 10);
  if (today.date !== date) today = { date, count: 0 };
  const shared = Boolean(process.env.BLOB_READ_WRITE_TOKEN);

  if (shared) {
    try {
      const saved = await readSaved();
      if (saved?.date === date && saved.count > today.count) today.count = saved.count;
    } catch (e) {
      console.error('오늘 횟수를 저장소에서 읽지 못했어요:', e.message);
    }
  }

  if (today.count >= DAILY_MAX) {
    throw new ScanError(429, '오늘 준비한 체험 횟수가 다 찼어요. 첫 화면의 샘플 매물로 체험해 주세요.');
  }
  today.count += 1;

  if (shared) {
    try {
      await writeSaved(today);
    } catch (e) {
      console.error('오늘 횟수를 저장소에 적지 못했어요:', e.message);
    }
  }
}
