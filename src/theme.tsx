import React from 'react';
import { Platform, Text, TextProps, TextStyle, useWindowDimensions } from 'react-native';

// Figma "뉴미광_당근마켓" 에서 읽은 색상 값
export const C = {
  ink: '#1a1c20',
  sub: '#555d6d',
  mute: '#868b94',
  line: '#eeeff1',
  line2: '#d1d3d8',
  bg2: '#f3f4f5',
  ph: '#e4e6ea',
  phLine: '#b8bcc4',
  carrot: '#ff6600',
  carrotSoft: '#fff2ea',
  red: '#e5372b',
  redSoft: '#fdeceb',
  yellow: '#f5a623',
  yellowText: '#d98200',
  yellowSoft: '#fff4de',
  green: '#0f9d63',
  greenSoft: '#e6f6ee',
  dark: '#0d0f13',
  dark2: '#1c1f25',
  dark3: '#2a2e35',
  white: '#ffffff',
};

export type Signal = 'red' | 'yellow' | 'green';

export const SIGNAL = {
  // 등급. 경고처럼 보이지 않게, 하급은 빨강 대신 차분한 흙색을 쓴다.
  red: { label: '하급', short: '하', color: '#9b6a4d', text: '#85553a', soft: '#f4ece6' },
  yellow: { label: '중급', short: '중', color: C.yellow, text: C.yellowText, soft: C.yellowSoft },
  green: { label: '상급', short: '상', color: C.green, text: C.green, soft: C.greenSoft },
} as const;

const WEIGHT: Record<'r' | 'm' | 'b', TextStyle['fontWeight']> = { r: '400', m: '500', b: '700' };

type TProps = TextProps & {
  size?: number;
  w?: 'r' | 'm' | 'b';
  color?: string;
  lh?: number;
  align?: TextStyle['textAlign'];
};

/** 디자인의 텍스트 규칙(줄높이 135%)을 그대로 쓰는 텍스트 */
export function T({ size = 15, w = 'r', color = C.ink, lh = 1.35, align, style, ...rest }: TProps) {
  return (
    <Text
      {...rest}
      style={[
        {
          fontSize: size,
          lineHeight: Math.round(size * lh),
          fontWeight: WEIGHT[w],
          color,
          textAlign: align,
          includeFontPadding: false,
        },
        style,
      ]}
    />
  );
}

/** 웹 미리보기에서는 휴대폰 폭으로 제한한다. 기기에서는 실제 화면 폭. */
export const MAX_W = 430;
export function useAppWidth() {
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' ? Math.min(width, MAX_W) : width;
}
