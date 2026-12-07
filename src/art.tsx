import React, { createContext, useContext, useId } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

/** 매물 사진 대신 쓰는 그림. 모두 100x100 좌표로 그리고 칸에 꽉 차게 자른다. */
export type ArtKind =
  | 'airpods' // 하자가 있는 에어팟 케이스 (사진 1)
  | 'airpodsBottom' // 같은 케이스의 아래쪽 확대 (사진 2)
  | 'airpodsLid' // 같은 케이스의 뚜껑 확대 (사진 3)
  | 'sneakers'
  | 'camera'
  | 'table'
  | 'watch'
  | 'charger'
  | 'folio'
  | 'keyboard'
  | 'airpodsBox'
  | 'bud'
  | 'airpods3'
  | 'airpodsOpen'
  | 'galaxyBuds'
  | 'airpodsMax';

/** 사진 1 위의 하자 위치. 사진 한 변을 100으로 본 [왼쪽, 위, 폭, 높이]. */
export const AIRPODS_DEFECTS = {
  discolor: [37, 57, 34, 24],
  scratch: [46, 26, 25, 14],
  grime: [27, 40, 31, 8],
} as const;

/**
 * 그림마다 다른 꼬리표. 같은 그라디언트 id가 화면에 여러 번 있으면, 웹에서는 가려진 화면의 것을
 * 가리켜 색이 빠진다. 그래서 그림 하나마다 id를 따로 만든다.
 */
const Uid = createContext('');

function Bg({ id: base, from, to }: { id: string; from: string; to: string }) {
  const id = base + useContext(Uid);
  return (
    <>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={from} />
          <Stop offset="1" stopColor={to} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={100} height={100} fill={`url(#${id})`} />
    </>
  );
}

function Shadow({ cx = 50, cy = 84, rx = 28, ry = 5, o = 0.22 }: { cx?: number; cy?: number; rx?: number; ry?: number; o?: number }) {
  return <Ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="#000" opacity={o} />;
}

/** 나무 책상 바닥 */
function Wood() {
  return (
    <>
      <Bg id="wood" from="#cfae84" to="#b38d62" />
      {[18, 41, 63, 86].map((y) => (
        <Line key={y} x1={0} y1={y} x2={100} y2={y + 1.5} stroke="#9c7850" strokeWidth={0.5} opacity={0.55} />
      ))}
    </>
  );
}

