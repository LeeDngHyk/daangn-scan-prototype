// 발표자료용 화면을 웹에서 띄울 때만 쓰는 주소 옵션. 휴대폰 앱에서는 아무 일도 하지 않는다.
//   ?saved=0        서버에 저장된 실제 스캔 결과 중 0번째를 결과 화면으로 바로 보여 준다
//   &list=1         저장된 구매자 결과를 모두 "내가 스캔한 매물"에 넣는다
//   &score=1        점수 보기를 누른 상태로 연다
//   &more=1         판단 근거를 펼친 상태로 연다
//   ?screen=Live    그 화면에서 시작한다
import { Platform } from 'react-native';

export function demoParam(name: string): string | null {
  if (Platform.OS !== 'web') return null;
  const search = (globalThis as any).location?.search ?? '';
  return new URLSearchParams(search).get(name);
}
