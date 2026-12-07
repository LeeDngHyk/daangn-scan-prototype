// 서버(기본 8787)를 인터넷 주소로 잠시 열어, 휴대폰(셀룰러)에서도 접속할 수 있게 한다.
// 프로젝트에 이미 들어 있는 @expo/ngrok 을 쓴다. 서버가 먼저 떠 있어야 한다.
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(here, '..', 'package.json'));
const ngrok = require('@expo/ngrok');

const port = Number(process.env.PORT || 8787);
const url = await ngrok.connect({ addr: port, proto: 'http' });
console.log(`\n휴대폰에서 이 주소를 여세요:\n\n  ${url}\n`);
try {
  require('qrcode-terminal').generate(url, { small: true });
} catch {
  // QR 꾸러미가 없으면 주소만 보여 준다
}
console.log('끄려면 Ctrl+C');
process.on('SIGINT', async () => {
  await ngrok.kill();
  process.exit(0);
});
setInterval(() => {}, 1 << 30); // 켜진 채로 둔다