/** 하자가 있는 에어팟 프로 케이스 */
function AirpodsDefective() {
  const u = useContext(Uid);
  return (
    <>
      <Wood />
      <Defs>
        <LinearGradient id={`caseBody${u}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#fdfdfb" />
          <Stop offset="1" stopColor="#e6e4de" />
        </LinearGradient>
        <LinearGradient id={`yellowing${u}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#d9ad3a" stopOpacity={0} />
          <Stop offset="0.55" stopColor="#d9ad3a" stopOpacity={0.55} />
          <Stop offset="1" stopColor="#c08f24" stopOpacity={0.85} />
        </LinearGradient>
        <RadialGradient id={`yellowSpot${u}`} cx="0.5" cy="0.5" r="0.5">
          <Stop offset="0" stopColor="#c58a1e" stopOpacity={0.6} />
          <Stop offset="1" stopColor="#c58a1e" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Shadow cy={82} rx={25} />
      <Rect x={28} y={24} width={44} height={56} rx={13} fill={`url(#caseBody${u})`} stroke="#cfccc4" strokeWidth={0.6} />
      {/* 변색 — 아래쪽이 누렇게 */}
      <Path d="M28 56 H72 V67 a13 13 0 0 1 -13 13 H41 a13 13 0 0 1 -13 -13 Z" fill={`url(#yellowing${u})`} />
      <Ellipse cx={56} cy={70} rx={13} ry={8} fill={`url(#yellowSpot${u})`} />
      {/* 뚜껑 이음새와 낀 때 */}
      <Line x1={28} y1={44} x2={72} y2={44} stroke="#b4b1a9" strokeWidth={0.9} />
      <Path d="M29 44 H38 M39.5 44.2 H47 M48 43.9 H56" stroke="#4e3f2a" strokeWidth={1.7} strokeLinecap="round" opacity={0.75} />
      <Path d="M31 45.6 H36 M42 45.8 H45 M50 45.5 H54" stroke="#6b583c" strokeWidth={0.8} strokeLinecap="round" opacity={0.6} />
      {/* 뚜껑 긁힘 2곳 */}
      <Path d="M49 31 L65 36" stroke="#8a877f" strokeWidth={0.8} strokeLinecap="round" />
      <Path d="M49.3 31.8 L65.2 36.8" stroke="#ffffff" strokeWidth={0.4} strokeLinecap="round" opacity={0.9} />
      <Path d="M53 37 L68 32.5" stroke="#97948c" strokeWidth={0.6} strokeLinecap="round" />
      <Path d="M57 29.5 L61 30.6" stroke="#a5a29a" strokeWidth={0.4} strokeLinecap="round" />
      {/* 표시등 · 반사광 */}
      <Circle cx={50} cy={51} r={1} fill="#a9aaa6" />
      <Rect x={31.5} y={27.5} width={5} height={13} rx={2.5} fill="#fff" opacity={0.7} />
    </>
  );
}

function CleanCase({ x = 28, y = 24, w = 44, h = 56, rx = 13, seam = 0.36 }: { x?: number; y?: number; w?: number; h?: number; rx?: number; seam?: number }) {
  return (
    <>
      <Rect x={x} y={y} width={w} height={h} rx={rx} fill="#fbfbfa" stroke="#d6d4ce" strokeWidth={0.6} />
      <Line x1={x} y1={y + h * seam} x2={x + w} y2={y + h * seam} stroke="#c4c2bc" strokeWidth={0.7} />
      <Circle cx={x + w / 2} cy={y + h * seam + 6} r={0.9} fill="#b5b6b2" />
      <Rect x={x + 3.5} y={y + 3.5} width={w * 0.1} height={h * 0.22} rx={2} fill="#fff" opacity={0.8} />
    </>
  );
}

function Sneakers() {
  return (
    <>
      <Bg id="floorGray" from="#dcdcd8" to="#c4c3be" />
      <Shadow cy={74} rx={38} ry={4} />
      <Path d="M14 63 H88 V66 Q88 72 82 72 H20 Q14 72 14 66 Z" fill="#efece5" stroke="#cbc6bb" strokeWidth={0.6} />
      <Path
        d="M16 63 V47 Q18 39 28 39 H40 Q47 51 62 54.5 Q80 57 86 60 Q88 61 88 63 Z"
        fill="#fbfbfa"
        stroke="#cfccc5"
        strokeWidth={0.7}
      />
      <Path d="M66 55.5 Q72 60 86 61" stroke="#d8d5ce" strokeWidth={0.7} fill="none" />
      <Path d="M16 52 Q24 54 26 63" stroke="#d8d5ce" strokeWidth={0.7} fill="none" />
      <Rect x={15} y={41} width={4} height={8} rx={1.5} fill="#d9d6cf" />
      {[0, 1, 2, 3].map((i) => (
        <Line key={i} x1={41 + i * 5} y1={43 + i * 3} x2={47 + i * 5} y2={41.5 + i * 3.2} stroke="#bdb9b0" strokeWidth={1} strokeLinecap="round" />
      ))}
      <Path d="M30 46 Q36 49 38 58" stroke="#e2dfd8" strokeWidth={0.7} fill="none" />
    </>
  );
}

function Camera() {
  return (
    <>
      <Bg id="cloth" from="#8b9484" to="#6e7868" />
      <Shadow cy={76} rx={34} />
      <Path d="M40 33 L44 25 H56 L60 33 Z" fill="#c9cbcf" stroke="#9fa1a6" strokeWidth={0.5} />
      <Rect x={18} y={32} width={64} height={11} rx={3} fill="#cfd1d5" stroke="#a4a6ab" strokeWidth={0.5} />
      <Rect x={18} y={41} width={64} height={33} rx={4} fill="#26262a" />
      <Rect x={18} y={70} width={64} height={4} rx={2} fill="#c3c5c9" />
      <Circle cx={27} cy={31} r={3.2} fill="#b5b7bb" stroke="#8e9095" strokeWidth={0.5} />
      <Rect x={66} y={28} width={10} height={4.5} rx={1} fill="#b9bbbf" stroke="#8e9095" strokeWidth={0.5} />
      <Rect x={45} y={27} width={10} height={4} rx={0.8} fill="#1d2630" />
      <Circle cx={50} cy={57} r={16} fill="#18181a" stroke="#55565a" strokeWidth={1} />
      <Circle cx={50} cy={57} r={11.5} fill="#2b323d" />
      <Circle cx={50} cy={57} r={6.5} fill="#0b131d" />
      <Circle cx={46.5} cy={53.5} r={2.2} fill="#fff" opacity={0.35} />
    </>
  );
}

function Table() {
  return (
    <>
      <Rect x={0} y={0} width={100} height={100} fill="#ece5d9" />
      <Rect x={0} y={70} width={100} height={30} fill="#c9b89f" />
      <Line x1={0} y1={70} x2={100} y2={70} stroke="#b4a48b" strokeWidth={0.6} />
      <Shadow cy={86} rx={28} ry={3.5} o={0.18} />
      <Rect x={31} y={58} width={4} height={27} fill="#a06c3a" />
      <Rect x={65} y={58} width={4} height={27} fill="#a06c3a" />
      <Rect x={28} y={38} width={44} height={21} fill="#c6935d" stroke="#a87542" strokeWidth={0.6} />
      <Rect x={31} y={41.5} width={38} height={14} rx={1} fill="#cf9d68" stroke="#a87542" strokeWidth={0.5} />
      <Circle cx={50} cy={48.5} r={1.6} fill="#8a5a2c" />
      <Rect x={25} y={33} width={50} height={5} rx={1} fill="#b7814b" />
      <Path d="M30 34.5 H70" stroke="#d2a373" strokeWidth={0.5} opacity={0.8} />
    </>
  );
}

function Watch() {
  return (
    <>
      <Bg id="sheet" from="#dfe4ea" to="#c7ced7" />
      <Shadow cx={53} cy={52} rx={22} ry={30} o={0.12} />
      <Rect x={40} y={6} width={20} height={88} rx={8} fill="#232836" />
      <Rect x={33} y={31} width={34} height={39} rx={9} fill="#2c3140" stroke="#151821" strokeWidth={0.6} />
      <Rect x={36} y={34} width={28} height={33} rx={7} fill="#090b10" />
      <Rect x={67} y={43} width={3} height={8} rx={1.5} fill="#3b4152" />
      <Circle cx={50} cy={50.5} r={9} stroke="#f0325a" strokeWidth={2.2} fill="none" />
      <Circle cx={50} cy={50.5} r={6} stroke="#9be22d" strokeWidth={2.2} fill="none" />
      <Circle cx={50} cy={50.5} r={3} stroke="#2fd3e6" strokeWidth={2.2} fill="none" />
    </>
  );
}

function Charger() {
  return (
    <>
      <Bg id="deskLight" from="#e8e0d2" to="#d3c8b5" />
      <Path d="M50 68 Q50 88 72 88 T104 94" stroke="#f1f1ee" strokeWidth={3.2} fill="none" strokeLinecap="round" />
      <Shadow cx={52} cy={50} rx={24} ry={24} o={0.12} />
      <Circle cx={50} cy={46} r={23} fill="#f6f6f3" stroke="#c9c8c3" strokeWidth={1.2} />
      <Circle cx={50} cy={46} r={18} fill="#fcfcfa" stroke="#e1e0db" strokeWidth={0.6} />
      <Path d="M36 38 Q42 30 52 30" stroke="#fff" strokeWidth={1.4} fill="none" strokeLinecap="round" />
    </>
  );
}

function Folio() {
  return (
    <>
      <Bg id="deskWarm" from="#e4d9c8" to="#cdbfa8" />
      <Shadow cx={53} cy={87} rx={26} ry={3} />
      <Rect x={29} y={15} width={48} height={68} rx={4} fill="#dfe0e4" stroke="#b9bbc0" strokeWidth={0.5} />
      <Rect x={25} y={17} width={48} height={68} rx={4} fill="#3e5b82" />
      <Line x1={41} y1={17} x2={41} y2={85} stroke="#324b6d" strokeWidth={0.8} />
      <Line x1={57} y1={17} x2={57} y2={85} stroke="#324b6d" strokeWidth={0.8} />
      <Rect x={27} y={19} width={12} height={64} rx={2} fill="#fff" opacity={0.06} />
    </>
  );
}

function Keyboard() {
  const keys: React.ReactNode[] = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 12; c++) {
      keys.push(<Rect key={`${r}-${c}`} x={13.5 + c * 6.2} y={38 + r * 6.2} width={5} height={5} rx={1} fill="#565b66" />);
    }
  }
  return (
    <>
      <Bg id="deskDark" from="#8a6c4e" to="#6f553b" />
      <Shadow cy={72} rx={42} ry={4} />
      <Rect x={10} y={34} width={80} height={36} rx={4} fill="#34373e" stroke="#22242a" strokeWidth={0.6} />
      {keys}
      <Rect x={32} y={62.8} width={36} height={5} rx={1} fill="#565b66" />
      <Rect x={13.5} y={62.8} width={17} height={5} rx={1} fill="#565b66" />
      <Rect x={69.5} y={62.8} width={17} height={5} rx={1} fill="#565b66" />
    </>
  );
}

