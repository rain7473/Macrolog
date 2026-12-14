import { Save, Trash2 } from 'lucide-react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { DateField, FormChoices, FormInput } from '@/components/forms';
import { Button, PageTitle, Screen, SectionTitle } from '@/components/ui';
import { confirm, safely } from '@/components/feedback';
import { localDate } from '@/domain/dates';
import { TIME_SLOTS, type WeightEntry } from '@/domain/models';
import { slots } from '@/i18n/locale';
import { weightSchema } from '@/schemas/forms';
import { useLog, useRepo } from '@/stores/use-log';

export function WeightScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const repo = useRepo();
  const entry = id ? repo.weights().find(weight => weight.id === id) : undefined;
  if (id && !entry) return <Screen bottom><PageTitle back title="Medición no disponible" /></Screen>;
  return <WeightEditor key={id ?? 'new'} entry={entry} />;
}

function WeightEditor({ entry }: { entry?: WeightEntry }) {
  const repo = useRepo();
  const refresh = useLog(state => state.refresh);
  const now = new Date();
  const hour = now.getHours();
  const form = useForm<z.input<typeof weightSchema>, unknown, z.output<typeof weightSchema>>({
    resolver: zodResolver(weightSchema),
    defaultValues: {
      date: entry?.date ?? localDate(now), time: entry?.time ?? `${String(hour).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
      slot: entry?.slot ?? (hour < 12 ? 'morning' : hour < 19 ? 'afternoon' : 'night'),
      kg: entry ? String(entry.kg) : '', fat: entry?.fat == null ? '' : String(entry.fat),
      waist: entry?.waist == null ? '' : String(entry.waist),
    },
  });
  return <Screen bottom>
    <PageTitle back title={entry ? 'Editar medición' : 'Registrar peso'} />
    <FormInput control={form.control} name="kg" label="Peso (kg)" numeric />
    <Controller name="date" control={form.control} render={({ field }) => <DateField label="Fecha de la medición" date={field.value} onChange={field.onChange} />} />
    <FormInput control={form.control} name="time" label="Hora (HH:MM)" placeholder="07:30" />
    <FormChoices control={form.control} name="slot" label="Momento del día" items={TIME_SLOTS.map(value => ({ value, label: slots[value] }))} />
    <SectionTitle title="Medidas opcionales" />
    <FormInput control={form.control} name="waist" label="Cintura (cm)" numeric />
    <FormInput control={form.control} name="fat" label="Grasa corporal (%)" numeric />
    <Button label="Guardar medición" icon={Save} onPress={form.handleSubmit(value => safely(() => {
      repo.saveWeight(value, entry?.id);
      refresh();
      router.back();
    }))} />
    {entry && <Button label="Eliminar medición" icon={Trash2} tone="danger" onPress={() => confirm(
      '¿Eliminar la medición?', 'Se actualizarán las gráficas de peso.',
      () => { repo.deleteWeight(entry.id); refresh(); router.back(); },
    )} />}
  </Screen>;
}
