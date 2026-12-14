import { z } from 'zod';
import { isDate } from '@/domain/dates';
import { ACTIVITIES, AIM, BASES, FOOD_KINDS, MEALS, STATES, TIME_SLOTS } from '@/domain/models';

export function decimal(min: number, max: number, integer = false) {
  return z.string().trim().regex(/^\d+(?:[.,]\d+)?$/, 'Ingresa un número válido.')
    .transform(value => Number(value.replace(',', '.')))
    .pipe((integer ? z.number().int('Usa un número entero.') : z.number())
      .min(min, `Mínimo ${min}.`).max(max, `Máximo ${max}.`));
}

export function optionalDecimal(min: number, max: number) {
  return z.union([z.literal('').transform(() => null), decimal(min, max)]);
}

export const dateValue = z.string().refine(isDate, 'Selecciona una fecha válida.');
export const timeValue = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/, 'Usa el formato HH:MM (24 horas).');

export const profileSchema = z.object({
  name: z.string().trim().min(1, 'Ingresa tu nombre.').max(50),
  age: decimal(18, 100, true),
  sex: z.enum(['female', 'male', 'unspecified']),
  height: decimal(100, 250),
  initialWeight: decimal(25, 400),
  targetWeight: decimal(25, 400),
  activity: z.enum(ACTIVITIES),
  sessions: decimal(0, 21, true),
  aim: z.enum(AIM),
});

export const targetsSchema = z.object({
  kcal: decimal(1, 10000), protein: decimal(1, 1000), carbs: decimal(1, 1500), fat: decimal(1, 1000),
  sugar: decimal(0, 1000), fiber: decimal(1, 150), water: decimal(1, 10000, true),
});

export const nutritionSchema = z.object({
  kcal: decimal(0, 10000), protein: decimal(0, 1000),
  carbs: optionalDecimal(0, 1500).prefault(''), fat: optionalDecimal(0, 1000).prefault(''),
  sugar: optionalDecimal(0, 1000).prefault(''), fiber: optionalDecimal(0, 150).prefault(''),
  sodium: optionalDecimal(0, 50000).prefault(''),
});

export const foodSchema = z.object({
  barcode: z.string().regex(/^\d{8,14}$/).optional(),
  name: z.string().trim().min(1, 'Ingresa el nombre del alimento.').max(100),
  brand: z.string().trim().max(100),
  kind: z.enum(FOOD_KINDS),
  basis: z.enum(BASES),
  state: z.enum(STATES),
  gramsPerServing: optionalDecimal(0.01, 10000),
  nutrition: nutritionSchema,
  source: z.enum(['manual', 'label', 'estimate', 'calculated']),
  sourceNote: z.string().trim().max(180),
});

export const entrySchema = foodSchema.extend({
  date: dateValue, meal: z.enum(MEALS), quantity: decimal(0.01, 10000), saveToCatalog: z.boolean(),
});

export const weightSchema = z.object({
  kg: decimal(25, 400), fat: optionalDecimal(0.1, 99.9), waist: optionalDecimal(30, 300),
  date: dateValue, time: timeValue, slot: z.enum(TIME_SLOTS),
});

export const settingsSchema = z.object({
  theme: z.enum(['system', 'dark', 'light']),
  cutoff: z.enum(['midnight', 'custom', 'manual']),
  cutoffTime: timeValue,
});
