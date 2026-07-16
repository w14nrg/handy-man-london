CREATE TABLE IF NOT EXISTS bookings (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 reference TEXT NOT NULL UNIQUE,
 created_at TEXT NOT NULL,
 slot TEXT,
 status TEXT NOT NULL DEFAULT 'reserved',
 name TEXT NOT NULL,
 mobile TEXT NOT NULL,
 email TEXT,
 postcode TEXT NOT NULL,
 description TEXT NOT NULL,
 access TEXT,
 parking TEXT,
 notes TEXT,
 jobs_json TEXT,
 estimate_json TEXT,
 source_ip TEXT
);
CREATE INDEX IF NOT EXISTS idx_bookings_slot ON bookings(slot);
CREATE INDEX IF NOT EXISTS idx_bookings_created ON bookings(created_at);
