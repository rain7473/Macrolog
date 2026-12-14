import { defaultPlan, reminderSchema, type ReminderPlan } from '../domain/reminders';
import { localDate, nextManualDay, nutritionDay, shiftDay } from '../domain/dates';
import {
  INITIAL_SETTINGS, NUTRIENT_KEYS, type Entry, type Food, type FoodDefinition, type Meal,
  type Nutrition, type Profile, type RecipeItem, type Settings, type Targets, type WeightEntry,
} from '../domain/models';
import { portion } from '../domain/nutrition';
import { transaction, type Database } from './connection';

interface FoodRow {
  id: string;
  definition: string;
  favorite: number;
  lastUsed: string | null;
}

interface EntryRow {
  id: string;
  food_id: string | null;
  day: string;
  meal: Meal;
  quantity: number;
  consumed_grams: number | null;
  snapshot: string;
  total: string;
}

export type EntryInput = FoodDefinition & { foodId: string | null; date: string; meal: Meal; quantity: number };
export type DayTotal = Nutrition & { date: string; count: number };
export type MealRange = { start: string; end: string };

const parse = <T>(value: string): T => JSON.parse(value) as T;
const foodSelect = `
  SELECT f.id, f.definition, EXISTS(SELECT 1 FROM favorite_foods WHERE food_id = f.id) AS favorite,
    (SELECT created_at FROM food_entries WHERE food_id = f.id ORDER BY created_at DESC LIMIT 1) AS lastUsed
  FROM foods f
`;
const totals = NUTRIENT_KEYS.map(key => {
  const expression = `json_extract(total, '$.${key}')`;
  return `CASE WHEN COUNT(${expression}) = COUNT(*) THEN SUM(${expression}) END AS ${key}`;
}).join(', ');

function decodeEntry(row: EntryRow): Entry {
  return {
    ...parse<FoodDefinition>(row.snapshot), id: row.id, foodId: row.food_id,
    date: row.day, meal: row.meal, quantity: row.quantity, consumedGrams: row.consumed_grams,
    total: parse<Nutrition>(row.total),
  };
}

function definition(food: FoodDefinition): FoodDefinition {
  const { name, brand, kind, state, basis, gramsPerServing, nutrition, source, sourceNote } = food;
  return { name, brand, kind, state, basis, gramsPerServing, nutrition, source, sourceNote, barcode: food.barcode };
}

export class Repository {
  constructor(private db: Database, private uuid: () => string, private clock = () => new Date()) {}

  private timestamp() { return this.clock().toISOString(); }

  private owner() {
    const profile = this.db.getFirstSync<{ id: string }>('SELECT id FROM profiles LIMIT 1');
    if (!profile) throw new Error('Completa tu perfil para guardar datos.');
    return profile.id;
  }

  profile(): Profile | null {
    const row = this.db.getFirstSync<{ profile: string }>('SELECT profile FROM profiles LIMIT 1');
    return row ? parse<Profile>(row.profile) : null;
  }

  onboard(profile: Profile, targets: Targets) {
    transaction(this.db, () => {
      if (this.profile()) throw new Error('Ya hay un perfil configurado.');
      const id = this.uuid();
      const timestamp = this.timestamp();
      this.db.runSync('INSERT INTO profiles VALUES (?, ?, ?, ?)', id, JSON.stringify(profile), timestamp, timestamp);
      this.writeSettings(INITIAL_SETTINGS);
      this.setTargets(targets, localDate(this.clock()));
    });
  }

  updateProfile(profile: Profile) {
    this.db.runSync('UPDATE profiles SET profile = ?, updated_at = ? WHERE id = ?',
      JSON.stringify(profile), this.timestamp(), this.owner());
  }

  goalVersions() {
    return this.db.getAllSync<{ date: string; targets: string }>(
      'SELECT effective_day AS date, targets FROM nutrition_goals WHERE profile_id = ? ORDER BY effective_day DESC',
      this.owner(),
    ).map(row => ({ date: row.date, targets: parse<Targets>(row.targets) }));
  }

