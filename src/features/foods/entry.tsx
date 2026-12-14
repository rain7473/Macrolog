import { useState } from 'react';
import type { Draft } from './draft';
import { Image, Switch, View } from 'react-native';
import { Copy, NotebookPen, Save, Trash2 } from 'lucide-react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { DateField, FormChoices, FormInput } from '@/components/forms';
import { Button, Empty, PageTitle, Panel, Screen, T } from '@/components/ui';
import { confirm, safely } from '@/components/feedback';
import { type Entry, type Food, MEALS, type Meal } from '@/domain/models';
import { isDate } from '@/domain/dates';
import { portion } from '@/domain/nutrition';
import { useActiveDay } from '@/hooks/use-day';
import { mealNames, number, quantities } from '@/i18n/locale';
import { entrySchema, nutritionSchema } from '@/schemas/forms';
import { useLog, useRepo } from '@/stores/use-log';
import { usePalette } from '@/theme/palette';
import { FoodFields, foodValues, type EntryValues } from './food-fields';

const mealOptions = MEALS.map(value => ({ value, label: mealNames[value] }));

export function EntryEditor({ entry, food, day, meal, draft, next, step, cancel }: {
  entry?: Entry; food?: Food; day: string; meal: Meal; draft?: Draft;
  next?: () => void; step?: string; cancel?: () => void;
}) {
  const repo = useRepo();
  const p = usePalette();
  const refresh = useLog(state => state.refresh);
  const active = useActiveDay();
  const openDate = useLog(state => state.openDate);
  const saveDefaults = draft?.values ?? foodValues(entry ?? food);
  const [photo] = useState(() => draft?.photo ?? (entry && repo.entryPhoto(entry.id)));
  const [keepPhoto, setKeepPhoto] = useState(!!entry && !!photo);
  const form = useForm<EntryValues, unknown, z.output<typeof entrySchema>>({
    resolver: zodResolver(entrySchema),
    defaultValues: { ...saveDefaults, date: entry?.date ?? day, meal: entry?.meal ?? meal,
      quantity: draft?.quantity ?? (entry ? String(entry.quantity) : saveDefaults.basis === 'grams' ? '100' : '1'), saveToCatalog: draft?.toCatalog ?? false },
  });
  const values = useWatch({ control: form.control });
  const preview = nutritionSchema.safeParse(values.nutrition);
  const quantity = Number(values.quantity?.replace(',', '.'));
  const basis = values.basis ?? 'grams';
  const grams = Number(values.gramsPerServing?.replace(',', '.')) || null;
  const scaled = preview.success && quantity > 0 && quantity <= 10000 ? portion({ basis, gramsPerServing: grams, nutrition: preview.data }, quantity) : null;
  const clearReference = () => {
    form.setValue('nutrition', foodValues().nutrition);
    form.setValue('gramsPerServing', '');
    form.setValue('source', 'manual');
    form.setValue('sourceNote', '');
  };

  return <Screen bottom>
    <PageTitle back title={entry ? 'Editar registro' : draft ? 'Revisar alimento' : 'Registrar alimento'} detail={step ?? 'Añade lo que consumiste y revisa el cálculo.'} />
    {draft && <Panel style={{ backgroundColor: p.accentSoft }}>
      <T weight="strong" color={p.accent}>{draft.notice}</T>
      {draft.values.source === 'estimate' && <T size={13}>Comprueba la cantidad y los nutrientes antes de guardar. Los resultados son aproximados.</T>}
      <View className="flex-row flex-wrap gap-2">
        {next && <Button label="Omitir este alimento" tone="quiet" onPress={next} />}
        {cancel && <Button label="Volver al origen" tone="quiet" onPress={cancel} />}
      </View>
    </Panel>}
    {photo && <View className="gap-2">
      <Image source={{uri:'data:image/jpeg;base64,' + photo}} style={{width:'100%',height:180,borderRadius:20}} />
      <View className="flex-row items-center gap-2">
        <T style={{flex:1}}>Conservar foto solo en este dispositivo</T>
        <Switch accessibilityLabel="Conservar foto" value={keepPhoto} onValueChange={setKeepPhoto} />
      </View>
    </View>}
    <Controller name="date" control={form.control} render={({ field }) => <DateField date={field.value} onChange={field.onChange} />} />
    <FormChoices control={form.control} name="meal" items={mealOptions} label="Comida" />
    <FormInput control={form.control} name="quantity" label={`Cantidad consumida (${quantities[basis]})`} numeric />
    {scaled && <Panel style={{ backgroundColor: p.accentSoft }}>
      <T size={16} weight="strong" color={p.accent}>{number(scaled.total.kcal, 1)} kcal en este registro</T>
      <T size={12} color={p.muted}>{[
        'Proteína ' + number(scaled.total.protein) + ' g',
        scaled.total.carbs !== null && 'Carbos ' + number(scaled.total.carbs) + ' g',
        scaled.total.fat !== null && 'Grasa ' + number(scaled.total.fat) + ' g',
      ].filter(Boolean).join(' · ')}</T>
      {scaled.consumedGrams !== null && basis !== 'grams' && <T size={12} color={p.muted}>Peso calculado: {number(scaled.consumedGrams)} g</T>}
    </Panel>}
    <FoodFields control={form.control} onBasisChange={clearReference} />
    {!entry && !food && !draft?.foodId && <Controller name="saveToCatalog" control={form.control} render={({ field }) => (
      <View className="flex-row items-center justify-between gap-2">
        <T size={14} weight="strong" style={{ flex: 1 }}>Guardar también en mi catálogo</T>
        <Switch value={field.value} onValueChange={field.onChange} accessibilityLabel="Guardar en el catálogo"
          trackColor={{ true: p.accentSoft, false: p.track }} thumbColor={field.value ? p.accent : p.muted} />
      </View>
    )} />}
    <Button label={next ? 'Guardar y continuar' : 'Guardar registro'} icon={Save} onPress={form.handleSubmit(value => safely(() => {
      repo.saveEntry({ ...value, gramsPerServing: value.basis === 'grams' ? null : value.gramsPerServing, foodId: entry?.foodId ?? food?.id ?? draft?.foodId ?? null },
        { id: entry?.id, saveToCatalog: value.saveToCatalog, photo: photo ? keepPhoto ? photo : null : undefined });
      openDate(value.date === active ? null : value.date);
      refresh();
      if (next) next(); else router.dismissTo('/');
    }))} />
    {entry && <>
      <Button label="Duplicar registro" icon={Copy} tone="secondary" onPress={() => safely(() => {
        const id = repo.saveEntry(entry);
        refresh();
        router.replace({ pathname: '/food/entrada', params: { id } });
      })} />
      <Button label="Eliminar registro" icon={Trash2} tone="danger" onPress={() => confirm(
        '¿Eliminar el registro?', 'Se actualizarán los totales de esta fecha.',
        () => { repo.deleteEntry(entry.id); refresh(); router.back(); },
      )} />
    </>}
  </Screen>;
}

export function EntryScreen() {
  const { id, foodId, day, meal } = useLocalSearchParams<{ id?: string; foodId?: string; day?: string; meal?: Meal }>();
  const repo = useRepo();
  const active = useActiveDay();
  const opened = useLog(state => state.openedDate);
  const entry = id ? repo.entry(id) : null;
  const food = foodId ? repo.food(foodId) : null;
  if ((id && !entry) || (foodId && !food)) return <Screen bottom>
    <PageTitle back title="Registro" /><Empty icon={NotebookPen} title="Registro no disponible" detail="Vuelve al diario para elegir otro alimento." />
  </Screen>;
  return <EntryEditor key={id ?? foodId ?? 'manual'} entry={entry ?? undefined} food={food ?? undefined}
    day={day && isDate(day) ? day : opened ?? active} meal={meal && MEALS.includes(meal) ? meal : 'breakfast'} />;
}
