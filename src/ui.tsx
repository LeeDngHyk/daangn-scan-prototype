import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleProp, View, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { C, SIGNAL, Signal, T } from './theme';

/* ───────────── 아이콘 ───────────── */

const PATHS: Record<string, { d?: string[]; c?: [number, number, number][] }> = {
  chevronDown: { d: ['m6 9 6 6 6-6'] },
  chevronLeft: { d: ['m15 18-6-6 6-6'] },
  chevronRight: { d: ['m9 18 6-6-6-6'] },
  search: { d: ['m21 21-4.3-4.3'], c: [[11, 11, 8]] },
  bell: { d: ['M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9', 'M10.3 21a1.94 1.94 0 0 0 3.4 0'] },
  scan: {
    d: [
      'M3 7V5a2 2 0 0 1 2-2h2',
      'M17 3h2a2 2 0 0 1 2 2v2',
      'M21 17v2a2 2 0 0 1-2 2h-2',
      'M7 21H5a2 2 0 0 1-2-2v-2',
      'M7 12h10',
    ],
  },
  chat: { d: ['M7.9 20A9 9 0 1 0 4 16.1L2 22Z'] },
  heart: {
    d: [
      'M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z',
    ],
  },
  plus: { d: ['M5 12h14', 'M12 5v14'] },
  home: { d: ['m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z', 'M9 22V12h6v10'] },
  file: {
    d: [
      'M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z',
      'M14 2v4a2 2 0 0 0 2 2h4',
      'M16 13H8',
      'M16 17H8',
    ],
  },
  pin: { d: ['M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z'], c: [[12, 10, 3]] },
  user: { d: ['M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2'], c: [[12, 7, 4]] },
  share: { d: ['M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8', 'm16 6-4-4-4 4', 'M12 2v13'] },
  more: { c: [[12, 12, 1], [12, 5, 1], [12, 19, 1]] },
  loader: { d: ['M21 12a9 9 0 1 1-6.219-8.56'] },
  check: { d: ['M20 6 9 17l-5-5'] },
  eye: { d: ['M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z'], c: [[12, 12, 3]] },
  eyeOff: {
    d: [
      'M9.88 9.88a3 3 0 1 0 4.24 4.24',
      'M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68',
      'M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61',
      'M2 2l20 20',
    ],
  },
  alert: {
    d: ['m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z', 'M12 9v4', 'M12 17h.01'],
  },
  info: { d: ['M12 16v-4', 'M12 8h.01'], c: [[12, 12, 10]] },
};

export type IconName = keyof typeof PATHS;

/** stroke 는 화면 px 기준 굵기 (Figma 값 그대로) */
export function Icon({
  name,
  size = 24,
  color = C.ink,
  stroke = 1.8,
}: {
  name: string;
  size?: number;
  color?: string;
  stroke?: number;
}) {
  const p = PATHS[name];
  const sw = (stroke * 24) / size;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {p.d?.map((d, i) => (
        <Path key={i} d={d} stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
      ))}
      {p.c?.map(([cx, cy, r], i) => (
        <Circle key={`c${i}`} cx={cx} cy={cy} r={r} stroke={color} strokeWidth={sw} />
      ))}
    </Svg>
  );
}

/** 계속 도는 로딩 아이콘 */
export function Spinner({ size, color, stroke }: { size: number; color: string; stroke: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(v, { toValue: 1, duration: 900, easing: Easing.linear, useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [v]);
  const rotate = v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  return (
    <Animated.View style={{ width: size, height: size, transform: [{ rotate }] }}>
      <Icon name="loader" size={size} color={color} stroke={stroke} />
    </Animated.View>
  );
}

/* ───────────── 사진 자리 표시 ───────────── */

export function Placeholder({
  size,
  radius = 0,
  dark = false,
  style,
  children,
}: {
  size: number;
  radius?: number;
  dark?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}) {
  const line = dark ? C.dark3 : C.phLine;
  return (
    <View
      style={[
        { width: size, height: size, borderRadius: radius, backgroundColor: dark ? C.dark2 : C.ph, overflow: 'hidden' },
        style,
      ]}
    >
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Line x1={0} y1={0} x2={size} y2={size} stroke={line} strokeWidth={1} />
        <Line x1={size} y1={0} x2={0} y2={size} stroke={line} strokeWidth={1} />
      </Svg>
      {children}
    </View>
  );
}

/** 사진 가운데에 놓이는 설명 라벨 */
export function PhotoLabel({ text, dark = false, top }: { text: string; dark?: boolean; top: number }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top, alignItems: 'center' }}>
      <View
        style={{
          backgroundColor: dark ? 'rgba(0,0,0,0.45)' : 'rgba(0,0,0,0.85)',
          borderRadius: 4,
          paddingHorizontal: 8,
          paddingVertical: 2,
        }}
      >
        <T size={12} color={dark ? C.white : C.sub}>
          {text}
        </T>
      </View>
    </View>
  );
}

/* ───────────── 신호등 관련 부품 ───────────── */

export function SignalChip({ signal }: { signal: Signal }) {
  const s = SIGNAL[signal];
  return (
    <View
      style={{
        height: 28,
        borderRadius: 999,
        backgroundColor: s.soft,
        paddingHorizontal: 10,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
      }}
    >
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: s.color }} />
      <T size={12} w="b" color={s.text}>
        {s.label}
      </T>
    </View>
  );
}

