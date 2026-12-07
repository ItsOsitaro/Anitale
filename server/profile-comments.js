import { db } from './db.js';
import { publicUser } from './users.js';

export const registerProfileCommentRoutes = (app, { requireSiteUser, currentSiteUser, getUserByUsername, writeLimiter, httpError }) => {
  app.get('/api/users/:username/comments', (req, res) => {
    const profile = getUserByUsername(req.params.username);
    if (!profile) throw httpError(404, 'User not found');
    const comments = db.prepare(`SELECT c.id, c.body, c.created_at, u.* FROM profile_comments c
      JOIN users u ON u.id = c.author_id WHERE c.profile_id = ? ORDER BY c.id DESC LIMIT 50`).all(profile.id);
    res.json({ comments: comments.map((row) => ({ id: row.id, body: row.body, createdAt: row.created_at, author: publicUser(row) })) });
  });

  app.post('/api/users/:username/comments', requireSiteUser, writeLimiter, (req, res) => {
    const profile = getUserByUsername(req.params.username);
    const author = getUserByUsername(currentSiteUser(req));
    if (!profile || !author) throw httpError(404, 'User not found');
    const body = String(req.body?.body || '').trim().slice(0, 1000);
    if (!body) throw httpError(400, 'Comment cannot be empty');
    const result = db.prepare('INSERT INTO profile_comments (profile_id, author_id, body) VALUES (?, ?, ?)').run(profile.id, author.id, body);
    res.status(201).json({ id: Number(result.lastInsertRowid), ok: true });
  });

  app.delete('/api/users/:username/comments/:id', requireSiteUser, writeLimiter, (req, res) => {
    const profile = getUserByUsername(req.params.username);
    const viewer = getUserByUsername(currentSiteUser(req));
    if (!profile || !viewer) throw httpError(404, 'User not found');
    const result = db.prepare(`DELETE FROM profile_comments WHERE id = ? AND (profile_id = ? OR author_id = ?)`)
      .run(Number(req.params.id), profile.id, viewer.id);
    if (!result.changes) throw httpError(404, 'Comment not found');
    res.json({ ok: true });
  });
};
