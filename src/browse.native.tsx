// 당근 둘러보며 스캔하기 (휴대폰 앱).
// 앱 안에 당근 화면을 그대로 띄운다. 사용자는 평소처럼 검색하고 매물을 연다.
// 매물 상세를 보고 있을 때만 "AI 안심 스캔" 버튼이 뜨고, 누르면 그 매물의 사진과 글을 살펴본다.
// 당근 화면은 이 기기가 평소처럼 불러온 것이고, 화면 내용은 바꾸지 않는다.
import React, { useEffect, useRef, useState } from 'react';
import { BackHandler, Image, Pressable, View } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { C, T, useAppWidth } from './theme';
import { Icon, ScanOverlay, Spinner } from './ui';
import { INJECTED } from './inject';
import { Shot, Similar, fetchShot, findScanned, liveStore, remember, requestScan } from './api';
import type { RootStack } from './screens';

// react-native-webview의 타입이 이 프로젝트의 React 19 타입과 맞지 않아, 화면에 쓸 때만 느슨하게 다룬다.
const Web = WebView as unknown as React.ComponentType<any>;

const START_URL = 'https://www.daangn.com/kr/buy-sell/';
const STAGES = ['사진 살펴보는 중...', '판매글과 사진 맞춰 보는 중...', '비슷한 매물과 가격 비교 중...', '판매자·시장 반응 확인 중...', '한 번 더 확인하는 중...'];

type Phase = 'browse' | 'collecting' | 'scanning';
type Listing = { url: string; title: string; price: string; desc: string; images: string[]; page: string; similar: Similar[]; code: string };

