// Photos stay on this device, in the SQLite database for the active account.
export const v3 = `
CREATE TABLE entry_photos (
  entry_id TEXT PRIMARY KEY REFERENCES food_entries(id) ON DELETE CASCADE,
  jpeg TEXT NOT NULL CHECK(length(jpeg) BETWEEN 1 AND 1600000)
);
`;
