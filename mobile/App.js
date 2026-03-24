import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import HomeScreen   from './screens/HomeScreen';
import ScanScreen   from './screens/ScanScreen';
import ResultScreen from './screens/ResultScreen';

const Stack = createNativeStackNavigator();

export default function App() {
  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <StatusBar style="light" />
        <Stack.Navigator
          screenOptions={{
            headerShown:  false,
            animation:    'slide_from_right',
            contentStyle: { backgroundColor: '#0d1117' },
          }}
        >
          <Stack.Screen name="Home"   component={HomeScreen}   />
          <Stack.Screen name="Scan"   component={ScanScreen}   />
          <Stack.Screen name="Result" component={ResultScreen} />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
