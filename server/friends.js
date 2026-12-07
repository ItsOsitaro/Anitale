import { db } from './db.js';
import { publicUser } from './users.js';
import { notifyFriendAccepted, notifyFriendRequest } from './notifications.js';

const acceptedBetween = db.prepare(`SELECT id FROM friendships WHERE status = 'accepted' AND
  ((requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?))`);

export const friendState = (viewerId, targetId) => {
  if (!viewerId || viewerId === targetId) return { status: 'self' };
  if (acceptedBetween.get(viewerId, targetId, targetId, viewerId)) return { status: 'friends' };
  const outgoing = db.prepare("SELECT status FROM friendships WHERE requester_id = ? AND addressee_id = ?").get(viewerId, targetId);
  if (outgoing?.status === 'pending') return { status: 'outgoing' };
  if (outgoing?.status === 'rejected') return { status: 'rejected' };
  const incoming = db.prepare("SELECT status FROM friendships WHERE requester_id = ? AND addressee_id = ?").get(targetId, viewerId);
  if (incoming?.status === 'pending') return { status: 'incoming' };
  return { status: 'none' };
};

export const requestFriendship = (requesterId, addresseeId) => {
  if (requesterId === addresseeId) throw Object.assign(new Error('Cannot friend yourself'), { status: 400 });
  const state = friendState(requesterId, addresseeId);
  if (state.status === 'friends' || state.status === 'outgoing' || state.status === 'incoming') return state;
  const reverse = db.prepare('SELECT id, status FROM friendships WHERE requester_id = ? AND addressee_id = ?').get(addresseeId, requesterId);
  if (reverse?.status === 'rejected') db.prepare('DELETE FROM friendships WHERE id = ?').run(reverse.id);
  try {
    db.prepare(`INSERT INTO friendships (requester_id, addressee_id, status) VALUES (?, ?, 'pending')
      ON CONFLICT(requester_id, addressee_id) DO UPDATE SET status = 'pending', updated_at = datetime('now')`).run(requesterId, addresseeId);
  } catch (error) {
    if (!String(error.message).includes('idx_friendships_pair')) throw error;
    return friendState(requesterId, addresseeId);
  }
  notifyFriendRequest(addresseeId, requesterId);
  return { status: 'outgoing' };
};

export const respondFriendship = (addresseeId, requesterId, accept) => {
  const row = db.prepare("SELECT id FROM friendships WHERE requester_id = ? AND addressee_id = ? AND status = 'pending'").get(requesterId, addresseeId);
  if (!row) throw Object.assign(new Error('Friend request not found'), { status: 404 });
  db.prepare("UPDATE friendships SET status = ?, updated_at = datetime('now') WHERE id = ?").run(accept ? 'accepted' : 'rejected', row.id);
  if (accept) notifyFriendAccepted(requesterId, addresseeId);
  return friendState(addresseeId, requesterId);
};

export const removeFriendship = (userId, otherId) => db.prepare(`DELETE FROM friendships WHERE
  (requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?)`)
  .run(userId, otherId, otherId, userId).changes > 0;

export const listFriends = (userId, limit = 500) => db.prepare(`
  SELECT u.* FROM friendships f JOIN users u ON u.id = CASE WHEN f.requester_id = ? THEN f.addressee_id ELSE f.requester_id END
  WHERE f.status = 'accepted' AND (f.requester_id = ? OR f.addressee_id = ?)
  ORDER BY f.updated_at DESC, u.username COLLATE NOCASE LIMIT ?
`).all(userId, userId, userId, limit).map(publicUser);

export const friendshipCounts = (userId) => ({
  friends: db.prepare("SELECT COUNT(*) AS n FROM friendships WHERE status = 'accepted' AND (requester_id = ? OR addressee_id = ?)").get(userId, userId).n,
  incoming: db.prepare("SELECT COUNT(*) AS n FROM friendships WHERE status = 'pending' AND addressee_id = ?").get(userId).n,
});

export const pendingFriendRequests = (userId) => db.prepare(`
  SELECT u.* FROM friendships f JOIN users u ON u.id = f.requester_id
  WHERE f.addressee_id = ? AND f.status = 'pending' ORDER BY f.created_at DESC
`).all(userId).map(publicUser);

export const listFriendships = (userId) => db.prepare("SELECT requester_id, addressee_id FROM friendships WHERE status = 'accepted' AND (requester_id = ? OR addressee_id = ?)").all(userId, userId);

export const registerFriendRoutes = (app, { requireSiteUser, currentSiteUser, getUserByUsername, writeLimiter, httpError }) => {
  app.post('/api/users/:username/friend-request', requireSiteUser, writeLimiter, (req, res) => {
    const viewer = getUserByUsername(currentSiteUser(req));
    const target = getUserByUsername(req.params.username);
    if (!viewer || !target) throw httpError(404, 'User not found');
    res.json(friendRequestResult(requestFriendship(viewer.id, target.id)));
  });
  app.post('/api/users/:username/friend-request/respond', requireSiteUser, writeLimiter, (req, res) => {
    const viewer = getUserByUsername(currentSiteUser(req));
    const target = getUserByUsername(req.params.username);
    if (!viewer || !target) throw httpError(404, 'User not found');
    res.json(friendRequestResult(respondFriendship(viewer.id, target.id, req.body?.accept === true)));
  });
  app.delete('/api/users/:username/friendship', requireSiteUser, writeLimiter, (req, res) => {
    const viewer = getUserByUsername(currentSiteUser(req));
    const target = getUserByUsername(req.params.username);
    if (!viewer || !target) throw httpError(404, 'User not found');
    removeFriendship(viewer.id, target.id);
    res.json({ status: 'none' });
  });
  app.get('/api/users/:username/friends', (req, res) => {
    const profile = getUserByUsername(req.params.username);
    if (!profile) throw httpError(404, 'User not found');
    const friends = listFriends(profile.id);
    res.json({ friends, total: friendshipCounts(profile.id).friends });
  });
  app.get('/api/user/friend-requests', requireSiteUser, (req, res) => {
    const viewer = getUserByUsername(currentSiteUser(req));
    if (!viewer) throw httpError(401, 'Not logged in');
    res.json({ requests: pendingFriendRequests(viewer.id) });
  });
};

const friendRequestResult = (state) => state;