  setTargets(targets: Targets, day: string) {
    const now = this.timestamp();
    this.db.runSync(`
      INSERT INTO nutrition_goals VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(profile_id, effective_day) DO UPDATE SET targets = excluded.targets, updated_at = excluded.updated_at
    `, this.uuid(), this.owner(), day, JSON.stringify(targets), now, now);
  }

  reminderPlan(): ReminderPlan {
    const row = this.db.getFirstSync<{plan:string}>('SELECT plan FROM reminder_plans WHERE profile_id=?',this.owner());
    return row ? reminderSchema.parse(JSON.parse(row.plan)) : defaultPlan();
  }

  setReminderPlan(input: ReminderPlan) {
    const plan = reminderSchema.parse(input);
    this.db.runSync(`INSERT INTO reminder_plans VALUES (?, ?, ?)
      ON CONFLICT(profile_id) DO UPDATE SET plan=excluded.plan, updated_at=excluded.updated_at`,
      this.owner(), JSON.stringify(plan), this.timestamp());
  }

  settings(): Settings {
    const row = this.db.getFirstSync<{ settings: string }>('SELECT settings FROM user_settings LIMIT 1');
    return row ? parse<Settings>(row.settings) : INITIAL_SETTINGS;
  }

  private writeSettings(settings: Settings) {
    this.db.runSync(`
      INSERT INTO user_settings VALUES (?, ?, ?)
      ON CONFLICT(profile_id) DO UPDATE SET settings = excluded.settings, updated_at = excluded.updated_at
    `, this.owner(), JSON.stringify(settings), this.timestamp());
  }

  setSettings(settings: Settings) {
    const previous = this.settings();
    let manualDay = settings.cutoff === 'manual' ? nutritionDay(previous, this.clock()) : null;
    while (manualDay && this.isClosed(manualDay)) manualDay = shiftDay(manualDay, 1);
    this.writeSettings({ ...settings, manualDay });
  }

  closeDay(day: string) {
    transaction(this.db, () => {
      const settings = this.settings();
      const now = this.clock();
      if (settings.cutoff !== 'manual' || nutritionDay(settings, now) !== day) {
        throw new Error('Solo puedes finalizar el día nutricional abierto.');
      }
      this.db.runSync('INSERT INTO daily_logs VALUES (?, ?, ?, ?)', this.uuid(), this.owner(), day, this.timestamp());
      this.writeSettings({ ...settings, manualDay: nextManualDay(day, now) });
    });
  }

  isClosed(day: string) {
    return Boolean(this.db.getFirstSync('SELECT 1 FROM daily_logs WHERE profile_id = ? AND day = ?', this.owner(), day));
  }

  foods(): Food[] {
    return this.db.getAllSync<FoodRow>(foodSelect + ' WHERE f.profile_id = ? ORDER BY f.updated_at DESC', this.owner())
      .map(row => this.decodeFood(row, []));
  }

  foodByBarcode(code: string): Food | null {
    const row = this.db.getFirstSync<FoodRow>(foodSelect +
      ` WHERE f.profile_id=? AND json_extract(f.definition, '$.barcode')=? ORDER BY f.updated_at DESC LIMIT 1`, this.owner(), code);
    return row ? this.decodeFood(row, []) : null;
  }

  food(id: string): Food | null {
    const row = this.db.getFirstSync<FoodRow>(foodSelect + ' WHERE f.profile_id = ? AND f.id = ?', this.owner(), id);
    if (!row) return null;
    const items = this.db.getAllSync<{ snapshot: string }>(
      'SELECT snapshot FROM recipe_items WHERE recipe_id = ? ORDER BY position', id,
    ).map(item => parse<RecipeItem>(item.snapshot));
    return this.decodeFood(row, items);
  }

  private decodeFood(row: FoodRow, items: RecipeItem[]): Food {
    return { ...parse<FoodDefinition>(row.definition), id: row.id, favorite: Boolean(row.favorite), lastUsed: row.lastUsed, items };
  }

