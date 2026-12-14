import { shiftDay } from './dates';
import type { WeightEntry } from './models';
import { round } from './nutrition';

export function weightTrend(entries: WeightEntry[]) {
  const groups = new Map<string, number[]>();
  for (const entry of entries) {
    const readings = groups.get(entry.date) ?? [];
    readings.push(entry.kg);
    groups.set(entry.date, readings);
  }
  const daily = [...groups].sort(([left], [right]) => left.localeCompare(right)).map(([date, readings]) => ({
    date,
    value: readings.reduce((total, kg) => total + kg, 0) / readings.length,
  }));
  let left = 0;
  let runningTotal = 0;
  return daily.map(({ date, value }, right) => {
    runningTotal += value;
    const start = shiftDay(date, -6);
    while (daily[left] && daily[left]!.date < start) {
      runningTotal -= daily[left]!.value;
      left++;
    }
    return { date, value: round(value), average: round(runningTotal / (right - left + 1)) };
  });
}
