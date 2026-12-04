// Dates for alarms that ring once on a set day, stored as "yyyy-mm-dd"

const pad = (n: number) => String(n).padStart(2, '0');

/** "2026-12-24" for a Date, in local time. */
export const toDateString = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** The Date at midnight local time for "2026-12-24". */
export const fromDateString = (value: string) => {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
};

/** "Thu 24 Dec" for "2026-12-24". */
export const formatDate = (value: string) =>
  fromDateString(value).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

export const isDateString = (value: unknown) =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