  saveFood(value: FoodDefinition, id?: string, recipe?: { yieldCount: number; items: RecipeItem[] }): string {
    return transaction(this.db, () => this.writeFood(value, id, recipe));
  }

  private writeFood(value: FoodDefinition, id = this.uuid(), recipe?: { yieldCount: number; items: RecipeItem[] }): string {
    const timestamp = this.timestamp();
    this.db.runSync(`
      INSERT INTO foods VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET definition = excluded.definition, updated_at = excluded.updated_at
    `, id, this.owner(), JSON.stringify(definition(value)), timestamp, timestamp);
    if (recipe) {
      this.db.runSync('INSERT INTO recipes VALUES (?, ?) ON CONFLICT(food_id) DO UPDATE SET yield_count = excluded.yield_count',
        id, recipe.yieldCount);
      this.db.runSync('DELETE FROM recipe_items WHERE recipe_id = ?', id);
      recipe.items.forEach((item, index) => {
        const linked = this.db.getFirstSync('SELECT id FROM foods WHERE id = ?', item.foodId);
        this.db.runSync('INSERT INTO recipe_items VALUES (?, ?, ?, ?, ?)',
          this.uuid(), id, linked ? item.foodId : null, index, JSON.stringify(item));
      });
    }
    return id;
  }

  recipeYield(id: string) {
    return this.db.getFirstSync<{ yield_count: number }>('SELECT yield_count FROM recipes WHERE food_id = ?', id)?.yield_count ?? 1;
  }

  deleteFood(id: string) {
    this.db.runSync('DELETE FROM foods WHERE profile_id = ? AND id = ?', this.owner(), id);
  }

  toggleFavorite(id: string) {
    transaction(this.db, () => {
      const deleted = this.db.runSync('DELETE FROM favorite_foods WHERE food_id = ?', id).changes;
      if (!deleted) this.db.runSync('INSERT INTO favorite_foods VALUES (?, ?)', id, this.timestamp());
    });
  }

  entries(day: string): Entry[] {
    return this.db.getAllSync<EntryRow>(
      'SELECT * FROM food_entries WHERE profile_id = ? AND day = ? ORDER BY created_at, id', this.owner(), day,
    ).map(decodeEntry);
  }

  entry(id: string): Entry | null {
    const row = this.db.getFirstSync<EntryRow>('SELECT * FROM food_entries WHERE profile_id = ? AND id = ?', this.owner(), id);
    return row ? decodeEntry(row) : null;
  }

  entryPhoto(id: string) {
    return this.db.getFirstSync<{ jpeg: string }>('SELECT jpeg FROM entry_photos WHERE entry_id=?', id)?.jpeg ?? null;
  }

  saveEntry(value: EntryInput, options: { id?: string; saveToCatalog?: boolean; photo?: string | null } = {}) {
    return transaction(this.db, () => {
      const id = options.id ?? this.uuid();
      const timestamp = this.timestamp();
      const foodId = options.saveToCatalog ? this.writeFood(value) : value.foodId;
      const { consumedGrams, total } = portion(value, value.quantity);
      this.db.runSync(`
        INSERT INTO food_entries VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET food_id = excluded.food_id, day = excluded.day, meal = excluded.meal,
          quantity = excluded.quantity, consumed_grams = excluded.consumed_grams, snapshot = excluded.snapshot,
          total = excluded.total, updated_at = excluded.updated_at
      `, id, this.owner(), foodId, value.date, value.meal, value.quantity, consumedGrams,
      JSON.stringify(definition(value)), JSON.stringify(total), timestamp, timestamp);
      if (options.photo === null) this.db.runSync('DELETE FROM entry_photos WHERE entry_id=?', id);
      else if (options.photo) this.db.runSync('INSERT OR REPLACE INTO entry_photos VALUES (?,?)', id, options.photo);
      return id;
    });
  }

