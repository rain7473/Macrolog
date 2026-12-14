import { useState } from 'react';
import { View, type TextInputProps } from 'react-native';
import { CalendarDays } from 'lucide-react-native';
import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import { Button, Choices, Field, T } from './ui';
import { DateModal } from './calendar';
import { formatDate } from '@/i18n/locale';
import { usePalette } from '@/theme/palette';

export function FormInput<F extends FieldValues, O extends FieldValues>({ control, name, ...props }: TextInputProps & {
  control: Control<F, unknown, O>; name: FieldPath<F>; label: string; numeric?: boolean;
}) {
  return <Controller control={control} name={name} render={({ field, fieldState }) => (
    <Field {...props} ref={field.ref} value={field.value ?? ''} onChangeText={field.onChange} onBlur={field.onBlur} error={fieldState.error?.message} />
  )} />;
}

export function FormChoices<F extends FieldValues, O extends FieldValues, V extends string>({ control, name, label, items }: {
  control: Control<F, unknown, O>; name: FieldPath<F>; label: string; items: readonly { value: V; label: string }[];
}) {
  const p = usePalette();
  return <Controller control={control} name={name} render={({ field, fieldState }) => (
    <View className="gap-2">
      <T size={13} weight="strong">{label}</T>
      <Choices items={items} value={field.value} onChange={field.onChange} />
      {fieldState.error && <T size={12} color={p.danger}>{fieldState.error.message}</T>}
    </View>
  )} />;
}

export function DateField({ date, onChange, label = 'Fecha nutricional' }: { date: string; onChange: (day: string) => void; label?: string }) {
  const [visible, show] = useState(false);
  return <View className="gap-2">
    <T size={13} weight="strong">{label}</T>
    <Button label={formatDate(date, { day: 'numeric', month: 'long', year: 'numeric' })} icon={CalendarDays} onPress={() => show(true)} tone="secondary" />
    {visible && <DateModal date={date} onSelect={onChange} onClose={() => show(false)} />}
  </View>;
}
