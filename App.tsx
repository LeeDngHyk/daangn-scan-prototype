import React, { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { MAX_W } from './src/theme';
import { DetailScreen, HomeScreen, ResultScreen, RootStack, ScanProvider, ScanScreen } from './src/screens';
import { LiveScreen } from './src/live';
import { LiveResultScreen } from './src/result';
import { BrowseScreen } from './src/browse';
import { ScanResult, liveStore, remember } from './src/api';
import { demoParam } from './src/demo';
import { loadConfig } from './src/track';

const Stack = createNativeStackNavigator<RootStack>();

export default function App() {
  // 발표자료용(웹에서만): 주소에 ?saved=0 이 있으면 서버에 저장된 실제 스캔 결과를 결과 화면으로 바로 띄운다. (src/demo.ts)
  // 웹 체험판: 설정(config.json)을 읽고 사용 기록을 켠다. 휴대폰 앱에서는 아무 일도 하지 않는다. (src/track.ts)
  useEffect(() => {
    loadConfig();
  }, []);
  const saved = demoParam('saved');
  const [ready, setReady] = useState(saved === null);
  useEffect(() => {
    if (saved === null) return;
    fetch('/api/saved')
      .then((res) => res.json())
      .then((list: ScanResult[]) => {
        const picked = list[Number(saved)];
        if (picked) {
          liveStore.mode = picked.mode;
          liveStore.shots = [];
          liveStore.result = picked;
        }
        if (demoParam('list') !== null) {
          list
            .filter((r) => r.mode === 'buyer')
            .reverse()
            .forEach((r, i) => remember({ url: `demo-${i}`, thumb: '', shots: [], note: { price: '', desc: '' }, result: r }));
        }
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, [saved]);
  if (!ready) return null;
  const first = (demoParam('screen') ?? (saved !== null ? 'LiveResult' : 'Home')) as keyof RootStack;

  return (
    <SafeAreaProvider>
      <ScanProvider>
        {/* 웹 미리보기에서는 휴대폰 폭으로 가운데에 둔다 */}
        <View style={{ flex: 1, backgroundColor: Platform.OS === 'web' ? '#d9dbe0' : '#fff' }}>
          <View style={{ flex: 1, width: '100%', maxWidth: Platform.OS === 'web' ? MAX_W : undefined, alignSelf: 'center' }}>
            <NavigationContainer>
              <Stack.Navigator initialRouteName={first} screenOptions={{ headerShown: false, statusBarStyle: 'dark' }}>
                <Stack.Screen name="Home" component={HomeScreen} />
                <Stack.Screen name="Detail" component={DetailScreen} />
                <Stack.Screen name="Scan" component={ScanScreen} options={{ statusBarStyle: 'light' }} />
                <Stack.Screen name="Result" component={ResultScreen} />
                <Stack.Screen name="Browse" component={BrowseScreen} />
                <Stack.Screen name="Live" component={LiveScreen} />
                <Stack.Screen name="LiveResult" component={LiveResultScreen} />
              </Stack.Navigator>
            </NavigationContainer>
          </View>
        </View>
      </ScanProvider>
    </SafeAreaProvider>
  );
}
