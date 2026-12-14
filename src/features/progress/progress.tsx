import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Plus, Scale } from 'lucide-react-native';
import { router } from 'expo-router';
import { Button, Choices, Empty, PageTitle, Panel, Screen, SectionTitle, T } from '@/components/ui';
import { Row } from '@/components/row';
import { TrendChart } from '@/components/trend-chart';
import { daysBetween, localDate, shiftDay } from '@/domain/dates';
import { weightTrend } from '@/domain/progress';
import { formatDate, number, slots } from '@/i18n/locale';
import { useLog, useRepo } from '@/stores/use-log';
import { usePalette } from '@/theme/palette';

export function Progress() {
  const p = usePalette();
  const repo = useRepo();
  const revision = useLog(state => state.revision);
  const profile = useLog(state => state.profile);
  const [focus, setFocus] = useState<string | null>(null);
  const [window, setWindow] = useState<'30' | '90'>('30');
  const [mode, setMode] = useState<'daily' | 'average'>('average');
  const [limit, setLimit] = useState(12);
  const entries = useMemo(() => repo.weights({limit:limit+1}), [repo, revision, limit]);
  const latest = entries[0];
  const end = latest && latest.date > localDate() ? latest.date : localDate();
  const start = shiftDay(end, 1 - Number(window));
  const trend = useMemo(() => weightTrend(repo.weights({since:shiftDay(start,-6)})), [repo, revision, start]);
  if (!profile) return null;
  const current = latest?.kg ?? profile.initialWeight;
  const change = current - profile.initialWeight;
  const selected = focus ?? latest?.date ?? localDate();
  const points = new Map(trend.map(point => [point.date, point]));
  const chart = daysBetween(start, end).map(date => {
    const point = points.get(date);
    return { date, value: point ? mode === 'average' ? point.average : point.value : null };
  });
  const bmi = current / ((profile.height / 100) ** 2);

  return <Screen>
    <PageTitle title="Progreso" detail="Consulta la evolución de tus mediciones." />
    <Panel>
      <View className="flex-row items-center gap-2"><Scale color={p.accent} size={19} /><T weight="strong">Peso actual</T></View>
      <T size={36} weight="heavy" style={{ letterSpacing: -1.4 }}>{number(current, 2)} <T size={16} color={p.muted}>kg</T></T>
      <View className="flex-row flex-wrap justify-between gap-3">
        <T size={12} color={p.muted}>Inicio <T size={13} weight="strong">{number(profile.initialWeight, 2)} kg</T></T>
        <T size={12} color={p.muted}>Meta <T size={13} weight="strong">{number(profile.targetWeight, 2)} kg</T></T>
        <T size={12} color={p.muted}>Cambio <T size={13} weight="strong">{change > 0 ? '+' : ''}{number(change, 2)} kg</T></T>
        <T size={12} color={p.muted}>IMC <T size={13} weight="strong">{number(bmi)}</T></T>
      </View>
    </Panel>
    <Button label="Registrar peso" icon={Plus} onPress={() => router.push('/body/peso')} />
    <SectionTitle title="Evolución del peso" />
    {entries.length ? <>
      <Panel>
        <Choices items={[{ value: '30', label: '30 días' }, { value: '90', label: '90 días' }]} value={window} onChange={setWindow} />
        <Choices items={[{ value: 'daily', label: 'Media diaria' }, { value: 'average', label: 'Promedio de 7 días' }]} value={mode} onChange={setMode} />
        {chart.some(point => point.value !== null)
          ? <TrendChart points={chart} selected={selected} onSelect={setFocus} unit="kg" />
          : <T color={p.muted} size={13}>No hay mediciones en este intervalo.</T>}
      </Panel>
      <View className="gap-2">
        <SectionTitle title="Mediciones" />
        {entries.slice(0, limit).map(entry => <Row key={entry.id}
          title={`${number(entry.kg, 2)} kg`}
          detail={[
            formatDate(entry.date), slots[entry.slot], entry.time, entry.fat === null ? null : `${number(entry.fat)} % grasa`,
            entry.waist === null ? null : `${number(entry.waist)} cm cintura`,
          ].filter(Boolean).join(' · ')}
          onPress={() => router.push({ pathname: '/body/peso', params: { id: entry.id } })} />)}
        {entries.length > limit && <Button label="Ver más mediciones" tone="secondary" onPress={() => setLimit(limit + 12)} />}
      </View>
    </> : <Empty icon={Scale} title="Aún no hay mediciones" detail="Registra tu peso para ver la tendencia y el promedio móvil de siete días." />}
  </Screen>;
}
