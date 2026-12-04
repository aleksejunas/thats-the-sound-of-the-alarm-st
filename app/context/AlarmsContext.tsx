import React, {
  createContext,
  useContext,
  useCallback,
  useState,
  useEffect,
} from 'react';
import { Alert, AppState } from 'react-native';
import * as Notifications from 'expo-notifications';
import Toast from 'react-native-toast-message';
import { Alarm, saveAlarms, getAlarms } from '../../lib/storage';
import { ringsInText } from '../../lib/timeUntilAlarm';
import AlarmModule from '../../modules/alarm-module';
import { NativeAlarm } from '@/modules/alarm-module/src/AlarmModule';

const DAY_TO_CALENDAR: Record<string, number> = {
  Sun: 1, Mon: 2, Tue: 3, Wed: 4, Thu: 5, Fri: 6, Sat: 7,
};

const toNativeAlarm = (alarm: Alarm): NativeAlarm => {
  const [hour, minute] = alarm.time.split(`:`).map(Number);
  return {
    id: alarm.id,
    hour,
    minute,
    // A dated alarm rings once on that day, so it has no weekdays
    days: alarm.date
      ? []
      : alarm.days.map((d) => DAY_TO_CALENDAR[d]).filter(Boolean),
    date: alarm.date,
    label: alarm.label || 'Alarm',
  };
};

type AlarmsContextType = {
  alarms: Alarm[];
  isLoading: boolean;
  createAlarm: (newAlarm: Alarm) => Promise<void>;
  deleteAlarm: (id: string) => Promise<void>;
  deleteMultipleAlarms: (ids: string[]) => Promise<void>;
  toggleAlarm: (id: string) => Promise<void>;
  updateAlarm: (id: string, updatedData: Partial<Alarm>) => Promise<void>;
  loadAlarms: () => Promise<void>;
  importAlarms: (imported: Alarm[], mode: 'replace' | 'add') => Promise<number>;
};

const AlarmsContext = createContext<AlarmsContextType | null>(null);