function AirpodsBox() {
  return (
    <>
      <Bg id="sheet2" from="#e9e6e1" to="#d2cec7" />
      <Shadow cy={84} rx={27} />
      <Rect x={27} y={18} width={46} height={64} rx={3} fill="#fefefe" stroke="#d2d0cb" strokeWidth={0.6} />
      <CleanCase x={38} y={34} w={24} h={30} rx={7} />
      <Rect x={41} y={70} width={18} height={1.6} rx={0.8} fill="#b9b8b4" />
      <Rect x={44} y={73.5} width={12} height={1.2} rx={0.6} fill="#d0cfcb" />
      <Path d="M27 30 L58 18" stroke="#fff" strokeWidth={3} opacity={0.7} />
    </>
  );
}

function Bud() {
  return (
    <>
      <Wood />
      <Shadow cx={52} cy={80} rx={14} ry={3} />
      <Rect x={50} y={42} width={8} height={36} rx={4} fill="#f7f7f5" stroke="#d2d0ca" strokeWidth={0.6} />
      <Ellipse cx={47} cy={38} rx={14} ry={12} fill="#fbfbfa" stroke="#d2d0ca" strokeWidth={0.6} />
      <Ellipse cx={36} cy={41} rx={6} ry={8.5} fill="#ebeae6" stroke="#cfcdc7" strokeWidth={0.6} />
      <Ellipse cx={50} cy={32} rx={4} ry={1.6} fill="#2a2a2c" />
      <Rect x={52.5} y={55} width={3} height={9} rx={1.5} fill="#e4e3df" />
    </>
  );
}

