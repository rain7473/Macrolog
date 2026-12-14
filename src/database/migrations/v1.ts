export const v1 = `
CREATE TABLE profiles (
  id TEXT PRIMARY KEY,
  profile TEXT NOT NULL CHECK(json_valid(profile)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE user_settings (
  profile_id TEXT PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  settings TEXT NOT NULL CHECK(json_valid(settings)),
  updated_at TEXT NOT NULL
);
CREATE TABLE nutrition_goals (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  effective_day TEXT NOT NULL,
  targets TEXT NOT NULL CHECK(json_valid(targets)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(profile_id, effective_day)
);
CREATE TABLE foods (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  definition TEXT NOT NULL CHECK(json_valid(definition)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX foods_by_profile ON foods(profile_id, updated_at);
CREATE TABLE recipes (
  food_id TEXT PRIMARY KEY REFERENCES foods(id) ON DELETE CASCADE,
  yield_count REAL NOT NULL CHECK(yield_count > 0)
);
CREATE TABLE recipe_items (
  id TEXT PRIMARY KEY,
  recipe_id TEXT NOT NULL REFERENCES recipes(food_id) ON DELETE CASCADE,
  food_id TEXT REFERENCES foods(id) ON DELETE SET NULL,
  position INTEGER NOT NULL,
  snapshot TEXT NOT NULL CHECK(json_valid(snapshot)),
  UNIQUE(recipe_id, position)
);
CREATE TABLE favorite_foods (
  food_id TEXT PRIMARY KEY REFERENCES foods(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL
);
CREATE TABLE food_entries (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  food_id TEXT REFERENCES foods(id) ON DELETE SET NULL,
  day TEXT NOT NULL,
  meal TEXT NOT NULL CHECK(meal IN ('breakfast', 'lunch', 'dinner', 'snack')),
  quantity REAL NOT NULL CHECK(quantity > 0),
  consumed_grams REAL CHECK(consumed_grams > 0),
  snapshot TEXT NOT NULL CHECK(json_valid(snapshot)),
  total TEXT NOT NULL CHECK(json_valid(total)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX food_entries_by_day ON food_entries(profile_id, day, meal, created_at);
CREATE INDEX food_entries_by_food ON food_entries(food_id, created_at DESC);
CREATE TABLE water_entries (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  ml INTEGER NOT NULL CHECK(ml > 0),
  created_at TEXT NOT NULL
);
CREATE INDEX water_entries_by_day ON water_entries(profile_id, day, created_at);
CREATE TABLE daily_logs (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  closed_at TEXT NOT NULL,
  UNIQUE(profile_id, day)
);
CREATE TABLE weight_entries (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  time TEXT NOT NULL,
  slot TEXT NOT NULL CHECK(slot IN ('morning', 'afternoon', 'night')),
  kg REAL NOT NULL CHECK(kg > 0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX weight_entries_by_day ON weight_entries(profile_id, day DESC, time DESC, created_at DESC);
CREATE TABLE body_measurements (
  weight_id TEXT PRIMARY KEY REFERENCES weight_entries(id) ON DELETE CASCADE,
  fat REAL CHECK(fat > 0 AND fat < 100),
  waist REAL CHECK(waist > 0)
);
`;
