CREATE TABLE users (
  username TEXT PRIMARY KEY CHECK (length(trim(username)) > 0 AND length(username) <= 50),
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  username TEXT NOT NULL REFERENCES users(username) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX sessions_expires_idx ON sessions (expires_at);
CREATE TABLE bookings (
  id BIGSERIAL PRIMARY KEY,
  room_id SMALLINT NOT NULL CHECK (room_id BETWEEN 1 AND 4),
  date DATE NOT NULL,
  hour SMALLINT NOT NULL CHECK (hour BETWEEN 8 AND 16),
  title TEXT NOT NULL CHECK (length(trim(title)) > 0 AND length(title) <= 200),
  username TEXT NOT NULL REFERENCES users(username) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (room_id, date, hour)
);
CREATE INDEX bookings_date_idx ON bookings (date);
