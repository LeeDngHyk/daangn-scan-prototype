// 팔기 전 점검(LiveScreen). 결과 화면은 result.tsx에 있다.
//  - 팔 때: 올리기 전에 내 물건 사진을 점검받고, 판매글에 붙일 근거를 받는다.
//  - 살 때의 스캔은 browse.native.tsx(당근 둘러보며 스캔)에서 시작한다.
import React, { useEffect, useRef, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { C, T, useAppWidth } from './theme';
import { Icon, ScanOverlay, Spinner } from './ui';
import { Mode, Shot, liveStore, requestScan, scanAvailable, toShot } from './api';
import { track } from './track';
import type { RootStack } from './screens';

type P<K extends keyof RootStack> = NativeStackScreenProps<RootStack, K>;

const MAX_SHOTS = 6;

const STAGES = ['상품 인식 중...', '변색·오염 살펴보는 중...', '긁힘·파손 확인 중...', '사용 기간 추정 중...', '한 번 더 확인하는 중...'];
const stageOf = (p: number) => Math.min(STAGES.length - 1, Math.floor(p / 20));

export function TopBar({ title, onBack, dark = false }: { title: string; onBack: () => void; dark?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top, borderBottomWidth: dark ? 0 : 1, borderBottomColor: C.line }}>
      <View style={{ height: 52, alignItems: 'center', justifyContent: 'center' }}>
        <Pressable onPress={onBack} hitSlop={12} style={{ position: 'absolute', left: 16, top: 14 }}>
          <Icon name="chevronLeft" color={dark ? C.white : C.ink} stroke={2} />
        </Pressable>
        <T size={17} w="b" color={dark ? C.white : C.ink}>
          {title}
        </T>
      </View>
    </View>
  );
}

/* ───────────── 사진 올리기 → 스캔 ───────────── */

const COPY: Record<Mode, { tab: string; head: string; sub: string; guide: string[]; add: string; cta: string }> = {
  buyer: {
    tab: '살 때',
    head: '보고 있는 매물 화면을 캡처해서 올려 주세요',
    sub: '사진 속 물건의 상태를 AI가 살펴보고 상·중·하 등급으로 알려줘요.',
    guide: [
      '당근 앱에서 보고 있는 매물을 엽니다',
      '물건 사진과, 가격·설명이 보이는 화면을 캡처합니다',
      '캡처한 사진을 여기에 올립니다 (최대 6장)',
    ],
    add: '캡처 올리기',
    cta: 'AI 안심 스캔',
  },
  seller: {
    tab: '팔 때',
    head: '당근에 올리기 전에, 내 물건 사진을 AI에게 먼저 보여 주세요',
    sub: 'AI가 상태 등급과 하자를 정리한 "점검 기록"을 만들어 줘요. 이 기록을 판매글에 붙이면 구매자가 믿고 볼 수 있어요.',
    guide: [
      '팔 물건을 밝은 곳에서 앞·뒤·옆·모서리까지 찍어서 여기에 올려요 (최대 6장)',
      '아래 버튼을 누르면 AI가 상태 등급, 찾은 하자, 적당한 가격을 알려 줘요',
      '함께 나오는 점검 기록 카드와 코드를 당근 판매글에 붙여요',
      '구매자가 그 글을 스캔하면 "판매자가 미리 점검한 매물"로 표시돼요',
    ],
    add: '사진 올리기',
    cta: '올리기 전 AI 점검',
  },
};

