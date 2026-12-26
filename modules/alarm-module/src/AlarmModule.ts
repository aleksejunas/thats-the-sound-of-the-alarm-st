import { NativeModule, requireNativeModule } from 'expo';

export type NativeAlarm = {
  id: string;
  hour: number;
  minute: number;
  days: number[]; // Calendar: 1 = Sun ... 7 = Sat, empty = one-time
  label: string;
  date?: string; // "yyyy-mm-dd": ring once on that day
};

/** The check-in gong. start and end are minutes after midnight. */
export type Gong = {
  enabled: boolean;
  start: number;
  end: number;
  interval: number;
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
  /** Returns when the focus timer rings, in epoch millis. */
  startFocusTimer(seconds: number, label: string): number;
  cancelFocusTimer(): void;
  getFocusTimer(): { endAt: number; label: string } | null;
  canUseFullScreenIntent(): boolean;
  openFullScreenIntentSettings(): void;
  /** Saves and plans the gong. Returns the next gong in epoch millis, or null. */
  setGong(gong: Gong): number | null;
  /** next: the next gong in epoch millis, or null when it is off. */
  getGong(): Gong & { next: number | null };
  getFiredOneShots(): string[];
  clearFiredOneShots(ids: string[]): void;
}

// This call loads the native module object from the JSI.
export default requireNativeModule<AlarmModule>('AlarmModule');
