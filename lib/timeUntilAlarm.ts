import type { Alarm } from './storage';
import { fromDateString } from './alarmDate';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Same rules as AlarmScheduler.nextTrigger() in the native module
// A dated alarm returns its date even when it has passed: check with isPast()
export const nextRing = (
  { time, days, date }: Pick<Alarm, 'time' | 'days' | 'date'>,
  now: Date,
) => {
  const [hours, minutes] = time.split(':').map(Number);
  if (date) {
    const at = fromDateString(date);
    at.setHours(hours, minutes, 0, 0);
    return at;
  }
  const next = new Date(now);
  next.setHours(hours, minutes, 0, 0);

  while (
    next <= now ||
    (days.length > 0 && !days.includes(DAYS[next.getDay()]))
  ) {
    next.setDate(next.getDate() + 1);
    next.setHours(hours, minutes, 0, 0);
  }
  return next;
};

const plural = (count: number, unit: string) =>
  `${count} ${unit}${count === 1 ? '' : 's'}`;

/** True for a dated alarm whose time has already passed: it would never ring. */
export const isPast = (
  alarm: Pick<Alarm, 'time' | 'days' | 'date'>,
  now = new Date(),
) => nextRing(alarm, now) <= now;

// For example "Rings in 7 hours 5 minutes"
export const ringsInText = (
  alarm: Pick<Alarm, 'time' | 'days' | 'date'>,
  now = new Date(),
) => {
  const total = Math.ceil(
    (nextRing(alarm, now).getTime() - now.getTime()) / 60000,
  );
  const parts = [
    { count: Math.floor(total / 1440), unit: 'day' },
    { count: Math.floor(total / 60) % 24, unit: 'hour' },
    { count: total % 60, unit: 'minute' },
  ];
  return `Rings in ${parts
    .filter(({ count }) => count > 0)
    .map(({ count, unit }) => plural(count, unit))
    .join(' ')}`;
};
