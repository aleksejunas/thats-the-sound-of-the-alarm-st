import React, { useEffect, useState } from 'react';
import { AppState, Switch, Text, TouchableOpacity, View } from 'react-native';
import AlarmModule, { Gong } from '../../modules/alarm-module';
import { useTheme } from '../context/ThemeContext';
import { switchThumb } from '../../theme/colors';
import TimePicker from './TimePicker';

const INTERVALS = [5, 10, 15, 20, 30, 45, 60];

// 540 -> "09:00"
const toTime = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

// "09:00" -> 540
const toMinutes = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
};

const formatNext = (millis: number) => {
  const date = new Date(millis);
  const time = toTime(date.getHours() * 60 + date.getMinutes());
  return date.toDateString() === new Date().toDateString()
    ? time
    : `${time} tomorrow`;
};

// A short gong every few minutes between two times, to pull you back when
// you drift off. The native module plays it, so it works when the app is
// closed. It stays quiet in silent mode, vibrate mode and Do Not Disturb.
const GongCard = () => {
  const { colors, isDarkMode } = useTheme();
  const [gong, setGong] = useState(() => AlarmModule.getGong());

  // The next gong moves on while the app is away, so read it again on return
  useEffect(() => {
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') setGong(AlarmModule.getGong());
    });
    return () => appState.remove();
  }, []);

  // While the screen is open, show the gong after the one that just sounded
  useEffect(() => {
    if (!gong.enabled || gong.next === null) return;
    const wait = Math.max(1000, gong.next - Date.now() + 1000);
    const timeout = setTimeout(() => setGong(AlarmModule.getGong()), wait);
    return () => clearTimeout(timeout);
  }, [gong.enabled, gong.next]);

  const update = (change: Partial<Gong>) => {
    const next = { ...gong, ...change };
    // The end must come after the start. Show it, but do not save it
    if (next.start >= next.end) {
      setGong({ ...next, next: null });
      return;
    }
    const nextAt = AlarmModule.setGong({
      enabled: next.enabled,
      start: next.start,
      end: next.end,
      interval: next.interval,
    });
    setGong({ ...next, next: nextAt });
  };

  const invalid = gong.start >= gong.end;
  const chip = { backgroundColor: colors.background };

  return (
    <View
      className="mt-6 rounded-xl p-6 shadow-md"
      style={{ backgroundColor: colors.card }}
    >
      <View className="flex-row items-center justify-between mb-1">
        <Text
          className="text-xl font-semibold"
          style={{ color: colors.accent }}
        >
          Check-in gong
        </Text>
        <Switch
          value={gong.enabled}
          onValueChange={(enabled) => update({ enabled })}
          trackColor={{ false: colors.border, true: colors.accent }}
          thumbColor={switchThumb(isDarkMode, gong.enabled)}
        />
      </View>
      <Text className="mb-4" style={{ color: colors.text.secondary }}>
        A gong to bring you back to what you meant to do. Quiet when the
        phone is silenced.
      </Text>

      <View className="flex-row justify-between mb-4">
        <View className="items-center">
          <Text style={{ color: colors.text.secondary }}>From</Text>
          <TimePicker
            time={toTime(gong.start)}
            onTimeChange={(time) => update({ start: toMinutes(time) })}
            isDarkMode={isDarkMode}
            size="small"
          />
        </View>
        <View className="items-center">
          <Text style={{ color: colors.text.secondary }}>To</Text>
          <TimePicker
            time={toTime(gong.end)}
            onTimeChange={(time) => update({ end: toMinutes(time) })}
            isDarkMode={isDarkMode}
            size="small"
          />
        </View>
      </View>

      <Text className="mb-2" style={{ color: colors.text.secondary }}>
        Every
      </Text>
      <View className="flex-row flex-wrap mb-4">
        {INTERVALS.map((interval) => {
          const selected = interval === gong.interval;
          return (
            <TouchableOpacity
              key={interval}
              className="m-1 px-4 py-2 rounded-full"
              style={selected ? { backgroundColor: colors.primary } : chip}
              onPress={() => update({ interval })}
            >
              <Text
                style={{
                  color: selected ? colors.onPrimary : colors.text.primary,
                }}
              >
                {interval === 60 ? '1 h' : `${interval} min`}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={{ color: invalid ? colors.error : colors.text.primary }}>
        {invalid
          ? 'The end time must be after the start time'
          : gong.enabled && gong.next !== null
            ? `Next gong: ${formatNext(gong.next)}`
            : 'Off'}
      </Text>
    </View>
  );
};

export default GongCard;
