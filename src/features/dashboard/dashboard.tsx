import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Activity, CalendarDays, Check, ChevronLeft, ChevronRight, Droplets, MessageCircle, Minus, Plus } from 'lucide-react-native';
import { router } from 'expo-router';
import { DateModal } from '@/components/calendar';
import { Button, IconButton, Panel, Screen, T } from '@/components/ui';
import { confirm, safely } from '@/components/feedback';
import { shiftDay } from '@/domain/dates';
import { sum } from '@/domain/nutrition';
import { useActiveDay } from '@/hooks/use-day';
import { formatDate, number } from '@/i18n/locale';
import { targetFor, useLog, useRepo } from '@/stores/use-log';
import { usePalette } from '@/theme/palette';
import { Intake } from './intake';
import { Meals } from './meals';

export function Dashboard() {
  const p = usePalette();
  const repo = useRepo();
  const refresh = useLog(state => state.refresh);
  const profile = useLog(state => state.profile);
  const goals = useLog(state => state.goals);
  const revision = useLog(state => state.revision);
  const manual = useLog(state => state.settings.cutoff === 'manual');
  const chosen = useLog(state => state.openedDate);
  const setDate = useLog(state => state.openDate);
  const active = useActiveDay();
  const day = chosen ?? active;
  const [calendar, showCalendar] = useState(false);
  const { entries, water, closed } = useMemo(() => ({
    entries: repo.entries(day), water: repo.water(day), closed: repo.isClosed(day),
  }), [repo, day, revision]);
  const total = sum(entries.map(entry => entry.total));
  const targets = targetFor(goals, day);
  const selectDay = (date: string) => setDate(date === active ? null : date);
  const changeWater = (add: boolean) => safely(() => {
    if (add) repo.addWater(day, 250); else repo.undoWater(day);
    refresh();
  });

  if (!profile || !targets) return null;
  return <Screen>
    <View className="gap-3">
      <View className="flex-row items-center gap-2">
        <Activity size={19} color={p.accent} strokeWidth={2.5} /><T size={14} weight="heavy" style={{flex:1}}>MacroLog</T>
        <IconButton icon={MessageCircle} label="Mi asistente" accent onPress={()=>router.push('/food/asistente')} />
      </View>
      <T size={32} weight="heavy" style={{ letterSpacing: -1.4 }} accessibilityRole="header">Hola, {profile.name.split(' ')[0]}</T>
    </View>
    <View className="flex-row items-center gap-2">
      <IconButton icon={ChevronLeft} label="Día anterior" onPress={() => selectDay(shiftDay(day, -1))} />
      <Pressable className="min-h-[44px] flex-1 flex-row items-center justify-center gap-2 rounded-[14px] px-2 active:opacity-60"
        accessibilityRole="button" onPress={() => showCalendar(true)} style={{ backgroundColor: p.raised }}>
        <CalendarDays size={15} color={p.accent} />
        <T size={13} weight="strong" style={{ textTransform: 'capitalize', flexShrink: 1 }}>{day === active ? 'Hoy · ' : ''}{formatDate(day)}</T>
      </Pressable>
      <IconButton icon={ChevronRight} label="Día siguiente" onPress={() => selectDay(shiftDay(day, 1))} />
    </View>
    {day !== active && <Button label="Volver al día actual" onPress={() => setDate(null)} tone="quiet" />}
    <Intake total={total} goal={targets} />
    <View className="flex-row flex-wrap gap-x-5 gap-y-2">
      <T size={12} color={p.muted}>Azúcares <T weight="strong" size={12}>{total.sugar === null ? '—' : number(total.sugar)} / {number(targets.sugar)} g</T></T>
      <T size={12} color={p.muted}>Fibra <T weight="strong" size={12}>{total.fiber === null ? '—' : number(total.fiber)} / {number(targets.fiber)} g</T></T>
      {(total.sugar === null || total.fiber === null) && <T size={11} color={p.muted}>— Faltan datos en uno o más alimentos.</T>}
    </View>
    <Panel style={{ padding: 15 }}>
      <View className="flex-row flex-wrap items-center gap-2.5">
        <Droplets color={p.water} size={22} />
        <View className="flex-1 gap-1">
          <T size={14} weight="strong">Agua</T>
          <T size={11} color={p.muted}>{number(water, 0)} / {number(targets.water, 0)} ml</T>
        </View>
        <IconButton icon={Minus} label="Deshacer último vaso" disabled={!water} onPress={() => changeWater(false)} />
        <IconButton icon={Plus} label="Añadir 250 mililitros" accent onPress={() => changeWater(true)} />
      </View>
      <View className="h-1.5 overflow-hidden rounded-full" style={{ backgroundColor: p.track }}>
        <View className="h-full rounded-full" style={{ backgroundColor: p.water, width: `${Math.min(1, water / targets.water) * 100}%` }} />
      </View>
    </Panel>
    <Button label="Registrar alimento" icon={Plus} onPress={() => router.navigate('/registrar')} />
    <Meals entries={entries} day={day} />
    {closed && <T size={13} color={p.muted}>Día finalizado</T>}
    {manual && day === active && <Button label="Finalizar día" icon={Check} tone="secondary" onPress={() => confirm(
      '¿Finalizar el día?', 'Los registros nuevos pasarán al siguiente día nutricional. Puedes seguir editando este diario.',
      () => { repo.closeDay(day); setDate(null); refresh(); }, 'Finalizar', false,
    )} />}
    {calendar && <DateModal date={day} onClose={() => showCalendar(false)} onSelect={selectDay} />}
  </Screen>;
}
