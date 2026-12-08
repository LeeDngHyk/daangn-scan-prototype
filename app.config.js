// app.json 에 빌드할 때만 필요한 값을 더한다.
// GitHub Pages 처럼 주소 뒤에 폴더가 붙는 곳(예: https://이름.github.io/ansim-scan-demo/)에 올릴 때는
// WEB_BASE=/ansim-scan-demo 를 주고 `npx expo export -p web` 을 실행한다. 주지 않으면 평소처럼 맨 위 주소(/)로 빌드된다.
module.exports = ({ config }) => ({
  ...config,
  // 웹 화면의 탭 제목과 언어. 휴대폰 앱 이름(app.json 의 name)은 그대로 둔다.
  web: { ...(config.web || {}), name: '당근 안심 스캐너 체험', lang: 'ko' },
  experiments: {
    ...(config.experiments || {}),
    ...(process.env.WEB_BASE ? { baseUrl: process.env.WEB_BASE } : {}),
  },
});
