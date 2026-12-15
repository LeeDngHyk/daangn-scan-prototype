// Vercel 에 올렸을 때 /api/scan 요청을 받는 곳. 하는 일은 모두 ../app.mjs 에 있다.
// 스캔은 AI를 두 번 부르느라 오래 걸릴 수 있어서, 기다려 주는 시간을 Vercel 무료 요금제의 최대(300초)로 둔다.
export { handle as default } from '../app.mjs';

export const config = { maxDuration: 300 };