function Airpods3() {
  return (
    <>
      <Bg id="deskWhite" from="#ece9e3" to="#d6d1c8" />
      <Shadow cy={76} rx={30} />
      <CleanCase x={23} y={32} w={54} h={42} rx={15} seam={0.34} />
    </>
  );
}

function AirpodsOpen() {
  return (
    <>
      <Bg id="floorBeige" from="#d9cdb9" to="#c1b39b" />
      <Shadow cy={84} rx={24} />
      <Rect x={30} y={18} width={40} height={24} rx={10} fill="#efeeea" stroke="#d0cec8" strokeWidth={0.6} />
      <Rect x={34} y={24} width={32} height={14} rx={6} fill="#dedcd6" />
      <Ellipse cx={41} cy={44} rx={5.5} ry={6} fill="#fdfdfc" stroke="#cfcdc7" strokeWidth={0.6} />
      <Ellipse cx={59} cy={44} rx={5.5} ry={6} fill="#fdfdfc" stroke="#cfcdc7" strokeWidth={0.6} />
      <Rect x={30} y={45} width={40} height={37} rx={11} fill="#fafaf8" stroke="#d6d4ce" strokeWidth={0.6} />
      <Circle cx={50} cy={53} r={0.9} fill="#b5b6b2" />
      <Rect x={33.5} y={49} width={4} height={9} rx={2} fill="#fff" opacity={0.8} />
    </>
  );
}

