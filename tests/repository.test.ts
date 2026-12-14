import { connect } from './sqlite';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { INITIAL_SETTINGS } from '../src/domain/models';
import { food, profile, targets } from './fixtures';

const day = '2026-12-09';
const entry = { ...food, foodId: null, date: day, meal: 'breakfast', quantity: 100 } as const;

test('el perfil y los registros persisten al reabrir un archivo SQLite migrado', context => {
  const temp = mkdtempSync(join(tmpdir(), 'macrolog-test-'));
  context.after(() => rmSync(temp, { recursive: true, force: true }));
  const path = join(temp, 'test.sqlite');
  const first = connect(path);
  first.repo.onboard(profile, targets);
  first.repo.addWater(day, 250);
  const id = first.repo.saveEntry(entry, { saveToCatalog: true });
  first.repo.saveWeight({ date: day, time: '07:00', slot: 'morning', kg: 69.7, fat: null, waist: 82 });
  first.sql.close();

  const second = connect(path);
  try {
    assert.deepEqual(second.repo.profile(), profile);
    assert.deepEqual(second.repo.goalVersions()[0]?.targets, targets);
    assert.equal(second.repo.entry(id)?.total.kcal, 170);
    assert.equal(second.repo.foods().length, 1);
    assert.equal(second.repo.water(day), 250);
    assert.equal(second.repo.weights()[0]?.waist, 82);
  } finally {
    second.sql.close();
  }
});

test('editar la fecha, categoría y cantidad, duplicar y eliminar recalcula totales', context => {
  const { repo, sql } = connect();
  context.after(() => sql.close());
  repo.onboard(profile, targets);
  const id = repo.saveEntry(entry);
  const copy = repo.saveEntry(entry);
  assert.equal(repo.dayTotals({ start: day, end: day })[0]?.kcal, 340);

  repo.saveEntry({ ...entry, date: '2026-12-08', meal: 'dinner', quantity: 50 }, { id });
  assert.equal(repo.entries(day).length, 1);
  assert.equal(repo.entry(id)?.meal, 'dinner');
  assert.equal(repo.entry(id)?.total.kcal, 85);
  assert.equal(repo.dayTotals({ start: '2026-12-08', end: day })[0]?.protein, 10.5);
  repo.deleteEntry(copy);
  assert.equal(repo.dayTotals({ start: day, end: day }).length, 0);
});

test('editar o borrar un alimento no altera la copia nutricional del diario', context => {
  const { repo, sql } = connect();
  context.after(() => sql.close());
  repo.onboard(profile, targets);
  const foodId = repo.saveFood(food);
  repo.toggleFavorite(foodId);
  const id = repo.saveEntry({ ...entry, foodId });
  repo.saveFood({ ...food, nutrition: { ...food.nutrition, kcal: 200 } }, foodId);
  assert.equal(repo.food(foodId)?.favorite, true);
  assert.equal(repo.food(foodId)?.nutrition.kcal, 200);
  assert.equal(repo.entry(id)?.nutrition.kcal, 170);
  repo.deleteFood(foodId);
  assert.equal(repo.entry(id)?.foodId, null);
  assert.equal(repo.entry(id)?.total.kcal, 170);
});

test('una escritura inválida revierte la creación del alimento en la misma transacción', context => {
  const { sql, repo } = connect();
  context.after(() => sql.close());
  repo.onboard(profile, targets);
  assert.throws(() => repo.saveEntry({ ...entry, quantity: 0 }, { saveToCatalog: true }));
  assert.equal(repo.foods().length, 0);
  assert.equal(repo.entries(day).length, 0);
});

test('una receta conserva las cantidades y los nutrientes de sus ingredientes guardados', context => {
  const { sql, repo } = connect();
  context.after(() => sql.close());
  repo.onboard(profile, targets);
  const foodId = repo.saveFood(food);
  const recipe = { ...food, name: 'Receta de prueba', kind: 'recipe', basis: 'portion', source: 'calculated' } as const;
  const item = { foodId, name: food.name, quantity: 200, basis: food.basis, nutrition: { ...food.nutrition, kcal: 340 } };
  const recipeId = repo.saveFood(recipe, undefined, { yieldCount: 2, items: [item] });
  repo.deleteFood(foodId);
  assert.equal(repo.recipeYield(recipeId), 2);
  assert.deepEqual(repo.food(recipeId)?.items, [item]);
  const id = repo.saveEntry({ ...recipe, foodId: recipeId, date: day, meal: 'lunch', quantity: 1.5 });
  assert.equal(repo.entry(id)?.total.kcal, 255);
});

test('el cierre manual persiste y cambiar de tipo de cierre no reabre días finalizados', context => {
  const { sql, repo } = connect();
  context.after(() => sql.close());
  repo.onboard(profile, targets);
  repo.setSettings({ ...INITIAL_SETTINGS, cutoff: 'manual' });
  assert.equal(repo.settings().manualDay, day);
  repo.closeDay(day);
  assert.equal(repo.isClosed(day), true);
  assert.equal(repo.settings().manualDay, '2026-12-10');
  assert.throws(() => repo.closeDay(day));
  repo.setSettings(INITIAL_SETTINGS);
  repo.setSettings({ ...INITIAL_SETTINGS, cutoff: 'manual' });
  assert.equal(repo.settings().manualDay, '2026-12-10');
});

test('varias mediciones al día, exportación local y eliminación en cascada', context => {
  const { sql, repo } = connect();
  context.after(() => sql.close());
  repo.onboard(profile, targets);
  repo.addWater(day, 250);
  repo.addWater(day, 250);
  repo.undoWater(day);
  assert.equal(repo.water(day), 250);
  repo.saveWeight({ date: day, time: '07:00', slot: 'morning', kg: 69.7, fat: 22.1, waist: 82 });
  repo.saveWeight({ date: day, time: '21:00', slot: 'night', kg: 70.1, fat: null, waist: null });
  const exported = repo.exportData();
  assert.equal(exported.weight.length, 2);
  assert.equal(exported.weight[0]?.slot, 'night');
  repo.saveEntry(entry, { saveToCatalog: true });
  repo.eraseData();
  assert.equal(repo.profile(), null);
  assert.equal(sql.prepare('SELECT COUNT(*) AS count FROM body_measurements').get()?.count, 0);
  assert.equal(sql.prepare('SELECT COUNT(*) AS count FROM food_entries').get()?.count, 0);
  assert.equal(sql.prepare('SELECT COUNT(*) AS count FROM foods').get()?.count, 0);
});
