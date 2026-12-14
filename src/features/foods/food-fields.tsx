import { useState } from 'react';
import { Controller, useFormState, useWatch, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import type { z } from 'zod';
import { View } from 'react-native';
import { Button, Choices, Field, SectionTitle, T } from '@/components/ui';
import { OPTIONAL_NUTRIENTS, REQUIRED_NUTRIENTS, type FoodDefinition } from '@/domain/models';
import { basisNames, kinds, nutrientNames, sourceNames, states } from '@/i18n/locale';
import type { entrySchema, foodSchema } from '@/schemas/forms';

export type FoodValues = z.input<typeof foodSchema>;
export type EntryValues = z.input<typeof entrySchema>;

export const basisOptions = [
  { value: 'grams', label: basisNames.grams }, { value: 'unit', label: basisNames.unit }, { value: 'portion', label: basisNames.portion },
] as const;

export function foodValues(food?: FoodDefinition): FoodValues {
  return {
    barcode: food?.barcode, name: food?.name ?? '', brand: food?.brand ?? '', kind: food?.kind ?? 'custom',
    basis: food?.basis ?? 'grams', state: food?.state ?? 'unspecified',
    gramsPerServing: food?.gramsPerServing == null ? '' : String(food.gramsPerServing),
    nutrition: {
      kcal: food ? String(food.nutrition.kcal) : '', protein: food ? String(food.nutrition.protein) : '',
      carbs: String(food?.nutrition.carbs ?? ''), fat: String(food?.nutrition.fat ?? ''),
      sugar: String(food?.nutrition.sugar ?? ''), fiber: String(food?.nutrition.fiber ?? ''),
      sodium: String(food?.nutrition.sodium ?? ''),
    },
    source: food?.source ?? 'manual', sourceNote: food?.sourceNote ?? '',
  };
}

function options<T extends string>(labels: Record<T, string>) {
  return (Object.keys(labels) as T[]).map(value => ({ value, label: labels[value] }));
}

export function FoodFields<F extends FieldValues, O extends FieldValues>({ control, onBasisChange }: {
  control: Control<F, unknown, O>; onBasisChange: () => void;
}) {
  const path = (key: string) => key as FieldPath<F>;
  const optional = useWatch({control, name:path('nutrition')});
  const [showExtra, setExpanded] = useState(false);
  const { errors } = useFormState({ control });
  const invalid = errors.nutrition as Record<string,unknown> | undefined;
  const expanded = showExtra || OPTIONAL_NUTRIENTS.some(key => !!invalid?.[key]);
  const basis = useWatch({ control, name: path('basis') }) as FoodDefinition['basis'];
  const source = useWatch({ control, name: path('source') }) as FoodDefinition['source'];
  const kind = useWatch({ control, name: path('kind') }) as FoodDefinition['kind'];
  const fields = (name: string, label: string, numeric = false, placeholder?: string) => (
    <Controller key={name} control={control} name={path(name)} render={({ field, fieldState }) =>
      <Field ref={field.ref} label={label} numeric={numeric} placeholder={placeholder} value={field.value} onChangeText={field.onChange}
        onBlur={field.onBlur} error={fieldState.error?.message} />} />
  );
  function choice<V extends string>(name: string, label: string, choices: { value: V; label: string }[] | readonly { value: V; label: string }[], reset = false) {
    return <Controller control={control} name={path(name)} render={({ field }) => (
      <View className="gap-2">
        <T weight="strong" size={13}>{label}</T>
        <Choices items={choices} value={field.value} onChange={next => {
          if (reset && next !== field.value) onBasisChange();
          field.onChange(next);
        }} />
      </View>
    )} />;
  }

  return <>
    {fields('name', 'Nombre del alimento', false, 'Ej. Pan enrollado')}
    {fields('brand', 'Marca o restaurante (opcional)')}
    {choice('kind', 'Tipo de alimento', options(kinds).filter(item => item.value === kind || !['recipe', 'combination'].includes(item.value)))}
    {choice('basis', 'Valores nutricionales por', basisOptions, true)}
    {basis !== 'grams' && fields('gramsPerServing', 'Peso por unidad o porción (g, opcional)', true)}
    {choice('state', 'Estado al medir el alimento', options(states), true)}
    <SectionTitle title={`Nutrición · ${basisNames[basis]}`} />
    <View className="flex-row gap-3">
      {REQUIRED_NUTRIENTS.map(key => <View className="flex-1" key={key}>
        {fields('nutrition.' + key, key === 'kcal' ? 'Calorías (kcal)' : 'Proteína (g)', true)}
      </View>)}
    </View>
    {!expanded && OPTIONAL_NUTRIENTS.some(key => optional?.[key] !== '' && optional?.[key] != null) &&
      <T size={12}>{OPTIONAL_NUTRIENTS.filter(key => optional?.[key] !== '' && optional?.[key] != null).map(key => nutrientNames[key] + ' ' + optional?.[key] + (key === 'sodium'?' mg':' g')).join(' · ')}</T>}
    <Button tone="secondary" label={expanded ? 'Ocultar nutrientes opcionales' : 'Carbohidratos, grasas y otros (opcional)'}
      onPress={() => setExpanded(value => !value)} />
    {expanded && OPTIONAL_NUTRIENTS.map(key => fields('nutrition.' + key, nutrientNames[key] + (key === 'sodium' ? ' (mg)' : ' (g)'), true, 'Sin datos'))}
    {choice('source', 'Fuente de los valores', options(sourceNames).filter(item => item.value !== 'calculated' || source === 'calculated'))}
    {fields('sourceNote', 'Referencia de la fuente (opcional)', false, 'Ej. Etiqueta de 2026')}
  </>;
}