function GalaxyBuds() {
  const u = useContext(Uid);
  return (
    <>
      <Bg id="deskGray" from="#d5d8dc" to="#b9bdc3" />
      <Defs>
        <LinearGradient id={`silver${u}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#eef0f3" />
          <Stop offset="1" stopColor="#b9bec6" />
        </LinearGradient>
      </Defs>
      <Shadow cy={76} rx={27} />
      <Rect x={27} y={30} width={46} height={44} rx={11} fill={`url(#silver${u})`} stroke="#a3a8b0" strokeWidth={0.6} />
      <Rect x={30} y={33} width={40} height={18} rx={8} fill="#f6f8fa" opacity={0.75} />
      <Line x1={27} y1={52} x2={73} y2={52} stroke="#9da2aa" strokeWidth={0.7} />
      <Circle cx={50} cy={58} r={0.9} fill="#7f848c" />
    </>
  );
}

function AirpodsMax() {
  return (
    <>
      <Bg id="sheet3" from="#e6e2dc" to="#cfc9c0" />
      <Shadow cy={87} rx={36} ry={4} />
      <Path d="M26 54 Q26 14 50 14 Q74 14 74 54" stroke="#6c6f75" strokeWidth={4.5} fill="none" strokeLinecap="round" />
      <Path d="M34 22 Q50 12 66 22" stroke="#8b8e94" strokeWidth={6} fill="none" strokeLinecap="round" />
      <Rect x={14} y={46} width={22} height={38} rx={9} fill="#4b4e54" stroke="#35373c" strokeWidth={0.6} />
      <Rect x={64} y={46} width={22} height={38} rx={9} fill="#4b4e54" stroke="#35373c" strokeWidth={0.6} />
      <Rect x={17} y={50} width={5} height={14} rx={2.5} fill="#fff" opacity={0.12} />
      <Rect x={67} y={50} width={5} height={14} rx={2.5} fill="#fff" opacity={0.12} />
      <Circle cx={80} cy={45} r={1.8} fill="#7d8087" />
    </>
  );
}

const VIEWBOX: Partial<Record<ArtKind, string>> = {
  airpodsBottom: '30 46 44 44',
  airpodsLid: '34 18 40 40',
};

function Drawing({ kind }: { kind: ArtKind }) {
  switch (kind) {
    case 'airpods':
    case 'airpodsBottom':
    case 'airpodsLid':
      return <AirpodsDefective />;
    case 'sneakers':
      return <Sneakers />;
    case 'camera':
      return <Camera />;
    case 'table':
      return <Table />;
    case 'watch':
      return <Watch />;
    case 'charger':
      return <Charger />;
    case 'folio':
      return <Folio />;
    case 'keyboard':
      return <Keyboard />;
    case 'airpodsBox':
      return <AirpodsBox />;
    case 'bud':
      return <Bud />;
    case 'airpods3':
      return <Airpods3 />;
    case 'airpodsOpen':
      return <AirpodsOpen />;
    case 'galaxyBuds':
      return <GalaxyBuds />;
    case 'airpodsMax':
      return <AirpodsMax />;
  }
}

export function ProductArt({
  kind,
  size,
  height = size,
  radius = 0,
}: {
  kind: ArtKind;
  size: number;
  height?: number;
  radius?: number;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <View style={{ width: size, height, borderRadius: radius, overflow: 'hidden', backgroundColor: '#d9d6d0' }}>
      <Svg width={size} height={height} viewBox={VIEWBOX[kind] ?? '0 0 100 100'} preserveAspectRatio="xMidYMid slice">
        <Uid.Provider value={uid}>
          <G>
            <Drawing kind={kind} />
          </G>
        </Uid.Provider>
      </Svg>
    </View>
  );
}
