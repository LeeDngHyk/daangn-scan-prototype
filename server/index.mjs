// 당근 안심 스캐너 서버를 내 PC에서 띄운다. 요청을 받아 답하는 본체는 app.mjs 에 있다.
// 실행: server 폴더에서  node index.mjs   (SCAN_MOCK=1 을 주면 AI를 부르지 않고 모의 결과를 돌려준다)
// 클라우드(Vercel)에서는 이 파일을 쓰지 않고 api/ 폴더의 파일들이 app.mjs 를 바로 부른다.
import http from 'node:http';
import { handle } from './app.mjs';

const PORT = Number(process.env.PORT || 8787);
const MOCK = process.env.SCAN_MOCK === '1';

http.createServer(handle).listen(PORT, () => {
  console.log(`당근 안심 스캐너 서버: http://localhost:${PORT}${MOCK ? '  (모의 결과 모드)' : ''}`);
});
