import React, { useCallback, useEffect, useState } from 'react';
import {
  AppState,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import ScreenHeader from '../components/ScreenHeader';
import AlarmModule from '../../modules/alarm-module';
import AsyncStorage from '@react-native-async-storage/async-storage';

const PAUSED_KEY = 'timer_paused_left';
const PRESETS = [1, 3, 5, 10, 15, 20, 30, 45, 60, 90, 120, 180];
// 99 h 59 min: as much as the two hour digits can hold
const MAX_MINUTES = 99 * 60 + 59;

const clampMinutes = (value: number) =>
  Math.min(MAX_MINUTES, Math.max(1, Math.round(value)));

// 45 -> "45 min", 60 -> "1 h", 90 -> "1 h 30"
const formatPreset = (total: number) => {
  if (total < 60) return `${total} min`;
  const rest = total % 60;
  return rest === 0 ? `${total / 60} h` : `${Math.floor(total / 60)} h ${rest}`;
};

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
  // The typed text in the hours and minutes fields, null when not edited
  const [hoursDraft, setHoursDraft] = useState<string | null>(null);
  const [minutesDraft, setMinutesDraft] = useState<string | null>(null);
  const [endAt, setEndAt] = useState<number | null>(() =>
    AlarmModule.getTimerEnd(),
  );
  const [now, setNow] = useState(Date.now());
  // Millis left while paused, or null when not paused
  const [pausedLeft, setPausedLeft] = useState<number | null>(null);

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

// Restore a paused timer after the app was closed
useEffect(() => {
  AsyncStorage.getItem(PAUSED_KEY).then((raw) => {
    const left = raw === null ? NaN : Number(raw);
    // Skip it if the value is bad, or if a timer already runs
    if (left > 0 && AlarmModule.getTimerEnd() === null) {
      setPausedLeft(left);
    }
  });
}, []);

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
    setMinutes(startMinutes);
    clearDrafts();
    setEndAt(AlarmModule.startTimer(startMinutes * 60));
  };


  const pause = () => {
    if (endAt === null) return;
    const left = Math.max(0, endAt - Date.now());
    setPausedLeft(left);
    AsyncStorage.setItem(PAUSED_KEY, String(left));
    AlarmModule.cancelTimer();
    setEndAt(null);
  };

  const resume = () => {
    if (pausedLeft === null) return;
    setNow(Date.now());
    setEndAt(AlarmModule.startTimer(Math.ceil(pausedLeft / 1000)));
    setPausedLeft(null);
    AsyncStorage.removeItem(PAUSED_KEY);
  };

  const cancel = () => {
    AlarmModule.cancelTimer();
    setEndAt(null);
    setPausedLeft(null);
    AsyncStorage.removeItem(PAUSED_KEY);
  };

  const clearDrafts = () => {
    setHoursDraft(null);
    setMinutesDraft(null);
  };

  // The total in minutes, with what is typed but not yet saved
  const typedMinutes = () => {
    const hours = hoursDraft ?? String(Math.floor(minutes / 60));
    const mins = minutesDraft ?? String(minutes % 60);
    return clampMinutes(Number(hours || 0) * 60 + Number(mins || 0));
  };

  const saveTyped = () => {
    setMinutes(typedMinutes());
    clearDrafts();
  };

  // Picking a preset or tapping +/- replaces whatever was typed
  const pick = (value: number) => {
    setMinutes(clampMinutes(value));
    clearDrafts();
  };

  const paused = pausedLeft !== null;
  const running = endAt !== null;
  const active = running || paused;
  const button = { backgroundColor: colors.card };
  const clock = {
    color: colors.text.primary,
    fontVariant: ['tabular-nums' as const],
    ...colors.displayText,
  };

  return (
    <View
      className="flex-1"
      style={{ paddingTop: insets.top, backgroundColor: colors.background }}
    >
      <ScreenHeader title="Timer" subtitle="Rings even when the app is closed" />

      <View className="flex-1 items-center justify-center p-4">
        {active ? (
          <Text
            className="text-7xl font-bold mb-10"
            style={clock}
          >
            {running ? formatRemaining(endAt - now) : formatRemaining(pausedLeft ?? 0)}
          </Text>
        ) : (
          // Tap the hours or the minutes to type any number
          <View className="flex-row items-start mb-10">
            <View className="items-center">
              <TextInput
                className="text-7xl font-bold"
                style={{ ...clock, padding: 0 }}
                keyboardType="number-pad"
                maxLength={2}
                selectTextOnFocus
                value={hoursDraft ?? String(Math.floor(minutes / 60))}
                onChangeText={(text) => setHoursDraft(text.replace(/[^0-9]/g, ''))}
                onEndEditing={saveTyped}
              />
              <Text style={{ color: colors.text.secondary }}>hours</Text>
            </View>
            <Text className="text-7xl font-bold mx-2" style={clock}>
              :
            </Text>
            <View className="items-center">
              <TextInput
                className="text-7xl font-bold"
                style={{ ...clock, padding: 0 }}
                keyboardType="number-pad"
                maxLength={2}
                selectTextOnFocus
                value={minutesDraft ?? String(minutes % 60).padStart(2, '0')}
                onChangeText={(text) => setMinutesDraft(text.replace(/[^0-9]/g, ''))}
                onEndEditing={saveTyped}
              />
              <Text style={{ color: colors.text.secondary }}>min</Text>
            </View>
          </View>
        )}

        {active ? (
        <View className="flex-row">
          <TouchableOpacity
            className="px-8 py-4 rounded-full mr-3"
            style={{ backgroundColor: colors.primary }}
            onPress={paused ? resume : pause}>
            <Text
              className="text-lg font-semibold"
              style={{ color: colors.onPrimary }}>
                {paused ? 'Resume' : 'Pause'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              className="px-8 py-4 rounded-full"
              style={{ backgroundColor: colors.primaryDark }}
              onPress={cancel}>
              <Text className="text-lg font-semibold text-white">Cancel</Text>
            </TouchableOpacity>

        </View>
        ) : (
          <>
            <View className="flex-row items-center mb-6">
              <TouchableOpacity
                className="px-6 py-3 rounded-lg"
                style={button}
                onPress={() => pick(minutes - (minutes > 60 ? 5 : 1))}
              >
                <Text className="text-xl" style={{ color: colors.text.primary }}>
                  −
                </Text>
              </TouchableOpacity>
              <Text
                className="text-lg mx-6"
                style={{ color: colors.text.secondary }}
              >
                {formatPreset(minutes)}
              </Text>
              <TouchableOpacity
                className="px-6 py-3 rounded-lg"
                style={button}
                onPress={() => pick(minutes + (minutes >= 60 ? 5 : 1))}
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
                  onPress={() => pick(preset)}
                >
                  <Text
                    style={{
                      color: preset === minutes ? colors.onPrimary : colors.text.primary,
                    }}
                  >
                    {formatPreset(preset)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity
              className="px-10 py-4 rounded-full"
              style={{ backgroundColor: colors.primary }}
              // Use the typed numbers, even if a field still has focus
              onPress={() => start(typedMinutes())}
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
