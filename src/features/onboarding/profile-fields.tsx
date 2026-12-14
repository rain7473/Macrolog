import type { Control } from 'react-hook-form';
import type { z } from 'zod';
import { FormChoices, FormInput } from '@/components/forms';
import type { profileSchema, targetsSchema } from '@/schemas/forms';

export type ProfileValues = z.input<typeof profileSchema>;
export type TargetValues = z.input<typeof targetsSchema>;

export const profileDefaults: ProfileValues = {
  name: '', age: '', sex: 'unspecified', height: '', initialWeight: '', targetWeight: '',
  activity: 'light', sessions: '0', aim: 'maintenance',
};

export const targetKeys = ['kcal', 'protein', 'carbs', 'fat', 'sugar', 'fiber', 'water'] as const;
const targetLabels: Record<keyof TargetValues, string> = {
  kcal: 'Energía (kcal)', protein: 'Proteína (g)', carbs: 'Carbohidratos (g)', fat: 'Grasa (g)',
  sugar: 'Límite de azúcares (g)', fiber: 'Fibra (g)', water: 'Agua (ml)',
};

export function targetValues(targets?: z.output<typeof targetsSchema>): TargetValues {
  return {
    kcal: targets ? String(targets.kcal) : '',
    protein: targets ? String(targets.protein) : '',
    carbs: targets ? String(targets.carbs) : '',
    fat: targets ? String(targets.fat) : '',
    sugar: targets ? String(targets.sugar) : '50',
    fiber: targets ? String(targets.fiber) : '28',
    water: targets ? String(targets.water) : '2000',
  };
}

export const activityOptions = [
  { value: 'sedentary', label: 'Sedentario' }, { value: 'light', label: 'Ligero' },
  { value: 'moderate', label: 'Moderado' }, { value: 'high', label: 'Alto' }, { value: 'veryHigh', label: 'Muy alto' },
] as const;

export const aimOptions = [
  { value: 'loss', label: 'Pérdida de grasa' }, { value: 'muscle', label: 'Ganancia muscular' },
  { value: 'maintenance', label: 'Mantenimiento' }, { value: 'recomposition', label: 'Recomposición corporal' },
] as const;

export function PersonalFields({ control }: { control: Control<ProfileValues, unknown, z.output<typeof profileSchema>> }) {
  return <>
    <FormInput control={control} name="name" label="Nombre" autoCapitalize="words" placeholder="Tu nombre" />
    <FormInput control={control} name="age" label="Edad (años)" numeric placeholder="18–100" />
    <FormChoices control={control} name="sex" label="Sexo para la estimación metabólica" items={[
      { value: 'female', label: 'Femenino' }, { value: 'male', label: 'Masculino' }, { value: 'unspecified', label: 'Prefiero omitirlo' },
    ]} />
    <FormInput control={control} name="height" label="Estatura (cm)" numeric />
    <FormInput control={control} name="initialWeight" label="Peso de inicio (kg)" numeric />
    <FormInput control={control} name="targetWeight" label="Peso objetivo (kg)" numeric />
  </>;
}

export function ActivityFields({ control }: { control: Control<ProfileValues, unknown, z.output<typeof profileSchema>> }) {
  return <>
    <FormChoices control={control} name="aim" items={aimOptions} label="Objetivo nutricional" />
    <FormChoices control={control} name="activity" items={activityOptions} label="Actividad física habitual" />
    <FormInput control={control} name="sessions" label="Entrenamientos por semana" numeric />
  </>;
}

export function TargetFields({ control }: { control: Control<TargetValues, unknown, z.output<typeof targetsSchema>> }) {
  return <>{targetKeys.map(name => <FormInput key={name} control={control} name={name} label={targetLabels[name]} numeric />)}</>;
}
