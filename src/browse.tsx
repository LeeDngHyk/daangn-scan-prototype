// 웹에서는 앱 안에 다른 사이트를 띄울 수 없어서, 둘러보며 스캔하기는 휴대폰 앱에서만 된다.
// (휴대폰 앱에서는 browse.native.tsx 가 대신 쓰인다.)
import React from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { C, T } from './theme';
import type { RootStack } from './screens';

export function BrowseScreen({ navigation }: NativeStackScreenProps<RootStack, 'Browse'>) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: C.white, paddingTop: insets.top + 24, paddingHorizontal: 24, gap: 12 }}>
      <T size={20} w="b">
        당근 둘러보며 스캔하기는 휴대폰 앱에서만 돼요
      </T>
      <T size={14} color={C.sub}>
        앱 안에 당근 화면을 그대로 띄우고, 매물을 보고 있을 때 스캔 버튼을 얹는 방식이라 웹 브라우저에서는 쓸 수 없어요. 휴대폰에 Expo
        Go를 설치하고 QR을 찍어 열어 주세요.
      </T>
      <Pressable
        onPress={() => navigation.goBack()}
        style={{ marginTop: 12, height: 48, borderRadius: 12, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' }}
      >
        <T size={15} w="b" color={C.white}>
          돌아가기
        </T>
      </Pressable>
    </View>
  );
}