export function LiveScreen({ navigation }: P<'Live'>) {
  const insets = useSafeAreaInsets();
  const W = useAppWidth();
  const mode = 'seller' as Mode; // 사진을 올리는 방식은 판매자만 쓴다
  const [shots, setShots] = useState<Shot[]>(liveStore.mode === 'seller' ? liveStore.shots : []);
  const [price, setPrice] = useState(liveStore.note.price);
  const [desc, setDesc] = useState(liveStore.note.desc);
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const alive = useRef(true);
  const copy = COPY[mode];
  // 웹 체험판은 AI 서버가 꺼져 있을 수 있다. 들어올 때 한 번 확인해서, 꺼져 있으면 미리 알려 준다.
  const [online, setOnline] = useState<boolean | null>(Platform.OS === 'web' ? null : true);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    scanAvailable().then((ok) => {
      if (alive.current) setOnline(ok);
      if (!ok) track('live_offline');
    });
  }, []);

  useEffect(
    () => () => {
      alive.current = false;
      if (timer.current) clearInterval(timer.current);
    },
    [],
  );

  const keep = (next: Shot[]) => {
    liveStore.shots = next;
    setShots(next);
  };

  const pick = async () => {
    setError('');
    try {
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: MAX_SHOTS - shots.length,
        base64: true,
        quality: 0.7,
      });
      if (picked.canceled) return;
      const added = await Promise.all(picked.assets.map(toShot));
      keep([...shots, ...added].slice(0, MAX_SHOTS));
    } catch (e) {
      setError(e instanceof Error ? e.message : '사진을 읽지 못했어요.');
    }
  };

  const scan = async () => {
    setError('');
    setScanning(true);
    setProgress(0);
    liveStore.mode = mode;
    liveStore.note = { price, desc };
    // 응답이 올 때까지 92%까지만 천천히 채운다. 실제 진행률이 아니라 기다리는 동안의 표시다.
    timer.current = setInterval(() => setProgress((p) => (p < 92 ? p + 1 : p)), 450);
    track('live_scan_start', { photos: shots.length });
    try {
      const result = await requestScan(shots, mode, mode === 'seller' ? { price, desc } : { price: '', desc: '' });
      track('live_scan_done', { status: result.status });
      if (!alive.current) return;
      liveStore.result = result;
      setProgress(100);
      navigation.navigate('LiveResult');
    } catch (e) {
      track('live_scan_fail');
      if (alive.current) setError(e instanceof Error ? e.message : '스캔하지 못했어요.');
    } finally {
      if (timer.current) clearInterval(timer.current);
      timer.current = null;
      if (alive.current) setScanning(false);
    }
  };

  if (scanning) {
    const S = W - 32;
    return (
      <View style={{ flex: 1, backgroundColor: C.dark }}>
        <TopBar title="안심 스캔" dark onBack={() => navigation.goBack()} />
        <View style={{ paddingHorizontal: 16, paddingTop: 8 }}>
          <View style={{ width: S, height: S, borderRadius: 18, overflow: 'hidden', backgroundColor: C.dark2 }}>
            <Image source={{ uri: shots[0].uri }} style={{ width: S, height: S }} resizeMode="cover" />
            <View style={{ position: 'absolute', left: 0, top: 0, width: S, height: S, backgroundColor: 'rgba(0,0,0,0.38)' }} />
            <ScanOverlay size={S} />
          </View>
          <View style={{ marginTop: 16, flexDirection: 'row', alignItems: 'center' }}>
            <T size={20} w="b" color={C.white} style={{ flex: 1 }}>
              {STAGES[stageOf(progress)]}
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
              사진 {shots.length}장을 두 번 따로 살펴보고 결과를 맞춰 봐요. 1분쯤 걸려요.
            </T>
          </View>
        </View>
      </View>
    );
  }

  const cell = Math.floor((W - 32 - 16) / 3);
  const field = {
    borderWidth: 1,
    borderColor: C.line2,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: C.ink,
  } as const;

  return (
    <View style={{ flex: 1, backgroundColor: C.white }}>
      <TopBar title="팔기 전 점검" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24, gap: 20 }} keyboardShouldPersistTaps="handled">
        <View style={{ gap: 6 }}>
          <T size={20} w="b">
            {copy.head}
          </T>
          <T size={14} color={C.sub}>
            {copy.sub}
          </T>
        </View>

        <View style={{ backgroundColor: C.bg2, borderRadius: 12, padding: 14, gap: 10 }}>
          {copy.guide.map((g, i) => (
            <View key={g} style={{ flexDirection: 'row', gap: 10 }}>
              <View
                style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' }}
              >
                <T size={12} w="b" color={C.white}>
                  {i + 1}
                </T>
              </View>
              <T size={14} style={{ flex: 1 }}>
                {g}
              </T>
            </View>
          ))}
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {shots.map((s, i) => (
            <View key={i} style={{ width: cell, height: cell, borderRadius: 10, overflow: 'hidden', backgroundColor: C.bg2 }}>
              <Image source={{ uri: s.uri }} style={{ width: cell, height: cell }} resizeMode="cover" />
              <View
                style={{ position: 'absolute', left: 6, top: 6, backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 999, paddingHorizontal: 7, paddingVertical: 2 }}
              >
                <T size={11} w="b" color={C.white}>
                  사진 {i + 1}
                </T>
              </View>
              <Pressable
                onPress={() => keep(shots.filter((_, j) => j !== i))}
                hitSlop={8}
                style={{
                  position: 'absolute',
                  right: 6,
                  top: 6,
                  width: 24,
                  height: 24,
                  borderRadius: 12,
                  backgroundColor: 'rgba(0,0,0,0.6)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <T size={13} w="b" color={C.white} lh={1.1}>
                  ×
                </T>
              </Pressable>
            </View>
          ))}
          {shots.length < MAX_SHOTS && (
            <Pressable
              onPress={pick}
              style={{
                width: cell,
                height: cell,
                borderRadius: 10,
                borderWidth: 1.5,
                borderColor: C.line2,
                borderStyle: 'dashed',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 4,
              }}
            >
              <Icon name="plus" size={22} color={C.sub} stroke={2.2} />
              <T size={12} w="m" color={C.sub}>
                {copy.add}
              </T>
            </Pressable>
          )}
        </View>

        {mode === 'seller' && (
          <View style={{ gap: 10 }}>
            <T size={13} w="b" color={C.sub}>
              판매글에 쓸 내용 (선택)
            </T>
            <TextInput
              value={price}
              onChangeText={setPrice}
              placeholder="받고 싶은 가격 (예: 89,000원)"
              placeholderTextColor={C.mute}
              maxLength={40}
              style={field}
            />
            <TextInput
              value={desc}
              onChangeText={setDesc}
              placeholder="설명 초안 (예: 작년에 사서 몇 번 안 썼어요)"
              placeholderTextColor={C.mute}
              maxLength={1500}
              multiline
              style={[field, { minHeight: 84, textAlignVertical: 'top' }]}
            />
          </View>
        )}

        {online === false && (
          <View style={{ backgroundColor: C.yellowSoft, borderRadius: 10, padding: 12, flexDirection: 'row', gap: 8 }}>
            <Icon name="alert" size={16} color={C.yellowText} stroke={2.2} />
            <T size={13} color={C.yellowText} style={{ flex: 1 }}>
              지금은 직접 스캔을 쓸 수 없어요. AI 서버가 꺼져 있어요. 첫 화면의 샘플 매물로 체험해 주세요.
            </T>
          </View>
        )}

        {error !== '' && (
          <View style={{ backgroundColor: C.redSoft, borderRadius: 10, padding: 12, flexDirection: 'row', gap: 8 }}>
            <Icon name="alert" size={16} color={C.red} stroke={2.2} />
            <T size={13} color={C.red} style={{ flex: 1 }}>
              {error}
            </T>
          </View>
        )}

        <T size={12} color={C.mute}>
          올린 사진은 이 서버에 저장하지 않아요. 분석을 위해 AI(Claude)에 전송돼요.
          {mode === 'buyer' ? ' 판매자 이름이나 얼굴이 보이면 가리고 올려 주세요.' : ''}
        </T>
      </ScrollView>

      <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: Math.max(insets.bottom, 12) + 4, borderTopWidth: 1, borderTopColor: C.line }}>
        <Pressable
          onPress={scan}
          disabled={shots.length === 0 || online === false}
          style={{
            height: 52,
            borderRadius: 12,
            backgroundColor: shots.length === 0 || online === false ? C.line2 : C.carrot,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
          }}
        >
          <Icon name="scan" size={18} color={C.white} stroke={2.4} />
          <T size={16} w="b" color={C.white}>
            {copy.cta}
          </T>
        </Pressable>
      </View>
    </View>
  );
}

