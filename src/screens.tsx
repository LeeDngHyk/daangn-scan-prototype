import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { C, SIGNAL, Signal, T, useAppWidth } from './theme';
import { AIRPODS_DEFECTS, ArtKind, ProductArt } from './art';
import { showSample } from './sample';
import { track } from './track';

const WEB = Platform.OS === 'web';

/** 사진 한 변을 100으로 본 하자 위치를 실제 크기로 바꾼다 */
const defectRect = (b: readonly [number, number, number, number], size: number) => ({
  left: (b[0] * size) / 100,
  top: (b[1] * size) / 100,
  width: (b[2] * size) / 100,
  height: (b[3] * size) / 100,
});
import {
  AiScanButton,
  DefectBox,
  Icon,
  PhotoLabel,
  Placeholder,
  ScanOverlay,
  Severity,
  SeverityTag,
  SignalChip,
  Spinner,
  GradeScale,
  severityColor,
} from './ui';

export type RootStack = {
  Home: undefined;
  Detail: undefined;
  Scan: undefined;
  Result: undefined;
  Browse: undefined;
  Live: undefined;
  LiveResult: undefined;
};
type P<K extends keyof RootStack> = NativeStackScreenProps<RootStack, K>;

/* ───────────── 스캔 진행 상태 (프로토타입용 가짜 타이머) ───────────── */

type ScanStatus = 'idle' | 'scanning' | 'done';
const ScanCtx = createContext<{ status: ScanStatus; progress: number; start: () => void; reset: () => void }>({
  status: 'idle',
  progress: 0,
  start: () => {},
  reset: () => {},
});
export const useScan = () => useContext(ScanCtx);

export function ScanProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<ScanStatus>('idle');
  const [progress, setProgress] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const stop = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  }, []);
  const start = useCallback(() => {
    stop();
    setProgress(0);
    setStatus('scanning');
    timer.current = setInterval(() => setProgress((p) => Math.min(100, p + 1)), 120);
  }, [stop]);
  const reset = useCallback(() => {
    stop();
    setProgress(0);
    setStatus('idle');
  }, [stop]);

  useEffect(() => {
    if (status === 'scanning' && progress >= 100) {
      stop();
      setStatus('done');
    }
  }, [status, progress, stop]);
  useEffect(() => stop, [stop]);

  return <ScanCtx.Provider value={{ status, progress, start, reset }}>{children}</ScanCtx.Provider>;
}

const STEPS = [
  { until: 8, label: '상품 인식' },
  { until: 16, label: '정품 이미지와 비교' },
  { until: 45, label: '변색·오염 분석 중', done: '변색·오염 분석' },
  { until: 70, label: '긁힘·파손 확인' },
  { until: 85, label: '사용 기간 추정' },
  { until: 100, label: '정가·시세와 가격 비교' },
];
const STAGE_TEXT = [
  '상품 인식 중...',
  '정품 이미지와 비교 중...',
  '변색·오염 분석 중...',
  '긁힘·파손 확인 중...',
  '사용 기간 추정 중...',
  '가격 비교 중...',
];
const stepIndex = (p: number) => Math.min(STEPS.length - 1, STEPS.findIndex((s) => p < s.until) === -1 ? 5 : STEPS.findIndex((s) => p < s.until));

/* ───────────── 01 홈 목록 ───────────── */

const ITEMS: { title: string; meta: string; price: string; art: ArtKind; signal?: Signal }[] = [
  { title: '에어팟 프로 2세대 케이스 포함', meta: '상도동 · 끌올 5분 전', price: '89,000원', art: 'airpods', signal: 'red' },
  { title: '흰색 가죽 스니커즈 270', meta: '흑석동 · 1시간 전', price: '39,000원', art: 'sneakers' },
  { title: '필름 카메라 작동 확인 완료', meta: '상도1동 · 3시간 전', price: '135,000원', art: 'camera', signal: 'green' },
  { title: '원목 협탁 1단 서랍', meta: '상도동 · 2일 전', price: '25,000원', art: 'table' },
];

const TABS = [
  { icon: 'home', label: '홈' },
  { icon: 'file', label: '동네생활' },
  { icon: 'pin', label: '동네지도' },
  { icon: 'chat', label: '채팅' },
  { icon: 'user', label: '나의 당근' },
];