export const AlarmsProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [alarms, setAlarms] = useState<Alarm[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  // Stays false until storage has been read, so a failed read never clears native alarms
  const [hasLoaded, setHasLoaded] = useState(false);

  // Load alarms from storage
  const loadAlarms = useCallback(async () => {
    try {
      setIsLoading(true);
      let savedAlarms = await getAlarms();

      // One-time alarms that have rung are done: turn them off
      const fired = AlarmModule.getFiredOneShots();
      if (fired.length > 0) {
        savedAlarms = savedAlarms.map((a) =>
          fired.includes(a.id) ? { ...a, enabled: false } : a,
        );
        await saveAlarms(savedAlarms);
        AlarmModule.clearFiredOneShots(fired);
      }

      console.log('Loaded alarms from storage:', savedAlarms);
      setAlarms(savedAlarms);
      setHasLoaded(true);
    } catch (error) {
      console.error('Failed to load alarms:', error);
      Alert.alert('Error', 'Failed to load alarms, please restart the app.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Schedule all enabled alarms in the native module
  const scheduleAlarms = useCallback(async () => {
    try {
      AlarmModule.setAlarms(alarms.filter((a) => a.enabled).map(toNativeAlarm));
    } catch (error) {
      console.error('Failed to schedule alarms:', error);
      Alert.alert('Error', 'Failed to schedule alarms, please try again.');
    }
  }, [alarms]);

  // Reload when an alarm rings while the app is open
  useEffect(() => {
    const subscription = AlarmModule.addListener('onAlarmFired', loadAlarms);
    return () => subscription.remove();
  }, [loadAlarms]);

  // Reload when the app is opened again
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') loadAlarms();
    });
    return () => subscription.remove();
  }, [loadAlarms]);

  // Effect to initialize notifications and permissions
  useEffect(() => {
    const initializeApp = async () => {
      try {
        // Needed to show the Stop button and the full-screen alarm
        let { granted } = await Notifications.getPermissionsAsync();
        if (!granted) {
          ({ granted } = await Notifications.requestPermissionsAsync());
        }
        if (!granted) {
          Alert.alert(
            'Notifications Permissions',
            'Please enable notifications to use alarms',
            [{ text: 'OK' }],
          );
        }
      } catch (error) {
        console.error('Failed to request notification permission:', error);
      }

      try {
        // Remove what older versions scheduled through expo-notifications
        await Notifications.cancelAllScheduledNotificationsAsync();
        await Notifications.deleteNotificationChannelAsync('alarm-v1');
      } catch (error) {
        console.error('Failed to remove old notifications:', error);
      }

      await loadAlarms();
    };

    initializeApp();
  }, [loadAlarms]);

  // Effect to reschedule alarms when the alarms state changes
  useEffect(() => {
    if (hasLoaded && !isLoading) {
      scheduleAlarms();
    }
  }, [scheduleAlarms, isLoading, hasLoaded]);

  // Create a new alarm - rewritten to be more robust
  const createAlarm = useCallback(
    async (newAlarm: Alarm) => {
      console.log('AlarmsContext: Creating alarm - started', newAlarm);

      if (!newAlarm || !newAlarm.id || !newAlarm.time) {
        console.error('Invalid alarm data provided:', newAlarm);
        Alert.alert('Error', 'Invalid alarm data provided');
        throw new Error('Invalid alarm data');
      }

      try {
        // First get current alarms to ensure we have the latest
        const currentAlarms = await getAlarms();
        console.log('Current alarms before adding new one:', currentAlarms);

        // Create updated list with new alarm
        const updatedAlarms = [...currentAlarms, newAlarm];
        console.log('New alarm list to save:', updatedAlarms);

        // Save to AsyncStorage
        await saveAlarms(updatedAlarms);
        console.log('Alarms saved to storage successfully');

        // Update local state
        setAlarms(updatedAlarms);
        console.log('Local state updated with new alarm');

        // Show toast notification
        Toast.show({
          type: 'success',
          text1: 'Alarm Created',
          text2: ringsInText(newAlarm),
          position: 'bottom',
          visibilityTime: 4000,
        });

        // Return void instead of true to match the function signature
        return;
      } catch (error) {
        console.error('Failed to create alarm:', error);
        if (error instanceof Error) {
          console.error('Error details:', error.message, error.stack);
        }
        Alert.alert('Error', 'Failed to save alarm. Please try again.');
        throw error;
      }
    },
    [], // Removed alarms dependency to avoid stale data
  );

  // Delete an alarm
  const deleteAlarm = useCallback(
    async (id: string) => {
      try {
        const updatedAlarms = alarms.filter((alarm) => alarm.id !== id);
        await saveAlarms(updatedAlarms);
        setAlarms(updatedAlarms);

        Toast.show({
          type: 'success',
          text1: 'Alarm Deleted',
          position: 'bottom',
        });
      } catch (error) {
        console.error('Failed to delete alarm:', error);
        Alert.alert('Error', 'Failed to delete alarm, please try again.');
      }
    },
    [alarms],
  );

  // Delete multiple alarms
  const deleteMultipleAlarms = useCallback(
    async (ids: string[]) => {
      try {
        const updatedAlarms = alarms.filter((alarm) => !ids.includes(alarm.id));
        await saveAlarms(updatedAlarms);
        setAlarms(updatedAlarms);

        Toast.show({
          type: 'success',
          text1: `${ids.length} Alarms Deleted`,
          position: 'bottom',
        });
      } catch (error) {
        console.error('Failed to delete alarms:', error);
        Alert.alert('Error', 'Failed to delete alarms, please try again.');
      }
    },
    [alarms],
  );

  // Toggle alarm enabled state
  const toggleAlarm = useCallback(
    async (id: string) => {
      try {
        const alarm = alarms.find((a) => a.id === id);
        if (!alarm) return;

        const updatedAlarm = { ...alarm, enabled: !alarm.enabled };
        const updatedAlarms = alarms.map((a) =>
          a.id === id ? updatedAlarm : a,
        );

        await saveAlarms(updatedAlarms);
        setAlarms(updatedAlarms);

        Toast.show({
          type: 'info',
          text1: updatedAlarm.enabled ? 'Alarm Enabled' : 'Alarm Disabled',
          text2: updatedAlarm.enabled
            ? ringsInText(updatedAlarm)
            : `Alarm for ${updatedAlarm.time} has been disabled.`,
          position: 'bottom',
        });
      } catch (error) {
        console.error('Failed to toggle alarm:', error);
        Alert.alert('Error', 'Failed to update alarm, please try again.');
      }
    },
    [alarms],
  );

  // Add updateAlarm function
  const updateAlarm = useCallback(
    async (id: string, updatedData: Partial<Alarm>) => {
      try {
        const alarm = alarms.find((a) => a.id === id);
        if (!alarm) {
          throw new Error(`Alarm with id ${id} not found`);
        }

        const updatedAlarm = { ...alarm, ...updatedData };
        const updatedAlarms = alarms.map((a) =>
          a.id === id ? updatedAlarm : a,
        );

        await saveAlarms(updatedAlarms);
        setAlarms(updatedAlarms);

        Toast.show({
          type: 'success',
          text1: 'Alarm Updated',
          text2: updatedAlarm.enabled ? ringsInText(updatedAlarm) : 'Alarm is off',
          position: 'bottom',
        });
      } catch (error) {
        console.error('Failed to update alarm:', error);
        Alert.alert('Error', 'Failed to update alarm, please try again.');
        throw error;
      }
    },
    [alarms],
  );

  // From a backup file. "add" keeps the current alarms and skips ones already
  // here (same id). Returns how many alarms were added or restored.
  const importAlarms = useCallback(
    async (imported: Alarm[], mode: 'replace' | 'add') => {
      const current = await getAlarms();
      const currentIds = new Set(current.map((a) => a.id));
      const added =
        mode === 'replace'
          ? imported
          : imported.filter((a) => !currentIds.has(a.id));
      const updatedAlarms = mode === 'replace' ? imported : [...current, ...added];
      await saveAlarms(updatedAlarms);
      // Changing the list makes the effect above schedule them in native
      setAlarms(updatedAlarms);
      return added.length;
    },
    [],
  );

  return (
    <AlarmsContext.Provider
      value={{
        alarms,
        isLoading,
        createAlarm,
        deleteAlarm,
        deleteMultipleAlarms,
        toggleAlarm,
        updateAlarm,
        loadAlarms,
        importAlarms,
      }}
    >
      {children}
    </AlarmsContext.Provider>
  );
};

export const useAlarms = () => {
  const context = useContext(AlarmsContext);
  if (!context) {
    throw new Error('useAlarms must be used within an AlarmsProvider');
  }
  return context;
};

// Add default export
export default AlarmsContext;
