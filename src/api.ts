import { NativeModules, Platform } from 'react-native';
import type { Signal } from './theme';
import type { Severity } from './ui';
import { config, loadConfig } from './track';

/** 서버(server/index.mjs)가 돌려주는 스캔 결과 */
export type Mode = 'buyer' | 'seller';
export type Confidence = '높음' | '보통' | '낮음';
/** checkable이 false면 사진으로 확인할 수 없는 항목이고 score는 null이다. */
export type Metric = { checkable: boolean; score: number | null; confidence: Confidence; desc: string };
export type MetricKey = 'discoloration' | 'damage' | 'contamination' | 'usage';
/** 판매글 파라미터 하나 (server/params.mjs). step 0은 판단할 신호가 없었다는 뜻이다. */
export type Param = { key: string; name: string; weight: number; step: number; label: string; value: number; reason: string };
/** 같은 화면에 보이던 매물 한 줄 */
export type Similar = { section?: string; title: string; price: string; status: string };
export type ScanResult = {
  mode: Mode;
  /** need_more: 확인된 항목이 모자라 판단을 보류했다 (signal·total은 null) */
  status: 'graded' | 'need_more';
  /** 보류하게 만든 파라미터 이름 (예: 화질) */
  held: string[];
  signal: Signal | null;
  conditionScore: number | null;
  /** 모든 파라미터를 중요도로 합친 종합 점수 0~100 (50이 중간) */
  total: number | null;
  judged: number;
  /**
   * 맨 위 결론: 이 가격이 적당한가.
   * newPrice·fairLow·fairHigh 는 AI가 매물 가격을 모르는 채로 낸 값이고, verdict·step 은 서버가 그 값과 가격을 비교해 계산한다.
   */
  price: {
    verdict: string | null;
    step: number;
    basis: '화면의 비슷한 매물' | 'AI가 아는 시세' | '판단 불가';
    /** 새 제품 가격(원). 모델을 알아보지 못했으면 0. 예전에 저장한 결과에는 없다 */
    newPrice?: number;
    fairLow: number;
    fairHigh: number;
    line: string;
    asking: number;
  };
  /** 결론에 가장 크게 작용한 것 (최대 3개) */
  reasons: { key: string; name: string; label: string; good: boolean; reason: string }[];
  groups: { name: string; score: number | null; params: Param[] }[];
  /** 같은 화면에 보이던 같은 모델 매물. diff는 그 매물 가격 - 이 매물 가격(원) */
  similar: { title: string; price: string; status: string; diff: number | null }[];
  claims: { claim: string; check: '사진과 맞음' | '사진에 안 보임' | '사진과 다름' }[];
  missing: string[];
  /** 같은 자료를 여러 번 따로 살펴본 결과가 서로 맞았는지 */
  agreement: { runs: number; consistent: boolean; spread: number };
  listing: { title: string; price: string };
  product: { name: string; confidence: number };
  metrics: Record<MetricKey, Metric>;
  defects: { num: number; name: string; desc: string; level: Severity; certainty: '확실' | '추정'; photo: number }[];
  summary: string;
  tips: string[];
  evidence: string;
  /** 판매자 모드: 방금 만든 점검 기록의 코드 */
  record?: { code: string; at: string };
  /** 구매자 모드: 판매글 본문의 코드로 찾은 판매자 점검 기록. diff는 지금 상태 점수 - 판매자 점검 때 점수 */
  sellerRecord?: { code: string; at: string; signal: Signal | null; defects: number; diff: number | null } | null;
  /** 서버가 저장해 둔 결과를 돌려준 것이면 true */
  cached?: boolean;
  mock: boolean;
};

/** 사용자가 올린 사진 한 장 */
export type Shot = { uri: string; mediaType: string; data: string };
/**
 * 사진과 함께 보내는 글. 살 때는 매물의 제목·가격·판매자 설명과 그 화면에 보이던 것들,
 * 팔 때는 내가 적은 가격·설명 초안.
 */
export type Note = {
  title?: string;
  price: string;
  desc: string;
  page?: string;
  similar?: Similar[];
  contexts?: string[];
  code?: string;
};

