import type { Settings } from './models';

export function localDate(now = new Date()): string {
  const two = (value: number) => String(value).padStart(2, '0');
  return [now.getFullYear(), two(now.getMonth() + 1), two(now.getDate())].join('-');
}

export function dateObject(day: string): Date {
  const [year = 1970, month = 1, date = 1] = day.split('-').map(Number);
  return new Date(year, month - 1, date, 12);
}

export function isDate(day: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && localDate(dateObject(day)) === day;
}

export function shiftDay(day: string, offset: number): string {
  const date = dateObject(day);
  date.setDate(date.getDate() + offset);
  return localDate(date);
}

export function shiftMonth(day: string, offset: number): string {
  const date = dateObject(day);
  return localDate(new Date(date.getFullYear(), date.getMonth() + offset, 1, 12));
}

export function nutritionDay(settings: Settings, now = new Date()): string {
  const day = localDate(now);
  if (settings.cutoff === 'manual') return settings.manualDay ?? day;
  if (settings.cutoff === 'midnight') return day;
  const [hours = 0, minutes = 0] = settings.cutoffTime.split(':').map(Number);
  return now.getHours() * 60 + now.getMinutes() < hours * 60 + minutes ? shiftDay(day, -1) : day;
}

export function nextManualDay(day: string, now = new Date()): string {
  const next = shiftDay(day, 1);
  const today = localDate(now);
  return next > today ? next : today;
}

export function period(day: string, unit: 'week' | 'month') {
  if (unit === 'month') {
    const start = day.slice(0, 7) + '-01';
    return { start, end: shiftDay(shiftMonth(start, 1), -1) };
  }
  const monday = shiftDay(day, -((dateObject(day).getDay() + 6) % 7));
  return { start: monday, end: shiftDay(monday, 6) };
}

export function daysBetween(start: string, end: string): string[] {
  const days: string[] = [];
  for (let day = start; day <= end; day = shiftDay(day, 1)) days.push(day);
  return days;
}

export function calendarDays(month: string): string[] {
  const { start, end } = period(month, 'month');
  const monday = period(start, 'week').start;
  return daysBetween(monday, period(end, 'week').end);
}
