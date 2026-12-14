import { z } from 'zod';
import { ACTIVITIES, AIM, BASES, FOOD_KINDS, MEALS, STATES, TIME_SLOTS } from '../domain/models';
import { dateValue, timeValue, settingsSchema } from '../schemas/forms';
import type { Database } from '../database/connection';

const positive = z.number().positive();
const amount = z.number().nonnegative();
const id = z.uuid();
const nutrition = z.object({
  kcal: amount, protein: amount, carbs: amount.nullable(), fat: amount.nullable(), sugar: amount.nullable(), fiber: amount.nullable(), sodium: amount.nullable(),
});
const food = z.object({
  barcode: z.string().regex(/^\d{8,14}$/).optional(),
  name: z.string().min(1), brand: z.string(), kind: z.enum(FOOD_KINDS), basis: z.enum(BASES),
  state: z.enum(STATES), gramsPerServing: positive.nullable(), nutrition,
  source: z.enum(['manual','estimate','label','calculated']), sourceNote: z.string(),
});
const profile = z.object({
  name: z.string().min(1), age: positive, height: positive, initialWeight: positive, targetWeight: positive,
  sex: z.enum(['female','male','unspecified']), activity: z.enum(ACTIVITIES), aim: z.enum(AIM), sessions: amount,
});
const targets = nutrition.omit({ sodium: true }).extend({
  sugar: amount, water: positive, kcal: positive, protein: positive, fat: positive, carbs: positive, fiber: positive,
});
const item = z.object({ foodId: id, name: z.string(), quantity: positive, basis: z.enum(BASES), nutrition });
const json = <T>(schema: z.ZodType<T>) => z.string().transform(value => schema.parse(JSON.parse(value))).transform(value => JSON.stringify(value));
const created = { created_at: z.iso.datetime() };
const stamps = { ...created, updated_at: z.iso.datetime() };
const schemas = {
  profiles: z.object({ id, profile: json(profile), ...stamps }),
  user_settings: z.object({ settings: json(settingsSchema.extend({ manualDay: dateValue.nullable() })), updated_at: z.iso.datetime() }),
  nutrition_goals: z.object({ id, effective_day: dateValue, targets: json(targets), ...stamps }),
  foods: z.object({ id, definition: json(food), ...stamps }),
  recipes: z.object({ food_id: id, yield_count: positive }),
  recipe_items: z.object({ id, recipe_id: id, food_id: id.nullable(), position: amount.int(), snapshot: json(item) }),
  favorite_foods: z.object({ food_id: id, ...created }),
  food_entries: z.object({ id, food_id: id.nullable(), day: dateValue, meal: z.enum(MEALS), quantity: positive,
    consumed_grams: positive.nullable(), snapshot: json(food), total: json(nutrition), ...stamps }),
  water_entries: z.object({ id, day: dateValue, ml: positive.int(), ...created }),
  daily_logs: z.object({ id, day: dateValue, closed_at: z.iso.datetime() }),
  weight_entries: z.object({ id, day: dateValue, time: timeValue, slot: z.enum(TIME_SLOTS), kg: positive, ...stamps }),
  body_measurements: z.object({ weight_id: id, fat: positive.nullable(), waist: positive.nullable() }),
};

type Table = keyof typeof schemas;
const groups = {
  profile: ['profiles', 'id'],
  settings: ['user_settings', 'profile_id'],
  goal: ['nutrition_goals', 'effective_day'],
  food: ['foods', 'id'],
  meal: ['food_entries', 'id'],
  water: ['water_entries', 'id'],
  weight: ['weight_entries', 'id'],
  closed: ['daily_logs', 'day'],
} as const;
type Kind = keyof typeof groups;
type Row = Record<string, string | number | null>;

function identify(key: string) {
  const [kind, value, ...extra] = key.split('_');
  if (!kind || !value || extra.length || !Object.hasOwn(groups, kind)) throw new Error('Clave desconocida');
  if (kind === 'profile' || kind === 'settings') z.literal('main').parse(value);
  else if (kind === 'goal' || kind === 'closed') dateValue.parse(value);
  else id.parse(value);
  const [table, column] = groups[kind as Kind];
  return { kind: kind as Kind, table, column, value };
}

