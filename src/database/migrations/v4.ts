// Notification consent and schedules are local to one profile on this device.
export const v4 = `
CREATE TABLE reminder_plans (
  profile_id TEXT PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  plan TEXT NOT NULL CHECK(json_valid(plan)),
  updated_at TEXT NOT NULL
);
CREATE INDEX entries_by_profile_date ON food_entries(profile_id, day, created_at, id);
CREATE INDEX foods_by_barcode ON foods(profile_id, json_extract(definition, '$.barcode'), updated_at DESC);
`;
