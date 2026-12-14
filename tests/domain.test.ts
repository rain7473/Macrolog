import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calendarDays, isDate, nextManualDay, nutritionDay, period, shiftDay } from '../src/domain/dates';
import { INITIAL_SETTINGS, type WeightEntry } from '../src/domain/models';
import { estimateGoals, portion, sum, withinGoal } from '../src/domain/nutrition';
import { weightTrend } from '../src/domain/progress';
import { decimal, optionalDecimal } from '../src/schemas/forms';
import { food, profile } from './fixtures';

test('escala los nutrientes por gramos respetando decimales y estado registrado', () => {
  const result = portion(food, 355);
  assert.equal(result.consumedGrams, 355);
  assert.deepEqual(result.total, {
    kcal: 603.5, protein: 74.55, carbs: 35.5, fat: 17.75, sugar: 4.26, fiber: 7.1, sodium: 213,
  });
  assert.equal(food.state, 'cooked');
  assert.equal(food.nutrition.kcal, 170);
});

test('la unidad y la porción usan su base y conservan un peso desconocido', () => {
  assert.equal(portion({ ...food, basis: 'unit', gramsPerServing: 179 }, 2).consumedGrams, 358);
  assert.equal(portion({ ...food, basis: 'unit', gramsPerServing: 179 }, 2).total.kcal, 340);
  assert.equal(portion({ ...food, basis: 'portion' }, 0.5).total.kcal, 85);
  assert.equal(portion({ ...food, basis: 'portion' }, 0.5).consumedGrams, null);
  assert.equal(portion({ ...food, basis: 'unit', gramsPerServing: 0.01 }, 0.01).consumedGrams, 0.0001);
});

test('sumar varios registros actualiza todos los nutrientes', () => {
  const total = sum([portion(food, 35).total, portion(food, 65).total]);
  assert.deepEqual(total, food.nutrition);
  assert.equal(sum([]).kcal, 0);
  assert.equal(withinGoal(2090, 2200), true);
  assert.equal(withinGoal(2089, 2200), false);
});

test('Mifflin–St Jeor ajusta por actividad y objetivo y permite metas manuales', () => {
  const estimated = estimateGoals(profile);
  assert.ok(estimated);
  assert.equal(estimated.bmr, 1649);
  assert.equal(estimated.tdee, 2556);
  assert.equal(estimated.targets.kcal, 2172);
  assert.ok(Math.abs(estimated.targets.protein * 4 + estimated.targets.carbs * 4 + estimated.targets.fat * 9 - 2172) < 10);
  assert.equal(estimateGoals({ ...profile, sex: 'female' })?.bmr, 1483);
  assert.equal(estimateGoals({ ...profile, sex: 'unspecified' }), null);
});

test('usa la hora local para los tres tipos de cierre y cruces de año', () => {
  const early = new Date(2027, 0, 1, 3, 59);
  const atCutoff = new Date(2027, 0, 1, 4);
  const custom = { ...INITIAL_SETTINGS, cutoff: 'custom' } as const;
  assert.equal(nutritionDay(INITIAL_SETTINGS, early), '2027-01-01');
  assert.equal(nutritionDay(custom, early), '2026-12-31');
  assert.equal(nutritionDay(custom, atCutoff), '2027-01-01');
  assert.equal(nutritionDay({ ...INITIAL_SETTINGS, cutoff: 'manual', manualDay: '2026-12-29' }, early), '2026-12-29');
  assert.equal(nextManualDay('2026-12-29', early), '2027-01-01');
  assert.equal(nextManualDay('2027-01-01', early), '2027-01-02');
});

test('calendario local respeta semanas, bisiestos y fechas inválidas', () => {
  assert.equal(isDate('2028-02-29'), true);
  assert.equal(isDate('2026-02-29'), false);
  assert.deepEqual(period('2026-12-09', 'week'), { start: '2026-12-07', end: '2026-12-13' });
  assert.deepEqual(period('2028-02-29', 'month'), { start: '2028-02-01', end: '2028-02-29' });
  assert.equal(calendarDays('2026-12-09').length, 35);
  assert.equal(shiftDay('2026-12-31', 1), '2027-01-01');
});

test('el promedio móvil pondera días y omite huecos fuera de la ventana', () => {
  const make = (date: string, kg: number): WeightEntry => ({
    id: `${date}-${kg}`, date, kg, time: '08:00', slot: 'morning', fat: null, waist: null,
  });
  const result = weightTrend([make('2026-12-10', 68), make('2026-12-02', 72), make('2026-12-02', 70), make('2026-12-05', 70)]);
  assert.deepEqual(result, [
    { date: '2026-12-02', value: 71, average: 71 },
    { date: '2026-12-05', value: 70, average: 70.5 },
    { date: '2026-12-10', value: 68, average: 69 },
  ]);
});

test('validación de cantidades admite coma decimal y conserva un peso opcional desconocido', () => {
  assert.equal(decimal(0.01, 10000).parse('355,5'), 355.5);
  assert.equal(optionalDecimal(0.01, 10000).parse(''), null);
  assert.equal(decimal(0.01, 10000).safeParse('0').success, false);
  assert.equal(decimal(0.01, 10000).safeParse('1e9').success, false);
});
