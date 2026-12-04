import React from 'react';
import { Platform } from 'react-native';
import { Clock, Hourglass, List, Timer } from 'lucide-react-native';
import { Tabs } from 'expo-router';
import DrawerLayout from '../components/SidebarLayout';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { getThemedColors } from '@/theme/colors';

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const { isDarkMode } = useTheme();
  const colors = getThemedColors(isDarkMode);

  // On web, wrap with DrawerLayout; on mobile, use regular tabs
  if (Platform.OS === 'web') {
    return (
      <DrawerLayout>
        <Tabs
          screenOptions={{
            headerShown: false,
            tabBarStyle: {
              display: 'none',
            },
          }}
        >
          <Tabs.Screen name="index" />
          <Tabs.Screen name="alarms" />
          <Tabs.Screen name="focus" />
          <Tabs.Screen name="timer" />
          <Tabs.Screen name="main-clock" />
        </Tabs>
      </DrawerLayout>
    );
  }

  // Mobile: regular tab navigation
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        // Follow dark and light mode, like the rest of the app
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
        },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.text.muted,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color }) => <List size={24} color={color} />,
          tabBarStyle: {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            paddingBottom: insets.bottom + 10,
            height: 55 + insets.bottom,
          },
        }}
      />
      <Tabs.Screen
        name="alarms"
        options={{
          title: 'Alarms',
          tabBarIcon: ({ color }) => <Clock size={24} color={color} />,
        }}
      />
      <Tabs.Screen
        name="focus"
        options={{
          title: 'Focus',
          tabBarIcon: ({ color }) => <Timer size={24} color={color} />,
        }}
      />
      <Tabs.Screen
        name="timer"
        options={{
          title: 'Timer',
          tabBarIcon: ({ color }) => <Hourglass size={24} color={color} />,
        }}
      />
      <Tabs.Screen
        name="main-clock"
        options={{
          title: 'Clock',
          tabBarIcon: ({ color }) => <Clock size={24} color={color} />,
        }}
      />
    </Tabs>
  );
}
