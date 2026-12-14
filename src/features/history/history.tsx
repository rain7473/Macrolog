import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { ArrowUpRight, ChartNoAxesColumnIncreasing } from 'lucide-react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Calendar } from '@/components/calendar';
import { Empty, Button, Choices, PageTitle, Panel, Screen, SectionTitle, T } from '@/components/ui';
import { TrendChart } from '@/components/trend-chart';
import { daysBetween, period, shiftDay } from '@/domain/dates';
import { dailyAverage, withinGoal } from '@/domain/nutrition';
import { useActiveDay } from '@/hooks/use-day';
import { formatDate, number, nutrientNames } from '@/i18n/locale';
import { targetFor, useLog, useRepo } from '@/stores/use-log';
import { usePalette } from '@/theme/palette';

const metrics = ['kcal', 'protein', 'carbs', 'fat', 'sugar'] as const;
const metricOptions = metrics.map(value => ({ value, label: nutrientNames[value] }));

export function History() {
  const p = usePalette();
  const repo = useRepo();
  const revision = useLog(state => state.revision);
  const goals = useLog(state => state.goals);
  const openDate = useLog(state => state.openDate);
  const active = useActiveDay();
  const [selected, setSelected] = useState(active);
  const [month, setMonth] = useState(active);
  const {weekly} = useLocalSearchParams<{weekly?:string}>();
  const [unit, setUnit] = useState<'week' | 'month'>('week');
  const [metric, setMetric] = useState<typeof metrics[number]>('kcal');

  useEffect(() => {
    if (!weekly) return;
    setUnit('week');
    setSelected(active);
    setMonth(active);
    router.setParams({weekly:undefined});
  }, [weekly,active]);

  const { rows, previous, marked, range } = useMemo(() => {
    const range = period(selected, unit);
    const rows = repo.dayTotals(range);
    return {
      rows, range,
      previous: repo.dayTotals(period(shiftDay(range.start, -1), unit)),
      marked: new Set(repo.dayTotals(period(month, 'month')).map(row => row.date)),
    };
  }, [repo, selected, month, unit, revision]);

  function select(day: string) {
    setSelected(day);
    setMonth(day);
  }
  const avg = dailyAverage(rows);
  const priorAvg = dailyAverage(previous);
  const onGoal = rows.filter(row => {
    const target = targetFor(goals, row.date);
    return target && withinGoal(row.kcal, target.kcal);
  }).length;
  const days = new Map(rows.map(row => [row.date, row]));
  const chart = daysBetween(range.start, range.end).map(date => ({ date, value: days.get(date)?.[metric] ?? null }));
  const day = days.get(selected);
  const chartUnit = metric === 'kcal' ? 'kcal' : 'g';
  const current = avg?.[metric], previousValue = priorAvg?.[metric];
  const difference = current != null && previousValue != null ? current - previousValue : null;

  return <Screen>
    <PageTitle title="Historial" detail="Consulta y compara los días de tu diario." />
    <Panel style={{ padding: 15 }}>
      <Calendar month={month} date={selected} onMonth={setMonth} marked={marked} onSelect={select} />
    </Panel>
    <View className="gap-2">
      <SectionTitle title={formatDate(selected, { day: 'numeric', month: 'long' })} />
      <T size={13} color={p.muted}>{day ? `${number(day.kcal)} kcal · ${day.count} ${day.count === 1 ? 'registro' : 'registros'}` : 'Sin alimentos registrados'}</T>
      <Button label="Abrir diario del día" icon={ArrowUpRight} tone="secondary" onPress={() => {
        openDate(selected === active ? null : selected);
        router.navigate('/');
      }} />
    </View>
    <Choices items={[{ value: 'week', label: 'Semana' }, { value: 'month', label: 'Mes' }]} value={unit} onChange={setUnit} />
    <View className="gap-1">
      <SectionTitle title={unit === 'week' ? 'Resumen semanal' : 'Resumen mensual'} />
      <T size={12} color={p.muted}>{formatDate(range.start, { day: 'numeric', month: 'short' })} – {formatDate(range.end, { day: 'numeric', month: 'short' })}</T>
    </View>
    {avg ? <Panel>
      <Choices items={metricOptions} value={metric} onChange={setMetric} />
      <TrendChart mode="bar" points={chart} selected={selected} onSelect={select} unit={chartUnit} />
      <View className="gap-3">
        {metrics.map(key => <View key={key} className="flex-row justify-between gap-2">
          <T size={13} color={p.muted}>{nutrientNames[key]} promedio</T>
          <T size={13} weight="strong">{avg[key] === null ? 'Sin datos' : number(avg[key]) + (key === 'kcal' ? ' kcal' : ' g')}</T>
        </View>)}
        {rows.some(row => metrics.some(key => row[key] === null)) && <T size={12} color={p.muted}>Cada promedio incluye solo los días con datos completos para ese nutriente.</T>}
        <T size={12} color={p.muted}>{onGoal} de {rows.length} días con registro dentro de ±5 % de su meta calórica.</T>
        <T size={12} color={p.muted}>{difference === null
          ? 'Sin datos suficientes para comparar.'
          : `${nutrientNames[metric]}: ${difference > 0 ? '+' : ''}${number(difference)} ${chartUnit}/día frente al periodo anterior.`}</T>
      </View>
    </Panel> : <Empty icon={ChartNoAxesColumnIncreasing} title="Sin datos para este periodo" detail="Los promedios se calculan con los días que tienen alimentos registrados." />}
  </Screen>;
}
