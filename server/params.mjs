// 판매글 파라미터 (팀이 정한 "판매글 파라미터 정리" 문서를 그대로 옮긴 것).
// AI는 파라미터마다 "어느 단계인가"만 고르고, 점수 계산은 여기서 한다.
//  - 단계는 '더 좋음 → 더 나쁨' 순서. 맨 왼쪽 +1, 맨 오른쪽 -1, 그 사이는 고르게 나눈다.
//  - 신호가 없으면 0(중간).
//  - 중요도(1~10)를 곱해 더한다.
// hold: 그 단계가 나오면 등급을 보류한다(문서의 "판단 보류").

export const PARAMS = [
  // ── 가격
  {
    // 이 항목은 AI에게 묻지 않는다. AI는 매물 가격을 모르는 채로 적정가만 내고,
    // 그 적정가와 매물 가격의 비교는 서버가 계산한다(scan.mjs의 priceStepOf). 적힌 가격에 판단이 끌려가지 않게 하려는 것이다.
    key: 'priceVsMarket', group: '가격', name: '판매가와 시세', weight: 10, derived: true,
    steps: ['가격대보다 쌈', '가격대 안', '조금 넘음', '크게 넘음'],
    plus: '판매가가 같은 모델 매물 가격 목록의 아래쪽에 있음 · 같은 모델의 거래완료 가격보다 낮음',
    minus: '판매가가 같은 모델 매물 가격 목록의 위쪽에 있음 · 같은 모델의 거래완료 가격보다 높음 · 더 싼 같은 모델이 판매중으로 남아 있음',
  },
  {
    // AI는 가격을 모르므로 "받음 / 안 받음"까지만 고른다(askSteps). 안 받는데 시세보다 비싼지는 서버가 가린다.
    key: 'priceOffer', group: '가격', name: '가격 제안', weight: 3,
    steps: ['받음', '안 받음(시세 안)', '안 받음(시세보다 비쌈)'],
    askSteps: ['받음', '안 받음'],
    plus: '"가격 제안 가능" 표시 · 본문의 "네고 가능", "편하게 제안 주세요"',
    minus: '"가격 제안 불가" 표시 · 본문의 "네고 X", "정가" · 그런데 시세보다 비쌈',
    askMinus: '"가격 제안 불가" 표시 · 본문의 "네고 X", "정가"',
  },
  // ── 판매자가 쓴 글
  {
    key: 'textPhotoMatch', group: '판매글', name: '글과 사진의 일치', weight: 8,
    steps: ['사진이 글보다 좋음', '같음', '약간 다름', '글에 없는 하자', '정반대'],
    plus: '글의 상태 표현이 사진과 맞음 · 글에 적은 하자가 사진의 그 위치에 그대로 보임 · 사진 상태가 글보다 좋음',
    minus: '"A급, S급, 새것 같음, 깨끗, 생활기스 거의 없음"이라고 썼는데 사진에 하자가 있음 · "거의 안 씀"인데 닳은 흔적이 보임',
  },
  {
    key: 'defectDisclosure', group: '판매글', name: '하자 공개', weight: 7,
    steps: ['위치·정도·사진까지 공개', '있다고만 적음', '언급 없음', '"없다"고 했는데 발견'],
    plus: '"왼쪽 모서리 찍힘 있어요(사진 3)"처럼 위치·정도·사진 번호까지 적음 · 하자 부위 사진을 따로 올림',
    minus: '"하자 없음, 무하자, 기스 없음"이라고 단언했는데 사진에 하자 · 본문에 하자 단어(기스, 찍힘, 변색, 오염, 고장)가 하나도 없음',
  },
  {
    key: 'components', group: '판매글', name: '구성품', weight: 7,
    steps: ['풀박스·보증서', '주요 구성품', '일부 빠짐', '본체만'],
    plus: '"풀박스, 영수증·보증서 있음" · 사진에 박스·케이블·보증서가 함께 나옴 · 구성품을 하나씩 나열함',
    minus: '본문의 "본체만, 박스 없음, 충전기 별도" · 사진에 박스·케이블·보증서가 없음 · "풀박스"라는데 사진에 없음',
  },
  {
    key: 'specificity', group: '판매글', name: '구체성', weight: 5,
    steps: ['숫자·날짜로 적음', '대략 적음', '일부만', '한 줄'],
    plus: '"2024년 3월 구매, 주 2~3회 사용"처럼 숫자·날짜로 적음 · 사용 환경(실내만, 케이스 끼워 씀) · 배터리 성능 같은 수치',
    minus: '본문이 2줄 이하 · 구매 시기·사용 기간이 숫자로 없음 · "상태 좋아요, 깨끗해요"처럼 확인할 수 없는 표현만 있음',
  },
  {
    key: 'modelName', group: '판매글', name: '모델명', weight: 5,
    steps: ['모두 적음', '모델만', '브랜드만', '없음'],
    plus: '제목에 모델·세대·용량이 모두 있음 · 모델 번호·시리얼 사진 · 제목의 모델과 사진에서 인식한 모델이 같음',
    minus: '제목·본문에 모델·세대·용량이 없음 · "에어팟 팔아요"처럼 제품군만 있음 · 제목의 모델과 사진에서 인식한 모델이 다름',
  },
  {
    key: 'tradeTerms', group: '판매글', name: '거래 조건', weight: 3,
    steps: ['장소·시간·방식 분명', '일부만', '없음', '택배 선입금만'],
    plus: '직거래 장소·가능한 시간이 있음 · "직접 보고 사셔도 돼요"처럼 현장 확인을 반김 · 안전결제 가능',
    minus: '"택배만, 선입금, 계좌이체 먼저" · 직거래 장소가 없음 · 카톡 ID·전화번호 같은 외부 연락처로 유도',
  },
  {
    key: 'sellReason', group: '판매글', name: '판매 이유', weight: 2,
    steps: ['구체적', '짧게 언급', '없음'],
    plus: '"기기 변경, 선물 중복, 이사"처럼 구체적인 이유 · 이유와 상태가 맞음',
    minus: '판매 이유 문장이 없음 · 이유와 상태가 맞지 않음("선물 받아 미개봉"인데 사용감)',
  },
  {
    key: 'tone', group: '판매글', name: '말투', weight: 2,
    steps: ['질문을 반김', '중립', '금지어 하나', '여러 개·공격적'],
    plus: '"궁금한 점 편하게 물어보세요" · 추가 사진 요청을 반김 · 존댓말·정중한 태도',
    minus: '"네고 X, 찔러보기 X, 교환·환불 X, 답장 안 함" 같은 금지어 개수 · 반말·명령조',
  },
  // ── 사진
  {
    // 이 항목은 AI에게 따로 묻지 않고, 기준표로 매긴 상태 점수에서 계산한다.
    key: 'condition', group: '사진', name: '보이는 상태', weight: 9, derived: true,
    steps: ['하자 없음', '경미(생활기스)', '보통', '심함'],
  },
  {
    key: 'ownPhotos', group: '사진', name: '직접 촬영', weight: 7, hold: 3,
    steps: ['전부 직접', '일부 직접', '공식 이미지뿐'],
    plus: '책상·바닥 같은 실제 생활 공간 배경 · 손에 들고 찍음 · 닉네임·날짜 메모와 함께 찍은 인증샷',
    minus: '흰 배경의 스튜디오 사진·공식 홍보 이미지 · 워터마크·쇼핑몰 로고 · 실제 생활 공간(책상, 바닥, 손)이 하나도 안 보임',
  },
  {
    key: 'angles', group: '사진', name: '장수·각도', weight: 5,
    steps: ['앞·뒤·옆·밑과 구성품', '2~3면', '한 면'],
    plus: '사진 4장 이상 · 앞·뒤·옆·바닥이 모두 있음 · 구성품을 한눈에 놓고 찍은 사진',
    minus: '사진이 1~2장 · 같은 면만 반복 · 뒷면·바닥·모서리 사진이 없음',
  },
  {
    key: 'closeups', group: '사진', name: '세부 촬영', weight: 5,
    steps: ['하자 부위·시리얼까지 클로즈업', '일부만', '없음', '가린 듯함'],
    plus: '모서리·바닥·단자 클로즈업 · 시리얼 번호 사진 · 하자 부위를 확대해 보여줌',
    minus: '하자 나기 쉬운 곳(모서리, 바닥, 화면, 단자) 클로즈업이 없음 · 손가락·스티커·케이스·그림자로 일부가 가려짐 · 여러 장에서 같은 부위만 계속 안 보임',
  },
  {
    key: 'photoQuality', group: '사진', name: '화질', weight: 4, hold: 4,
    steps: ['밝고 선명', '일부 흐림', '대부분 흐림', '판단 불가'],
    plus: '밝은 곳에서 찍음 · 초점이 맞음 · 보정 없이 실제 색에 가까움',
    minus: '흐림·초점 나감 · 어두움 · 너무 멀리서 찍음 · 색이 비현실적인 필터·과한 보정',
  },
  // ── 판매자
  {
    key: 'otherItems', group: '판매자', name: '다른 판매 물품', weight: 10,
    steps: ['다양한 개인 물건', '많지만 다양함', '같은 물건 반복'],
    plus: '여러 종류의 생활 물품 · 같은 모델은 이 매물 하나뿐 · 거래완료된 물품이 많음',
    minus: '같은 모델을 2개 이상 판매중 · 판매 물품 대부분이 같은 종류의 새상품 · 사진 구도·배경이 매물마다 똑같음',
  },
  {
    key: 'reviews', group: '판매자', name: '거래 후기', weight: 9,
    steps: ['상태·설명 칭찬', '일반 칭찬', '후기 없음', '"설명과 달라요"'],
    plus: '"설명이랑 똑같아요, 사진보다 좋아요"처럼 상태에 대한 칭찬 · 최근 후기가 꾸준히 있음',
    minus: '"설명과 달라요, 사진과 달라요, 상태가 안 좋아요" 같은 후기 · 그런 후기가 최근에 있음',
  },
  {
    key: 'mannerTemp', group: '판매자', name: '매너온도', weight: 8,
    steps: ['높음', '36.5°C', '그 아래'],
    plus: '36.5°C보다 높음 · 높을수록 더 가점',
    minus: '36.5°C 미만 · 낮을수록 더 감점',
  },
  {
    key: 'retradeResponse', group: '판매자', name: '재거래희망률·응답률', weight: 8,
    steps: ['높음', '낮음'],
    plus: '수치가 높음 · 답장이 빠름',
    minus: '수치가 낮음',
  },
  // ── 시장 반응
  {
    // 이 항목도 AI에게 따로 묻지 않는다. AI가 "같은 모델"이라고 고른 매물들의 가격과 거래 상태로 서버가 계산한다(scan.mjs의 marketOf).
    key: 'similarStatus', group: '시장 반응', name: '비슷한 물품의 거래 상태', weight: 9, derived: true,
    steps: ['같은 가격대가 많이 팔림', '섞여 있음', '더 싼 것도 안 팔림'],
    plus: "같은 가격대의 '거래완료'가 여러 개 · 이 가격보다 비싼 매물도 팔림",
    minus: "판매가보다 싼 같은 모델이 '판매중'으로 남아 있음 · 같은 가격대의 '거래완료'가 없음",
  },
  {
    key: 'viewChat', group: '시장 반응', name: '조회 대비 채팅', weight: 8,
    steps: ['채팅 비율 높음', '보통', '조회 많은데 채팅 거의 없음'],
    plus: '조회 수에 비해 관심·채팅이 많음 · 올린 지 얼마 안 됐는데 채팅이 여럿',
    minus: '조회 수는 많은데 채팅·관심이 0~1 · 조회가 적으면 판단하지 않음(0)',
  },
  {
    key: 'ageBump', group: '시장 반응', name: '올린 지 얼마·끌올', weight: 5,
    steps: ['최근 올림', '오래됐지만 가격 내림', '오래됨', '끌올 반복에 가격 그대로'],
    plus: '최근에 올림 · 끌올 없음 · 오래됐으면 가격을 내린 이력이 있음',
    minus: '끌올 표시 · 올린 지 오래됨 · 그동안 가격을 안 내림',
  },
];