  deleteEntry(id: string) {
    this.db.runSync('DELETE FROM food_entries WHERE profile_id = ? AND id = ?', this.owner(), id);
  }

  dayTotals(range: MealRange): DayTotal[] {
    return this.db.getAllSync<DayTotal>(`
      SELECT day AS date, COUNT(*) AS count, ${totals} FROM food_entries
      WHERE profile_id = ? AND day BETWEEN ? AND ? GROUP BY day ORDER BY day
    `, this.owner(), range.start, range.end);
  }

  water(day: string) {
    return this.db.getFirstSync<{ ml: number }>(
      'SELECT COALESCE(SUM(ml), 0) AS ml FROM water_entries WHERE profile_id = ? AND day = ?', this.owner(), day,
    )?.ml ?? 0;
  }

  addWater(day: string, ml: number) {
    this.db.runSync('INSERT INTO water_entries VALUES (?, ?, ?, ?, ?)', this.uuid(), this.owner(), day, ml, this.timestamp());
  }

  undoWater(day: string) {
    this.db.runSync(`
      DELETE FROM water_entries WHERE id = (
        SELECT id FROM water_entries WHERE profile_id = ? AND day = ? ORDER BY created_at DESC, rowid DESC LIMIT 1
      )
    `, this.owner(), day);
  }

  weights(options: {since?: string; limit?: number} = {}): WeightEntry[] {
    return this.db.getAllSync<WeightEntry>(`
      SELECT w.id, day AS date, time, slot, kg, fat, waist FROM weight_entries w
      LEFT JOIN body_measurements b ON b.weight_id = w.id
      WHERE w.profile_id = ? AND w.day >= ? ORDER BY day DESC, time DESC, w.created_at DESC LIMIT ?
    `, this.owner(), options.since ?? '', options.limit ?? -1);
  }

  saveWeight(value: Omit<WeightEntry, 'id'>, id = this.uuid()) {
    transaction(this.db, () => {
      const now = this.timestamp();
      this.db.runSync(`
        INSERT INTO weight_entries VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET day = excluded.day, time = excluded.time, slot = excluded.slot, kg = excluded.kg,
          updated_at = excluded.updated_at
      `, id, this.owner(), value.date, value.time, value.slot, value.kg, now, now);
      if (value.fat === null && value.waist === null) {
        this.db.runSync('DELETE FROM body_measurements WHERE weight_id = ?', id);
      } else {
        this.db.runSync(`
          INSERT INTO body_measurements VALUES (?, ?, ?) ON CONFLICT(weight_id) DO UPDATE SET fat = excluded.fat, waist = excluded.waist
        `, id, value.fat, value.waist);
      }
    });
  }

  deleteWeight(id: string) {
    this.db.runSync('DELETE FROM weight_entries WHERE profile_id = ? AND id = ?', this.owner(), id);
  }

  exportData() {
    return {
      version: 1,
      exportedAt: this.timestamp(),
      profile: this.profile(),
      settings: this.settings(),
      reminders: this.reminderPlan(),
      goals: this.goalVersions(),
      catalog: this.foods().map(food => ({ ...this.food(food.id), yieldCount: this.recipeYield(food.id) })),
      entries: this.db.getAllSync<EntryRow>('SELECT * FROM food_entries WHERE profile_id = ? ORDER BY day', this.owner()).map(decodeEntry),
      photos: this.db.getAllSync('SELECT entry_id, jpeg FROM entry_photos'),
      weight: this.weights(),
      water: this.db.getAllSync('SELECT id, day, ml, created_at FROM water_entries WHERE profile_id = ?', this.owner()),
      closedDays: this.db.getAllSync('SELECT id, day, closed_at FROM daily_logs WHERE profile_id = ?', this.owner()),
    };
  }

  eraseData() {
    transaction(this.db, () => this.db.runSync('DELETE FROM profiles WHERE id = ?', this.owner()));
    this.db.execSync('PRAGMA wal_checkpoint(TRUNCATE)');
  }
}
