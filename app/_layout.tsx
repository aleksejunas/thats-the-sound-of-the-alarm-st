import React, { useEffect } from 'react';
import { Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Stack } from 'expo-router';
import { useFrameworkReady } from '@/hooks/useFrameworkReady';
import Toast, {
  BaseToast,
  BaseToastProps,
  InfoToast,
} from 'react-native-toast-message';
import { AlarmsProvider } from './context/AlarmsContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { FocusTimerProvider } from './context/FocusTimerContext';
import '../global.css';
// import { Colors } from 'react-native/Libraries/NewAppScreen';
import * as NavigationBar from 'expo-navigation-bar';
import { useFonts } from 'expo-font';

const bigText = {
  style: { height: undefined, minHeight: 80, paddingVertical: 12 },
  contentContainerStyle: { paddingHorizontal: 16 },
  text1Style: { fontSize: 18, fontWeight: '600' as const},
  text2Style: { fontSize: 16 },
  text2NumberOfLines: 2,
};

const toastConfig = {
  success: (props: BaseToastProps) => <BaseToast {...props} {...bigText} />,
  info: (props: BaseToastProps) => <InfoToast {...props} {...bigText} />,
};

function StackNavigator() {
  const { isDarkMode } = useTheme();
  const { colors: color } = useTheme();

  useEffect(() => {
    // Configure navigation bar to match the theme
    if (Platform.OS === 'android') {
      NavigationBar.setBackgroundColorAsync(color.background);
      NavigationBar.setButtonStyleAsync(isDarkMode ? 'light' : 'dark');
    }
  }, [isDarkMode, color.background]);

  return (
    <>
      <Stack
        screenOptions={{
          headerShown: false,
          // The Settings header follows dark and light mode too
          headerStyle: { backgroundColor: color.surface },
          headerTintColor: color.text.primary,
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="new-alarm" options={{ presentation: 'modal' }} />
        <Stack.Screen
          name="settings"
          options={{
            presentation: 'modal',
            title: 'Settings',
            headerShown: true, // Show the header with a close button
          }}
        />
      </Stack>
      <Toast config={toastConfig} />
      <StatusBar
        style={isDarkMode ? 'light' : 'dark'}
        backgroundColor={color.background}
      />
    </>
  );
}

export default function RootLayout() {
  useFrameworkReady();
  // The dot-matrix font for big numbers in the Nothing theme
  const [fontsLoaded] = useFonts({ Doto: require('../assets/fonts/Doto.ttf') });
  if (!fontsLoaded) return null;

  return (
    <ThemeProvider>
      <FocusTimerProvider>
        <AlarmsProvider>
          <StackNavigator />
        </AlarmsProvider>
      </FocusTimerProvider>
    </ThemeProvider>
  );
}
