import React from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getThemedColors } from '@/theme/colors';
import Clock from '../components/Clock';
import ScreenHeader from '../components/ScreenHeader';
import { useAlarms } from '../context/AlarmsContext';
import { useFocusTimer } from '../context/FocusTimerContext';
import { nextRing, ringsInText } from '../../lib/timeUntilAlarm';
import {
  Clock as ClockIcon,
  Timer,
  Bell,
  BellOff,
  ChevronRight,
} from 'lucide-react-native';
import { router } from 'expo-router';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// "Today", "Tomorrow" or the weekday, for when an alarm rings next
const dayText = (date: Date, now: Date) => {
  const startOfDay = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOfDay(date) - startOfDay(now)) / 86_400_000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return WEEKDAYS[date.getDay()];
};

const formatSeconds = (seconds: number) =>
  `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(
    seconds % 60,
  ).padStart(2, '0')}`;

const DashboardScreen = () => {
  const { isDarkMode } = useTheme();
  const insets = useSafeAreaInsets();
  const colors = getThemedColors(isDarkMode);
  const { alarms, toggleAlarm } = useAlarms();
  const focus = useFocusTimer();

  // Active alarms in the order they will ring
  const now = new Date();
  const upcoming = alarms
    .filter((alarm) => alarm.enabled)
    .map((alarm) => ({ alarm, at: nextRing(alarm, now) }))
    .sort((a, b) => a.at.getTime() - b.at.getTime());
  const next = upcoming[0];

  const focusText =
    focus.status === 'running'
      ? `${focus.isBreak ? 'Break' : 'Focus'}: ${formatSeconds(focus.time)} left`
      : focus.status === 'paused'
        ? `Paused with ${formatSeconds(focus.time)} left`
        : `${focus.isBreak ? 'Break' : 'Focus'} of ${formatSeconds(focus.time)} ready`;

  const card = { backgroundColor: colors.card };
  const button = {
    backgroundColor: colors.button.background,
    borderColor: colors.border,
  };

  return (
    <View
      className="flex-1"
      style={{ paddingTop: insets.top, backgroundColor: colors.background }}
    >
      <ScreenHeader
        title="Dashboard"
        subtitle="Overview of your alarms and focus sessions"
        showSettingsButton={true}
      />

      <ScrollView className="flex-1 p-4">
        {/* Current Time */}
        <View className="p-6 mb-4 rounded-lg items-center" style={card}>
          <Clock />
        </View>

        {/* Next Alarm */}
        <View className="p-4 mb-4 rounded-lg" style={card}>
          <View className="flex-row items-center mb-3">
            <ClockIcon size={20} color={colors.accent} />
            <Text
              className="ml-2 text-lg font-semibold"
              style={{ color: colors.text.primary }}
            >
              Next Alarm
            </Text>
          </View>

          {next ? (
            <View className="flex-row items-center justify-between">
              <View className="flex-1">
                <Text
                  className="text-2xl font-bold"
                  style={{ color: colors.text.primary }}
                >
                  {dayText(next.at, now)} {next.alarm.time}
                </Text>
                <Text style={{ color: colors.text.secondary }}>
                  {next.alarm.label || 'No label'}
                </Text>
                <Text style={{ color: colors.text.muted }}>
                  {ringsInText(next.alarm, now)}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => toggleAlarm(next.alarm.id)}
                accessibilityLabel="Turn off this alarm"
                className="w-12 h-12 rounded-full items-center justify-center"
                style={{ backgroundColor: colors.cardHighlight }}
              >
                <Bell size={20} color={colors.accent} />
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              onPress={() => router.push('/new-alarm')}
              className="py-3 px-4 rounded-lg border-2 border-dashed items-center"
              style={{ borderColor: colors.border }}
            >
              <Text style={{ color: colors.text.muted }}>
                No alarms on. Tap to create one.
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Quick Actions: both look like buttons, with a border */}
        <View className="p-4 mb-4 rounded-lg" style={card}>
          <Text
            className="text-lg font-semibold mb-3"
            style={{ color: colors.text.primary }}
          >
            Quick Actions
          </Text>

          <View className="flex-row gap-3">
            <TouchableOpacity
              onPress={() => router.push('/focus')}
              className="flex-1 p-4 rounded-lg flex-row items-center justify-center border-2"
              style={button}
            >
              <Timer size={20} color={colors.accent} />
              <Text
                className="ml-2 font-medium"
                style={{ color: colors.button.text }}
              >
                Start Focus
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => router.push('/new-alarm')}
              className="flex-1 p-4 rounded-lg flex-row items-center justify-center border-2"
              style={button}
            >
              <Bell size={20} color={colors.accent} />
              <Text
                className="ml-2 font-medium"
                style={{ color: colors.button.text }}
              >
                New Alarm
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Upcoming Alarms, in the order they ring */}
        {upcoming.length > 0 && (
          <View className="p-4 mb-4 rounded-lg" style={card}>
            <View className="flex-row items-center justify-between mb-3">
              <Text
                className="text-lg font-semibold"
                style={{ color: colors.text.primary }}
              >
                Upcoming Alarms
              </Text>
              <TouchableOpacity onPress={() => router.push('/(tabs)/alarms')}>
                <Text className="font-medium" style={{ color: colors.accent }}>
                  View All
                </Text>
              </TouchableOpacity>
            </View>

            {upcoming.slice(0, 3).map(({ alarm, at }) => (
              <View
                key={alarm.id}
                className="flex-row items-center justify-between py-2 border-b"
                style={{ borderBottomColor: colors.border }}
              >
                <View className="flex-1">
                  <Text
                    className="font-medium"
                    style={{ color: colors.text.primary }}
                  >
                    {dayText(at, now)} {alarm.time}
                  </Text>
                  <Text style={{ color: colors.text.secondary }}>
                    {alarm.label || 'No label'}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => toggleAlarm(alarm.id)}
                  accessibilityLabel="Turn off this alarm"
                  className="w-10 h-10 rounded-full items-center justify-center"
                  style={{ backgroundColor: colors.cardHighlight }}
                >
                  {alarm.enabled ? (
                    <Bell size={16} color={colors.accent} />
                  ) : (
                    <BellOff size={16} color={colors.text.muted} />
                  )}
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        {/* Focus timer: shows its state and opens the Focus tab */}
        <TouchableOpacity
          onPress={() => router.push('/focus')}
          className="p-4 mb-8 rounded-lg flex-row items-center"
          style={card}
        >
          <View className="flex-1">
            <View className="flex-row items-center mb-2">
              <Timer size={20} color={colors.accent} />
              <Text
                className="ml-2 text-lg font-semibold"
                style={{ color: colors.text.primary }}
              >
                Focus Timer
              </Text>
            </View>
            <Text style={{ color: colors.text.secondary }}>{focusText}</Text>
          </View>
          <ChevronRight size={20} color={colors.text.muted} />
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
};

export default DashboardScreen;
