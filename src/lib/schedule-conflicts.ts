export function parseTimeToMinutes(value: string): number | null {
  const time = value.trim().match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
  if (!time) return null;

  const hour = Number(time[1]);
  const minute = Number(time[2]);
  if (minute > 59) return null;

  if (time[3]) {
    if (hour < 1 || hour > 12) return null;
    const normalizedHour = hour % 12 + (time[3].toUpperCase() === "PM" ? 12 : 0);
    return normalizedHour * 60 + minute;
  }

  if (hour > 23) return null;
  return hour * 60 + minute;
}

export function hasTimeOverlap(
  firstStart: number,
  firstEnd: number,
  secondStart: number,
  secondEnd: number
): boolean {
  return firstStart < secondEnd && secondStart < firstEnd;
}

export function parseTimeRange(value: string): { start: number; end: number } | null {
  const parts = value.split(/\s*-\s*/);
  if (parts.length !== 2) return null;
  const start = parseTimeToMinutes(parts[0]);
  const end = parseTimeToMinutes(parts[1]);
  if (start === null || end === null || start >= end) return null;
  return { start, end };
}