export const GROUP_ORDER = ['가격', '판매글', '사진', '판매자', '시장 반응'];
export const ASKED = PARAMS.filter((p) => !p.derived); // AI에게 묻는 것
const TOTAL_WEIGHT = PARAMS.reduce((s, p) => s + p.weight, 0);

/** 단계(1부터, 0은 신호 없음) → +1 ~ -1 */
export function stepValue(param, step) {
  const n = param.steps.length;
  if (!(step >= 1 && step <= n)) return 0;
  return 1 - (2 * (step - 1)) / (n - 1);
}

/** 상태 점수(0~100) → '보이는 상태' 단계. 기준표의 95/85/70/50과 맞춘다. */
export function conditionStep(score) {
  if (score === null || score === undefined) return 0;
  return score >= 90 ? 1 : score >= 75 ? 2 : score >= 60 ? 3 : 4;
}

/**
 * 파라미터별 단계 → 화면에 보일 목록과 종합 점수.
 * @param {Record<string, {step:number, reason:string}>} picked
 * @returns {{total:number, judged:number, groups:object[], reasons:object[]}}
 */
export function score(picked) {
  const rows = PARAMS.map((p) => {
    const step = Math.round(Number(picked[p.key]?.step) || 0);
    const ok = step >= 1 && step <= p.steps.length;
    const value = ok ? stepValue(p, step) : 0;
    return {
      key: p.key,
      group: p.group,
      name: p.name,
      weight: p.weight,
      step: ok ? step : 0,
      label: ok ? p.steps[step - 1] : '확인할 신호 없음',
      value,
      effect: Math.round(value * p.weight * 10) / 10,
      reason: String(picked[p.key]?.reason ?? ''),
    };
  });
  const sum = rows.reduce((s, r) => s + r.value * r.weight, 0);
  const groups = GROUP_ORDER.map((g) => {
    const list = rows.filter((r) => r.group === g);
    const w = list.reduce((s, r) => s + r.weight, 0);
    const judged = list.filter((r) => r.step > 0).length;
    return {
      name: g,
      // 그 묶음에서 본 것이 하나도 없으면 점수를 내지 않는다
      score: judged ? Math.round(50 + (50 * list.reduce((s, r) => s + r.value * r.weight, 0)) / w) : null,
      params: list,
    };
  });
  // 결론에 가장 크게 작용한 것 (시세 자체는 맨 위 결론으로 따로 보여 주므로 뺀다)
  const reasons = rows
    .filter((r) => r.step > 0 && r.effect !== 0 && r.key !== 'priceVsMarket')
    .sort((a, b) => Math.abs(b.effect) - Math.abs(a.effect))
    .slice(0, 3)
    .map((r) => ({ key: r.key, name: r.name, label: r.label, good: r.effect > 0, reason: r.reason }));
  return {
    total: Math.round(50 + (50 * sum) / TOTAL_WEIGHT),
    judged: rows.filter((r) => r.step > 0).length,
    groups,
    reasons,
  };
}

/** AI 지시문에 넣을 파라미터 표 */
export function paramGuide() {
  return ASKED.map(
    (p) =>
      `[${p.key}] ${p.name} (${p.group})\n  단계: ${(p.askSteps ?? p.steps).map((s, i) => `${i + 1}=${s}`).join(' / ')}\n  가점 신호: ${p.plus}\n  감점 신호: ${p.askMinus ?? p.minus}`,
  ).join('\n');
}
