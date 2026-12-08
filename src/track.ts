// 웹에 올린 체험판의 설정과 사용 기록. 휴대폰 앱(Expo Go)에서는 아무 일도 하지 않는다.
//
// 설정: 웹 페이지와 같은 자리에 둔 config.json 을 읽는다. 다시 빌드하지 않고 바꿀 수 있다.
//   { "api": "https://...", "ga": "G-XXXXXXXXXX" }
//   - api: "내 물건 직접 스캔"이 부를 AI 서버 주소. 비어 있으면 페이지와 같은 주소로 보낸다.
//   - ga : Google 애널리틱스 측정 ID. 비어 있으면 기록하지 않는다.
//
// 기록: QR 주소에 붙인 UTM(utm_source 등)은 Google 애널리틱스가 첫 화면에서 알아서 읽는다.
// 화면 주소가 바뀌지 않는 앱이라, 어떤 단계까지 갔는지는 track()으로 따로 남긴다.
// 이름·사진·입력한 글 같은 개인 정보는 보내지 않는다.
import { Platform } from 'react-native';

export type WebConfig = { api?: string; ga?: string };
export const config: WebConfig = {};

const g = globalThis as any;
let loading: Promise<WebConfig> | null = null;
let gaOn = false;
let waiting: [string, Record<string, string | number>][] = [];

function startGa() {
  const id = config.ga ?? '';
  if (!/^G-[A-Z0-9]+$/.test(id)) {
    waiting = [];
    return;
  }
  g.dataLayer = g.dataLayer || [];
  // gtag은 arguments 객체를 그대로 넣어야 해서 화살표 함수로 쓰지 않는다
  g.gtag = function gtag() {
    g.dataLayer.push(arguments);
  };
  g.gtag('js', new Date());
  g.gtag('config', id);
  const s = g.document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
  g.document.head.appendChild(s);
  gaOn = true;
  waiting.forEach(([name, params]) => g.gtag('event', name, params));
  waiting = [];
}

/** 설정을 한 번만 읽는다. 파일이 없거나 읽지 못하면 빈 설정으로 둔다. */
export function loadConfig(): Promise<WebConfig> {
  if (Platform.OS !== 'web') return Promise.resolve(config);
  if (!loading) {
    loading = fetch(new URL('config.json', g.document.baseURI).href, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : {}))
      .catch(() => ({}))
      .then((c: WebConfig) => {
        if (c && typeof c === 'object') {
          if (typeof c.api === 'string') config.api = c.api.replace(/\/$/, '');
          if (typeof c.ga === 'string') config.ga = c.ga;
        }
        startGa();
        return config;
      });
  }
  return loading;
}

/** 사용 기록 한 줄. 설정을 읽기 전에 부르면 모아 두었다가 보낸다. */
export function track(name: string, params: Record<string, string | number> = {}) {
  if (Platform.OS !== 'web') return;
  if (gaOn) g.gtag('event', name, params);
  else if (waiting.length < 50) waiting.push([name, params]);
}