export function BrowseScreen({ navigation }: NativeStackScreenProps<RootStack, 'Browse'>) {
  const insets = useSafeAreaInsets();
  const W = useAppWidth();
  const web = useRef<any>(null);
  const [canBack, setCanBack] = useState(false);
  const [isListing, setIsListing] = useState(false);
  const [code, setCode] = useState(''); // 판매글 본문에 적힌 판매자 점검 코드
  // 사용자가 지나온 화면(검색 결과, 판매자 프로필)의 글. 다음 스캔의 참고 자료로 쓴다. 최근 3개만 둔다.
  const contexts = useRef<{ url: string; text: string; cards: Similar[] }[]>([]);
  const [pageUrl, setPageUrl] = useState(''); // 지금 보고 있는 화면의 주소 (이미 스캔한 매물인지 볼 때 쓴다)
  const fresh = useRef(false); // 저장된 결과를 쓰지 않고 새로 스캔할 때 true
  const [phase, setPhase] = useState<Phase>('browse');
  const [progress, setProgress] = useState(0);
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const waiting = useRef<ReturnType<typeof setTimeout> | null>(null);
  const alive = useRef(true);
  const phaseRef = useRef<Phase>('browse');
  phaseRef.current = phase;

  const stopTimers = () => {
    if (timer.current) clearInterval(timer.current);
    if (waiting.current) clearTimeout(waiting.current);
    timer.current = null;
    waiting.current = null;
  };

  useEffect(
    () => () => {
      alive.current = false;
      stopTimers();
    },
    [],
  );

  // 안드로이드 뒤로 가기: 당근 화면 안에서 먼저 뒤로 간다
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (phaseRef.current !== 'browse') return true; // 스캔 중에는 그대로 둔다
      if (canBack) {
        web.current?.goBack();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [canBack]);

  const fail = (message: string) => {
    stopTimers();
    if (!alive.current) return;
    setError(message);
    setPhase('browse');
  };

  // again이 true면 저장된 결과가 있어도 새로 스캔한다
  const startScan = (again = false) => {
    setError('');
    const done = again ? undefined : findScanned(pageUrl);
    if (done) {
      // 이미 스캔한 매물: 다시 스캔하지 않고 저장해 둔 결과를 바로 보여 준다
      liveStore.mode = 'buyer';
      liveStore.shots = done.shots;
      liveStore.note = done.note;
      liveStore.result = done.result;
      navigation.navigate('LiveResult');
      return;
    }
    fresh.current = again;
    setPhase('collecting');
    web.current?.injectJavaScript('window.__ansimCollect && window.__ansimCollect(); true;');
    waiting.current = setTimeout(() => fail('이 화면에서 매물 정보를 읽지 못했어요. 매물을 다시 열고 해 주세요.'), 5000);
  };

  const runScan = async (listing: Listing) => {
    if (waiting.current) clearTimeout(waiting.current);
    waiting.current = null;
    if (listing.images.length === 0) return fail('이 매물에서 사진을 찾지 못했어요.');

    setPreview(listing.images[0]);
    setProgress(0);
    setPhase('scanning');
    // 응답이 올 때까지 92%까지만 천천히 채운다. 실제 진행률이 아니라 기다리는 동안의 표시다.
    timer.current = setInterval(() => setProgress((p) => (p < 92 ? p + 1 : p)), 450);
    try {
      const settled = await Promise.allSettled(listing.images.map(fetchShot));
      const shots = settled.filter((s): s is PromiseFulfilledResult<Shot> => s.status === 'fulfilled').map((s) => s.value);
      if (shots.length === 0) throw new Error('매물 사진을 내려받지 못했어요.');
      // 시세 비교 자료: 이 매물 화면의 다른 물품 + 직전에 본 검색 결과의 매물 (제목·가격·거래 상태)
      const seen = new Set<string>();
      const similar = [
        ...listing.similar,
        ...contexts.current
          .slice()
          .reverse()
          .flatMap((c) => c.cards.map((card) => ({ ...card, section: '검색 결과' }))),
      ]
        .filter((s) => {
          const k = `${s.title}|${s.price}`;
          if (s.title === listing.title || seen.has(k)) return false;
          seen.add(k);
          return true;
        })
        .slice(0, 40);
      const note = {
        title: listing.title,
        price: listing.price,
        desc: listing.desc,
        page: listing.page,
        similar,
        contexts: contexts.current.map((c) => `${c.url}
${c.text}`),
        code: listing.code,
      };
      const result = await requestScan(shots, 'buyer', note, fresh.current);
      if (!alive.current) return;
      liveStore.mode = 'buyer';
      liveStore.shots = shots;
      liveStore.note = note;
      liveStore.result = result;
      remember({ url: listing.url, thumb: listing.images[0], shots, note, result });
      stopTimers();
      setProgress(100);
      setPhase('browse');
      navigation.navigate('LiveResult');
    } catch (e) {
      fail(e instanceof Error ? e.message : '스캔하지 못했어요.');
    }
  };

  const onMessage = (event: WebViewMessageEvent) => {
    let msg: any;
    try {
      msg = JSON.parse(event.nativeEvent.data);
    } catch {
      return;
    }
    if (msg?.type === 'page') {
      setIsListing(Boolean(msg.listing));
      setPageUrl(typeof msg.url === 'string' ? msg.url : '');
      setCode(typeof msg.code === 'string' ? msg.code : '');
    } else if (msg?.type === 'context' && typeof msg.url === 'string' && typeof msg.text === 'string') {
      const rest = contexts.current.filter((c) => c.url !== msg.url);
      const cards: Similar[] = Array.isArray(msg.cards) ? msg.cards.slice(0, 20) : [];
      contexts.current = [...rest, { url: msg.url.slice(0, 200), text: msg.text.slice(0, 3000), cards }].slice(-3);
    } else if (msg?.type === 'listing' && phaseRef.current === 'collecting') {
      runScan({
        url: String(msg.url ?? ''),
        title: String(msg.title ?? ''),
        price: String(msg.price ?? ''),
        desc: String(msg.desc ?? ''),
        images: Array.isArray(msg.images) ? msg.images.filter((u: unknown) => typeof u === 'string').slice(0, 6) : [],
        page: String(msg.page ?? ''),
        similar: Array.isArray(msg.similar) ? msg.similar.slice(0, 20) : [],
        code: String(msg.code ?? ''),
      });
    }
  };

  const S = W - 32;
  const busy = phase !== 'browse';
  const scanned = isListing ? findScanned(pageUrl) : undefined; // 이 매물을 이미 스캔했는가

  return (
    <View style={{ flex: 1, backgroundColor: C.white }}>
      {/* 우리 앱의 얇은 띠: 뒤로 가기와 닫기만 있다. 그 아래는 당근 화면 그대로다. */}
      <View style={{ paddingTop: insets.top, borderBottomWidth: 1, borderBottomColor: C.line }}>
        <View style={{ height: 44, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Pressable onPress={() => (canBack ? web.current?.goBack() : navigation.goBack())} hitSlop={10} style={{ padding: 4 }}>
            <Icon name="chevronLeft" stroke={2} />
          </Pressable>
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Icon name="scan" size={16} color={C.carrot} stroke={2.4} />
            <T size={13} w="b" color={C.sub} numberOfLines={1} style={{ flex: 1 }}>
              {isListing ? '이 매물을 스캔할 수 있어요' : '평소처럼 매물을 찾아보세요'}
            </T>
          </View>
          <Pressable onPress={() => navigation.popTo('Home')} hitSlop={10} style={{ padding: 4 }}>
            <T size={13} w="b" color={C.sub}>
              닫기
            </T>
          </Pressable>
        </View>
      </View>

      <Web
        ref={web}
        source={{ uri: START_URL }}
        injectedJavaScript={INJECTED}
        onMessage={onMessage}
        onNavigationStateChange={(s: { canGoBack: boolean }) => setCanBack(s.canGoBack)}
        // 앱 열기 같은 특수 주소는 따라가지 않는다 (당근 화면 안에 머문다)
        onShouldStartLoadWithRequest={(req: { url: string }) => /^https?:\/\//.test(req.url)}
        setSupportMultipleWindows={false}
        domStorageEnabled
        style={{ flex: 1 }}
      />

      {/* 판매자가 올리기 전에 점검한 매물이면 알려 준다 */}
      {isListing && !busy && code !== '' && (
        <View
          style={{
            position: 'absolute',
            right: 16,
            bottom: Math.max(insets.bottom, 12) + (scanned ? 176 : 138),
            height: 30,
            borderRadius: 999,
            backgroundColor: C.ink,
            paddingHorizontal: 12,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 5,
          }}
        >
          <Icon name="check" size={14} color={C.white} stroke={2.6} />
          <T size={12} w="b" color={C.white}>
            판매자가 미리 점검한 매물
          </T>
        </View>
      )}

      {/* 매물을 보고 있을 때만 뜨는 스캔 버튼 */}
      {/* 이미 스캔한 매물: 결과는 바로 볼 수 있고, 원하면 새로 스캔할 수 있다 */}
      {scanned && !busy && (
        <Pressable
          onPress={() => startScan(true)}
          style={{
            position: 'absolute',
            right: 16,
            bottom: Math.max(insets.bottom, 12) + 138,
            height: 30,
            borderRadius: 999,
            backgroundColor: C.white,
            borderWidth: 1,
            borderColor: C.line2,
            paddingHorizontal: 12,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <T size={12} w="b" color={C.sub}>
            다시 스캔
          </T>
        </Pressable>
      )}

      {isListing && !busy && (
        <Pressable
          onPress={() => startScan()}
          style={{
            position: 'absolute',
            right: 16,
            bottom: Math.max(insets.bottom, 12) + 84,
            height: 46,
            borderRadius: 999,
            backgroundColor: C.carrot,
            paddingHorizontal: 18,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            shadowColor: '#000',
            shadowOpacity: 0.22,
            shadowRadius: 6,
            shadowOffset: { width: 0, height: 3 },
            elevation: 6,
          }}
        >
          <Icon name="scan" size={18} color={C.white} stroke={2.4} />
          <T size={15} w="b" color={C.white}>
            {scanned ? '스캔 결과 보기' : 'AI 안심 스캔'}
          </T>
        </Pressable>
      )}

      {error !== '' && !busy && (
        <Pressable
          onPress={() => setError('')}
          style={{
            position: 'absolute',
            left: 16,
            right: 16,
            bottom: Math.max(insets.bottom, 12) + 16,
            backgroundColor: C.ink,
            borderRadius: 12,
            padding: 14,
            flexDirection: 'row',
            gap: 8,
          }}
        >
          <Icon name="alert" size={16} color={C.white} stroke={2.2} />
          <T size={13} color={C.white} style={{ flex: 1 }}>
            {error}
          </T>
        </Pressable>
      )}

      {/* 스캔 중: 당근 화면 위를 덮는다 */}
      {busy && (
        <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: C.dark, paddingTop: insets.top + 52, paddingHorizontal: 16 }}>
          <View style={{ width: S, height: S, borderRadius: 18, overflow: 'hidden', backgroundColor: C.dark2 }}>
            {preview !== '' && <Image source={{ uri: preview }} style={{ width: S, height: S }} resizeMode="cover" />}
            <View style={{ position: 'absolute', left: 0, top: 0, width: S, height: S, backgroundColor: 'rgba(0,0,0,0.38)' }} />
            <ScanOverlay size={S} />
          </View>
          <View style={{ marginTop: 16, flexDirection: 'row', alignItems: 'center' }}>
            <T size={20} w="b" color={C.white} style={{ flex: 1 }}>
              {phase === 'collecting' ? '매물 정보 읽는 중...' : STAGES[Math.min(STAGES.length - 1, Math.floor(progress / 20))]}
            </T>
            <T size={20} w="b" color={C.carrot}>
              {progress}%
            </T>
          </View>
          <View style={{ marginTop: 9, height: 4, borderRadius: 2, backgroundColor: C.dark3 }}>
            <View style={{ width: `${progress}%`, height: 4, borderRadius: 2, backgroundColor: C.carrot }} />
          </View>
          <View style={{ marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Spinner size={16} color={C.carrot} stroke={2.6} />
            <T size={13} color={C.white} style={{ flex: 1 }}>
              두 번 따로 살펴보고 결과를 맞춰 봐요. 1분쯤 걸려요.
            </T>
          </View>
        </View>
      )}
    </View>
  );
}
