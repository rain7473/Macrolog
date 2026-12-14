// One outbox item per aggregate. A recipe, its ingredients and favorite flag travel together.
const tracked = [
  ['profiles', 'profile', null],
  ['user_settings', 'settings', null],
  ['nutrition_goals', 'goal', 'effective_day'],
  ['foods', 'food', 'id'],
  ['recipes', 'food', 'food_id'],
  ['recipe_items', 'food', 'recipe_id'],
  ['favorite_foods', 'food', 'food_id'],
  ['food_entries', 'meal', 'id'],
  ['water_entries', 'water', 'id'],
  ['daily_logs', 'closed', 'day'],
  ['weight_entries', 'weight', 'id'],
  ['body_measurements', 'weight', 'weight_id'],
] as const;

export const v2 = `
CREATE TABLE sync_state (
  id INTEGER PRIMARY KEY CHECK(id = 1),
  cursor INTEGER NOT NULL DEFAULT 0,
  applying INTEGER NOT NULL DEFAULT 0,
  last_sync TEXT
);
INSERT INTO sync_state(id) VALUES(1);
CREATE TABLE sync_queue (
  key TEXT PRIMARY KEY,
  token TEXT NOT NULL,
  conflict INTEGER NOT NULL DEFAULT 0
);
CREATE TRIGGER queue_clear AFTER DELETE ON profiles
WHEN (SELECT applying FROM sync_state WHERE id=1) = 0
BEGIN
  INSERT OR REPLACE INTO sync_queue(key,token) VALUES ('reset_main',lower(hex(randomblob(16))));
END;
CREATE TABLE sync_conflicts (
  key TEXT PRIMARY KEY REFERENCES sync_queue(key) ON DELETE CASCADE,
  payload TEXT
);
` + tracked.map(([table, kind, column]) =>
  ['INSERT', 'UPDATE', 'DELETE'].map(event => {
    const row = event === 'DELETE' ? 'OLD' : 'NEW';
    const key = column ? `'${kind}_' || ${row}.${column}` : `'${kind}_main'`;
    return `
      CREATE TRIGGER queue_${table}_${event} AFTER ${event} ON ${table}
      WHEN (SELECT applying FROM sync_state WHERE id=1) = 0
      BEGIN
        INSERT INTO sync_queue(key, token) VALUES(${key}, lower(hex(randomblob(16))))
        ON CONFLICT(key) DO UPDATE SET token=excluded.token;
      END;
    `;
  }).join('')
).join('');