export function HomeScreen({ navigation }: P<'Home'>) {
  const insets = useSafeAreaInsets();
  const { reset } = useScan();
  const tabBottom = Math.max(insets.bottom, 12);
  const open = () => {
    reset();
    track('sample_open');
    navigation.navigate('Detail');
  };
  // 웹 체험판에서는 당근 화면을 앱 안에 띄울 수 없어서, 아래 샘플 매물과 내 물건 직접 스캔만 둔다.
  const rows: { to: 'Browse' | 'Live'; title: string; sub: string }[] = WEB
    ? [{ to: 'Live', title: '내 물건 사진으로 직접 스캔하기', sub: '사진을 올리면 AI가 상태 등급과 적당한 가격을 알려줘요 (1분쯤 걸려요)' }]
    : [
        { to: 'Browse', title: '당근 둘러보며 스캔하기', sub: '평소처럼 매물을 찾아보다가, 보고 있는 매물을 바로 스캔해요' },
        { to: 'Live', title: '팔기 전에 내 물건 점검하기', sub: '점검 결과를 판매글에 붙여 근거로 보여줄 수 있어요' },
      ];

  return (
    <View style={{ flex: 1, backgroundColor: C.white, paddingTop: insets.top }}>
      {/* 상단 바 */}
      <View style={{ height: 44, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
          <T size={17} w="b">
            상도동
          </T>
          <Icon name="chevronDown" size={18} stroke={2.2} />
        </View>
        <View style={{ flex: 1 }} />
        <Icon name="search" />
        <Icon name="bell" />
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 80 }}>
        {/* 안내 배너 (새로 추가) */}
        <View style={{ paddingTop: 8, paddingBottom: 4, paddingHorizontal: 16 }}>
          <View
            style={{
              backgroundColor: C.carrotSoft,
              borderRadius: 12,
              padding: 14,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                backgroundColor: C.carrot,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon name="scan" size={22} color={C.white} stroke={2.2} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T size={15} w="b">
                만나기 전에 먼저 스캔하세요
              </T>
              <T size={13} color={C.sub}>
                사진만으로 AI가 물건 상태와 가격을 상·중·하 등급으로 알려줘요
              </T>
            </View>
          </View>
        </View>

        {/* 실제 매물로 가는 길: 살 때는 당근을 둘러보며, 팔 때는 올리기 전에 */}
        <View style={{ paddingTop: 4, paddingBottom: 8, paddingHorizontal: 16, gap: 8 }}>
          {WEB && (
            <T size={13} w="b" color={C.sub}>
              {'체험 ① 아래 에어팟 매물을 눌러 "AI 안심 스캔"을 해 보세요 · 체험 ② 내 물건을 직접 스캔해 보세요'}
            </T>
          )}
          {rows.map((row) => (
            <Pressable
              key={row.to}
              onPress={() => {
                if (row.to === 'Live') track('live_open');
                navigation.navigate(row.to);
              }}
              style={{
                borderWidth: 1.5,
                borderColor: C.carrot,
                borderRadius: 12,
                paddingVertical: 12,
                paddingHorizontal: 14,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <T size={15} w="b" color={C.carrot}>
                  {row.title}
                </T>
                <T size={13} color={C.sub}>
                  {row.sub}
                </T>
              </View>
              <Icon name="chevronRight" size={20} color={C.carrot} stroke={2.2} />
            </Pressable>
          ))}
        </View>

        {ITEMS.map((it, i) => {
          // 웹 체험판에서 실제 AI 결과가 준비된 매물은 첫 번째(에어팟)뿐이다. 나머지는 눌리지 않는 흐린 예시로 둔다.
          const usable = !WEB || i === 0;
          return (
          <Pressable
            key={it.title}
            disabled={!usable}
            onPress={open}
            style={{
              flexDirection: 'row',
              gap: 16,
              padding: 16,
              borderBottomWidth: 1,
              borderBottomColor: C.line,
              opacity: usable ? 1 : 0.4,
            }}
          >
            <ProductArt kind={it.art} size={110} radius={8} />
            <View style={{ flex: 1, height: 110, gap: 2 }}>
              <T size={16} numberOfLines={1}>
                {it.title}
              </T>
              <T size={13} color={C.mute}>
                {it.meta}
              </T>
              <T size={16} w="b">
                {it.price}
              </T>
              <View style={{ flex: 1 }} />
              <View style={{ height: 28, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                {WEB ? (
                  usable && <AiScanButton onPress={open} />
                ) : it.signal ? (
                  <SignalChip signal={it.signal} />
                ) : (
                  <AiScanButton onPress={open} />
                )}
                <View style={{ flex: 1 }} />
                <Icon name="chat" size={14} color={C.mute} stroke={2} />
                <T size={12} color={C.mute}>
                  3
                </T>
                <View style={{ width: 4 }} />
                <Icon name="heart" size={14} color={C.mute} stroke={2} />
                <T size={12} color={C.mute}>
                  12
                </T>
              </View>
            </View>
          </Pressable>
          );
        })}
        {WEB && (
          <T size={12} color={C.mute} style={{ padding: 16 }}>
            대학 수업 과제로 만든 체험용 화면이에요. 실제 당근 서비스가 아니고, 매물은 모두 예시예요. 방문 경로와 버튼 사용 횟수를 이름 없이
            모아요.
          </T>
        )}
      </ScrollView>

      {/* 글쓰기 버튼 */}
      <View
        style={{
          position: 'absolute',
          right: 19,
          bottom: 54 + tabBottom + 16,
          height: 44,
          borderRadius: 999,
          backgroundColor: C.sub,
          paddingLeft: 16,
          paddingRight: 18,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 4,
          shadowColor: '#000',
          shadowOpacity: 0.18,
          shadowRadius: 5,
          shadowOffset: { width: 0, height: 3 },
          elevation: 4,
        }}
      >
        <Icon name="plus" size={18} color={C.white} stroke={2.4} />
        <T size={15} w="b" color={C.white}>
          글쓰기
        </T>
      </View>

      {/* 탭 바 */}
      <View
        style={{
          backgroundColor: C.white,
          borderTopWidth: 1,
          borderTopColor: C.line,
          paddingTop: 8,
          paddingHorizontal: 8,
          paddingBottom: tabBottom,
          flexDirection: 'row',
          justifyContent: 'space-between',
        }}
      >
        {TABS.map((t, i) => {
          const color = i === 0 ? C.ink : C.mute;
          return (
            <View key={t.label} style={{ width: 66, height: 46, alignItems: 'center', gap: 3 }}>
              <Icon name={t.icon} color={color} />
              <T size={10} w="m" color={color}>
                {t.label}
              </T>
            </View>
          );
        })}
      </View>
    </View>
  );
}

/* ───────────── 02~05 상세 (스캔 전 · 중 · 후) ───────────── */

type GridItem = { title: string; price: string; art: ArtKind; place?: string };

const SELLER_ITEMS: GridItem[] = [
  { title: '애플워치 SE 2세대 40mm 미드나이트', art: 'watch', price: '170,000원' },
  { title: '맥세이프 충전기 정품', art: 'charger', price: '25,000원' },
  { title: '아이패드 에어 5세대 스마트 폴리오', art: 'folio', price: '38,000원' },
  { title: '로지텍 MX Keys Mini 키보드', art: 'keyboard', price: '65,000원' },
];

const SIMILAR_ITEMS: GridItem[] = [
  { title: '에어팟 프로 2세대 C타입 미개봉', art: 'airpodsBox', price: '235,000원', place: '상도1동' },
  { title: '에어팟 프로 2 왼쪽 유닛만 팝니다', art: 'bud', price: '45,000원', place: '노량진동' },
  { title: '에어팟 3세대 풀박스', art: 'airpods3', price: '98,000원', place: '봉천동' },
  { title: '에어팟 프로 1세대 본체+케이스', art: 'airpodsOpen', price: '70,000원', place: '사당동' },
  { title: '갤럭시 버즈3 프로 실버', art: 'galaxyBuds', price: '120,000원', place: '대방동' },
  { title: '에어팟 맥스 스페이스 그레이', art: 'airpodsMax', price: '430,000원', place: '흑석동' },
];

/** 상세 하단의 2열 매물 묶음 (판매자의 다른 물품 · 비슷한 물품) */
function ItemGrid({ title, items, width }: { title: string; items: GridItem[]; width: number }) {
  const gap = 12;
  const cell = Math.floor((width - 32 - gap) / 2);
  return (
    <View style={{ marginHorizontal: 16, paddingTop: 20, paddingBottom: 8, borderTopWidth: 1, borderTopColor: C.line }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 14 }}>
        <T size={16} w="b" style={{ flex: 1 }}>
          {title}
        </T>
        <Icon name="chevronRight" size={20} color={C.ink} stroke={2} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: gap, rowGap: 20 }}>
        {items.map((it) => (
          <View key={it.title} style={{ width: cell }}>
            <View style={{ width: cell, height: Math.round(cell * 0.75), borderRadius: 8, overflow: 'hidden' }}>
              <ProductArt kind={it.art} size={cell} height={Math.round(cell * 0.75)} />
            </View>
            <T size={14} numberOfLines={1} style={{ marginTop: 8 }}>
              {it.title}
            </T>
            {it.place && (
              <T size={12} color={C.mute} style={{ marginTop: 1 }}>
                {it.place}
              </T>
            )}
            <T size={14} w="b" style={{ marginTop: 2 }}>
              {it.price}
            </T>
          </View>
        ))}
      </View>
      <View style={{ height: 12 }} />
    </View>
  );
}

export function DetailScreen({ navigation }: P<'Detail'>) {
  const insets = useSafeAreaInsets();
  const W = useAppWidth();
  const k = W / 390;
  const { status, progress, start } = useScan();
  const scanning = status === 'scanning';

  // 샘플 매물의 결과: 미리 받아 둔 실제 AI 결과를 새 결과 화면으로 보여 준다 (sample.ts)
  const openResult = () => {
    showSample();
    navigation.navigate('LiveResult');
  };
  const onPhoto = () => {
    if (status === 'idle') {
      track('sample_scan_start');
      start();
    } else if (status === 'scanning') navigation.navigate('Scan');
    else openResult();
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.white }}>
      <ScrollView stickyHeaderIndices={scanning ? [0] : []} contentContainerStyle={{ paddingBottom: 24 }}>
        {/* 사진 영역 — 스캔 중에는 위에 고정되고 판매글이 그 밑으로 지나간다 */}
        <View
          style={[
            { width: W, height: W, backgroundColor: C.ph },
            scanning && {
              zIndex: 2,
              shadowColor: C.carrot,
              shadowOpacity: 0.55,
              shadowRadius: 11,
              shadowOffset: { width: 0, height: 0 },
              elevation: 12,
            },
          ]}
        >
          <Pressable onPress={onPhoto} style={{ width: W, height: W, overflow: 'hidden' }}>
            <ProductArt kind="airpods" size={W} />
            <LinearGradient
              colors={['rgba(0,0,0,0.28)', 'rgba(0,0,0,0)']}
              style={{ position: 'absolute', left: 0, top: 0, width: W, height: 110 }}
            />

            {scanning && <ScanOverlay size={W} />}
            {scanning && progress >= 20 && (
              <DefectBox num={1} label="변색" color={C.red} {...defectRect(AIRPODS_DEFECTS.discolor, W)} />
            )}

            {/* 페이지 점 */}
            <View
              pointerEvents="none"
              style={{ position: 'absolute', left: 0, right: 0, bottom: 14, flexDirection: 'row', justifyContent: 'center', gap: 5 }}
            >
              {[0, 1, 2].map((i) => (
                <View key={i} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: C.white }} />
              ))}
            </View>

            {/* 안내 말풍선 (스캔 전) */}
            {status === 'idle' && (
              <View pointerEvents="none" style={{ position: 'absolute', right: 23, bottom: 82, alignItems: 'flex-end' }}>
                <View
                  style={{ backgroundColor: 'rgba(0,0,0,0.92)', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7 }}
                >
                  <T size={12} color={C.white}>
                    사진을 탭하면 AI가 상태를 스캔해요
                  </T>
                </View>
                <View
                  style={{
                    marginRight: 19,
                    width: 0,
                    height: 0,
                    borderLeftWidth: 6,
                    borderRightWidth: 6,
                    borderTopWidth: 6,
                    borderLeftColor: 'transparent',
                    borderRightColor: 'transparent',
                    borderTopColor: 'rgba(0,0,0,0.92)',
                  }}
                />
              </View>
            )}

            {/* 사진 위 스캔 버튼 — 상태에 따라 모양이 바뀐다 */}
            <View style={{ position: 'absolute', right: 17, bottom: 34 }}>
              {status === 'idle' && (
                <View
                  style={{
                    height: 38,
                    borderRadius: 999,
                    backgroundColor: C.carrot,
                    paddingHorizontal: 14,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <Icon name="scan" size={16} color={C.white} stroke={2.4} />
                  <T size={14} w="b" color={C.white}>
                    AI 안심 스캔
                  </T>
                </View>
              )}
              {scanning && (
                <View
                  style={{
                    height: 38,
                    borderRadius: 999,
                    backgroundColor: C.ink,
                    paddingHorizontal: 14,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    overflow: 'hidden',
                  }}
                >
                  {/* 진행률만큼 주황색이 왼쪽부터 차오른다 */}
                  <View
                    style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${progress}%`, backgroundColor: C.carrot }}
                  />
                  <Spinner size={14} color={C.white} stroke={2.6} />
                  <T size={14} w="b" color={C.white}>
                    스캔 중 {progress}%
                  </T>
                </View>
              )}
              {status === 'done' && (
                <View
                  style={{
                    height: 38,
                    borderRadius: 999,
                    backgroundColor: C.white,
                    paddingHorizontal: 14,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    shadowColor: '#000',
                    shadowOpacity: 0.16,
                    shadowRadius: 4,
                    shadowOffset: { width: 0, height: 2 },
                    elevation: 3,
                  }}
                >
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: SIGNAL.red.color }} />
                  <T size={14} w="b">
                    스캔 결과 보기
                  </T>
                </View>
              )}
            </View>
          </Pressable>

          {/* 사진 위 상단 바 */}
          <View
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: insets.top || 12,
              height: 44,
              paddingHorizontal: 16,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 18,
            }}
          >
            <Pressable onPress={() => navigation.goBack()} hitSlop={12}>
              <Icon name="chevronLeft" color={C.white} stroke={2} />
            </Pressable>
            <Icon name="home" size={22} color={C.white} />
            <View style={{ flex: 1 }} />
            <Icon name="share" size={22} color={C.white} />
            <Icon name="more" size={22} color={C.white} stroke={2.4} />
          </View>

          {scanning && (
            <View
              pointerEvents="none"
              style={{ position: 'absolute', left: 0, top: 0, width: W, height: W, borderWidth: 3, borderColor: C.carrot }}
            />
          )}
        </View>

        {/* 판매자 정보 */}
        <View
          style={{
            padding: 16,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            borderBottomWidth: 1,
            borderBottomColor: C.line,
          }}
        >
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.bg2 }} />
          <View>
            <T size={15} w="b">
              포근한물고기
            </T>
            <T size={13} color={C.mute}>
              상도동
            </T>
          </View>
          <View style={{ flex: 1 }} />
          <View style={{ alignItems: 'flex-end', gap: 3 }}>
            <T size={15} w="b">
              36.5°C
            </T>
            <View style={{ width: 52, height: 4, borderRadius: 2, backgroundColor: C.bg2 }}>
              <View style={{ width: 28, height: 4, borderRadius: 2, backgroundColor: C.sub }} />
            </View>
            <T size={12} color={C.mute} style={{ textDecorationLine: 'underline' }}>
              매너온도
            </T>
          </View>
        </View>

        {/* 스캔 결과 카드 (스캔 후 새로 추가) */}
        {status === 'done' && (
          <View style={{ paddingTop: 16, paddingHorizontal: 16 }}>
            <Pressable
              onPress={openResult}
              style={{
                backgroundColor: SIGNAL.red.soft,
                borderRadius: 12,
                paddingVertical: 14,
                paddingLeft: 14,
                paddingRight: 12,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <GradeScale signal="red" />
              <View style={{ flex: 1, gap: 2 }}>
                <T size={15} w="b">
                  안심 스캔 ·{' '}
                  <T size={15} w="b" color={SIGNAL.red.text}>
                    하급
                  </T>
                </T>
                <T size={13} color={C.sub}>
                  하자 3건 · 판매자 설명과 차이 큼
                </T>
              </View>
              <Icon name="chevronRight" size={20} color={C.mute} stroke={2} />
            </Pressable>
          </View>
        )}

        {/* 글 본문 */}
        <View style={{ paddingTop: 20, paddingHorizontal: 16, paddingBottom: 24, gap: 4 }}>
          <T size={18} w="b">
            에어팟 프로 2세대 케이스 포함
          </T>
          <T size={12} color={C.mute}>
            디지털기기 · 끌올 5분 전
          </T>
          <View style={{ height: 10 }} />
          <T size={16} lh={1.55}>
            {'작년에 사서 몇 번 안 썼어요.\n생활기스 거의 없는 A급입니다.\n케이스 포함이고 박스는 없어요.\n상도역 근처 직거래 원해요.'}
          </T>
          <View style={{ height: 10 }} />
          <T size={12} color={C.mute}>
            채팅 3 · 관심 12 · 조회 248
          </T>
        </View>

        {/* 신고 줄 */}
        <View
          style={{
            marginHorizontal: 16,
            paddingVertical: 16,
            borderTopWidth: 1,
            borderTopColor: C.line,
            flexDirection: 'row',
            alignItems: 'center',
          }}
        >
          <T size={14} w="m" style={{ flex: 1 }}>
            이 게시글 신고하기
          </T>
          <Icon name="chevronRight" size={18} color={C.mute} stroke={2} />
        </View>

        <ItemGrid title="포근한물고기님의 판매 물품" items={SELLER_ITEMS} width={W} />
        <ItemGrid title="보고 있는 물품과 비슷한 물품" items={SIMILAR_ITEMS} width={W} />
      </ScrollView>

      {/* 하단 바 */}
      <View
        style={{
          backgroundColor: C.white,
          borderTopWidth: 1,
          borderTopColor: C.line,
          paddingTop: 4,
          paddingBottom: Math.max(insets.bottom, 12),
        }}
      >
        <View style={{ height: 64, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <Icon name="heart" color={C.sub} />
          <View style={{ width: 1, height: 40, backgroundColor: C.line2 }} />
          <View style={{ flex: 1 }}>
            <T size={17} w="b">
              89,000원
            </T>
            <T size={12} color={C.mute}>
              가격 제안 불가
            </T>
          </View>
          <View
            style={{ height: 44, borderRadius: 8, backgroundColor: C.sub, paddingHorizontal: 18, justifyContent: 'center' }}
          >
            <T size={15} w="b" color={C.white}>
              채팅하기
            </T>
          </View>
        </View>
      </View>
    </View>
  );
}

/* ───────────── 06 스캔 화면 ───────────── */

function Corner({ pos }: { pos: 'tl' | 'tr' | 'bl' | 'br' }) {
  const t = pos[0] === 't';
  const l = pos[1] === 'l';
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        width: 26,
        height: 26,
        top: t ? 12 : undefined,
        bottom: t ? undefined : 12,
        left: l ? 12 : undefined,
        right: l ? undefined : 12,
        borderColor: C.white,
        borderTopWidth: t ? 3 : 0,
        borderBottomWidth: t ? 0 : 3,
        borderLeftWidth: l ? 3 : 0,
        borderRightWidth: l ? 0 : 3,
        borderTopLeftRadius: t && l ? 8 : 0,
        borderTopRightRadius: t && !l ? 8 : 0,
        borderBottomLeftRadius: !t && l ? 8 : 0,
        borderBottomRightRadius: !t && !l ? 8 : 0,
      }}
    />
  );
}

export function ScanScreen({ navigation }: P<'Scan'>) {
  const insets = useSafeAreaInsets();
  const W = useAppWidth();
  const S = W - 32;
  const k = S / 358;
  const { status, progress } = useScan();
  const cur = stepIndex(progress);

  useEffect(() => {
    if (status === 'done') {
      showSample();
      navigation.replace('LiveResult');
    }
  }, [status, navigation]);

  return (
    <View style={{ flex: 1, backgroundColor: C.dark, paddingTop: insets.top }}>
      {/* 상단 */}
      <View style={{ height: 52, alignItems: 'center', justifyContent: 'center' }}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={12} style={{ position: 'absolute', left: 16, top: 14 }}>
          <Icon name="chevronLeft" color={C.white} stroke={2} />
        </Pressable>
        <T size={17} w="b" color={C.white}>
          안심 스캔
        </T>
        <T size={12} color={C.white}>
          사진 1/3
        </T>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 16 }}>
        {/* 스캔 사진 */}
        <View style={{ width: S, height: S, borderRadius: 18, overflow: 'hidden' }}>
          <ProductArt kind="airpods" size={S} />
          <View style={{ position: 'absolute', left: 0, top: 0, width: S, height: S, backgroundColor: 'rgba(0,0,0,0.38)' }} />
          <ScanOverlay size={S} />
          {progress >= 20 && (
            <DefectBox num={1} label="변색" color={C.red} {...defectRect(AIRPODS_DEFECTS.discolor, S)} />
          )}
          <Corner pos="tl" />
          <Corner pos="tr" />
          <Corner pos="bl" />
          <Corner pos="br" />
          {progress >= 8 && (
            <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 16, alignItems: 'center' }}>
              <View
                style={{ backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 }}
              >
                <T size={12} color={C.white}>
                  제품 인식 ·{' '}
                  <T size={12} w="b" color={C.white}>
                    Apple AirPods Pro (2세대)
                  </T>{' '}
                  <T size={12} w="b" color={C.carrot}>
                    95%
                  </T>
                </T>
              </View>
            </View>
          )}
        </View>

        {/* 지금 단계 + 진행률 */}
        <View style={{ marginTop: 16, flexDirection: 'row', alignItems: 'center' }}>
          <T size={20} w="b" color={C.white} style={{ flex: 1 }}>
            {STAGE_TEXT[cur]}
          </T>
          <T size={20} w="b" color={C.carrot}>
            {progress}%
          </T>
        </View>
        <View style={{ marginTop: 9, height: 4, borderRadius: 2, backgroundColor: C.dark3 }}>
          <View style={{ width: `${progress}%`, height: 4, borderRadius: 2, backgroundColor: C.carrot }} />
        </View>

        {/* 단계 목록 (6단계) */}
        <View style={{ marginTop: 14, gap: 6 }}>
          {STEPS.map((s, i) => (
            <View key={s.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              {i < cur ? (
                <View
                  style={{
                    width: 18,
                    height: 18,
                    borderRadius: 9,
                    backgroundColor: C.carrot,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon name="check" size={11} color={C.white} stroke={2.2} />
                </View>
              ) : i === cur ? (
                <Spinner size={18} color={C.carrot} stroke={2.6} />
              ) : (
                <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: C.white }} />
              )}
              <T size={13} w={i === cur ? 'b' : 'r'} color={C.white}>
                {i < cur && s.done ? s.done : s.label}
              </T>
            </View>
          ))}
        </View>

        {/* 사진 줄 */}
        <View style={{ marginTop: 11, flexDirection: 'row', justifyContent: 'center', gap: 10 }}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={{ opacity: i === 0 ? 1 : 0.4 }}>
              <ProductArt kind={(['airpods', 'airpodsBottom', 'airpodsLid'] as const)[i]} size={54} radius={10} />
              {i === 0 && (
                <View
                  pointerEvents="none"
                  style={{ position: 'absolute', width: 54, height: 54, borderRadius: 10, borderWidth: 2, borderColor: C.carrot }}
                />
              )}
            </View>
          ))}
        </View>
      </ScrollView>

      {/* 판매글로 돌아가기 */}
      <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: Math.max(insets.bottom, 12) + 12 }}>
        <Pressable
          onPress={() => navigation.goBack()}
          style={{
            height: 48,
            borderRadius: 12,
            backgroundColor: 'rgba(255,255,255,0.12)',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <T size={15} w="b" color={C.white}>
            판매글로 돌아가기
          </T>
        </Pressable>
      </View>
    </View>
  );
}

/* ───────────── 07~09 결과 ───────────── */

const METRICS: { group: string; rows: { name: string; desc: string; fill: number; score: number; tone: Signal }[] }[] = [
  {
    group: '상태',
    rows: [
      { name: '변색', desc: '케이스 아래쪽이 누렇게 변했어요', fill: 65 / 198, score: 35, tone: 'red' },
      { name: '외관 손상', desc: '뚜껑에 긁힘 2곳', fill: 108 / 198, score: 58, tone: 'red' },
      { name: '오염', desc: '뚜껑 이음새 틈에 때가 끼었어요', fill: 115 / 198, score: 62, tone: 'yellow' },
      { name: '사용 기간', desc: '약 2~3년 사용 추정', fill: 112 / 198, score: 60, tone: 'yellow' },
    ],
  },
  {
    group: '가격',
    rows: [
      { name: '정가 대비 가격', desc: '정가 359,000원의 약 25%', fill: 153 / 198, score: 82, tone: 'green' },
      { name: '시세 대비 가격', desc: '비슷한 상태 시세 6~7만원보다 2~3만원 비싸요', fill: 60 / 198, score: 32, tone: 'red' },
    ],
  },
];
const TONE = {
  red: { bar: SIGNAL.red.color, text: SIGNAL.red.text },
  yellow: { bar: C.yellow, text: C.yellowText },
  green: { bar: C.green, text: C.green },
} as const;

const DEFECTS: { num: number; name: string; desc: string; level: Severity; box: readonly [number, number, number, number] }[] = [
  { num: 1, name: '변색', desc: '케이스 아래쪽 누런 변색 · 사진 1, 2', level: '심함', box: AIRPODS_DEFECTS.discolor },
  { num: 2, name: '긁힘', desc: '뚜껑 윗면 긁힘 2곳 · 사진 1, 3', level: '보통', box: AIRPODS_DEFECTS.scratch },
  { num: 3, name: '오염', desc: '이음새 틈 오염 · 사진 1', level: '경미', box: AIRPODS_DEFECTS.grime },
];

const Divider = () => <View style={{ height: 8, backgroundColor: C.bg2 }} />;

export function ResultScreen({ navigation }: P<'Result'>) {
  const insets = useSafeAreaInsets();
  const W = useAppWidth();
  const S = W - 32;
  const k = S / 358;
  const [showScore, setShowScore] = useState(false);

  return (
    <View style={{ flex: 1, backgroundColor: C.white }}>
      {/* 상단 바 */}
      <View style={{ paddingTop: insets.top, borderBottomWidth: 1, borderBottomColor: C.line }}>
        <View style={{ height: 52, alignItems: 'center', justifyContent: 'center' }}>
          <Pressable onPress={() => navigation.goBack()} hitSlop={12} style={{ position: 'absolute', left: 16, top: 14 }}>
            <Icon name="chevronLeft" stroke={2} />
          </Pressable>
          <T size={17} w="b">
            안심 스캔 결과
          </T>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 16 }}>
        {/* AI가 인식한 제품 */}
        <View
          style={{
            paddingTop: 16,
            paddingHorizontal: 16,
            paddingBottom: 8,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <ProductArt kind="airpods" size={56} radius={8} />
          <View style={{ flex: 1, gap: 2, alignItems: 'flex-start' }}>
            <T size={12} color={C.mute}>
              AI가 인식한 제품
            </T>
            <T size={16} w="b">
              Apple AirPods Pro (2세대)
            </T>
            <View style={{ backgroundColor: C.bg2, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 }}>
              <T size={12} color={C.sub}>
                정품 이미지와 유사도 95%
              </T>
            </View>
          </View>
        </View>

        {/* 등급 눈금 · 등급 이름 · 한 줄 요약 */}
        <View style={{ paddingTop: 20, paddingHorizontal: 24, paddingBottom: 28, alignItems: 'center', gap: 10 }}>
          <GradeScale signal="red" large />
          <T size={28} w="b" color={SIGNAL.red.text}>
            하급
          </T>
          <T size={15} color={C.sub} align="center">
            사용감이 설명보다 많고 시세보다 2~3만원 비싸요. 만나기 전에 꼭 물어보세요.
          </T>
        </View>

        <Divider />

        {/* 평가 지표 */}
        <View style={{ paddingVertical: 24, paddingHorizontal: 16, gap: 14 }}>
          <View style={{ height: 32, flexDirection: 'row', alignItems: 'center' }}>
            <T size={18} w="b" style={{ flex: 1 }}>
              평가 지표
            </T>
            <Pressable
              onPress={() => setShowScore((v) => !v)}
              style={{
                height: 32,
                borderRadius: 999,
                borderWidth: 1,
                borderColor: C.line2,
                paddingHorizontal: 12,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <Icon name={showScore ? 'eyeOff' : 'eye'} size={16} color={C.sub} stroke={2} />
              <T size={12} w="b">
                {showScore ? '점수 숨기기' : '점수 보기'}
              </T>
            </Pressable>
          </View>

          {METRICS.map((g) => (
            <React.Fragment key={g.group}>
              <T size={12} color={C.mute}>
                {g.group}
              </T>
              {g.rows.map((r) => (
                <View key={r.name} style={{ gap: 2 }}>
                  <View style={{ height: 20, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <T size={15} w="b" style={{ width: 108 }}>
                      {r.name}
                    </T>
                    <View style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: C.bg2, overflow: 'hidden' }}>
                      <View
                        style={{ width: `${r.fill * 100}%`, height: 8, borderRadius: 4, backgroundColor: TONE[r.tone].bar }}
                      />
                    </View>
                    <View style={{ width: 28, height: 20, alignItems: 'flex-end', justifyContent: 'center' }}>
                      {showScore ? (
                        <T size={15} w="b" color={TONE[r.tone].text}>
                          {r.score}
                        </T>
                      ) : (
                        <View style={{ width: 24, height: 16, borderRadius: 4, backgroundColor: C.line }} />
                      )}
                    </View>
                  </View>
                  <T size={13} color={C.mute}>
                    {r.desc}
                  </T>
                </View>
              ))}
            </React.Fragment>
          ))}
        </View>

        <Divider />

        {/* 하자 위치 */}
        <View style={{ paddingTop: 24, paddingHorizontal: 16, paddingBottom: 8, gap: 14 }}>
          <T size={18} w="b">
            하자 위치{' '}
            <T size={18} w="b" color={C.red}>
              3건
            </T>
          </T>
          <View style={{ width: S, height: S, borderRadius: 12, overflow: 'hidden' }}>
            <ProductArt kind="airpods" size={S} />
            {DEFECTS.map((d) => (
              <DefectBox
                key={d.num}
                num={d.num}
                label={d.name}
                color={severityColor(d.level)}
                {...defectRect(d.box, S)}
              />
            ))}
          </View>

          {/* 사진 바꿔 보기 */}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {[0, 1, 2].map((i) => (
              <View key={i} style={{ opacity: i === 0 ? 1 : 0.4 }}>
                <ProductArt kind={(['airpods', 'airpodsBottom', 'airpodsLid'] as const)[i]} size={52} radius={8} />
                {i === 0 && (
                  <View
                    pointerEvents="none"
                    style={{ position: 'absolute', width: 52, height: 52, borderRadius: 8, borderWidth: 2, borderColor: C.ink }}
                  />
                )}
              </View>
            ))}
          </View>

          {/* 하자 목록 */}
          <View>
            {DEFECTS.map((d, i) => (
              <View
                key={d.num}
                style={{
                  height: 64,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  borderBottomWidth: i < DEFECTS.length - 1 ? 1 : 0,
                  borderBottomColor: C.line,
                }}
              >
                <View
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 11,
                    backgroundColor: severityColor(d.level),
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <T size={12} w="b" color={C.white}>
                    {d.num}
                  </T>
                </View>
                <View style={{ flex: 1, gap: 1 }}>
                  <T size={15} w="b">
                    {d.name}
                  </T>
                  <T size={13} color={C.sub} numberOfLines={1}>
                    {d.desc}
                  </T>
                </View>
                <SeverityTag level={d.level} />
              </View>
            ))}
          </View>
        </View>

        <Divider />

        {/* 판매자 설명과 비교 */}
        <View style={{ paddingTop: 24, paddingHorizontal: 16, paddingBottom: 16, gap: 14 }}>
          <T size={18} w="b">
            판매자 설명과 비교
          </T>
          <View style={{ borderWidth: 1, borderColor: C.line2, borderRadius: 12, overflow: 'hidden' }}>
            <View style={{ flexDirection: 'row' }}>
              <View style={{ flex: 1, padding: 14, gap: 4, borderRightWidth: 1, borderRightColor: C.line2 }}>
                <T size={12} color={C.mute}>
                  판매자 설명
                </T>
                <T size={15} w="b">
                  A급 · 1년 사용
                </T>
              </View>
              <View style={{ flex: 1, padding: 14, gap: 4 }}>
                <T size={12} color={C.mute}>
                  AI 판단
                </T>
                <T size={15} w="b">
                  사용감 많음 · 2~3년 사용 추정
                </T>
              </View>
            </View>
            <View
              style={{
                backgroundColor: C.redSoft,
                paddingVertical: 12,
                paddingHorizontal: 14,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <Icon name="alert" size={16} color={C.red} stroke={2.2} />
              <T size={14} w="b" color={C.red}>
                차이 큼
              </T>
            </View>
          </View>

          <View style={{ flexDirection: 'row', gap: 6, paddingTop: 4 }}>
            <View style={{ marginTop: 2 }}>
              <Icon name="info" size={14} color={C.mute} stroke={2} />
            </View>
            <T size={13} color={C.mute} style={{ flex: 1 }}>
              사진만으로 판단한 AI 추정 결과예요. 실제 상태와 다를 수 있으니 거래 전에 판매자에게 확인해 주세요.
            </T>
          </View>
        </View>
      </ScrollView>

      {/* 하단 버튼 (고정) */}
      <View
        style={{
          backgroundColor: C.white,
          borderTopWidth: 1,
          borderTopColor: C.line,
          paddingTop: 10,
          paddingHorizontal: 16,
          paddingBottom: Math.max(insets.bottom, 12) + 10,
        }}
      >
        <Pressable
          onPress={() => navigation.popTo('Detail')}
          style={{ height: 52, borderRadius: 12, backgroundColor: C.carrot, alignItems: 'center', justifyContent: 'center' }}
        >
          <T size={15} w="b" color={C.white}>
            매물로 돌아가기
          </T>
        </Pressable>
      </View>
    </View>
  );
}
