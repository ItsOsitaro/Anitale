import './config.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const SERVER_DIR = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(SERVER_DIR, '..');
export const COVERS_DIR = path.join(ROOT_DIR, 'public', 'covers');
export const AVATARS_DIR = process.env.AVATARS_DIR || path.join(ROOT_DIR, 'public', 'avatars');
export const TMP_DIR = path.join(SERVER_DIR, 'tmp');

// Node's built-in SQLite (>= 22.13, no native module).
let db;
export { db };

const originalEmitWarning = process.emitWarning;
process.emitWarning = (warning, ...rest) => (String(warning).includes('SQLite') ? undefined : originalEmitWarning.call(process, warning, ...rest));
const { DatabaseSync } = await import('node:sqlite');
process.emitWarning = originalEmitWarning;

db = new DatabaseSync(process.env.DB_FILE || path.join(SERVER_DIR, 'data.db'));
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  PRAGMA cache_size = -8000;
  PRAGMA temp_store = MEMORY;
  PRAGMA busy_timeout = 5000;
`);

db.exec(`
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`);

db.exec(`
CREATE TABLE IF NOT EXISTS anime (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  mal_id INTEGER UNIQUE,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '',
  year TEXT NOT NULL DEFAULT '',
  format TEXT NOT NULL DEFAULT '',
  score REAL,
  synopsis TEXT NOT NULL DEFAULT '',
  genres TEXT NOT NULL DEFAULT '[]',
  alt_synonyms TEXT NOT NULL DEFAULT '[]',
  alt_japanese TEXT NOT NULL DEFAULT '',
  alt_romaji TEXT NOT NULL DEFAULT '',
  alt_english TEXT NOT NULL DEFAULT '',
  information TEXT NOT NULL DEFAULT '[]',
  statistics TEXT,
  available_at TEXT NOT NULL DEFAULT '[]',
  resources TEXT NOT NULL DEFAULT '[]',
  streaming_platforms TEXT NOT NULL DEFAULT '[]',
  streaming_notice TEXT NOT NULL DEFAULT '',
  cover TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_anime_title ON anime(title);

CREATE TABLE IF NOT EXISTS manga (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  mal_id INTEGER UNIQUE,
  title TEXT NOT NULL,
  title_fa TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  year TEXT NOT NULL DEFAULT '',
  format TEXT NOT NULL DEFAULT 'Manga',
  score REAL,
  publication_status TEXT NOT NULL DEFAULT '', -- Publishing / Finished / On Hiatus … (queue 20)
  chapters INTEGER,
  genres TEXT NOT NULL DEFAULT '[]',
  synopsis TEXT NOT NULL DEFAULT '', -- JSON { fa, en } for the bilingual storefront
  cover TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  avatar_color TEXT NOT NULL DEFAULT '',
  token_version INTEGER NOT NULL DEFAULT 0, -- bumped to revoke issued sessions
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS user_entries (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  media_type TEXT NOT NULL CHECK (media_type IN ('anime', 'manga')),
  slug TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'watching' CHECK (status IN ('watching', 'completed', 'on_hold', 'dropped', 'planned')),
  note TEXT NOT NULL DEFAULT '',
  rating INTEGER,
  progress INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, media_type, slug)
);
CREATE INDEX IF NOT EXISTS idx_entries_user ON user_entries(user_id);
`);

// Profile fields and last-seen data. Existing follow rows are intentionally
// retained but are not migrated into friendship relationships.
for (const [name, ddl] of [
  ['avatar_path', "TEXT NOT NULL DEFAULT ''"], ['gender', "TEXT NOT NULL DEFAULT ''"],
  ['birthday', 'TEXT NOT NULL DEFAULT \'\''], ['location', "TEXT NOT NULL DEFAULT ''"],
  ['last_online_at', "TEXT NOT NULL DEFAULT ''"], ['social_links', "TEXT NOT NULL DEFAULT '[]'"],
]) {
  if (!db.prepare("SELECT COUNT(*) AS n FROM pragma_table_info('users') WHERE name = ?").get(name).n) {
    db.exec(`ALTER TABLE users ADD COLUMN ${name} ${ddl}`);
  }
}

db.exec(`
CREATE TABLE IF NOT EXISTS friendships (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  requester_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  addressee_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('pending', 'accepted', 'rejected')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (requester_id <> addressee_id),
  UNIQUE (requester_id, addressee_id)
);
CREATE INDEX IF NOT EXISTS idx_friendships_addressee ON friendships(addressee_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_friendships_requester ON friendships(requester_id, status, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_friendships_pair ON friendships (min(requester_id, addressee_id), max(requester_id, addressee_id));

CREATE TABLE IF NOT EXISTS profile_comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_profile_comments_profile ON profile_comments(profile_id, id DESC);
`);

// Migration for databases created before the airing-day schedule existed.
const airingDayColumn = db.prepare("SELECT COUNT(*) AS n FROM pragma_table_info('anime') WHERE name = 'airing_day'").get();
if (!airingDayColumn.n) db.exec(`ALTER TABLE anime ADD COLUMN airing_day TEXT NOT NULL DEFAULT ''`);

// Migration: databases created before romaji titles existed.
const romajiColumn = db.prepare("SELECT COUNT(*) AS n FROM pragma_table_info('anime') WHERE name = 'alt_romaji'").get();
if (!romajiColumn.n) db.exec(`ALTER TABLE anime ADD COLUMN alt_romaji TEXT NOT NULL DEFAULT ''`);

// Migration: personal note on each list entry.
const noteColumn = db.prepare("SELECT COUNT(*) AS n FROM pragma_table_info('user_entries') WHERE name = 'note'").get();
if (!noteColumn.n) db.exec(`ALTER TABLE user_entries ADD COLUMN note TEXT NOT NULL DEFAULT ''`);

// Migration: personal rating (1–10) per list entry.
const ratingColumn = db.prepare("SELECT COUNT(*) AS n FROM pragma_table_info('user_entries') WHERE name = 'rating'").get();
if (!ratingColumn.n) db.exec(`ALTER TABLE user_entries ADD COLUMN rating INTEGER`);

// Follow graph (queue 15): who follows whom. Both sides cascade on user delete.
db.exec(`
CREATE TABLE IF NOT EXISTS follows (
  follower_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  following_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (follower_id, following_id)
);
`);

// Migration: last-write timestamp per entry so the feed can surface status /
// rating / note changes, not just new adds. Backfilled from the insert time.
const updatedAtColumn = db.prepare("SELECT COUNT(*) AS n FROM pragma_table_info('user_entries') WHERE name = 'updated_at'").get();
if (!updatedAtColumn.n) {
  db.exec(`ALTER TABLE user_entries ADD COLUMN updated_at TEXT NOT NULL DEFAULT ''`);
  db.exec(`UPDATE user_entries SET updated_at = created_at WHERE updated_at = ''`);
}

// Migration: per-entry progress (episodes watched / chapters read — queue 21).
const progressColumn = db.prepare("SELECT COUNT(*) AS n FROM pragma_table_info('user_entries') WHERE name = 'progress'").get();
if (!progressColumn.n) db.exec(`ALTER TABLE user_entries ADD COLUMN progress INTEGER`);

// Migration: email accounts (verification + password reset by email).
const emailColumn = db.prepare("SELECT COUNT(*) AS n FROM pragma_table_info('users') WHERE name = 'email'").get();
if (!emailColumn.n) {
  db.exec(`ALTER TABLE users ADD COLUMN email TEXT`);
  db.exec(`ALTER TABLE users ADD COLUMN email_verified_at TEXT`);
}
db.exec(`
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email ON users(email COLLATE NOCASE) WHERE email IS NOT NULL;
CREATE TABLE IF NOT EXISTS auth_tokens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('verify', 'reset')),
  token_hash TEXT NOT NULL UNIQUE,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_auth_tokens_user ON auth_tokens(user_id, kind);
`);

// Migration: MyAnimeList ids + scores on manga (bulk import + /manga/{id} links).
const mangaMalIdColumn = db.prepare("SELECT COUNT(*) AS n FROM pragma_table_info('manga') WHERE name = 'mal_id'").get();
if (!mangaMalIdColumn.n) db.exec(`ALTER TABLE manga ADD COLUMN mal_id INTEGER`);
const mangaScoreColumn = db.prepare("SELECT COUNT(*) AS n FROM pragma_table_info('manga') WHERE name = 'score'").get();
if (!mangaScoreColumn.n) db.exec(`ALTER TABLE manga ADD COLUMN score REAL`);
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_manga_mal_id ON manga(mal_id) WHERE mal_id IS NOT NULL');

// Migration: Persian title for anime (shown under alternative titles + searchable; never the display title).
const animeTitleFaColumn = db.prepare("SELECT COUNT(*) AS n FROM pragma_table_info('anime') WHERE name = 'title_fa'").get();
if (!animeTitleFaColumn.n) db.exec(`ALTER TABLE anime ADD COLUMN title_fa TEXT NOT NULL DEFAULT ''`);

// Migration: Persian display title for manga (fa storefront), editor-managed.
const mangaTitleFaColumn = db.prepare("SELECT COUNT(*) AS n FROM pragma_table_info('manga') WHERE name = 'title_fa'").get();
if (!mangaTitleFaColumn.n) db.exec(`ALTER TABLE manga ADD COLUMN title_fa TEXT NOT NULL DEFAULT ''`);

// Migration: publication status + chapter count (queue 20 «fresh manga» section).
const mangaStatusColumn = db.prepare("SELECT COUNT(*) AS n FROM pragma_table_info('manga') WHERE name = 'publication_status'").get();
if (!mangaStatusColumn.n) db.exec(`ALTER TABLE manga ADD COLUMN publication_status TEXT NOT NULL DEFAULT ''`);
const mangaChaptersColumn = db.prepare("SELECT COUNT(*) AS n FROM pragma_table_info('manga') WHERE name = 'chapters'").get();
if (!mangaChaptersColumn.n) db.exec(`ALTER TABLE manga ADD COLUMN chapters INTEGER`);

// Extra admin accounts (the owner lives in server/.env). Permissions: JSON { area: 'view' | 'edit' }.
db.exec(`
CREATE TABLE IF NOT EXISTS admins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT '',
  permissions TEXT NOT NULL DEFAULT '{}',
  active INTEGER NOT NULL DEFAULT 1,
  token_version INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_login TEXT,
  created_by TEXT NOT NULL DEFAULT ''
);
`);

// Migration (scale): popularity column. The public site only ships the most
// popular titles ("core") to the browser; everything else is served on demand.
// Anime members come from the statistics JSON via triggers; manga stores it on insert.
const MEMBERS_EXPR = (src) => `CAST(REPLACE(COALESCE(json_extract(${src}.statistics, '$.members'), '0'), ',', '') AS INTEGER)`;
if (!db.prepare("SELECT COUNT(*) AS n FROM pragma_table_info('anime') WHERE name = 'members'").get().n) {
  db.exec('ALTER TABLE anime ADD COLUMN members INTEGER NOT NULL DEFAULT 0');
  db.exec(`UPDATE anime SET members = ${MEMBERS_EXPR('anime')} WHERE statistics IS NOT NULL`);
}
if (!db.prepare("SELECT COUNT(*) AS n FROM pragma_table_info('manga') WHERE name = 'members'").get().n) {
  db.exec('ALTER TABLE manga ADD COLUMN members INTEGER NOT NULL DEFAULT 0');
}
db.exec(`
CREATE TRIGGER IF NOT EXISTS trg_anime_members_ins AFTER INSERT ON anime BEGIN
  UPDATE anime SET members = ${MEMBERS_EXPR('new')} WHERE id = new.id;
END;
CREATE TRIGGER IF NOT EXISTS trg_anime_members_upd AFTER UPDATE OF statistics ON anime BEGIN
  UPDATE anime SET members = ${MEMBERS_EXPR('new')} WHERE id = new.id;
END;
CREATE INDEX IF NOT EXISTS idx_anime_members ON anime(members DESC);
CREATE INDEX IF NOT EXISTS idx_manga_members ON manga(members DESC, score DESC);
CREATE INDEX IF NOT EXISTS idx_anime_updated ON anime(updated_at);
CREATE INDEX IF NOT EXISTS idx_manga_updated ON manga(updated_at);
CREATE INDEX IF NOT EXISTS idx_entries_title ON user_entries(media_type, slug);
CREATE INDEX IF NOT EXISTS idx_entries_title_rating ON user_entries(media_type, slug, rating, status);
`);

// Migration: per-user session token version (security: revoke issued site-user
// cookies when a password changes or the account is deleted).
const tokenVersionColumn = db.prepare("SELECT COUNT(*) AS n FROM pragma_table_info('users') WHERE name = 'token_version'").get();
if (!tokenVersionColumn.n) db.exec(`ALTER TABLE users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 0`);
// Long "about me" text (limited markup, rendered safely on the client).
if (!db.prepare("SELECT COUNT(*) AS n FROM pragma_table_info('users') WHERE name = 'about'").get().n) {
  db.exec(`ALTER TABLE users ADD COLUMN about TEXT NOT NULL DEFAULT ''`);
}

// Suspension (admin): banned_until is an ISO time ('' = not banned); the account cannot log in or write until then.
for (const column of ['banned_until', 'ban_reason']) {
  if (!db.prepare('SELECT COUNT(*) AS n FROM pragma_table_info(\'users\') WHERE name = ?').get(column).n) {
    db.exec(`ALTER TABLE users ADD COLUMN ${column} TEXT NOT NULL DEFAULT ''`);
  }
}

// List privacy per media type: 'public' | 'friends' (people the owner follows) | 'private'.
for (const column of ['privacy_anime', 'privacy_manga']) {
  if (!db.prepare('SELECT COUNT(*) AS n FROM pragma_table_info(\'users\') WHERE name = ?').get(column).n) {
    db.exec(`ALTER TABLE users ADD COLUMN ${column} TEXT NOT NULL DEFAULT 'public'`);
  }
}

// Migration: user_entries from the 3-status era needs a rebuild to accept
// the five list statuses (SQLite cannot alter a CHECK constraint in place).
const userEntriesSql = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'user_entries'").get()?.sql || '';
if (userEntriesSql && !userEntriesSql.includes("'on_hold'")) {
  db.exec(`
    BEGIN;
    CREATE TABLE user_entries_new (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      media_type TEXT NOT NULL CHECK (media_type IN ('anime', 'manga')),
      slug TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'watching' CHECK (status IN ('watching', 'completed', 'on_hold', 'dropped', 'planned')),
      note TEXT NOT NULL DEFAULT '',
      rating INTEGER,
      progress INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, media_type, slug)
    );
    INSERT INTO user_entries_new (user_id, media_type, slug, status, note, rating, progress, created_at, updated_at)
      SELECT user_id, media_type, slug, status, COALESCE(note, ''), rating, progress, created_at, CASE WHEN updated_at = '' THEN created_at ELSE updated_at END FROM user_entries;
    DROP TABLE user_entries;
    ALTER TABLE user_entries_new RENAME TO user_entries;
    CREATE INDEX IF NOT EXISTS idx_entries_user ON user_entries(user_id);
    COMMIT;
  `);
}

// A3: per-entry list details (start/finish date, rewatch count, priority for
// planned titles, free-form tags). Added after the rebuild above so both fresh
// and migrated databases end up with the same columns.
for (const [name, ddl] of [
  ['start_date', 'TEXT'],
  ['finish_date', 'TEXT'],
  ['rewatch', 'INTEGER NOT NULL DEFAULT 0'],
  ['priority', 'TEXT'],
  ['tags', "TEXT NOT NULL DEFAULT ''"],
]) {
  const has = db.prepare("SELECT COUNT(*) AS n FROM pragma_table_info('user_entries') WHERE name = ?").get(name);
  if (!has.n) db.exec(`ALTER TABLE user_entries ADD COLUMN ${name} ${ddl}`);
}
