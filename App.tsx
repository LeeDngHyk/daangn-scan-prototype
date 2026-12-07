import React from 'react';
import { Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { MAX_W } from './src/theme';
import { DetailScreen, HomeScreen, ResultScreen, RootStack, ScanProvider, ScanScreen } from './src/screens';
import { LiveScreen } from './src/live';
import { LiveResultScreen } from './src/result';
import { BrowseScreen } from './src/browse';

const Stack = createNativeStackNavigator<RootStack>();

export default function App() {
  return (
    <SafeAreaProvider>
      <ScanProvider>
        {/* 웹 미리보기에서는 휴대폰 폭으로 가운데에 둔다 */}
        <View style={{ flex: 1, backgroundColor: Platform.OS === 'web' ? '#d9dbe0' : '#fff' }}>
          <View style={{ flex: 1, width: '100%', maxWidth: Platform.OS === 'web' ? MAX_W : undefined, alignSelf: 'center' }}>
            <NavigationContainer>
              <Stack.Navigator screenOptions={{ headerShown: false, statusBarStyle: 'dark' }}>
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