/** 이번에 앱을 켠 뒤 스캔한 매물들 (서로 비교해 보여 주려고 둔다. 앱을 끄면 사라진다) */
export type Scanned = { url: string; thumb: string; shots: Shot[]; note: Note; result: ScanResult };
export const scannedList: Scanned[] = [];
/** 주소에서 ?뒤와 끝의 /를 뗀다 (같은 매물인지 볼 때 쓴다) */
export const listingKey = (url: string) => url.split(/[?#]/)[0].replace(/\/$/, '');
/** 이 매물을 이미 스캔했으면 그 결과 */
export const findScanned = (url: string) => (url ? scannedList.find((s) => s.url === listingKey(url)) : undefined);
export function remember(item: Scanned) {
  item = { ...item, url: listingKey(item.url) };
  const i = scannedList.findIndex((s) => s.url === item.url);
  if (i >= 0) scannedList.splice(i, 1);
  scannedList.unshift(item);
  if (scannedList.length > 8) scannedList.pop();
}

/** 올린 사진과 마지막 결과. 화면 사이에 큰 사진 데이터를 넘기지 않으려고 여기 둔다. */
export const liveStore: { mode: Mode; shots: Shot[]; note: Note; result: ScanResult | null } = {
  mode: 'buyer',
  shots: [],
  note: { price: '', desc: '' },
  result: null,
};

// 웹: 같은 주소로 보낸다 (개발 서버는 metro.config.js가, 배포본은 server/index.mjs가 /api를 받는다).
// 앱: 앱을 내려받은 개발 서버 주소로 보낸다. 따로 빌드한 앱이면 EXPO_PUBLIC_API_BASE를 쓴다.
// 웹(따로 올린 체험판): config.json 의 api 주소로 보낸다. 없으면 같은 주소로 보낸다. (track.ts)
function apiBase(): string {
  if (Platform.OS === 'web') return config.api ?? '';
  if (process.env.EXPO_PUBLIC_API_BASE) return process.env.EXPO_PUBLIC_API_BASE;
  const source = NativeModules.SourceCode;
  const scriptURL: string | undefined = source?.scriptURL ?? source?.getConstants?.().scriptURL;
  const m = scriptURL?.match(/^(https?:\/\/[^/]+)/);
  return m ? m[1] : '';
}

/** 주소의 사진을 이 기기에서 내려받아 서버에 보낼 모양으로 바꾼다. (앱에서만 쓴다) */
export async function fetchShot(url: string): Promise<Shot> {
  const res = await fetch(url);
  if (!res.ok) throw new Error('사진을 내려받지 못했어요.');
  const blob = await res.blob();
  const mediaType = blob.type.split(';')[0];
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(mediaType)) throw new Error('지원하지 않는 사진 형식이에요.');
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('사진을 읽지 못했어요.'));
    reader.readAsDataURL(blob);
  });
  return { uri: url, mediaType, data: dataUrl.slice(dataUrl.indexOf(',') + 1) };
}

/** AI 서버가 지금 켜져 있는가. (웹 체험판은 서버가 꺼져 있을 수 있어, 직접 스캔 화면에서 먼저 확인한다) */
export async function scanAvailable(): Promise<boolean> {
  await loadConfig();
  try {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), 5000);
    const res = await fetch(`${apiBase()}/api/health`, { signal: stop.signal });
    clearTimeout(timer);
    const json = await res.json();
    return res.ok && json?.ok === true;
  } catch {
    return false;
  }
}

/**
 * 서버는 같은 매물(같은 사진·제목·가격·설명)의 결과를 저장해 두었다가 그대로 돌려준다.
 * fresh가 true면 저장된 결과를 쓰지 않고 새로 살펴본다.
 */
export async function requestScan(shots: Shot[], mode: Mode, note: Note, fresh = false): Promise<ScanResult> {
  await loadConfig();
  let res: Response;
  try {
    res = await fetch(`${apiBase()}/api/scan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode, note, fresh, images: shots.map((s) => ({ mediaType: s.mediaType, data: s.data })) }),
    });
  } catch {
    throw new Error('스캔 서버에 연결하지 못했어요. 서버가 켜져 있는지 확인해 주세요.');
  }
  const json = await res.json().catch(() => null);
  // 서버는 긴 스캔 동안 연결이 끊기지 않게 답을 먼저 열어 두므로, 실패가 상태 코드 대신 { error } 로 올 수 있다
  if (!res.ok || !json || json.error) throw new Error(json?.error ?? '스캔 서버가 답하지 않았어요.');
  return json as ScanResult;
}

const MAX_SIDE = 1568; // 이보다 크면 줄여서 보낸다 (전송량·비용을 줄이고, 글자는 충분히 읽힌다)
// 클라우드 서버(Vercel)는 요청 하나를 4.5MB까지만 받는다. 사진 6장을 한꺼번에 보내도 넘지 않도록
// 사진 한 장을 이 글자 수(약 480KB) 안으로 맞춘다. 6장이면 3.9MB쯤이다.
const MAX_SHOT_CHARS = 640_000;
const SHRINK_STEPS: [number, number][] = [
  [MAX_SIDE, 0.85],
  [MAX_SIDE, 0.72],
  [MAX_SIDE, 0.6],
  [1280, 0.6],
  [1024, 0.55],
];

/** 웹: 캔버스로 줄여 JPEG로 바꾼다. */
function shrinkOnWeb(uri: string): Promise<Shot> {
  return new Promise((resolve, reject) => {
    const g = globalThis as any;
    const img = new g.Image();
    img.onload = () => {
      // 보통은 첫 번째 설정에서 끝난다. 무늬가 많아 용량이 큰 사진만 화질을 낮추고, 그래도 크면 크기를 줄인다.
      let dataUrl = '';
      for (const [side, quality] of SHRINK_STEPS) {
        const scale = Math.min(1, side / Math.max(img.width, img.height));
        const canvas = g.document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        dataUrl = canvas.toDataURL('image/jpeg', quality);
        if (dataUrl.length <= MAX_SHOT_CHARS) break;
      }
      resolve({ uri: dataUrl, mediaType: 'image/jpeg', data: dataUrl.slice(dataUrl.indexOf(',') + 1) });
    };
    img.onerror = () => reject(new Error('사진을 읽지 못했어요.'));
    img.src = uri;
  });
}

/** 고른 사진 한 장을 서버에 보낼 모양으로 바꾼다. */
export async function toShot(asset: { uri: string; base64?: string | null }): Promise<Shot> {
  if (Platform.OS === 'web') return shrinkOnWeb(asset.uri);
  if (!asset.base64) throw new Error('사진을 읽지 못했어요.');
  return { uri: asset.uri, mediaType: 'image/jpeg', data: asset.base64 };
}
