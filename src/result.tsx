// 스캔 결과 화면 (살 때·팔 때 함께 쓴다).
// 첫 화면에는 결론(이 가격이 적당한가), 상태 등급, 이유만 둔다. 나머지 근거는 "자세히 보기"에 접어 둔다.
import React, { useEffect, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, Share, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { C, SIGNAL, Signal, T } from './theme';
import { GradeScale, Icon, SeverityTag, severityColor } from './ui';
import { MetricKey, liveStore, scannedList } from './api';
import { TopBar } from './live';
import { demoParam } from './demo';
import { ProductArt } from './art';
import { SAMPLE_AIRPODS } from './sample';
import { track } from './track';
import type { RootStack } from './screens';

const CONDITION_ROWS: { key: MetricKey; name: string }[] = [
  { key: 'discoloration', name: '변색' },
  { key: 'damage', name: '외관 손상' },
  { key: 'contamination', name: '오염' },
  { key: 'usage', name: '사용 기간' },
];

// 항목 하나의 색도 등급과 같은 기준으로 정한다
const toneOf = (score: number): Signal => (score <= 59 ? 'red' : score <= 74 ? 'yellow' : 'green');
// 종합·묶음 점수는 50이 중간이라 숫자만 보면 낮아 보인다. 그래서 기본은 상·중·하로만 보여 준다. (60 이상 상, 40~59 중, 그 아래 하)
const totalTone = (score: number): Signal => (score >= 60 ? 'green' : score >= 40 ? 'yellow' : 'red');
const CHECK_TONE: Record<string, Signal> = { '사진과 맞음': 'green', '사진에 안 보임': 'yellow', '사진과 다름': 'red' };

/** 89000 → "8.9만 원" */
const money = (n: number) => (n >= 10000 ? `${Math.round(n / 1000) / 10}만 원` : `${n.toLocaleString('ko-KR')}원`);
const dateOf = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`;
};

const Divider = () => <View style={{ height: 8, backgroundColor: C.bg2 }} />;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ paddingVertical: 22, paddingHorizontal: 16, gap: 12 }}>
      <T size={17} w="b">
        {title}
      </T>
      {children}
    </View>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <View style={{ gap: 8 }}>
      {items.map((t) => (
        <View key={t} style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: C.ink, marginTop: 8 }} />
          <T size={14} style={{ flex: 1 }}>
            {t}
          </T>
        </View>
      ))}
    </View>
  );
}

function Tag({ text, tone }: { text: string; tone: Signal | null }) {
  return (
    <View style={{ backgroundColor: tone ? SIGNAL[tone].soft : C.bg2, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 }}>
      <T size={12} w="b" color={tone ? SIGNAL[tone].text : C.sub}>
        {text}
      </T>
    </View>
  );
}

export function LiveResultScreen({ navigation }: NativeStackScreenProps<RootStack, 'LiveResult'>) {
  const insets = useSafeAreaInsets();
  const [more, setMore] = useState(demoParam('more') !== null);
  const [showScore, setShowScore] = useState(demoParam('score') !== null); // 점수는 사용자가 보겠다고 할 때만 등급 옆에 함께 보여 준다
  const [copied, setCopied] = useState(false);
  const [, redraw] = useState(0);
  useEffect(() => {
    const first = liveStore.result;
    if (first) track('result_view', { mode: first.mode, sample: first === SAMPLE_AIRPODS ? 1 : 0 });
  }, []);
  const r = liveStore.result;
  const shots = liveStore.shots;

  if (!r) {
    return (
      <View style={{ flex: 1, backgroundColor: C.white }}>
        <TopBar title="안심 스캔 결과" onBack={() => navigation.goBack()} />
        <View style={{ padding: 24 }}>
          <T color={C.sub}>결과가 없어요. 다시 스캔해 주세요.</T>
        </View>
      </View>
    );
  }

  const seller = r.mode === 'seller';
  const sig = r.signal ? SIGNAL[r.signal] : null;
  const fair = r.price.fairHigh > 0 ? `${money(r.price.fairLow)}~${money(r.price.fairHigh)}` : '';
  const others = seller ? [] : scannedList;
  const unseen = r.groups.flatMap((g) => g.params.filter((p) => p.step === 0).map((p) => p.name));
  const recordText = r.record ? `[안심스캔 ${r.record.code}] AI 사진 점검 · 상태 ${sig ? sig.label : '보류'} · ${r.evidence}` : '';

  const copyRecord = async () => {
    try {
      const clip = (globalThis as any).navigator?.clipboard;
      if (Platform.OS === 'web' && clip) await clip.writeText(recordText);
      else await Share.share({ message: recordText });
      setCopied(true);
    } catch {
      // 복사·공유를 취소했거나 막힌 경우: 글을 길게 눌러 직접 복사할 수 있다
    }
  };

  // 결론 한 줄 아래에 붙는 설명
  const under = seller
    ? fair
      ? `에 올리면 적당해요.${r.price.verdict && r.price.asking ? ` 적어 주신 ${money(r.price.asking)}은 ${r.price.verdict}` : ''}`
      : '비교할 시세를 알 수 없는 물건이에요.'
    : fair
      ? `이 상태면 ${fair}이 적당해요.`
      : '비교할 시세를 알 수 없는 물건이에요.';

  return (
    <View style={{ flex: 1, backgroundColor: C.white }}>
      <TopBar title={seller ? '판매 전 점검 결과' : '안심 스캔 결과'} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ paddingBottom: 16 }}>
        {r.mock && (
          <View style={{ backgroundColor: C.yellowSoft, paddingVertical: 10, paddingHorizontal: 16 }}>
            <T size={13} w="b" color={C.yellowText}>
              모의 결과예요. 서버가 AI를 부르지 않는 모드로 켜져 있어요.
            </T>
          </View>
        )}

        {/* 무엇을 봤는지 */}
        <View style={{ paddingTop: 16, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          {shots[0] ? (
            <Image source={{ uri: shots[0].uri }} style={{ width: 48, height: 48, borderRadius: 8 }} resizeMode="cover" />
          ) : r === SAMPLE_AIRPODS ? (
            <ProductArt kind="airpods" size={48} radius={8} />
          ) : null}
          <View style={{ flex: 1, gap: 1 }}>
            <T size={15} w="b" numberOfLines={1}>
              {r.listing.title || r.product.name}
            </T>
            <T size={13} color={C.sub} numberOfLines={1}>
              {[r.listing.price, r.listing.title ? r.product.name : ''].filter(Boolean).join(' · ')}
            </T>
          </View>
        </View>

        {/* 결론 */}
        <View style={{ paddingTop: 22, paddingHorizontal: 16, paddingBottom: 22, gap: 14 }}>
          {r.status === 'need_more' ? (
            <View style={{ gap: 6 }}>
              <T size={26} w="b">
                판단 보류
              </T>
              <T size={15} color={C.sub}>
                {r.held.length > 0 ? `${r.held.join(', ')} 때문에 판단하기 어려워요.` : '이 사진만으로는 상태를 확인하기 어려워요.'}
              </T>
            </View>
          ) : (
            <View style={{ gap: 4 }}>
              <T size={13} w="b" color={C.sub}>
                {seller ? (fair ? '이 상태면' : '가격') : '이 가격은'}
              </T>
              <T size={30} w="b" lh={1.2}>
                {seller ? fair || '판단하지 못했어요' : r.price.verdict ?? '판단하지 못했어요'}
              </T>
              <T size={15} color={C.sub}>
                {under}
              </T>
              {(r.price.newPrice ?? 0) > 0 && (
                <T size={13} color={C.sub}>
                  새 제품은 약 {money(r.price.newPrice ?? 0)}이에요
                </T>
              )}
              {r.price.fairHigh > 0 && (
                <T size={12} color={C.mute}>
                  {r.price.line}
                  {r.price.basis === 'AI가 아는 시세' ? ' · AI가 아는 시세 기준(추정)' : ''}
                </T>
              )}
            </View>
          )}

          {r.signal && sig && (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1, backgroundColor: C.bg2, borderRadius: 12, padding: 12, gap: 8 }}>
                <T size={12} color={C.sub}>
                  상태
                </T>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <GradeScale signal={r.signal} />
                  <T size={17} w="b" color={sig.text}>
                    {sig.label}
                    {showScore && r.conditionScore !== null ? (
                      <T size={13} color={C.mute}>
                        {'  '}
                        {r.conditionScore}점
                      </T>
                    ) : null}
                  </T>
                </View>
              </View>
              {r.total !== null && (
                <View style={{ flex: 1, backgroundColor: C.bg2, borderRadius: 12, padding: 12, gap: 8 }}>
                  <T size={12} color={C.sub}>
                    {seller ? '판매글 준비' : '종합'}
                  </T>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <GradeScale signal={totalTone(r.total)} />
                    <T size={17} w="b" color={SIGNAL[totalTone(r.total)].text}>
                      {SIGNAL[totalTone(r.total)].label}
                      {showScore ? (
                        <T size={13} color={C.mute}>
                          {'  '}
                          {r.total}점
                        </T>
                      ) : null}
                    </T>
                  </View>
                </View>
              )}
            </View>
          )}

          {r.signal && (
            <Pressable
              onPress={() => {
                if (!showScore) track('score_show');
                setShowScore((v) => !v);
              }}
              hitSlop={8}
              style={{ alignSelf: 'flex-start' }}
            >
              <T size={13} w="b" color={C.sub} style={{ textDecorationLine: 'underline' }}>
                {showScore ? '점수 숨기기' : '점수 보기'}
              </T>
            </Pressable>
          )}
          {showScore && r.signal && (
            <T size={12} color={C.mute}>
              상태는 0~100점(75 이상 상급, 60~74 중급). 종합은 50점이 보통이에요(60 이상 상급, 40~59 중급).
            </T>
          )}

          {/* 이유 */}
          {r.reasons.length > 0 && (
            <View style={{ gap: 10 }}>
              {r.reasons.map((x) => (
                <View key={x.key} style={{ flexDirection: 'row', gap: 10 }}>
                  <View
                    style={{
                      width: 20,
                      height: 20,
                      borderRadius: 10,
                      marginTop: 1,
                      backgroundColor: x.good ? SIGNAL.green.soft : SIGNAL.red.soft,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <T size={13} w="b" color={x.good ? SIGNAL.green.text : SIGNAL.red.text} lh={1.1}>
                      {x.good ? '+' : '−'}
                    </T>
                  </View>
                  <View style={{ flex: 1 }}>
                    <T size={14} w="b">
                      {x.name}
                    </T>
                    <T size={13} color={C.sub}>
                      {x.reason || x.label}
                    </T>
                  </View>
                </View>
              ))}
            </View>
          )}

          {!r.agreement.consistent && r.agreement.runs > 1 && (
            <T size={12} color={C.mute}>
              두 번 살펴본 결과가 서로 달랐어요. 참고만 해 주세요.
            </T>
          )}
        </View>

        {r.status === 'need_more' && r.missing.length > 0 && (
          <View style={{ marginHorizontal: 16, marginBottom: 20, backgroundColor: C.bg2, borderRadius: 12, padding: 14, gap: 10 }}>
            <T size={14} w="b">
              이 사진이 있으면 판단할 수 있어요
            </T>
            <Bullets items={r.missing} />
          </View>
        )}

        {/* 구매자: 판매자가 미리 점검한 매물 */}
        {!seller && r.sellerRecord && (
          <View style={{ marginHorizontal: 16, marginBottom: 20, borderWidth: 1.5, borderColor: C.ink, borderRadius: 12, padding: 14, gap: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Icon name="check" size={15} stroke={2.6} />
              <T size={14} w="b">
                판매자가 올리기 전에 점검한 매물이에요
              </T>
            </View>
            <T size={13} color={C.sub}>
              {r.sellerRecord.diff === null
                ? '지금은 상태를 판단하지 못해 비교할 수 없어요.'
                : Math.abs(r.sellerRecord.diff) <= 10
                  ? '판매자 점검 결과와 지금 스캔 결과가 비슷해요.'
                  : r.sellerRecord.diff < 0
                    ? '판매자 점검 때보다 상태가 낮게 나왔어요. 올린 사진이 다를 수 있어요.'
                    : '판매자 점검 때보다 상태가 좋게 나왔어요.'}
            </T>
            <T size={12} color={C.mute}>
              안심스캔 {r.sellerRecord.code} · {dateOf(r.sellerRecord.at)} · 그때 하자 {r.sellerRecord.defects}건
            </T>
          </View>
        )}

        <Divider />

        {/* 판매자: 판매글에 올릴 점검 기록 */}
        {seller && r.record && r.signal && sig && (
          <>
            <Section title="판매글에 올릴 점검 기록">
              <View style={{ borderWidth: 1.5, borderColor: C.ink, borderRadius: 14, padding: 16, gap: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Icon name="scan" size={15} color={C.carrot} stroke={2.4} />
                  <T size={12} w="b" color={C.sub} style={{ flex: 1 }}>
                    당근 안심 스캐너 · 사진 점검 기록
                  </T>
                  <T size={12} color={C.mute}>
                    {dateOf(r.record.at)}
                  </T>
                </View>
                <T size={24} w="b" selectable>
                  안심스캔 {r.record.code}
                </T>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <GradeScale signal={r.signal} />
                  <T size={16} w="b" color={sig.text}>
                    상태 {sig.label}
                  </T>
                </View>
                <View style={{ gap: 4 }}>
                  <T size={13} w="b">
                    찾은 하자 {r.defects.length}건
                  </T>
                  {r.defects.map((d) => (
                    <T key={d.num} size={13} color={C.sub}>
                      · {d.name}({d.level}) {d.desc}
                    </T>
                  ))}
                </View>
                {r.missing.length > 0 && (
                  <View style={{ gap: 4 }}>
                    <T size={13} w="b">
                      확인하지 못한 곳
                    </T>
                    <T size={13} color={C.sub}>
                      {r.missing.join(' · ')}
                    </T>
                  </View>
                )}
                <T size={11} color={C.mute}>
                  올린 사진만 본 AI 추정이에요. 물건을 보증하지 않아요. 구매자가 이 매물을 스캔하면 이 기록과 비교돼요.
                </T>
              </View>
              <View style={{ gap: 6 }}>
                <T size={14} w="b">
                  이제 당근에 이렇게 올리세요
                </T>
                {[
                  '위 카드를 캡처해서 판매글의 마지막 사진으로 올려요.',
                  '아래 문구를 복사해서 판매글 본문 맨 아래에 붙여요.',
                  `구매자가 이 앱으로 그 글을 열면 "판매자가 미리 점검한 매물"이라고 뜨고, 본문의 코드(${r.record.code})로 이 기록을 찾아 비교해 줘요.`,
                ].map((line, i) => (
                  <View key={line} style={{ flexDirection: 'row', gap: 8 }}>
                    <T size={13} w="b" color={C.sub}>
                      {i + 1}
                    </T>
                    <T size={13} color={C.sub} style={{ flex: 1 }}>
                      {line}
                    </T>
                  </View>
                ))}
              </View>
              <View style={{ backgroundColor: C.bg2, borderRadius: 10, padding: 12 }}>
                <T size={13} selectable>
                  {recordText}
                </T>
              </View>
              <Pressable
                onPress={copyRecord}
                style={{ height: 44, borderRadius: 10, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' }}
              >
                <T size={14} w="b" color={C.white}>
                  {copied ? '복사했어요' : '문구 복사하기'}
                </T>
              </Pressable>
            </Section>
            <Divider />
          </>
        )}

        {/* 하자 */}
        <View style={{ paddingTop: 22, paddingHorizontal: 16, paddingBottom: 8, gap: 12 }}>
          <T size={17} w="b">
            찾은 하자 <T size={17} w="b" color={r.defects.length ? C.red : C.green}>{r.defects.length}건</T>
          </T>
          {r.defects.length === 0 ? (
            <T size={14} color={C.sub} style={{ paddingBottom: 14 }}>
              사진에서는 하자를 찾지 못했어요.
            </T>
          ) : (
            <View>
              {r.defects.map((d, i) => (
                <View
                  key={d.num}
                  style={{
                    paddingVertical: 11,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    borderBottomWidth: i < r.defects.length - 1 ? 1 : 0,
                    borderBottomColor: C.line,
                  }}
                >
                  <View
                    style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: severityColor(d.level), alignItems: 'center', justifyContent: 'center' }}
                  >
                    <T size={12} w="b" color={C.white}>
                      {d.num}
                    </T>
                  </View>
                  <View style={{ flex: 1, gap: 1 }}>
                    <T size={15} w="b">
                      {d.name}
                      {d.certainty === '추정' ? (
                        <T size={12} color={C.mute}>
                          {'  '}조명 탓일 수도 있어요
                        </T>
                      ) : null}
                    </T>
                    <T size={13} color={C.sub}>
                      {d.desc} · 사진 {d.photo}
                    </T>
                  </View>
                  <SeverityTag level={d.level} />
                </View>
              ))}
            </View>
          )}
        </View>

        {/* 같은 화면에 보이던 같은 모델 매물과 가격 비교 */}
        {r.similar.length > 0 && (
          <>
            <Divider />
            <Section title="같은 모델, 다른 매물">
              <View>
                {r.similar.map((s, i) => (
                  <View
                    key={`${s.title}${i}`}
                    style={{
                      paddingVertical: 10,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 8,
                      borderBottomWidth: i < r.similar.length - 1 ? 1 : 0,
                      borderBottomColor: C.line,
                    }}
                  >
                    <View style={{ flex: 1, gap: 2 }}>
                      <T size={14} numberOfLines={1}>
                        {s.title}
                      </T>
                      <T size={12} color={C.mute}>
                        {s.status}
                      </T>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 2 }}>
                      <T size={14} w="b">
                        {s.price}
                      </T>
                      {s.diff !== null && (
                        <T size={12} color={C.sub}>
                          {s.diff === 0 ? '같은 가격' : `${money(Math.abs(s.diff))} ${s.diff < 0 ? '쌈' : '비쌈'}`}
                        </T>
                      )}
                    </View>
                  </View>
                ))}
              </View>
              <T size={12} color={C.mute}>
                제목과 가격만 비교했어요. 이 매물들의 상태는 열어서 스캔해야 알 수 있어요.
              </T>
            </Section>
          </>
        )}

        {/* 내가 스캔한 매물끼리 비교 */}
        {others.length > 1 && (
          <>
            <Divider />
            <Section title={`내가 스캔한 매물 ${others.length}개`}>
              <View>
                {others.map((o) => {
                  const here = o.result === r;
                  const g = o.result.signal ? SIGNAL[o.result.signal] : null;
                  return (
                    <Pressable
                      key={o.url}
                      onPress={() => {
                        liveStore.shots = o.shots;
                        liveStore.note = o.note;
                        liveStore.result = o.result;
                        setMore(false);
                        redraw((n) => n + 1);
                      }}
                      style={{
                        paddingVertical: 10,
                        paddingHorizontal: 8,
                        borderRadius: 10,
                        backgroundColor: here ? C.bg2 : C.white,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 10,
                      }}
                    >
                      <Image source={{ uri: o.thumb }} style={{ width: 44, height: 44, borderRadius: 6, backgroundColor: C.line }} resizeMode="cover" />
                      <View style={{ flex: 1, gap: 2 }}>
                        <T size={14} w={here ? 'b' : 'm'} numberOfLines={1}>
                          {o.result.listing.title || o.result.product.name}
                        </T>
                        <T size={12} color={C.sub}>
                          {[o.result.listing.price, o.result.price.verdict ? `가격 ${o.result.price.verdict}` : ''].filter(Boolean).join(' · ')}
                        </T>
                      </View>
                      <View style={{ alignItems: 'flex-end', gap: 2 }}>
                        <Tag text={g ? g.label : '보류'} tone={o.result.signal} />
                        {o.result.total !== null && (
                          <T size={12} color={C.sub}>
                            종합 {SIGNAL[totalTone(o.result.total)].label}
                            {showScore ? ` ${o.result.total}점` : ''}
                          </T>
                        )}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </Section>
          </>
        )}

        {/* 다음에 할 일 */}
        {r.tips.length > 0 && (
          <>
            <Divider />
            <Section title={seller ? '판매글에 적어 두면 좋은 점' : '만나기 전에 물어보세요'}>
              <Bullets items={r.tips} />
            </Section>
          </>
        )}

        <Divider />

        {/* 접어 둔 근거 */}
        <Pressable
          onPress={() => {
            if (!more) track('detail_open');
            setMore((v) => !v);
          }}
          style={{ height: 52, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center' }}
        >
          <T size={15} w="b" style={{ flex: 1 }}>
            {more ? '근거 접기' : '판단 근거 자세히 보기'}
          </T>
          <T size={13} color={C.mute}>
            항목 {r.judged}개 확인
          </T>
        </Pressable>

        {more && (
          <View style={{ paddingHorizontal: 16, paddingBottom: 20, gap: 22 }}>
            {r.groups.map((g) => {
              const seen = g.params.filter((p) => p.step > 0);
              if (seen.length === 0) return null;
              return (
                <View key={g.name} style={{ gap: 8 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <T size={14} w="b" style={{ flex: 1 }}>
                      {g.name}
                    </T>
                    {g.score !== null && (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        {showScore && (
                          <T size={12} color={C.mute}>
                            {g.score}점
                          </T>
                        )}
                        <Tag text={SIGNAL[totalTone(g.score)].label} tone={totalTone(g.score)} />
                      </View>
                    )}
                  </View>
                  {seen.map((p) => (
                    <View key={p.key} style={{ flexDirection: 'row', gap: 10 }}>
                      <View
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: 3,
                          marginTop: 7,
                          backgroundColor: p.value > 0 ? SIGNAL.green.color : p.value < 0 ? SIGNAL.red.color : C.line2,
                        }}
                      />
                      <View style={{ flex: 1 }}>
                        <T size={13}>
                          <T size={13} w="b">
                            {p.name}
                          </T>
                          {'  '}
                          {p.label}
                        </T>
                        {p.reason !== '' && (
                          <T size={12} color={C.mute}>
                            {p.reason}
                          </T>
                        )}
                      </View>
                    </View>
                  ))}
                </View>
              );
            })}

            {r.claims.length > 0 && (
              <View style={{ gap: 8 }}>
                <T size={14} w="b">
                  {seller ? '내 글과 사진' : '판매자 글과 사진'}
                </T>
                {r.claims.map((c) => (
                  <View key={c.claim} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <T size={13} style={{ flex: 1 }}>
                      "{c.claim}"
                    </T>
                    <Tag text={c.check} tone={CHECK_TONE[c.check] ?? null} />
                  </View>
                ))}
              </View>
            )}

            <View style={{ gap: 8 }}>
              <T size={14} w="b">
                상태 항목
              </T>
              {CONDITION_ROWS.map((row) => {
                const m = r.metrics[row.key];
                const tone = m.score === null ? null : SIGNAL[toneOf(m.score)];
                return (
                  <View key={row.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <T size={13} style={{ width: 64 }}>
                      {row.name}
                    </T>
                    {m.score === null || !tone ? (
                      <T size={12} color={C.mute} style={{ flex: 1 }}>
                        사진으로 확인 불가
                      </T>
                    ) : (
                      <>
                        <T size={12} color={C.mute} numberOfLines={1} style={{ flex: 1 }}>
                          {m.desc}
                        </T>
                        {showScore && (
                          <T size={12} color={C.mute}>
                            {m.score}점
                          </T>
                        )}
                        <Tag text={tone.label} tone={toneOf(m.score)} />
                      </>
                    )}
                  </View>
                );
              })}
            </View>

            {r.missing.length > 0 && r.status === 'graded' && (
              <T size={12} color={C.mute}>
                사진에 없던 곳: {r.missing.join(' · ')}
              </T>
            )}
            {unseen.length > 0 && (
              <T size={12} color={C.mute}>
                화면에 정보가 없어 판단하지 않은 항목: {unseen.join(' · ')}
              </T>
            )}
            <T size={12} color={C.mute}>
              사진과 화면의 글만 본 AI 추정이에요. 작동 여부는 알 수 없어요.
            </T>
          </View>
        )}
      </ScrollView>

      <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: Math.max(insets.bottom, 12) + 4, borderTopWidth: 1, borderTopColor: C.line }}>
        <Pressable
          onPress={() => {
            if (seller) {
              liveStore.shots = [];
              liveStore.note = { price: '', desc: '' };
              liveStore.result = null;
              navigation.popTo('Home');
            } else navigation.goBack();
          }}
          style={{ height: 52, borderRadius: 12, backgroundColor: C.carrot, alignItems: 'center', justifyContent: 'center' }}
        >
          <T size={16} w="b" color={C.white}>
            {seller ? '다른 물건 점검하기' : '다른 매물 보러 가기'}
          </T>
        </Pressable>
      </View>
    </View>
  );
}
