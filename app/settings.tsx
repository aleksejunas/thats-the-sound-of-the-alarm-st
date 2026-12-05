import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Switch,
  Alert,
  AppState,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  Moon,
  Sun,
  TrendingUp,
  BatteryCharging,
  Maximize,
  Vibrate,
  Info,
  Trash2,
  Download,
  Upload,
} from 'lucide-react-native';
import { useTheme } from './context/ThemeContext';
import { useAlarms } from './context/AlarmsContext';
import { getThemedColors, switchThumb, THEMES } from '../theme/colors';
import AlarmModule from '../modules/alarm-module';
import { exportAlarms, pickBackup } from '../lib/backup';
import { Alarm } from '../lib/storage';

export default function SettingsScreen() {
  const { isDarkMode, toggleTheme, themeId, setThemeId } = useTheme();
  const { alarms, deleteMultipleAlarms, importAlarms } = useAlarms();
  const { colors } = useTheme();
  const router = useRouter();

  // Settings state
  const [risingVolume, setRisingVolume] = useState(() =>
    AlarmModule.getRisingVolume(),
  );
  const [vibration, setVibration] = useState(() => AlarmModule.getVibration());

  const [batteryUnrestricted, setBatteryUnrestricted] = useState(() =>
    AlarmModule.isIgnoringBatteryOptimizations(),
  );

  const [fullScreenAllowed, setFullScreenAllowed] = useState(() =>
    AlarmModule.canUseFullScreenIntent(),
  );

  // Check again when the user comes back from Android's settings
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        setBatteryUnrestricted(AlarmModule.isIgnoringBatteryOptimizations());
        setFullScreenAllowed(AlarmModule.canUseFullScreenIntent());
      }
    });
    return () => subscription.remove();
  }, []);

  const handleVibration = (enabled: boolean) => {
    AlarmModule.setVibration(enabled);
    setVibration(enabled);
  };

  const handleRisingVolume = (enabled: boolean) => {
    AlarmModule.setRisingVolume(enabled);
    setRisingVolume(enabled);
  };

  const handleDeleteAllAlarms = () => {
    Alert.alert(
      'Delete All Alarms',
      'Are you sure you want to delete all alarms? This action cannot be undone.',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Delete All',
          style: 'destructive',
          onPress: async () => {
            const allAlarmIds = alarms.map((alarm) => alarm.id);
            await deleteMultipleAlarms(allAlarmIds);
            Alert.alert('Success', 'All alarms have been deleted.');
          },
        },
      ]
    );
  };

  const handleExportAlarms = async () => {
    try {
      await exportAlarms(alarms);
    } catch (error) {
      Alert.alert('Export failed', String(error));
    }
  };

  const handleImportAlarms = async () => {
    let imported: Alarm[] | null;
    try {
      imported = await pickBackup();
    } catch (error) {
      Alert.alert('Import failed', error instanceof Error ? error.message : String(error));
      return;
    }
    if (!imported) return; // cancelled
    const backup = imported;

    const done = (count: number) =>
      Alert.alert('Import done', `${count} alarm(s) imported.`);
    Alert.alert(
      'Import Alarms',
      `The file has ${backup.length} alarm(s). Replace your ${alarms.length} alarm(s), or add to them?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Replace',
          style: 'destructive',
          onPress: async () => done(await importAlarms(backup, 'replace')),
        },
        {
          text: 'Add',
          onPress: async () => done(await importAlarms(backup, 'add')),
        },
      ],
    );
  };

  const SettingsSection = ({
    title,
    children,
  }: {
    title: string;
    children: React.ReactNode;
  }) => (
    <View className="mb-6">
      <Text
        className="text-sm font-semibold uppercase tracking-wide mb-3 px-4"
        style={{ color: colors.text.muted }}
      >
        {title}
      </Text>
      <View
        className="rounded-xl overflow-hidden"
        style={{ backgroundColor: colors.surface }}
      >
        {children}
      </View>
    </View>
  );

  const SettingsItem = ({
    icon,
    title,
    subtitle,
    rightElement,
    onPress,
    showBorder = true,
  }: {
    icon: React.ReactNode;
    title: string;
    subtitle?: string;
    rightElement?: React.ReactNode;
    onPress?: () => void;
    showBorder?: boolean;
  }) => (
    <TouchableOpacity
      onPress={onPress}
      disabled={!onPress}
      className={`flex-row items-center p-4 ${showBorder ? 'border-b' : ''}`}
      style={{ borderColor: colors.border }}
    >
      <View className="mr-3">{icon}</View>
      <View className="flex-1">
        <Text
          className="text-base font-medium"
          style={{ color: colors.text.primary }}
        >
          {title}
        </Text>
        {subtitle && (
          <Text className="text-sm mt-1" style={{ color: colors.text.muted }}>
            {subtitle}
          </Text>
        )}
      </View>
      {rightElement}
    </TouchableOpacity>
  );

  return (
    <SafeAreaProvider>
      <View
        className="flex-1"
        style={{
          backgroundColor: colors.background,
        }}
      >
        <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
          <View className="p-4">
            {/* Appearance */}
            <SettingsSection title="Appearance">
              {/* One circle per theme: its background with its accent dot */}
              <View
                className="flex-row justify-between p-4 border-b"
                style={{ borderColor: colors.border }}
              >
                {THEMES.map((theme) => {
                  const preview = getThemedColors(isDarkMode, theme.id);
                  const selected = theme.id === themeId;
                  return (
                    <TouchableOpacity
                      key={theme.id}
                      onPress={() => setThemeId(theme.id)}
                      accessibilityLabel={`${theme.name} theme`}
                      accessibilityState={{ selected }}
                      className="items-center"
                    >
                      <View
                        className="w-12 h-12 rounded-full items-center justify-center"
                        style={{
                          backgroundColor: preview.background,
                          borderWidth: selected ? 3 : 1,
                          borderColor: selected ? colors.accent : colors.border,
                        }}
                      >
                        <View
                          className="w-5 h-5 rounded-full"
                          style={{ backgroundColor: preview.accent }}
                        />
                      </View>
                      <Text
                        className="text-xs mt-1"
                        style={{
                          color: selected ? colors.text.primary : colors.text.muted,
                          fontWeight: selected ? '600' : 'normal',
                        }}
                      >
                        {theme.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <SettingsItem
                icon={
                  isDarkMode ? (
                    <Moon size={20} color={colors.accent} />
                  ) : (
                    <Sun size={20} color={colors.accent} />
                  )
                }
                title="Dark Mode"
                subtitle={
                  isDarkMode ? 'Dark theme enabled' : 'Light theme enabled'
                }
                rightElement={
                  <Switch
                    value={isDarkMode}
                    onValueChange={toggleTheme}
                    trackColor={{ false: colors.border, true: colors.accent }}
                    thumbColor={switchThumb(isDarkMode, isDarkMode)}
                  />
                }
                showBorder={false}
              />
            </SettingsSection>

            {/* Alarm */}
            <SettingsSection title="Alarm">
              <SettingsItem
                icon={<TrendingUp size={20} color={colors.accent} />}
                title="Rising Volume"
                subtitle="Start quietly and get louder over 5 minutes"
                rightElement={
                  <Switch
                    value={risingVolume}
                    onValueChange={handleRisingVolume}
                    trackColor={{ false: colors.border, true: colors.accent }}
                    thumbColor={switchThumb(isDarkMode, risingVolume)}
                  />
                }
              />
              <SettingsItem
                icon={<Vibrate size={20} color={colors.accent} />}
                title="Vibration"
                subtitle="Vibrate while the alarm rings. Always on if the sound fails"
                rightElement={
                  <Switch
                    value={vibration}
                    onValueChange={handleVibration}
                    trackColor={{ false: colors.border, true: colors.accent }}
                    thumbColor={switchThumb(isDarkMode, vibration)}
                  />
                }
              />
              <SettingsItem
                icon={<Maximize size={20} color={colors.accent} />}
                title="Full-Screen Alarm"
                subtitle={
                  fullScreenAllowed
                    ? 'Allowed: the alarm screen opens over the lock screen'
                    : 'Not allowed: only a small notification shows. Tap to allow'
                }
                onPress={
                  fullScreenAllowed
                    ? undefined
                    : () => AlarmModule.openFullScreenIntentSettings()
                }
              />
              <SettingsItem
                icon={<BatteryCharging size={20} color={colors.accent} />}
                title="Battery Exemption"
                subtitle={
                  batteryUnrestricted
                    ? 'Allowed: battery saving will not restrict the app'
                    : 'Not allowed: tap to allow'
                }
                onPress={
                  batteryUnrestricted
                    ? undefined
                    : () => AlarmModule.requestIgnoreBatteryOptimizations()
                }
                showBorder={false}
              />
            </SettingsSection>

            {/* Data Management */}
            <SettingsSection title="Data Management">
              <SettingsItem
                icon={<Upload size={20} color={colors.accent} />}
                title="Export Alarms"
                subtitle="Save a backup file, for example to Drive"
                onPress={handleExportAlarms}
              />
              <SettingsItem
                icon={<Download size={20} color={colors.accent} />}
                title="Import Alarms"
                subtitle="Restore alarms from a backup file"
                onPress={handleImportAlarms}
              />
              <SettingsItem
                icon={<Trash2 size={20} color="#ef4444" />}
                title="Delete All Alarms"
                subtitle="Remove all saved alarms"
                onPress={handleDeleteAllAlarms}
                showBorder={false}
              />
            </SettingsSection>

            {/* About */}
            <SettingsSection title="About">
              <SettingsItem
                icon={<Info size={20} color={colors.accent} />}
                title="App Version"
                subtitle="1.0.0"
                onPress={() =>
                  Alert.alert(
                    'About',
                    'ThatsTheSoundOfTheAlarm v1.0.0\n\nA customizable alarm clock app.'
                  )
                }
                showBorder={false}
              />
            </SettingsSection>
          </View>
        </ScrollView>
      </View>
    </SafeAreaProvider>
  );
}