export function snapshot(db: Database, key: string): string | null {
  const { kind, table, column, value } = identify(key);
  const main = value === 'main'
    ? db.getFirstSync<Row>(`SELECT * FROM ${table}`)
    : db.getFirstSync<Row>(`SELECT * FROM ${table} WHERE ${column}=?`, value);
  if (!main) return null;
  const result: Partial<Record<Table, Row[]>> = { [table]: [main] };
  if (kind === 'food') {
    result.recipes = db.getAllSync('SELECT * FROM recipes WHERE food_id=?', value);
    result.recipe_items = db.getAllSync('SELECT * FROM recipe_items WHERE recipe_id=? ORDER BY position', value);
    result.favorite_foods = db.getAllSync('SELECT * FROM favorite_foods WHERE food_id=?', value);
  }
  if (kind === 'weight') result.body_measurements = db.getAllSync('SELECT * FROM body_measurements WHERE weight_id=?', value);
  return JSON.stringify(result);
}

function upsert(db: Database, table: Table, row: Row, column: string) {
  const names = Object.keys(row);
  const update = names.filter(name => name !== column).map(name => `${name}=excluded.${name}`);
  db.runSync(`INSERT INTO ${table} (${names.join(',')}) VALUES (${names.map(() => '?').join(',')})
    ON CONFLICT DO UPDATE SET ${update.join(',')}`, ...Object.values(row));
}

function link(db: Database, row: Row) {
  if (row.food_id && !db.getFirstSync('SELECT 1 FROM foods WHERE id=?', row.food_id)) row.food_id = null;
}

export function applyRecord(db: Database, key: string, payload: string | null) {
  const { table, kind, column, value } = identify(key);
  if (payload === null) {
    if (value === 'main') db.runSync(`DELETE FROM ${table}`);
    else db.runSync(`DELETE FROM ${table} WHERE ${column}=?`, value);
    return;
  }
  const data = z.record(z.string(), z.array(z.unknown())).parse(JSON.parse(payload));
  const row: Row = schemas[table].parse(data[table]?.[0]);
  if (value !== 'main' && row[column] !== value) throw new Error('Identificador incorrecto');
  const owner = db.getFirstSync<{ id: string }>('SELECT id FROM profiles');
  if (kind === 'profile') {
    if (owner) row.id = owner.id;
  } else {
    if (!owner) throw new Error('Falta el perfil de la cuenta');
    row.profile_id = owner.id;
  }
  if (kind === 'meal') link(db, row);
  upsert(db, table, row, column);
  if (kind === 'food') {
    db.runSync('DELETE FROM recipes WHERE food_id=?', value);
    db.runSync('DELETE FROM favorite_foods WHERE food_id=?', value);
    if (data.recipes?.length) {
      const recipe = schemas.recipes.parse(data.recipes[0]);
      db.runSync('INSERT INTO recipes VALUES (?,?)', value, recipe.yield_count);
      for (const raw of data.recipe_items ?? []) {
        const part = schemas.recipe_items.parse(raw);
        link(db, part);
        db.runSync('INSERT INTO recipe_items VALUES (?,?,?,?,?)', part.id, value, part.food_id, part.position, part.snapshot);
      }
    }
    if (data.favorite_foods?.length) {
      const favorite = schemas.favorite_foods.parse(data.favorite_foods[0]);
      db.runSync('INSERT INTO favorite_foods VALUES (?,?)', value, favorite.created_at);
    }
  }
  if (kind === 'weight') {
    db.runSync('DELETE FROM body_measurements WHERE weight_id=?', value);
    if (data.body_measurements?.length) {
      const measure = schemas.body_measurements.parse(data.body_measurements[0]);
      db.runSync('INSERT INTO body_measurements VALUES (?,?,?)', value, measure.fat, measure.waist);
    }
  }
}

export function order(key: string) {
  const { kind } = identify(key);
  return Object.keys(groups).indexOf(kind);
}

export function allKeys(db: Database): string[] {
  return Object.entries(groups).flatMap(([kind, [table, column]]) =>
    db.getAllSync<{ value: string }>(`SELECT ${column} AS value FROM ${table}`).map(row =>
      kind + '_' + (kind === 'profile' || kind === 'settings' ? 'main' : row.value)));
}
