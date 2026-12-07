// Expo 개발 서버 설정.
// 앱이 개발 서버 주소로 보낸 /api/ 요청을 스캔 서버(server/index.mjs, 기본 8787)로 넘긴다.
// 이렇게 하면 휴대폰은 QR로 받은 주소 하나만 알면 되고, 스캔 서버를 따로 인터넷에 열 필요가 없다.
const http = require('http');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const SCAN_PORT = Number(process.env.SCAN_PORT || 8787);
const previous = config.server && config.server.enhanceMiddleware;

config.server = {
  ...config.server,
  enhanceMiddleware: (middleware, server) => {
    const base = previous ? previous(middleware, server) : middleware;
    return (req, res, next) => {
      if (!req.url || !req.url.startsWith('/api/')) return base(req, res, next);
      const upstream = http.request(
        { host: '127.0.0.1', port: SCAN_PORT, path: req.url, method: req.method, headers: { ...req.headers, host: `127.0.0.1:${SCAN_PORT}` } },
        (up) => {
          res.writeHead(up.statusCode || 502, up.headers);
          up.pipe(res);
        },
      );
      upstream.on('error', () => {
        res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: '스캔 서버가 꺼져 있어요. server 폴더에서 node index.mjs 를 실행해 주세요.' }));
      });
      req.pipe(upstream);
    };
  },
};

module.exports = config;
