import React, { useCallback, useEffect, useState } from 'react';
import { AppState, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import ScreenHeader from '../components/ScreenHeader';
import AlarmModule from '../../modules/alarm-module';

const PRESETS = [1, 3, 5, 10, 15, 30, 45, 60];

const formatRemaining = (millis: number) => {
  const total = Math.max(0, Math.ceil(millis / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const mmss = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  return hours > 0 ? `${hours}:${mmss}` : mmss;
};

// The native module owns the timer, so it rings even when the app is closed.
// This screen only shows the time left until the end time it has stored.
export default function TimerScreen() {
  const { isDarkMode } = useTheme();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const [minutes, setMinutes] = useState(5);
  const [endAt, setEndAt] = useState<number | null>(() =>
    AlarmModule.getTimerEnd(),
  );
  const [now, setNow] = useState(Date.now());

  const refresh = useCallback(() => setEndAt(AlarmModule.getTimerEnd()), []);

  // Pick up changes made while the app was closed, or when the timer rings
  useEffect(() => {
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    const fired = AlarmModule.addListener('onAlarmFired', refresh);
    return () => {
      appState.remove();
      fired.remove();
    };
  }, [refresh]);

  // Redraw while running. The time left is always counted from endAt
  useEffect(() => {
    if (endAt === null) return;
    const interval = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= endAt) refresh();
    }, 250);
    return () => clearInterval(interval);
  }, [endAt, refresh]);

  const start = (startMinutes: number) => {
    setNow(Date.now());
    setEndAt(AlarmModule.startTimer(startMinutes * 60));
  };

  const cancel = () => {
    AlarmModule.cancelTimer();
    setEndAt(null);
  };

  const running = endAt !== null;
  const button = { backgroundColor: colors.card };

  return (
    <View
      className="flex-1"
      style={{ paddingTop: insets.top, backgroundColor: colors.background }}
    >
      <ScreenHeader title="Timer" subtitle="Rings even when the app is closed" />

      <View className="flex-1 items-center justify-center p-4">
        <Text
          className="text-7xl font-bold mb-10"
          style={{
            color: colors.text.primary,
            fontVariant: ['tabular-nums'],
            ...colors.displayText,
          }}
        >
          {running ? formatRemaining(endAt - now) : formatRemaining(minutes * 60_000)}
        </Text>

        {running ? (
          <TouchableOpacity
            className="px-10 py-4 rounded-full"
            style={{ backgroundColor: colors.primaryDark }}
            onPress={cancel}
          >
            <Text className="text-lg font-semibold text-white">Cancel</Text>
          </TouchableOpacity>
        ) : (
          <>
            <View className="flex-row items-center mb-6">
              <TouchableOpacity
                className="px-6 py-3 rounded-lg"
                style={button}
                onPress={() => setMinutes((m) => Math.max(1, m - 1))}
              >
                <Text className="text-xl" style={{ color: colors.text.primary }}>
                  −
                </Text>
              </TouchableOpacity>
              <Text
                className="text-lg mx-6"
                style={{ color: colors.text.secondary }}
              >
                {minutes} min
              </Text>
              <TouchableOpacity
                className="px-6 py-3 rounded-lg"
                style={button}
                onPress={() => setMinutes((m) => Math.min(180, m + 1))}
              >
                <Text className="text-xl" style={{ color: colors.text.primary }}>
                  +
                </Text>
              </TouchableOpacity>
            </View>

            <View className="flex-row flex-wrap justify-center mb-8">
              {PRESETS.map((preset) => (
                <TouchableOpacity
                  key={preset}
                  className="m-1 px-4 py-2 rounded-full"
                  style={
                    preset === minutes
                      ? { backgroundColor: colors.primary }
                      : button
                  }
                  onPress={() => setMinutes(preset)}
                >
                  <Text
                    style={{
                      color: preset === minutes ? colors.onPrimary : colors.text.primary,
                    }}
                  >
                    {preset} min
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity
              className="px-10 py-4 rounded-full"
              style={{ backgroundColor: colors.primary }}
              onPress={() => start(minutes)}
            >
              <Text
                className="text-lg font-semibold"
                style={{ color: colors.onPrimary }}
              >
                Start
              </Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </View>
  );
}
