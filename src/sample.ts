// 체험용 샘플 매물(에어팟)의 스캔 결과.
// 시험용으로 만든 매물 글과 사진을 실제 AI가 살펴본 결과를 그대로 담아 둔 것이다(sample-airpods.json).
// 샘플 매물을 스캔하면 AI를 다시 부르지 않고 이 결과를 결과 화면에 보여 준다.
import { ScanResult, liveStore } from './api';

export const SAMPLE_AIRPODS = require('./sample-airpods.json') as ScanResult;

/** 결과 화면이 샘플 결과를 보여 주게 한다. */
export function showSample() {
  liveStore.mode = 'buyer';
  liveStore.shots = [];
  liveStore.note = { price: '', desc: '' };
  liveStore.result = SAMPLE_AIRPODS;
}