export function AiScanButton({ onPress }: { onPress?: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      style={{
        height: 28,
        borderRadius: 999,
        backgroundColor: C.white,
        borderWidth: 1,
        borderColor: C.carrot,
        paddingHorizontal: 10,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
      }}
    >
      <Icon name="scan" size={14} color={C.carrot} stroke={2.4} />
      <T size={12} w="b" color={C.carrot}>
        AI 스캔
      </T>
    </Pressable>
  );
}

/** 등급 눈금: 하 · 중 · 상 가운데 해당 칸만 색을 채운다. (예전 신호등 자리) */
export function GradeScale({ signal, large = false }: { signal: Signal; large?: boolean }) {
  const order: Signal[] = ['red', 'yellow', 'green'];
  const w = large ? 78 : 24;
  const h = large ? 48 : 24;
  return (
    <View style={{ flexDirection: 'row', padding: large ? 4 : 2, gap: large ? 4 : 2, borderRadius: 999, backgroundColor: C.bg2 }}>
      {order.map((k) => {
        const on = k === signal;
        return (
          <View
            key={k}
            style={{
              width: w,
              height: h,
              borderRadius: 999,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: on ? SIGNAL[k].color : 'transparent',
            }}
          >
            <T size={large ? 18 : 11} w="b" color={on ? C.white : C.mute} lh={1.2}>
              {large ? SIGNAL[k].label : SIGNAL[k].short}
            </T>
          </View>
        );
      })}
    </View>
  );
}

export type Severity = '심함' | '보통' | '경미';
const SEV = {
  심함: { bg: C.redSoft, text: C.red, box: C.red },
  보통: { bg: C.yellowSoft, text: C.yellowText, box: C.yellow },
  경미: { bg: C.bg2, text: C.sub, box: C.mute },
} as const;
export const severityColor = (s: Severity) => SEV[s].box;

export function SeverityTag({ level }: { level: Severity }) {
  return (
    <View
      style={{ height: 22, borderRadius: 6, paddingHorizontal: 8, backgroundColor: SEV[level].bg, justifyContent: 'center' }}
    >
      <T size={12} w="b" color={SEV[level].text}>
        {level}
      </T>
    </View>
  );
}

/** 사진 위 하자 위치 상자 + 번호 꼬리표 */
export function DefectBox({
  num,
  label,
  color,
  left,
  top,
  width,
  height,
}: {
  num: number;
  label: string;
  color: string;
  left: number;
  top: number;
  width: number;
  height: number;
}) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left, top: top - 22 }}>
      <View
        style={{
          alignSelf: 'flex-start',
          height: 20,
          borderRadius: 4,
          backgroundColor: color,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 4,
          paddingLeft: 4,
          paddingRight: 6,
          marginBottom: 2,
        }}
      >
        <View
          style={{
            width: 14,
            height: 14,
            borderRadius: 7,
            backgroundColor: C.white,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <T size={10} w="m" color={color}>
            {num}
          </T>
        </View>
        <T size={12} w="b" color={C.white}>
          {label}
        </T>
      </View>
      <View
        style={{ width, height, borderRadius: 6, borderWidth: 1.5, borderColor: color, backgroundColor: 'rgba(0,0,0,0.16)' }}
      />
    </View>
  );
}

/* ───────────── 스캔선 · 격자 꼬리 ───────────── */

const TAIL = 150;
const o = (a: number) => `rgba(255,102,0,${a})`;

/** 사진 위를 위에서 아래로 훑는 주황 스캔선. size 는 사진 한 변 길이. */
export function ScanOverlay({ size }: { size: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(v, { toValue: 1, duration: 2600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [v]);
  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [0, size + 20] });

  const cols: number[] = [];
  for (let x = 10; x < size; x += 20) cols.push(x);
  const rows = [0, 1, 2, 3, 4, 5, 6];
  const dots = [0.15, 0.36, 0.59, 0.77, 0.9];
  const dotY = [-4, 6, -1, 8, -6];

  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', left: 0, top: 0, width: size, height: size, overflow: 'hidden' }}
    >
      <Animated.View
        style={{ position: 'absolute', left: 0, top: -TAIL, width: size, height: TAIL + 24, transform: [{ translateY }] }}
      >
        {cols.map((x) => (
          <LinearGradient
            key={x}
            colors={[o(0), o(0.55)]}
            style={{ position: 'absolute', left: x, top: 0, width: 1.5, height: TAIL }}
          />
        ))}
        {rows.map((i) => (
          <View
            key={i}
            style={{
              position: 'absolute',
              left: 0,
              top: TAIL - 18 - i * 20,
              width: size,
              height: 1.5,
              backgroundColor: o(0.48 - i * 0.07),
            }}
          />
        ))}
        <LinearGradient
          colors={[o(0), o(0.4), o(0)]}
          locations={[0, 0.68, 1]}
          style={{ position: 'absolute', left: 0, top: TAIL - 28, width: size, height: 44 }}
        />
        <LinearGradient
          colors={[C.carrot, C.white, C.carrot]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={{
            position: 'absolute',
            left: 0,
            top: TAIL,
            width: size,
            height: 3.5,
            shadowColor: C.carrot,
            shadowOpacity: 0.9,
            shadowRadius: 6,
            shadowOffset: { width: 0, height: 0 },
          }}
        />
        {dots.map((f, i) => (
          <View
            key={i}
            style={{
              position: 'absolute',
              left: size * f,
              top: TAIL - 1 + dotY[i],
              width: 6,
              height: 6,
              borderRadius: 3,
              backgroundColor: C.white,
              shadowColor: C.carrot,
              shadowOpacity: 0.9,
              shadowRadius: 3,
              shadowOffset: { width: 0, height: 0 },
            }}
          />
        ))}
      </Animated.View>
    </View>
  );
}
