import { NativeModule, requireNativeModule } from 'expo';

export type NativeAlarm = {
  id: string;
  hour: number;
  minute: number;
  days: number[]; // Calendar: 1 = Sun ... 7 = Sat, empty = one-time
  label: string;
};

type AlarmModuleEvents = {
  onAlarmFired: () => void;
};

declare class AlarmModule extends NativeModule<AlarmModuleEvents> {
  setAlarms(alarms: NativeAlarm[]): void;
  getRisingVolume(): boolean;
  setRisingVolume(enabled: boolean): void;
  getVibration(): boolean;
  setVibration(enabled: boolean): void;
  isIgnoringBatteryOptimizations(): boolean;
  requestIgnoreBatteryOptimizations(): void;
  /** Returns when the timer rings, in epoch millis. */
  startTimer(seconds: number): number;
  cancelTimer(): void;
  /** Epoch millis, or null when no timer runs. */
  getTimerEnd(): number | null;
  canUseFullScreenIntent(): boolean;
  openFullScreenIntentSettings(): void;
  getFiredOneShots(): string[];
  clearFiredOneShots(ids: string[]): void;
}

// This call loads the native module object from the JSI.
export default requireNativeModule<AlarmModule>('AlarmModule');
