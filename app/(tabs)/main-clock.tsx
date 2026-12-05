import React from 'react';
import { View } from 'react-native';
import Clock from '../components/Clock';
import { useTheme } from '../context/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ScreenHeader from '../components/ScreenHeader';

const MainClockScreen = () => {
  const { isDarkMode } = useTheme();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();

  return (
    <View
      className="flex-1"
      style={{ paddingTop: insets.top, backgroundColor: colors.background }}
    >
      <ScreenHeader title="Clock" subtitle="Current time and date" />

      <View className="flex-1 items-center justify-center">
        <Clock />
      </View>
    </View>
  );
};

export default MainClockScreen;
