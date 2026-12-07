import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Alarm } from './storage';
import { isDateString } from './alarmDate';

const BACKUP_VERSION = 1;
const VALID_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MAX_FILE_BYTES = 1_000_000;
const MAX_LABEL_LENGTH = 100;

type Backup = {
  app: 'thats-the-sound-of-the-alarm';
  version: number;
  exportedAt: string;
  alarms: Alarm[];
};

/** Save the alarms to a JSON file and open the share sheet (Drive, e-mail, ...). */
export async function exportAlarms(alarms: Alarm[]): Promise<void> {
  const backup: Backup = {
    app: 'thats-the-sound-of-the-alarm',
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    alarms,
  };
  const date = backup.exportedAt.slice(0, 10);
  const uri = `${FileSystem.cacheDirectory}alarms-${date}.json`;
  await FileSystem.writeAsStringAsync(uri, JSON.stringify(backup, null, 2));
  await Sharing.shareAsync(uri, {
    mimeType: 'application/json',
    dialogTitle: 'Save alarm backup',
  });
}

/**
 * Let the user pick a backup file and read the alarms in it.
 * Returns null if the user cancels. Throws if the file is not a valid backup.
 */
export async function pickBackup(): Promise<Alarm[] | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
  });
  if (result.canceled) return null;

  const size = result.assets[0].size;
  if (size !== undefined && size > MAX_FILE_BYTES) {
    throw new Error('The file is too big to be an alarm backup.');
  }
  const text = await FileSystem.readAsStringAsync(result.assets[0].uri);
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('The file is not a valid backup (not JSON).');
  }
  const alarms = (data as Partial<Backup>)?.alarms;
  if (!Array.isArray(alarms) || !alarms.every(isAlarm)) {
    throw new Error('The file is not a valid alarm backup.');
  }
  if (new Set(alarms.map((a) => a.id)).size !== alarms.length) {
    throw new Error('The file has two alarms with the same id.');
  }
  // Keep only the known fields, so nothing else from the file is stored
  return alarms.map(({ id, time, label, enabled, days, date }) => ({
    id,
    time,
    label,
    enabled,
    days,
    ...(date === undefined ? {} : { date }),
  }));
}

// Check every field, so a broken file can never schedule a broken alarm
function isAlarm(value: unknown): value is Alarm {
  const a = value as Alarm;
  return (
    typeof a === 'object' &&
    a !== null &&
    typeof a.id === 'string' &&
    a.id.length > 0 &&
    typeof a.time === 'string' &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(a.time) &&
    typeof a.label === 'string' &&
    a.label.length <= MAX_LABEL_LENGTH &&
    typeof a.enabled === 'boolean' &&
    Array.isArray(a.days) &&
    a.days.every((d) => VALID_DAYS.includes(d)) &&
    (a.date === undefined || isDateString(a.date))
  );
}
