import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

// ---------- Site-account API ----------
const request = async (method, url, body) => {
  let response;
  try {
    response = await fetch(url, {
      method,
      credentials: 'same-origin',
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    const error = new Error('NETWORK');
    error.status = 0;
    throw error;
  }
  let data = null;
  try { data = await response.json(); } catch { /* no body */ }
  if (!response.ok) {
    const error = new Error(data?.error || response.statusText);
    error.status = response.status;
    error.data = data;
    throw error;
  }
  return data;
};

export const userApi = {
  me: () => request('GET', '/api/user/me'),
  register: (payload) => request('POST', '/api/user/register', payload),
  login: (username, password) => request('POST', '/api/user/login', { username, password }),
  logout: () => request('POST', '/api/user/logout'),
  forgot: (email) => request('POST', '/api/user/forgot', { email }),
  reset: (token, newPassword) => request('POST', '/api/user/reset', { token, newPassword }),
  verifyEmail: (token) => request('POST', '/api/user/verify-email', { token }),
  resendVerification: () => request('POST', '/api/user/resend-verification'),
  setEmail: (email, password) => request('POST', '/api/user/email', { email, password }),
  changePassword: (currentPassword, newPassword) => request('POST', '/api/user/password', { currentPassword, newPassword }),
  community: (mediaType, slug, page = 1, sort = 'new') => request('GET', `/api/community/${mediaType}/${encodeURIComponent(slug)}?page=${page}&sort=${sort}`),
  recs: (mediaType, slug) => request('GET', `/api/recs/${mediaType}/${encodeURIComponent(slug)}`),
  saveRec: (mediaType, slug, other, body) => request('POST', '/api/user/recs', { mediaType, slug, other, body }),
  setRecHelpful: (id, on) => request(on ? 'PUT' : 'DELETE', `/api/user/recs/${id}/helpful`),
  favInfo: (kind, ref) => request('GET', `/api/favorites/${kind}/${encodeURIComponent(ref)}`),
  setFavorite: (kind, ref, on) => request(on ? 'PUT' : 'DELETE', `/api/user/favorites/${kind}/${encodeURIComponent(ref)}`),
  stacks: (sort = 'popular', page = 1) => request('GET', `/api/stacks?sort=${sort}&page=${page}`),
  userStacks: (username) => request('GET', `/api/users/${encodeURIComponent(username)}/stacks`),
  stack: (id) => request('GET', `/api/stacks/${id}`),
  createStack: (body) => request('POST', '/api/user/stacks', body),
  updateStack: (id, body) => request('PUT', `/api/user/stacks/${id}`, body),
  deleteStack: (id) => request('DELETE', `/api/user/stacks/${id}`),
  likeStack: (id, on) => request(on ? 'PUT' : 'DELETE', `/api/user/stacks/${id}/like`),
  suggest: (body) => request('POST', '/api/user/suggestions', body),
  mySuggestions: () => request('GET', '/api/user/suggestions'),
  setHelpful: (id, on) => request(on ? 'PUT' : 'DELETE', `/api/user/reviews/${id}/helpful`),
  saveReview: (mediaType, slug, body, spoiler) => request('POST', '/api/user/reviews', { mediaType, slug, body, spoiler }),
  updateBio: (bio) => request('PUT', '/api/user/me', { bio }),
  updateAbout: (about) => request('PUT', '/api/user/me', { about }),
  updatePrivacy: (privacy) => request('PUT', '/api/user/me', { privacy }),
  updateAvatar: (bloom) => request('PUT', '/api/user/me', { avatarColor: bloom }),
  updateProfileDetails: (payload) => request('PUT', '/api/user/me', payload),
  uploadAvatar: async (file) => {
    const form = new FormData();
    form.append('avatar', file);
    const response = await fetch('/api/user/avatar', { method: 'POST', credentials: 'same-origin', body: form });
    const data = await response.json().catch(() => null);
    if (!response.ok) { const error = new Error(data?.error || response.statusText); error.status = response.status; throw error; }
    return data;
  },
  addEntry: (mediaType, slug, status = 'watching', note, rating, progress, extra = {}) => request('PUT', '/api/user/entries', { mediaType, slug, status, ...(note !== undefined ? { note } : {}), ...(rating !== undefined ? { rating } : {}), ...(progress !== undefined ? { progress } : {}), ...extra }),
  removeEntry: (mediaType, slug) => request('DELETE', `/api/user/entries/${mediaType}/${encodeURIComponent(slug)}`),
  notifications: (tab = '', limit = 30) => request('GET', `/api/user/notifications?limit=${limit}${tab ? `&tab=${tab}` : ''}`),
  readNotifications: (ids) => request('POST', '/api/user/notifications/read', ids ? { ids } : { all: true }),
  clearNotifications: (all = false) => request('POST', '/api/user/notifications/clear', { all }),
  notificationPrefs: () => request('GET', '/api/user/notification-prefs'),
  setNotificationPref: (key, enabled) => request('PUT', '/api/user/notification-prefs', { key, enabled }),
  friends: (username) => request('GET', `/api/users/${encodeURIComponent(username)}/friends`),
  friendRequests: () => request('GET', '/api/user/friend-requests'),
  friendRequest: (username) => request('POST', `/api/users/${encodeURIComponent(username)}/friend-request`, {}),
  respondFriendRequest: (username, accept) => request('POST', `/api/users/${encodeURIComponent(username)}/friend-request/respond`, { accept }),
  removeFriend: (username) => request('DELETE', `/api/users/${encodeURIComponent(username)}/friendship`),
  publicProfile: (username) => request('GET', `/api/users/${encodeURIComponent(username)}`),
  publicProfileEntries: (username, type, { offset = 0, limit = 20, status = '', query = '', sort = 'recent' } = {}) => {
    const params = new URLSearchParams({ type, offset: String(offset), limit: String(limit), sort });
    if (status) params.set('status', status);
    if (query) params.set('q', query);
    return request('GET', `/api/users/${encodeURIComponent(username)}/entries?${params}`);
  },
  profileComments: (username) => request('GET', `/api/users/${encodeURIComponent(username)}/comments`),
  addProfileComment: (username, body) => request('POST', `/api/users/${encodeURIComponent(username)}/comments`, { body }),
  deleteProfileComment: (username, id) => request('DELETE', `/api/users/${encodeURIComponent(username)}/comments/${id}`),
  feed: () => request('GET', '/api/feed'),
  // Queue 23: shared titles between the viewer and the users they follow.
  commonLists: () => request('GET', '/api/user/common-lists'),
};

// The old keys can contain a signed-in account's private list.
const LIST_KEYS = { anime: 'anitale.guest.anime', manga: 'anitale.guest.manga' };
const GUEST_DEFAULT = 'watching';
// Guest details accompany the entry when it is imported.
const DETAIL_KEYS = ['startDate', 'finishDate', 'rewatch', 'priority', 'tags'];
const detailsOf = (entry) => ({
  startDate: entry?.startDate || null,
  finishDate: entry?.finishDate || null,
  rewatch: entry?.rewatch || 0,
  priority: entry?.priority || null,
  tags: Array.isArray(entry?.tags) ? entry.tags : [],
});

// Guest localStorage format: [{ slug, status, added }]. Lists saved by older
// versions were bare slug strings — those come back as «watching» entries.
export const readGuestEntries = (mediaType) => {
  try {
    const parsed = JSON.parse(localStorage.getItem(LIST_KEYS[mediaType]) || '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((entry) => {
        if (typeof entry === 'string') return { slug: entry, status: GUEST_DEFAULT, added: null, note: '', rating: null, progress: null, ...detailsOf() };
        return { slug: String(entry?.slug || ''), status: entry?.status || GUEST_DEFAULT, added: entry?.added || null, note: entry?.note || '', rating: entry?.rating ?? null, progress: entry?.progress ?? null, ...detailsOf(entry) };
      })
      .filter((entry) => entry.slug);
  } catch {
    return [];
  }
};

export const readGuestSlugs = (mediaType) => readGuestEntries(mediaType).map((entry) => entry.slug);

const writeGuestEntries = (mediaType, list) => {
  try { localStorage.setItem(LIST_KEYS[mediaType], JSON.stringify(list)); } catch { /* ignore */ }
};

const normalizeEntry = (entry) => ({
  slug: typeof entry === 'string' ? entry : entry.slug,
  status: typeof entry === 'string' ? 'watching' : (entry.status || 'watching'),
  note: typeof entry === 'string' ? '' : (entry.note || ''),
  rating: typeof entry === 'string' ? null : (entry.rating ?? null),
  progress: typeof entry === 'string' ? null : (entry.progress ?? null),
  startDate: typeof entry === 'string' ? null : (entry.startDate || null),
  finishDate: typeof entry === 'string' ? null : (entry.finishDate || null),
  rewatch: typeof entry === 'string' ? 0 : (entry.rewatch || 0),
  priority: typeof entry === 'string' ? null : (entry.priority || null),
  tags: typeof entry === 'string' ? [] : (Array.isArray(entry.tags) ? entry.tags : []),
  added: typeof entry === 'string' ? null : (entry.added || null),
});

const normalize = (raw) => ({
  anime: (raw?.anime || []).map(normalizeEntry),
  manga: (raw?.manga || []).map(normalizeEntry),
});

// Only what the guest actually set, so migrating never blanks details of a title the account already has.
const nonEmptyDetails = (entry) => Object.fromEntries(
  Object.entries(detailsOf(entry)).filter(([, value]) => (Array.isArray(value) ? value.length : Boolean(value))),
);

export const UserContext = createContext(null);
export const useUser = () => useContext(UserContext);

// Converts a guest's localStorage lists into real server entries after login/register,
// keeping the status the guest had chosen locally.
const migrateGuestLists = async (serverEntries) => {
  let imported = false;
  for (const mediaType of ['anime', 'manga']) {
    const existing = new Set(serverEntries[mediaType].map(({ slug }) => slug));
    const transferred = new Set();
    for (const entry of readGuestEntries(mediaType)) {
      if (!existing.has(entry.slug)) {
        try {
          await userApi.addEntry(mediaType, entry.slug, entry.status, entry.note || undefined, entry.rating ?? undefined, entry.progress ?? undefined, nonEmptyDetails(entry));
          imported = true;
        } catch { continue; }
      }
      transferred.add(entry.slug);
    }
    if (transferred.size) writeGuestEntries(mediaType, readGuestEntries(mediaType).filter(({ slug }) => !transferred.has(slug)));
  }
  return imported;
};

export function UserProvider({ children }) {
  const [me, setMe] = useState(null);
  const [checked, setChecked] = useState(false);
  // Guests read straight from localStorage so the UI is usable on first paint;
  // refresh() replaces this with server data once the session is known.
  const [entries, setEntries] = useState(() => ({
    anime: readGuestEntries('anime'),
    manga: readGuestEntries('manga'),
  }));

  const refresh = useCallback(async (migrate = false) => {
    try {
      const { user, entries: serverEntries } = await userApi.me();
      const normalized = normalize(serverEntries);
      setMe(user || null);
      setEntries(normalized);
      if (migrate && user && await migrateGuestLists(normalized)) {
        const updated = await userApi.me();
        if (updated.user?.username === user.username) setEntries(normalize(updated.entries));
      }
      return user;
    } catch (error) {
      // Only a 401 means we are signed out; a network hiccup should keep the
      // current state instead of wiping the signed-in user.
      if (error?.status === 401) {
        setMe(null);
        // Not logged in — fall back to the guest's localStorage lists (statuses kept).
        setEntries({ anime: readGuestEntries('anime'), manga: readGuestEntries('manga') });
      }
      return null;
    } finally {
      setChecked(true);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  // Toggle one item on/off the given list; guests stay on localStorage.
  const toggle = useCallback(async (mediaType, slug) => {
    if (!me) {
      const saved = readGuestEntries(mediaType);
      const existing = saved.find((entry) => entry.slug === slug);
      const next = existing
        ? saved.filter((entry) => entry.slug !== slug)
        : [...saved, { slug, status: GUEST_DEFAULT, added: null }];
      writeGuestEntries(mediaType, next);
      setEntries((current) => ({
        ...current,
        [mediaType]: next.map((entry) => current[mediaType].find((e) => e.slug === entry.slug) || entry),
      }));
      return { saved: !existing, ok: true };
    }
    const has = entries[mediaType].some((entry) => entry.slug === slug);
    setEntries((current) => ({
      ...current,
      [mediaType]: has
        ? current[mediaType].filter((entry) => entry.slug !== slug)
        : [{ slug, status: 'watching', note: '', rating: null, progress: null, added: null }, ...current[mediaType]],
    }));
    try {
      const updated = has ? await userApi.removeEntry(mediaType, slug) : await userApi.addEntry(mediaType, slug);
      const normalized = normalize(updated);
      setEntries(normalized);
      return { saved: !has, ok: true };
    } catch {
      await refresh(); // resync on failure
      return { saved: !has, ok: false };
    }
  }, [me, entries, refresh]);

  // Set (or change) the status of an already-saved entry — same PUT endpoint,
  // the server upserts the status without adding a duplicate row. Guests keep
  // their status in localStorage only.
  const setStatus = useCallback(async (mediaType, slug, status) => {
    setEntries((current) => ({
      ...current,
      [mediaType]: current[mediaType].map((entry) => (entry.slug === slug ? { ...entry, status } : entry)),
    }));
    if (!me) {
      writeGuestEntries(mediaType, readGuestEntries(mediaType).map((entry) => (entry.slug === slug ? { ...entry, status } : entry)));
      return { saved: true, ok: true };
    }
    try {
      const updated = await userApi.addEntry(mediaType, slug, status);
      const normalized = normalize(updated);
      setEntries(normalized);
      return { saved: true, ok: true };
    } catch {
      await refresh(); // resync on failure
      return { saved: false, ok: false };
    }
  }, [me, refresh]);

  // Shared partial save for note / rating / progress: optimistic update for
  // guests, server round-trip (preserving the stored status) for members.
  const patchEntry = useCallback(async (mediaType, slug, patch) => {
    const currentEntry = (entries[mediaType] || []).find((entry) => entry.slug === slug) || {};
    const currentStatus = currentEntry.status || 'watching';
    setEntries((current) => ({
      ...current,
      [mediaType]: current[mediaType].map((entry) => (entry.slug === slug ? { ...entry, ...patch } : entry)),
    }));
    if (!me) {
      writeGuestEntries(mediaType, readGuestEntries(mediaType).map((entry) => (entry.slug === slug ? { ...entry, ...patch } : entry)));
      return { saved: true };
    }
    try {
      const updated = await userApi.addEntry(
        mediaType, slug, currentStatus,
        ...(patch.note !== undefined ? [patch.note] : [currentEntry.note ?? '']),
        ...(patch.rating !== undefined ? [patch.rating] : [currentEntry.rating ?? null]),
        ...(patch.progress !== undefined ? [patch.progress] : [currentEntry.progress ?? null]),
        // A3 details: only the keys that changed are sent, the server keeps the rest.
        Object.fromEntries(DETAIL_KEYS.filter((key) => patch[key] !== undefined).map((key) => [key, patch[key]])),
      );
      const normalized = normalize(updated);
      setEntries(normalized);
      return { saved: true };
    } catch {
      await refresh();
      return { saved: false };
    }
  }, [me, entries, refresh]);

  // A3: start / finish date, rewatch count, priority and tags (members only).
  const setDetails = useCallback((mediaType, slug, patch) => patchEntry(mediaType, slug, patch), [patchEntry]);

  // Save (or clear) a personal note on an already-saved entry.
  const setNote = useCallback((mediaType, slug, note) => patchEntry(mediaType, slug, { note }), [patchEntry]);

  // Save (or clear) a personal rating (1–10) on an already-saved entry.
  const setRating = useCallback((mediaType, slug, rating) => patchEntry(mediaType, slug, { rating }), [patchEntry]);

  // Queue 21: save (or clear) the episode/chapter progress on an entry.
  const setProgress = useCallback((mediaType, slug, progress) => patchEntry(mediaType, slug, { progress }), [patchEntry]);

  const logout = useCallback(async () => {
    try { await userApi.logout(); } catch { /* ignore */ }
    setMe(null);
    setEntries({ anime: readGuestEntries('anime'), manga: readGuestEntries('manga') });
  }, []);

  return (
    <UserContext.Provider value={{
      me,
      meLoaded: checked,
      entries,
      refresh,
      toggle,
      setStatus,
      setNote,
      setRating,
      setProgress,
      setDetails,
      logout,
      saveBio: userApi.updateBio,
      saveAvatar: userApi.updateAvatar,
      setMe,
      myUsername: me?.username || null,
    }}
    >
      {children}
    </UserContext.Provider>
  );
}
