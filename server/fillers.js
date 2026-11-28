import './config.js';
import fs from 'node:fs';
import path from 'node:path';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { db, SERVER_DIR } from './db.js';
import { getBySlug } from './repo.js';
import { requireAdmin } from './auth.js';
import { tenraiGetRaw } from './tenrai.js';
import { COVERS_DIR, coverUrlFor } from './images.js';

// Dedicated SQLite database for anime filler guides (`server/fillers.db`),
// completely isolated from `server/data.db`.
const originalEmitWarning = process.emitWarning;
process.emitWarning = (warning, ...rest) => (String(warning).includes('SQLite') ? undefined : originalEmitWarning.call(process, warning, ...rest));
const { DatabaseSync } = await import('node:sqlite');
process.emitWarning = originalEmitWarning;

export const fillersDb = new DatabaseSync(process.env.FILLERS_DB_FILE || path.join(SERVER_DIR, 'fillers.db'));
fillersDb.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  PRAGMA cache_size = -4000;
  PRAGMA temp_store = MEMORY;
  PRAGMA busy_timeout = 5000;
  PRAGMA foreign_keys = ON;
`);

fillersDb.exec(`
CREATE TABLE IF NOT EXISTS filler_shows (
  slug TEXT PRIMARY KEY,
  mal_id INTEGER,
  title TEXT NOT NULL,
  title_fa TEXT NOT NULL DEFAULT '',
  cover TEXT NOT NULL DEFAULT '',
  total_episodes INTEGER NOT NULL DEFAULT 0,
  canon_count INTEGER NOT NULL DEFAULT 0,
  filler_count INTEGER NOT NULL DEFAULT 0,
  mixed_count INTEGER NOT NULL DEFAULT 0,
  recap_count INTEGER NOT NULL DEFAULT 0,
  filler_percent INTEGER NOT NULL DEFAULT 0,
  source TEXT NOT NULL DEFAULT 'tenrai',
  notes_fa TEXT NOT NULL DEFAULT '',
  notes_en TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_filler_shows_title ON filler_shows(title);

CREATE TABLE IF NOT EXISTS filler_episodes (
  show_slug TEXT NOT NULL REFERENCES filler_shows(slug) ON DELETE CASCADE,
  ep_number INTEGER NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  title_fa TEXT NOT NULL DEFAULT '',
  aired TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL DEFAULT 'canon' CHECK (kind IN ('canon', 'filler', 'mixed', 'recap')),
  PRIMARY KEY (show_slug, ep_number)
);
CREATE INDEX IF NOT EXISTS idx_filler_eps_show ON filler_episodes(show_slug, ep_number);
`);

const KINDS = ['canon', 'filler', 'mixed', 'recap'];
const MAX_EPISODE_NUM = 5000;
const MAX_TENRAI_PAGES = 30;

const httpError = (status, message) => Object.assign(new Error(message), { status });

const normalizeSearch = (text) => String(text || '')
  .toLowerCase()
  .replace(/ي/g, 'ی')
  .replace(/ك/g, 'ک')
  .replace(/\u200c/g, ' ')
  .trim();

const parseMalHash = (text) => {
  const ascii = String(text || '').trim()
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632));
  const m = /^#(\d+)$/.exec(ascii);
  return m ? Number(m[1]) : null;
};

export const computeRanges = (episodes) => {
  const buckets = { canon: [], filler: [], mixed: [], recap: [] };
  for (const ep of episodes) {
    if (!buckets[ep.kind]) continue;
    const list = buckets[ep.kind];
    const last = list[list.length - 1];
    if (last && last.end === ep.ep_number - 1) last.end = ep.ep_number;
    else list.push({ start: ep.ep_number, end: ep.ep_number });
  }
  return buckets;
};

export const parseEpisodeExpr = (expr) => {
  const raw = String(expr || '').trim();
  if (!raw) return [];
  const nums = new Set();
  for (const part of raw.split(/[,،;\s]+/)) {
    const token = part.trim();
    if (!token) continue;
    const rangeMatch = /^(\d{1,4})\s*[-–—:]\s*(\d{1,4})$/.exec(token);
    if (rangeMatch) {
      const a = Number(rangeMatch[1]);
      const b = Number(rangeMatch[2]);
      const start = Math.max(1, Math.min(a, b));
      const end = Math.min(MAX_EPISODE_NUM, Math.max(a, b));
      for (let n = start; n <= end; n += 1) nums.add(n);
      continue;
    }
    if (/^\d{1,4}$/.test(token)) {
      const n = Number(token);
      if (n >= 1 && n <= MAX_EPISODE_NUM) nums.add(n);
      continue;
    }
    throw httpError(400, `Invalid episode range token: "${token}"`);
  }
  return [...nums].sort((a, b) => a - b);
};

const resolveCover = (cover, slug) => {
  const raw = String(cover || '').trim();
  if (!raw) return coverUrlFor(slug);
  if (raw.startsWith('/covers/') || /^https?:\/\//i.test(raw)) return raw;
  return `/covers/${raw.replace(/^\/+/, '')}`;
};

const coverMtime = (url) => {
  const m = /^\/covers\/([\w.-]+\.(?:jpg|png|webp))$/i.exec(String(url || ''));
  if (!m) return '';
  try {
    const st = fs.statSync(path.join(COVERS_DIR, m[1]), { throwIfNoEntry: false });
    return st ? String(Math.floor(st.mtimeMs)) : '';
  } catch { return ''; }
};

const shapeShow = (row, episodes = null) => {
  if (!row) return null;
  const live = getBySlug(row.slug);
  const cover = resolveCover(live ? live.cover : row.cover, row.slug);
  const out = {
    slug: row.slug,
    malId: live?.mal_id ?? row.mal_id ?? null,
    title: live?.title || row.title,
    titleFa: live?.title_fa || row.title_fa || '',
    cover,
    coverVersion: coverMtime(cover) || live?.updated_at || row.updated_at || '',
    totalEpisodes: row.total_episodes,
    canonCount: row.canon_count,
    fillerCount: row.filler_count,
    mixedCount: row.mixed_count,
    recapCount: row.recap_count,
    fillerPercent: row.filler_percent,
    source: row.source,
    notesFa: row.notes_fa || '',
    notesEn: row.notes_en || '',
    updatedAt: row.updated_at,
  };
  if (episodes) {
    out.ranges = computeRanges(episodes);
    out.episodes = episodes.map((e) => ({
      number: e.ep_number,
      title: e.title,
      titleFa: e.title_fa,
      aired: e.aired,
      kind: e.kind,
    }));
  }
  return out;
};

const listEpisodesStmt = fillersDb.prepare(
  'SELECT ep_number, title, title_fa, aired, kind FROM filler_episodes WHERE show_slug = ? ORDER BY ep_number ASC',
);
const getShowStmt = fillersDb.prepare('SELECT * FROM filler_shows WHERE slug = ?');

const recalcShow = (slug) => {
  const counts = fillersDb.prepare(`
    SELECT
      COUNT(*) AS total,
      SUM(CASE WHEN kind = 'canon' THEN 1 ELSE 0 END) AS canon_count,
      SUM(CASE WHEN kind = 'filler' THEN 1 ELSE 0 END) AS filler_count,
      SUM(CASE WHEN kind = 'mixed' THEN 1 ELSE 0 END) AS mixed_count,
      SUM(CASE WHEN kind = 'recap' THEN 1 ELSE 0 END) AS recap_count
    FROM filler_episodes
    WHERE show_slug = ?
  `).get(slug);

  const total = Number(counts?.total || 0);
  const canon = Number(counts?.canon_count || 0);
  const filler = Number(counts?.filler_count || 0);
  const mixed = Number(counts?.mixed_count || 0);
  const recap = Number(counts?.recap_count || 0);
  const fillerPercent = total > 0 ? Math.round(((filler + recap) / total) * 100) : 0;

  fillersDb.prepare(`
    UPDATE filler_shows
    SET total_episodes = ?, canon_count = ?, filler_count = ?, mixed_count = ?, recap_count = ?,
        filler_percent = ?, updated_at = datetime('now')
    WHERE slug = ?
  `).run(total, canon, filler, mixed, recap, fillerPercent, slug);
};

const getFullShow = (idOrSlug) => {
  const row = /^\d+$/.test(String(idOrSlug || ''))
    ? fillersDb.prepare('SELECT * FROM filler_shows WHERE mal_id = ?').get(Number(idOrSlug))
    : getShowStmt.get(idOrSlug);
  if (!row) return null;
  const eps = listEpisodesStmt.all(row.slug);
  return shapeShow(row, eps);
};

const fetchTenraiAllEpisodes = async (malId) => {
  const items = [];
  const seen = new Set();
  for (let page = 1; page <= MAX_TENRAI_PAGES; page += 1) {
    const body = await tenraiGetRaw(`/anime/${malId}/episodes?page=${page}`);
    const list = Array.isArray(body?.data) ? body.data : [];
    for (const ep of list) {
      const num = Number(ep?.mal_id);
      if (!Number.isInteger(num) || num <= 0 || num > MAX_EPISODE_NUM || seen.has(num)) continue;
      seen.add(num);
      items.push({
        number: num,
        title: String(ep.title || '').slice(0, 200),
        aired: String(ep.aired || '').slice(0, 10),
        kind: ep.filler ? 'filler' : ep.recap ? 'recap' : 'canon',
      });
    }
    if (!body?.pagination?.has_next_page || list.length === 0) break;
  }
  return items.sort((a, b) => a.number - b.number);
};

const SORTS = {
  recent: (a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)),
  percent_desc: (a, b) => b.fillerPercent - a.fillerPercent || b.fillerCount - a.fillerCount,
  percent_asc: (a, b) => a.fillerPercent - b.fillerPercent || a.fillerCount - b.fillerCount,
  title: (a, b) => String(a.title).localeCompare(String(b.title)),
};

const upsertShowFromCatalog = (anime, source = 'tenrai') => {
  fillersDb.prepare(`
    INSERT INTO filler_shows (slug, mal_id, title, title_fa, cover, source)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(slug) DO UPDATE SET
      mal_id = excluded.mal_id,
      title = excluded.title,
      title_fa = excluded.title_fa,
      cover = excluded.cover,
      source = CASE WHEN filler_shows.source = 'mixed' THEN 'mixed' ELSE excluded.source END,
      updated_at = datetime('now')
  `).run(anime.slug, anime.mal_id ?? null, anime.title, anime.title_fa || '', anime.cover || '', source);
};

const saveFetchedShow = (anime, episodes, overwrite = false) => {
  const existingKinds = new Map();
  if (!overwrite) {
    for (const row of listEpisodesStmt.all(anime.slug)) {
      if (row.kind === 'mixed') existingKinds.set(row.ep_number, row.kind);
    }
  }
  fillersDb.exec('BEGIN');
  try {
    upsertShowFromCatalog(anime, 'tenrai');
    if (overwrite) {
      fillersDb.prepare('DELETE FROM filler_episodes WHERE show_slug = ?').run(anime.slug);
    }
    const upsertEp = fillersDb.prepare(`
      INSERT INTO filler_episodes (show_slug, ep_number, title, aired, kind)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(show_slug, ep_number) DO UPDATE SET
        title = CASE WHEN excluded.title != '' THEN excluded.title ELSE filler_episodes.title END,
        aired = CASE WHEN excluded.aired != '' THEN excluded.aired ELSE filler_episodes.aired END,
        kind = excluded.kind
    `);
    for (const ep of episodes) {
      const finalKind = existingKinds.get(ep.number) || ep.kind;
      upsertEp.run(anime.slug, ep.number, ep.title, ep.aired, finalKind);
    }
    recalcShow(anime.slug);
    fillersDb.exec('COMMIT');
  } catch (err) {
    fillersDb.exec('ROLLBACK');
    throw err;
  }
};

// ---------- Background bulk collector ----------
const bulkJob = {
  running: false,
  stopRequested: false,
  total: 0,
  processed: 0,
  added: 0,
  skipped: 0,
  failed: 0,
  currentTitle: '',
  startedAt: null,
  finishedAt: null,
  lastError: '',
  failures: [],
};

const bulkStateView = () => ({
  running: bulkJob.running,
  stopRequested: bulkJob.stopRequested,
  total: bulkJob.total,
  processed: bulkJob.processed,
  added: bulkJob.added,
  skipped: bulkJob.skipped,
  failed: bulkJob.failed,
  currentTitle: bulkJob.currentTitle,
  startedAt: bulkJob.startedAt,
  finishedAt: bulkJob.finishedAt,
  lastError: bulkJob.lastError,
  failures: bulkJob.failures,
});

const episodeCountOf = (infoJson) => {
  try {
    const arr = JSON.parse(infoJson || '[]');
    const row = Array.isArray(arr) ? arr.find((r) => String(r?.label).toLowerCase() === 'episodes') : null;
    const n = Number(String(row?.value || '').replace(/[^0-9]/g, ''));
    return Number.isFinite(n) ? n : 0;
  } catch { return 0; }
};

const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

const startBulkFillers = ({ skipExisting = true, minEpisodes = 2 }) => {
  const existingSlugs = skipExisting
    ? new Set(fillersDb.prepare('SELECT slug FROM filler_shows').all().map((r) => r.slug))
    : new Set();

  const candidates = db
    .prepare('SELECT slug, mal_id, title, title_fa, cover, information, format FROM anime WHERE mal_id IS NOT NULL ORDER BY id ASC')
    .all()
    .filter((row) => {
      if (skipExisting && existingSlugs.has(row.slug)) return false;
      if (minEpisodes > 1 && String(row.format || '').toLowerCase() === 'movie') return false;
      const eps = episodeCountOf(row.information);
      if (minEpisodes > 0 && eps > 0 && eps < minEpisodes) return false;
      return true;
    });

  Object.assign(bulkJob, {
    running: true,
    stopRequested: false,
    total: candidates.length,
    processed: 0,
    added: 0,
    skipped: 0,
    failed: 0,
    currentTitle: '',
    startedAt: new Date().toISOString(),
    finishedAt: null,
    lastError: '',
    failures: [],
  });

  (async () => {
    let consecutiveNetErrors = 0;
    try {
      for (const anime of candidates) {
        if (bulkJob.stopRequested) break;
        bulkJob.currentTitle = anime.title;
        try {
          const episodes = await fetchTenraiAllEpisodes(anime.mal_id);
          consecutiveNetErrors = 0;
          if (episodes.length === 0) {
            bulkJob.skipped += 1;
          } else {
            saveFetchedShow(anime, episodes, false);
            bulkJob.added += 1;
          }
        } catch (err) {
          if (err?.status === 404) {
            consecutiveNetErrors = 0;
            bulkJob.skipped += 1;
          } else {
            bulkJob.failed += 1;
            bulkJob.lastError = err?.message || 'Error';
            if (bulkJob.failures.length < 25) {
              bulkJob.failures.push({ slug: anime.slug, title: anime.title, error: bulkJob.lastError });
            }
            if (err?.network || err?.status >= 500 || err?.status === 429) {
              consecutiveNetErrors += 1;
              if (consecutiveNetErrors >= 5) {
                bulkJob.lastError = 'Stopped after 5 consecutive provider errors';
                break;
              }
              await sleep(3000);
            }
          }
        }
        bulkJob.processed += 1;
        if (!bulkJob.stopRequested) await sleep(600);
      }
    } finally {
      bulkJob.running = false;
      bulkJob.stopRequested = false;
      bulkJob.currentTitle = '';
      bulkJob.finishedAt = new Date().toISOString();
    }
  })();
};

// Validation schemas
const fetchSchema = z.object({
  slug: z.string().trim().min(1).max(160),
  overwrite: z.boolean().optional(),
});

const initSchema = z.object({
  slug: z.string().trim().min(1).max(160),
  totalEpisodes: z.coerce.number().int().min(1).max(MAX_EPISODE_NUM),
});

const updateSchema = z.object({
  notesFa: z.string().max(2000).optional(),
  notesEn: z.string().max(2000).optional(),
  episodes: z.array(z.object({
    number: z.number().int().min(1).max(MAX_EPISODE_NUM),
    kind: z.enum(KINDS),
    title: z.string().max(200).optional(),
    titleFa: z.string().max(200).optional(),
    aired: z.string().max(20).optional(),
  })).max(MAX_EPISODE_NUM).optional(),
});

const rangeSchema = z.object({
  kind: z.enum(KINDS),
  ranges: z.string().trim().min(1).max(2000),
});

export const registerFillerRoutes = (app, { writeLimiter }) => {
  const publicLimiter = rateLimit({
    windowMs: 60_000,
    limit: 90,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests' },
  });

  // ---------- Public routes ----------
  const ORDER_SQL = {
    episodes_desc: '(filler_count + mixed_count + recap_count) DESC, total_episodes DESC, title COLLATE NOCASE ASC',
    recent: 'updated_at DESC, slug ASC',
    percent_desc: 'filler_percent DESC, filler_count DESC, title COLLATE NOCASE ASC',
    percent_asc: 'filler_percent ASC, filler_count ASC, title COLLATE NOCASE ASC',
    title: 'title COLLATE NOCASE ASC',
  };

  app.get('/api/fillers', publicLimiter, (req, res) => {
    const rawQ = String(req.query.q || '').trim();
    const malId = parseMalHash(rawQ);
    const q = normalizeSearch(rawQ);
    const filter = ['with_filler', 'all', 'canon'].includes(req.query.filter) ? req.query.filter : 'with_filler';
    const orderSql = ORDER_SQL[req.query.sort] || ORDER_SQL.episodes_desc;
    const limit = Math.min(48, Math.max(1, Math.floor(Number(req.query.limit)) || 24));
    const page = Math.max(1, Math.floor(Number(req.query.page)) || 1);
    const offset = (page - 1) * limit;

    const where = [];
    const params = [];
    if (filter === 'with_filler') where.push('(filler_count + mixed_count + recap_count) > 0');
    else if (filter === 'canon') where.push('(filler_count + mixed_count + recap_count) = 0');

    if (malId !== null) {
      where.push('mal_id = ?');
      params.push(malId);
    } else if (q) {
      const like = `%${q.replace(/[%_]/g, '')}%`;
      where.push('(LOWER(title) LIKE ? OR LOWER(title_fa) LIKE ? OR LOWER(slug) LIKE ?)');
      params.push(like, like, like);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const total = fillersDb.prepare(`SELECT COUNT(*) AS n FROM filler_shows ${whereSql}`).get(...params).n;
    const rows = fillersDb
      .prepare(`SELECT * FROM filler_shows ${whereSql} ORDER BY ${orderSql} LIMIT ? OFFSET ?`)
      .all(...params, limit, offset);

    const items = rows.map((row) => {
      const eps = listEpisodesStmt.all(row.slug);
      const shaped = shapeShow(row);
      shaped.ranges = computeRanges(eps);
      return shaped;
    });

    res.setHeader('Cache-Control', 'no-cache');
    res.json({ ok: true, items, total, page, limit, hasMore: offset + items.length < total });
  });

  // Fast single-request lookup for external apps (e.g. SS Player):
  // GET /api/fillers/lookup?title=<name>&ep=<number>&malId=<id>
  const normalizeLookup = (text) => normalizeSearch(text)
    .replace(/[._:/\\()[\]{}!?,+'"-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const scoreNameMatch = (query, queryWords, candidateRaw) => {
    const cand = normalizeLookup(candidateRaw);
    if (!cand) return 0;
    if (cand === query) return 100;
    if (cand.startsWith(query) || query.startsWith(cand)) return 75 - Math.min(20, Math.abs(cand.length - query.length));
    if (cand.includes(query)) return 55;
    if (query.includes(cand) && cand.length >= 4) return 45;
    if (queryWords.length >= 2) {
      const candWords = new Set(cand.split(' '));
      let hits = 0;
      for (const w of queryWords) if (w.length >= 2 && candWords.has(w)) hits += 1;
      const ratio = hits / queryWords.length;
      if (ratio >= 0.6) return Math.round(ratio * 40);
    }
    return 0;
  };

  app.get('/api/fillers/lookup', publicLimiter, (req, res) => {
    const rawTitle = String(req.query.title || req.query.q || '').trim();
    const malId = Number.isInteger(Number(req.query.malId)) && Number(req.query.malId) > 0 ? Number(req.query.malId) : null;
    const epNum = Number.isInteger(Number(req.query.ep)) && Number(req.query.ep) > 0 ? Number(req.query.ep) : null;
    const query = normalizeLookup(rawTitle);

    if (!malId && query.length < 2) {
      res.status(400).json({ ok: false, error: 'Provide title (2+ chars) or malId' });
      return;
    }

    const queryWords = query ? query.split(' ').filter(Boolean) : [];
    const rows = fillersDb.prepare('SELECT * FROM filler_shows ORDER BY updated_at DESC').all();
    let best = null;
    let bestScore = 0;

    for (const row of rows) {
      const live = getBySlug(row.slug);
      const effectiveMalId = live?.mal_id ?? row.mal_id ?? null;
      if (malId && effectiveMalId === malId) {
        best = row;
        bestScore = 1000;
        break;
      }
      if (!query) continue;

      let synonyms = [];
      try { synonyms = live?.alt_synonyms ? JSON.parse(live.alt_synonyms) : []; } catch { synonyms = []; }
      const candidates = [
        row.title,
        row.title_fa,
        row.slug,
        live?.title,
        live?.title_fa,
        live?.alt_romaji,
        live?.alt_english,
        ...(Array.isArray(synonyms) ? synonyms : []),
      ];

      let showScore = 0;
      for (const c of candidates) {
        const s = scoreNameMatch(query, queryWords, c);
        if (s > showScore) showScore = s;
      }
      if (showScore > bestScore) {
        bestScore = showScore;
        best = row;
      }
    }

    if (!best || bestScore < 30) {
      res.status(404).json({ ok: false, error: 'Filler guide not found' });
      return;
    }

    const eps = listEpisodesStmt.all(best.slug);
    const full = shapeShow(best, eps);
    const { episodes, ...showSummary } = full;
    const episode = epNum ? episodes.find((e) => e.number === epNum) || null : null;

    res.setHeader('Cache-Control', 'no-cache');
    res.json({ ok: true, show: showSummary, episode, episodes });
  });

  app.get('/api/fillers/:slug', publicLimiter, (req, res) => {
    const slug = String(req.params.slug || '').trim();
    if (!slug) { res.status(400).json({ ok: false }); return; }
    const show = getFullShow(slug);
    if (!show) { res.status(404).json({ ok: false, error: 'Filler guide not found' }); return; }
    res.setHeader('Cache-Control', 'no-cache');
    res.json({ ok: true, show });
  });

  // ---------- Admin routes (`/api/admin/x/catalog/fillers` -> catalog permission via adminGate) ----------
  app.get('/api/admin/x/catalog/fillers', requireAdmin, (req, res) => {
    const rawQ = String(req.query.q || '').trim();
    const malId = parseMalHash(rawQ);
    const q = normalizeSearch(rawQ);
    const limit = Math.min(100, Math.max(1, Math.floor(Number(req.query.limit)) || 40));
    const page = Math.max(1, Math.floor(Number(req.query.page)) || 1);
    const offset = (page - 1) * limit;

    const where = [];
    const params = [];
    if (malId !== null) {
      where.push('mal_id = ?');
      params.push(malId);
    } else if (q) {
      const like = `%${q.replace(/[%_]/g, '')}%`;
      where.push('(LOWER(title) LIKE ? OR LOWER(title_fa) LIKE ? OR LOWER(slug) LIKE ?)');
      params.push(like, like, like);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const total = fillersDb.prepare(`SELECT COUNT(*) AS n FROM filler_shows ${whereSql}`).get(...params).n;
    const rows = fillersDb
      .prepare(`SELECT * FROM filler_shows ${whereSql} ORDER BY updated_at DESC LIMIT ? OFFSET ?`)
      .all(...params, limit, offset);

    res.json({ items: rows.map((row) => shapeShow(row)), total, page, hasMore: offset + rows.length < total });
  });

  app.get('/api/admin/x/catalog/fillers/bulk', requireAdmin, (_req, res) => {
    res.json(bulkStateView());
  });

  app.post('/api/admin/x/catalog/fillers/bulk', requireAdmin, writeLimiter, (req, res) => {
    const { action, skipExisting = true, minEpisodes = 2 } = req.body || {};
    if (action === 'stop') {
      if (bulkJob.running) bulkJob.stopRequested = true;
      res.json(bulkStateView());
      return;
    }
    if (action !== 'start') throw httpError(400, 'Invalid bulk action');
    if (bulkJob.running) {
      res.json(bulkStateView());
      return;
    }
    startBulkFillers({
      skipExisting: Boolean(skipExisting),
      minEpisodes: Math.max(0, Math.min(500, Math.floor(Number(minEpisodes) || 0))),
    });
    res.json(bulkStateView());
  });

  app.get('/api/admin/x/catalog/fillers/:slug', requireAdmin, (req, res) => {
    const show = getFullShow(String(req.params.slug || '').trim());
    if (!show) throw httpError(404, 'Filler guide not found');
    res.json({ show });
  });

  app.post('/api/admin/x/catalog/fillers/fetch', requireAdmin, writeLimiter, async (req, res) => {
    const { slug, overwrite = false } = fetchSchema.parse(req.body);
    const anime = getBySlug(slug);
    if (!anime) throw httpError(404, 'Anime not found in catalog');
    if (!anime.mal_id) throw httpError(400, 'This anime has no MyAnimeList ID. Use manual initialization instead.');

    const episodes = await fetchTenraiAllEpisodes(anime.mal_id);
    if (episodes.length === 0) {
      throw httpError(404, 'No episode list returned by Tenrai for this anime. You can initialize episodes manually.');
    }

    saveFetchedShow(anime, episodes, overwrite);
    res.json({ ok: true, show: getFullShow(anime.slug) });
  });

  app.post('/api/admin/x/catalog/fillers/init', requireAdmin, writeLimiter, (req, res) => {
    const { slug, totalEpisodes } = initSchema.parse(req.body);
    const anime = getBySlug(slug);
    if (!anime) throw httpError(404, 'Anime not found in catalog');

    fillersDb.exec('BEGIN');
    try {
      upsertShowFromCatalog(anime, 'manual');
      const ins = fillersDb.prepare(`
        INSERT OR IGNORE INTO filler_episodes (show_slug, ep_number, kind)
        VALUES (?, ?, 'canon')
      `);
      for (let n = 1; n <= totalEpisodes; n += 1) ins.run(anime.slug, n);
      recalcShow(anime.slug);
      fillersDb.exec('COMMIT');
    } catch (err) {
      fillersDb.exec('ROLLBACK');
      throw err;
    }

    res.json({ ok: true, show: getFullShow(anime.slug) });
  });

  app.put('/api/admin/x/catalog/fillers/:slug', requireAdmin, writeLimiter, (req, res) => {
    const slug = String(req.params.slug || '').trim();
    if (!getShowStmt.get(slug)) throw httpError(404, 'Filler guide not found');
    const body = updateSchema.parse(req.body);

    fillersDb.exec('BEGIN');
    try {
      if (body.notesFa !== undefined || body.notesEn !== undefined) {
        fillersDb.prepare(`
          UPDATE filler_shows
          SET notes_fa = COALESCE(?, notes_fa),
              notes_en = COALESCE(?, notes_en),
              source = CASE WHEN source = 'tenrai' THEN 'mixed' ELSE source END,
              updated_at = datetime('now')
          WHERE slug = ?
        `).run(body.notesFa ?? null, body.notesEn ?? null, slug);
      }
      if (body.episodes?.length) {
        const upsertEp = fillersDb.prepare(`
          INSERT INTO filler_episodes (show_slug, ep_number, title, title_fa, aired, kind)
          VALUES (?, ?, ?, ?, ?, ?)
          ON CONFLICT(show_slug, ep_number) DO UPDATE SET
            kind = excluded.kind,
            title = COALESCE(NULLIF(excluded.title, ''), filler_episodes.title),
            title_fa = CASE WHEN excluded.title_fa IS NOT NULL THEN excluded.title_fa ELSE filler_episodes.title_fa END,
            aired = COALESCE(NULLIF(excluded.aired, ''), filler_episodes.aired)
        `);
        for (const ep of body.episodes) {
          upsertEp.run(slug, ep.number, ep.title || '', ep.titleFa ?? '', ep.aired || '', ep.kind);
        }
        fillersDb.prepare(`
          UPDATE filler_shows
          SET source = CASE WHEN source = 'tenrai' THEN 'mixed' ELSE source END
          WHERE slug = ?
        `).run(slug);
      }
      recalcShow(slug);
      fillersDb.exec('COMMIT');
    } catch (err) {
      fillersDb.exec('ROLLBACK');
      throw err;
    }

    res.json({ ok: true, show: getFullShow(slug) });
  });

  app.post('/api/admin/x/catalog/fillers/:slug/apply-ranges', requireAdmin, writeLimiter, (req, res) => {
    const slug = String(req.params.slug || '').trim();
    if (!getShowStmt.get(slug)) throw httpError(404, 'Filler guide not found');
    const { kind, ranges } = rangeSchema.parse(req.body);
    const numbers = parseEpisodeExpr(ranges);
    if (!numbers.length) throw httpError(400, 'No valid episode numbers found');

    fillersDb.exec('BEGIN');
    try {
      const upsert = fillersDb.prepare(`
        INSERT INTO filler_episodes (show_slug, ep_number, kind)
        VALUES (?, ?, ?)
        ON CONFLICT(show_slug, ep_number) DO UPDATE SET kind = excluded.kind
      `);
      for (const n of numbers) upsert.run(slug, n, kind);
      fillersDb.prepare(`
        UPDATE filler_shows
        SET source = CASE WHEN source = 'tenrai' THEN 'mixed' ELSE source END
        WHERE slug = ?
      `).run(slug);
      recalcShow(slug);
      fillersDb.exec('COMMIT');
    } catch (err) {
      fillersDb.exec('ROLLBACK');
      throw err;
    }

    res.json({ ok: true, applied: numbers.length, show: getFullShow(slug) });
  });

  app.delete('/api/admin/x/catalog/fillers/:slug', requireAdmin, writeLimiter, (req, res) => {
    const slug = String(req.params.slug || '').trim();
    const result = fillersDb.prepare('DELETE FROM filler_shows WHERE slug = ?').run(slug);
    if (!result.changes) throw httpError(404, 'Filler guide not found');
    res.json({ ok: true });
  });
};
