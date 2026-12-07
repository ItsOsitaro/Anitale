import EntryDetails from '@/components/EntryDetails';
import React, { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { LayoutGrid, List } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useSiteLang } from './i18n.js';
import { useCatalog, useEnsureTitles, useMangaCatalog, withMangaImages } from './catalog-context.jsx';
import { mediaHref } from './catalog.js';
import { useUser, userApi } from './user.jsx';
import FollowListSheet from '@/components/FollowListSheet';
import { Skeleton } from '@/components/ui/skeleton';
import { useIsMobile } from '@/hooks/use-is-mobile';
import MobileDashboard from '@/components/mobile/MobileDashboard';
import MobileListPage from '@/components/mobile/MobileListPage';
import MobileProfile from '@/components/mobile/MobileProfile';
import { coverUrl } from '@/lib/cover';
import { isEmail } from './accountPages.jsx';
import ShareCardDialog from '@/components/ShareCardDialog';
import EntryTable from '@/components/EntryTable';
import Achievements from '@/components/Achievements';
import { profileCardData } from '@/lib/share-card';
import { formatNumber, formatScore } from '@/lib/digits.js';
import { genreLabel } from '@/lib/genre-kinds';
import { ProfileFavorites } from '@/components/Favorites';
import { ProfileStacks } from '@/stacksPages.jsx';
import TasteMatch from '@/components/TasteMatch';
import Together from '@/components/Together';
import ReportButton from '@/components/ReportButton';
import ProfileTabs from '@/components/ProfileTabs';
import AboutEditor from '@/components/AboutEditor';
import { AboutRich } from '@/lib/safe-markup.jsx';
import { FavoriteGenres, ProfileReviews, RecentActivity, StatusBreakdown, TopRated } from '@/components/ProfileInsights';
import AiringAlertList from '@/components/AiringAlertList';
import { useAiringAlerts } from '@/hooks/use-airing-alerts';

export const USERNAME_PATTERN = /^[a-zA-Z0-9_-]{3,24}$/;

// Maps the server's error to a bilingual, user-facing sentence.
const authErrorMessage = (error, t) => {
  if (error?.status === 0) return t('authNetwork');
  if (error?.status === 401) return t('wrongCredentials');
  if (error?.status === 409) return t('usernameTaken');
  if (error?.status === 429) return t('authRateLimit');
  return t('authGenericError');
};

const Avatar = ({ name, bloom, size = 'sm' }) => (
  <span className={`user-avatar ${size}`} style={{ '--bloom': bloom ?? 12 }} aria-hidden="true">
    {String(name || '؟').trim().charAt(0).toUpperCase()}
  </span>
);

const EntryBadge = ({ status, mediaType, t }) => (
  <span className={`entry-status status-${status}`}>
    {status === 'watching' && mediaType === 'manga' ? t('status_reading') : t(`status_${status}`)}
  </span>
);

// Local titles for the entries (catalog-driven; slugs without a match still render).
function useEntryCatalogs() {
  const animeCatalog = useCatalog();
  const mangaCatalog = useMangaCatalog();
  const mangaItems = useMemo(() => withMangaImages(mangaCatalog, animeCatalog), [mangaCatalog, animeCatalog]);
  return {
    animeCatalog,
    animeBySlug: useMemo(() => new Map(animeCatalog.map((item) => [item.slug, item])), [animeCatalog]),
    mangaBySlug: useMemo(() => new Map(mangaItems.map((item) => [item.slug, item])), [mangaItems]),
  };
}

function EntryCard({ entry, item, mediaType, onRemove, onNoteChange, onRatingChange, onProgressChange, onDetailsChange, t, ariaLabel }) {
  const removable = typeof onRemove === 'function';
  const editableNote = typeof onNoteChange === 'function';
  const editableRating = typeof onRatingChange === 'function';
  const editableProgress = typeof onProgressChange === 'function';
  const [noteDraft, setNoteDraft] = useState(entry.note || '');
  const [ratingDraft, setRatingDraft] = useState(entry.rating ?? '');
  const [progressDraft, setProgressDraft] = useState(entry.progress ?? '');
  useEffect(() => { setNoteDraft(entry.note || ''); }, [entry.note]);
  useEffect(() => { setRatingDraft(entry.rating ?? ''); }, [entry.rating]);
  useEffect(() => { setProgressDraft(entry.progress ?? ''); }, [entry.progress]);
  const commitNote = () => {
    if (noteDraft === (entry.note || '')) return;
    onNoteChange(mediaType, entry.slug, noteDraft);
  };
  const commitRating = () => {
    const value = ratingDraft === '' ? null : Number(ratingDraft);
    if (value === (entry.rating ?? null)) return;
    onRatingChange(mediaType, entry.slug, value);
  };
  // Queue 21: episode/chapter total for the progress bar. Anime reports its
  // episode count inside the information rows; manga has a real column.
  const entryTotal = useMemo(() => {
    if (!item) return null;
    if (mediaType === 'manga') return item.chapters ?? null;
    const info = Array.isArray(item.information) ? item.information : [];
    const parsed = Number(String((info.find((row) => row.label === 'Episodes')?.value || '').replace(/[^\d]/g, '')));
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }, [item, mediaType]);
  const commitProgress = () => {
    const value = progressDraft === '' ? null : Math.max(0, Math.floor(Number(progressDraft)));
    if (value === (entry.progress ?? null)) return;
    if (progressDraft !== '' && !Number.isFinite(Number(progressDraft))) { setProgressDraft(entry.progress ?? ''); return; }
    onProgressChange(mediaType, entry.slug, value);
  };
  return (
    <article className="entry-card">
      {removable && (
        <button className="entry-remove" type="button" onClick={() => onRemove(entry.slug)} aria-label={ariaLabel ?? t('removeFromList')}>×</button>
      )}
      {item?.image
        ? <img src={coverUrl(item.image, 240)} alt="" loading="lazy" />
        : <span className="entry-cover-empty" aria-hidden="true">{(entry.slug || '?').slice(0, 2)}</span>}
      <div className="entry-copy">
        {item
          ? <Link className="entry-title" to={mediaHref(item, mediaType)}>{item.title}</Link>
          : <span className="entry-title">{entry.slug}</span>}
        <EntryBadge status={entry.status || 'watching'} mediaType={mediaType} t={t} />
        {(entry.tags || []).length > 0 && (
          <ul className="entry-tags" aria-label={t('detTags')}>
            {entry.tags.map((tag) => <li key={tag} dir="auto">{tag}</li>)}
          </ul>
        )}
        {entry.rating != null && !editableRating && (
          <span className="entry-rating-chip" aria-label={t('ratingAria')}>{entry.rating}/10</span>
        )}
        {editableRating && (
          <label className="entry-rating">
            <span>{t('ratingLabel')}</span>
            <input
              type="number"
              min="1"
              max="10"
              step="1"
              value={ratingDraft}
              onChange={(event) => setRatingDraft(event.target.value)}
              onBlur={commitRating}
              placeholder="—"
              aria-label={t('ratingAria')}
            />
          </label>
        )}
        {editableProgress && (
          <div className="entry-progress-box">
            <label className="entry-progress">
              <span>{t('progressLabel')}</span>
              <input
                type="number"
                min="0"
                step="1"
                inputMode="numeric"
                value={progressDraft}
                onChange={(event) => setProgressDraft(event.target.value)}
                onBlur={commitProgress}
                placeholder="—"
                aria-label={t('progressLabel')}
              />
            </label>
            <div className="entry-progress-row" dir="ltr">
              <div
                className="entry-progress-bar"
                role="progressbar"
                aria-valuemin="0"
                aria-valuemax={entryTotal ?? -1}
                aria-valuenow={entry.progress ?? 0}
                style={{ '--progress': `${entryTotal ? Math.min(100, Math.round(((entry.progress ?? 0) / entryTotal) * 100)) : (entry.progress != null ? 100 : 0)}%` }}
              />
              <span className="entry-progress-text">
                {entry.progress != null ? (entryTotal ? `${entry.progress}/${entryTotal}` : `${entry.progress}`) : '—'}
              </span>
            </div>
          </div>
        )}
        {typeof onDetailsChange === 'function' && (
          <details className="entry-details">
            <summary>{t('entryDetails')}</summary>
            <EntryDetails entry={entry} mediaType={mediaType} onChange={(patch) => onDetailsChange(mediaType, entry.slug, patch)} t={t} />
          </details>
        )}
        {editableNote && (
          <textarea
            className="entry-note"
            value={noteDraft}
            onChange={(event) => setNoteDraft(event.target.value)}
            onBlur={commitNote}
            placeholder={t('notePlaceholder')}
            rows={2}
            aria-label={t('noteAria')}
          />
        )}
      </div>
    </article>
  );
}

// ---------- Sign in / Sign up ----------

export function AuthPage({ mode = 'login' }) {
  const { t, lang } = useSiteLang();
  const { setMe, refresh } = useUser();
  const navigate = useNavigate();
  const isRegister = mode === 'register';
  const [fields, setFields] = useState({ username: '', email: '', password: '' });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [welcome, setWelcome] = useState(null); // { email } right after registering

  useEffect(() => {
    document.title = `${t(isRegister ? 'authRegister' : 'authLogin')} · ${t('siteName')}`;
  }, [isRegister, t]);

  const submit = async (event) => {
    event.preventDefault();
    const username = fields.username.trim();
    if (isRegister && !USERNAME_PATTERN.test(username)) { setError(t('usernameRule')); return; }
    if (isRegister && !isEmail(fields.email)) { setError(t('emailInvalid')); return; }
    if (fields.password.length < (isRegister ? 8 : 1)) { setError(t('passwordRule')); return; }
    setSubmitting(true);
    setError('');
    try {
      const result = isRegister
        ? await userApi.register({ username, email: fields.email.trim(), password: fields.password })
        : await userApi.login(username, fields.password);
      setMe(result.user);
      // Pull the fresh server state (and migrate this browser's guest lists into the account).
      await refresh(true);
      // A new account is told to confirm its email, then moves on.
      if (isRegister) setWelcome({ email: result.user.email });
      else navigate('/dashboard');
    } catch (err) {
      setError(authErrorMessage(err, t));
    } finally {
      setSubmitting(false);
    }
  };

  const setField = (name) => (event) => setFields((current) => ({ ...current, [name]: event.target.value }));

  return (
    <main className="auth-shell">
      <section className="auth-card" aria-labelledby="authHeading">
        <span className="auth-mark" aria-hidden="true">{lang === 'fa' ? 'م' : 'M'}</span>
        <h1 id="authHeading">{welcome ? t('welcomeTitle') : t(isRegister ? 'authRegister' : 'authLogin')}</h1>
        {welcome ? (
          <div className="mail-notice" role="status">
            <p className="auth-tagline">{t('welcomeCheckEmail', { email: welcome.email })}</p>
            <p className="auth-hint">{t('welcomeHint')}</p>
            <Button type="button" className="auth-submit" onClick={() => navigate('/dashboard')}>{t('welcomeContinue')}</Button>
          </div>
        ) : (
        <>
        <p className="auth-tagline">{t(isRegister ? 'authTaglineRegister' : 'authTaglineLogin')}</p>
        <form onSubmit={submit} noValidate>
          <div className="auth-field">
            <label htmlFor="auth-username">{t('authUsername')}</label>
            <Input id="auth-username" dir="ltr" autoComplete="username" value={fields.username} onChange={setField('username')} />
            {isRegister && <small className="auth-hint">{t('authUsernameHint')}</small>}
          </div>
          {isRegister && (
            <div className="auth-field">
              <label htmlFor="auth-email">{t('emailLabel')}</label>
              <Input id="auth-email" dir="ltr" type="email" autoComplete="email" inputMode="email" value={fields.email} onChange={setField('email')} />
              <small className="auth-hint">{t('emailHint')}</small>
            </div>
          )}
          <div className="auth-field">
            <label htmlFor="auth-password">{t('authPassword')}</label>
            <Input id="auth-password" dir="ltr" type="password" autoComplete={isRegister ? 'new-password' : 'current-password'} value={fields.password} onChange={setField('password')} />
          </div>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <Button className="auth-submit" type="submit" disabled={submitting}>
            {submitting ? t('authSubmitting') : t(isRegister ? 'authSubmitRegister' : 'authSubmitLogin')}
          </Button>
          {!isRegister && <p className="auth-forgot"><Link to="/forgot">{t('forgotLink')}</Link></p>}
        </form>
        <p className="auth-switch">
          {t(isRegister ? 'authSwitchHave' : 'authSwitchNone')}
          {' '}
          <Link to={isRegister ? '/login' : '/register'}>{t(isRegister ? 'authSwitchLogin' : 'authDoRegister')}</Link>
        </p>
        </>
        )}
      </section>
    </main>
  );
}

// ---------- Dashboard (signed-in view) ----------

// Today's airing titles from the viewer's «watching» list (desktop dashboard).
function AiringToday() {
  const { t } = useSiteLang();
  const alerts = useAiringAlerts();
  if (alerts.items.length === 0) return null;
  return (
    <section className="airing-panel" aria-labelledby="airingPanelHeading">
      <h2 id="airingPanelHeading">{t('airingToday')}{alerts.unread > 0 && <span className="airing-panel__count">{alerts.unread}</span>}</h2>
      <p>{t('alertsHint')}</p>
      <AiringAlertList alerts={alerts} />
    </section>
  );
}

export function UserDashboard() {
  const { lang, t } = useSiteLang();
  const isMobile = useIsMobile();
  const user = useUser();
  const { animeBySlug, mangaBySlug } = useEntryCatalogs();
  useEnsureTitles('anime', user.entries.anime.map((entry) => entry.slug));
  useEnsureTitles('manga', user.entries.manga.map((entry) => entry.slug));
  const [bio, setBio] = useState('');
  const [bioState, setBioState] = useState('idle'); // idle | saving | saved
  const [avatarSaving, setAvatarSaving] = useState(false);

  useEffect(() => {
    document.title = `${t('dashTitle')} · ${t('siteName')}`;
  }, [t]);

  useEffect(() => { if (user.me) setBio(user.me.bio || ''); }, [user.me]);

  // Friends feed refreshes whenever the session or the lists change.
  const [feedItems, setFeedItems] = useState([]);
  useEffect(() => {
    if (!user.me) { setFeedItems([]); return undefined; }
    let alive = true;
    userApi.feed().then((result) => { if (alive) setFeedItems(result.items || []); }).catch(() => { if (alive) setFeedItems([]); });
    return () => { alive = false; };
  }, [user.me, user.entries]);

  if (!user.meLoaded) {
    return (
      <main className="dash-shell" aria-busy="true">
        <Skeleton className="dash-skeleton" />
      </main>
    );
  }
  if (!user.me) return <Navigate to="/login" replace />;

  const { me, entries } = user;
  const ratedEntries = [...entries.anime, ...entries.manga].filter((entry) => entry.rating != null);
  const averageRating = ratedEntries.length
    ? (ratedEntries.reduce((sum, entry) => sum + entry.rating, 0) / ratedEntries.length).toFixed(1)
    : null;

  if (isMobile) {
    return (
      <MobileDashboard me={me} entries={entries} animeBySlug={animeBySlug} mangaBySlug={mangaBySlug} user={user}>
        <FriendsFeed items={feedItems} />
        <ListMatches />
      </MobileDashboard>
    );
  }

  const saveBio = async () => {
    setBioState('saving');
    try {
      const { user: updated } = await user.saveBio(bio);
      user.setMe((current) => ({ ...current, bio: updated.bio }));
      setBioState('saved');
    } catch {
      setBioState('idle');
    }
  };

  const changeAvatar = async (hue) => {
    if (avatarSaving || me.bloom === hue) return;
    setAvatarSaving(true);
    const previous = me.bloom;
    user.setMe((current) => ({ ...current, bloom: hue }));
    try {
      const { user: updated } = await user.saveAvatar(hue);
      user.setMe((current) => ({ ...current, bloom: updated.bloom }));
    } catch {
      user.setMe((current) => ({ ...current, bloom: previous }));
    } finally {
      setAvatarSaving(false);
    }
  };

  return (
    <main className="dash-shell">
      <section className="dash-hero" style={{ '--bloom': me.bloom ?? 12 }}>
        <Avatar name={me.username} bloom={me.bloom} size="lg" />
        <div className="avatar-picker" role="group" aria-label={t('avatarPickerLabel')}>
          {[8, 342, 276, 208, 168, 96].map((hue) => (
            <button
              key={hue}
              type="button"
              aria-pressed={me.bloom === hue}
              disabled={avatarSaving}
              className={`avatar-swatch${me.bloom === hue ? ' is-active' : ''}`}
              style={{ '--bloom': hue }}
              onClick={() => changeAvatar(hue)}
              aria-label={t('avatarColorOption')}
            />
          ))}
        </div>
        <div className="dash-hero-copy">
          <h1>{t('dashGreeting', { name: me.username })}</h1>
          <p>
            <time dateTime={me.joinedAt}>{t('dashJoined', { date: new Date(me.joinedAt).toLocaleDateString(lang === 'fa' ? 'fa-IR' : 'en-GB') })}</time>
            {' · '}
            <Link to={`/user/${encodeURIComponent(me.username)}`}>{t('dashViewProfile')}</Link>
          </p>
        </div>
        <Button className="dash-logout" variant="outline" size="sm" nativeButton={false} render={<Link to="/import-list" />}>{t('importLink')}</Button>
        <Button className="dash-logout" variant="outline" size="sm" nativeButton={false} render={<Link to="/account" />}>{t('accountTitle')}</Button>
        <Button className="dash-logout" variant="outline" size="sm" type="button" onClick={user.logout}>{t('dashLogout')}</Button>
      </section>

      <AiringToday />

      <div className="dash-stats" role="list">
        <div className="stamp" role="listitem" style={{ '--bloom': me.bloom ?? 12 }}>
          <strong>{entries.anime.length}</strong><span>{t('dashAnimeTab')}</span>
        </div>
        <div className="stamp" role="listitem" style={{ '--bloom': me.bloom ?? 12 }}>
          <strong>{entries.manga.length}</strong><span>{t('dashMangaTab')}</span>
        </div>
        {averageRating && (
          <div className="stamp" role="listitem" style={{ '--bloom': me.bloom ?? 12 }}>
            <strong>{averageRating}</strong><span>{t('dashAvgRating')}</span>
          </div>
        )}
      </div>

      <Link className="dash-list-shortcut" to="/dashboard/list">{t('tabMyList')}</Link>

      <FriendsFeed items={feedItems} />

      <ListMatches />

      <section className="account-card panel" aria-labelledby="accountHeading">
        <h2 id="accountHeading">{t('dashAccount')}</h2>
        <label className="account-label" htmlFor="dash-bio">{t('dashBio')}</label>
        <textarea id="dash-bio" rows={3} dir="auto" maxLength={300} value={bio} onChange={(e) => { setBio(e.target.value); setBioState('idle'); }} />
        <small className="account-hint">{t('dashBioHint')}</small>
        <div className="account-row">
          <Button className="account-save" type="button" disabled={bioState === 'saving'} onClick={saveBio}>
            {bioState === 'saving' ? t('saving') : t('dashSaveBio')}
          </Button>
          {bioState === 'saved' && <span className="saved-note" role="status">{t('dashSaved')}</span>}
        </div>
        <AboutEditor />
      </section>
    </main>
  );
}

export function UserListPage() {
  const { t, lang } = useSiteLang();
  const isMobile = useIsMobile();
  const user = useUser();
  const { animeBySlug, mangaBySlug } = useEntryCatalogs();
  useEnsureTitles('anime', user.entries.anime.map((entry) => entry.slug));
  useEnsureTitles('manga', user.entries.manga.map((entry) => entry.slug));
  const [tab, setTab] = useState('anime');
  const [statusFilter, setStatusFilter] = useState('all');
  const [tagFilter, setTagFilter] = useState('');
  const [planSort, setPlanSort] = useState('recent');
  const [visibleCount, setVisibleCount] = useState(20);
  const [view, setViewState] = useState(() => (typeof localStorage !== 'undefined' && localStorage.getItem('anitale.listView') === 'cards' ? 'cards' : 'table'));
  const setView = (next) => { setViewState(next); try { localStorage.setItem('anitale.listView', next); } catch { /* private mode */ } };

  useEffect(() => { document.title = `${t('dashUserLists')} · ${t('siteName')}`; }, [t]);

  if (!user.meLoaded) return <main className="dash-shell" aria-busy="true"><Skeleton className="dash-skeleton" /></main>;
  if (!user.me) return <Navigate to="/login" replace />;

  const { entries } = user;
  if (isMobile) return <MobileListPage me={user.me} entries={entries} animeBySlug={animeBySlug} mangaBySlug={mangaBySlug} user={user} />;

  const tabEntries = entries[tab];
  const statusCounts = tabEntries.reduce((acc, entry) => {
    const status = entry.status || 'watching';
    acc[status] = (acc[status] || 0) + 1;
    return acc;
  }, { all: tabEntries.length });
  const byStatus = statusFilter === 'all' ? tabEntries : tabEntries.filter((entry) => (entry.status || 'watching') === statusFilter);
  const tagCounts = tabEntries.reduce((acc, entry) => { for (const tag of entry.tags || []) acc[tag] = (acc[tag] || 0) + 1; return acc; }, {});
  const tagList = Object.keys(tagCounts).sort((a, b) => tagCounts[b] - tagCounts[a] || a.localeCompare(b));
  const activeTag = tagFilter && tagCounts[tagFilter] ? tagFilter : '';
  const byTag = activeTag ? byStatus.filter((entry) => (entry.tags || []).includes(activeTag)) : byStatus;
  const priorityRank = { high: 0, medium: 1, low: 2 };
  const listEntries = statusFilter === 'planned' && planSort === 'priority'
    ? [...byTag].sort((a, b) => (priorityRank[a.priority] ?? 3) - (priorityRank[b.priority] ?? 3))
    : byTag;
  const visibleEntries = listEntries.slice(0, visibleCount);
  const statusFilters = ['all', 'watching', 'completed', 'on_hold', 'dropped', 'planned'].filter((key) => key === 'all' || statusCounts[key]);
  const pickTab = (next) => { setTab(next); setStatusFilter('all'); setTagFilter(''); setPlanSort('recent'); setVisibleCount(20); };

  return (
    <main className="dash-shell dash-list-page">
      <header className="dash-list-page__head">
        <div><h1>{t('dashUserLists')}</h1><p>{t('dashGreeting', { name: user.me.username })}</p></div>
        <Link to="/dashboard">{t('dashTitle')}</Link>
      </header>
      <section className="dash-lists panel" aria-label={t('dashUserLists')}>
        <div className="list-tabs" role="tablist" aria-label={t('dashUserLists')}>
          <button role="tab" aria-selected={tab === 'anime'} className={tab === 'anime' ? 'is-active' : ''} onClick={() => pickTab('anime')}>{t('dashAnimeTab')}</button>
          <button role="tab" aria-selected={tab === 'manga'} className={tab === 'manga' ? 'is-active' : ''} onClick={() => pickTab('manga')}>{t('dashMangaTab')}</button>
          <span className="list-count">{t('total', { n: listEntries.length })}</span>
          <span className="view-toggle" role="group" aria-label={t('viewLabel')}>
            <button type="button" aria-pressed={view === 'table'} onClick={() => setView('table')}>{t('viewTable')}</button>
            <button type="button" aria-pressed={view === 'cards'} onClick={() => setView('cards')}>{t('viewCards')}</button>
          </span>
        </div>
        {tabEntries.length > 0 && <div className="status-filter" role="group" aria-label={t('dashFilterLabel')}>
          {statusFilters.map((key) => <button key={key} type="button" aria-pressed={statusFilter === key} className={`status-filter-chip${statusFilter === key ? ' is-active' : ''}`} onClick={() => { setStatusFilter(key); setVisibleCount(20); }}>{key === 'all' ? t('dashFilterAll') : t(`status_${key}`)}<span className="filter-count">{statusCounts[key]}</span></button>)}
        </div>}
        {(tagList.length > 0 || statusFilter === 'planned') && <div className="tag-filter" role="group" aria-label={t('dashFilterTags')}>
          {tagList.length > 0 && <>
            <button type="button" aria-pressed={!activeTag} className={`status-filter-chip${!activeTag ? ' is-active' : ''}`} onClick={() => { setTagFilter(''); setVisibleCount(20); }}>{t('dashFilterAll')}</button>
            {tagList.map((tag) => <button key={tag} type="button" aria-pressed={activeTag === tag} className={`status-filter-chip${activeTag === tag ? ' is-active' : ''}`} onClick={() => { setTagFilter(activeTag === tag ? '' : tag); setVisibleCount(20); }}><span dir="auto">{tag}</span><span className="filter-count">{tagCounts[tag]}</span></button>)}
          </>}
          {statusFilter === 'planned' && <label className="tag-filter__sort"><span>{t('dashSortLabel')}</span><select value={planSort} onChange={(event) => { setPlanSort(event.target.value); setVisibleCount(20); }}><option value="recent">{t('dashSortRecent')}</option><option value="priority">{t('dashSortPriority')}</option></select></label>}
        </div>}
        {listEntries.length === 0 ? <div className="empty-list"><p>{t('dashEmpty')}</p><p className="media-note">{t('dashEmptyHint')}</p></div> : view === 'table' ? (
          <EntryTable entries={visibleEntries} resolve={(entry) => (tab === 'anime' ? animeBySlug : mangaBySlug).get(entry.slug)} mediaType={tab} />
        ) : <div className="entry-grid">{visibleEntries.map((entry) => {
          const item = (tab === 'anime' ? animeBySlug : mangaBySlug).get(entry.slug);
          return <EntryCard key={entry.slug} entry={entry} item={item} mediaType={tab} onRemove={(slug) => user.toggle(tab, slug)} onNoteChange={(mt, slug, note) => user.setNote(mt, slug, note)} onRatingChange={(mt, slug, rating) => user.setRating(mt, slug, rating)} onProgressChange={(mt, slug, progress) => user.setProgress(mt, slug, progress)} onDetailsChange={(mt, slug, patch) => user.setDetails(mt, slug, patch)} t={t} ariaLabel={item?.title} />;
        })}</div>}
        {visibleCount < listEntries.length && (
              <button type="button" className="list-load-more" onClick={() => setVisibleCount((count) => Math.min(count + 20, listEntries.length))}>
            {t('listLoadMore', { shown: formatNumber(Math.min(visibleCount + 20, listEntries.length), lang), total: formatNumber(listEntries.length, lang) })}
          </button>
        )}
      </section>
    </main>
  );
}

// ---------- Public profile ----------

// Friends activity feed (queue 15): the newest real list activity of the
// people the visitor follows. Notes stay private; only status / rating shows.
// Queue 23: titles the viewer and the followed users share on their lists.
export function ListMatches() {
  const { lang, t } = useSiteLang();
  const user = useUser();
  const { animeBySlug, mangaBySlug } = useEntryCatalogs();
  const [matches, setMatches] = useState(null);
  useEnsureTitles('anime', (matches || []).filter((m) => m.mediaType === 'anime').map((m) => m.slug));
  useEnsureTitles('manga', (matches || []).filter((m) => m.mediaType === 'manga').map((m) => m.slug));
  useEffect(() => {
    if (!user.me) { setMatches(null); return undefined; }
    let alive = true;
    userApi.commonLists().then((result) => { if (alive) setMatches(result.items || []); }).catch(() => { if (alive) setMatches([]); });
    return () => { alive = false; };
  }, [user.me, user.entries]);
  if (!user.me) return null;

  const statusLabel = (status, mediaType) => (status === 'watching' && mediaType === 'manga' ? t('status_reading') : t(`status_${status}`));
  const titleFor = (match) => ((match.mediaType === 'manga' ? mangaBySlug : animeBySlug).get(match.slug)?.title || match.slug);
  const hrefFor = (match) => {
    const found = (match.mediaType === 'manga' ? mangaBySlug : animeBySlug).get(match.slug);
    return found ? mediaHref(found, match.mediaType) : (match.mediaType === 'manga' ? `/manga/${match.slug}` : `/anime/${match.slug}`);
  };

  return (
    <section className="friends-feed panel" aria-labelledby="listMatchesHeading">
      <h2 id="listMatchesHeading">{t('listMatchesTitle')}</h2>
      {!matches ? null : matches.length === 0 ? (
        <p className="media-note">{t('listMatchesEmpty')}</p>
      ) : (
        <ul className="feed-list">
          {matches.map((match, index) => (
            <li key={`${match.username}-${match.mediaType}-${match.slug}-${index}`}>
              <span className="feed-avatar user-avatar sm" style={{ '--bloom': match.bloom ?? 12 }} aria-hidden="true">
                {String(match.username).charAt(0).toUpperCase()}
              </span>
              <div className="feed-copy">
                <Link to={`/user/${encodeURIComponent(match.username)}`}>{match.username}</Link>
                <span className="feed-copy-text">
                  {' · '}
                  <Link dir="auto" to={hrefFor(match)}>{titleFor(match)}</Link>
                  {' · '}
                  {statusLabel(match.theirStatus, match.mediaType)}
                  {match.myStatus !== match.theirStatus && (
                    <span> ({t('listMatchesYou')} {statusLabel(match.myStatus, match.mediaType)})</span>
                  )}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function FriendsFeed({ items }) {
  const { lang, t } = useSiteLang();
  const user = useUser();
  const { animeBySlug, mangaBySlug } = useEntryCatalogs();
  if (!user.me) return null;

  const formatStamp = (value) => new Date(`${value.replace(' ', 'T')}Z`).toLocaleDateString(lang === 'fa' ? 'fa-IR' : 'en-GB');
  const statusLabel = (status, mediaType) => (status === 'watching' && mediaType === 'manga' ? t('status_reading') : t(`status_${status}`));
  const hrefFor = (item) => {
    const found = (item.mediaType === 'manga' ? mangaBySlug : animeBySlug).get(item.slug);
    return found ? mediaHref(found, item.mediaType) : (item.mediaType === 'manga' ? `/manga/${item.slug}` : `/anime/${item.slug}`);
  };

  return (
    <section className="friends-feed panel" aria-labelledby="friendsFeedHeading">
      <h2 id="friendsFeedHeading">{t('friendsFeed')}</h2>
      {items.length === 0 ? (
        <p className="media-note">{t('friendsFeedEmpty')}</p>
      ) : (
        <ul className="feed-list">
          {items.map((item, index) => (
            // The same person + slug can appear twice (fresh writes re-stamp
            // updated_at); combined with the timestamp the pair is unique.
            <li key={`${item.username}-${item.slug}-${item.added}-${index}`}>
              <span className="feed-avatar user-avatar sm" style={{ '--bloom': item.bloom ?? 12 }} aria-hidden="true">
                {String(item.username).charAt(0).toUpperCase()}
              </span>
              <div className="feed-copy">
                <Link to={`/user/${encodeURIComponent(item.username)}`}>{item.username}</Link>
                <span className="feed-copy-text">
                  {' · '}
                  <Link dir="auto" to={hrefFor(item)}>{item.title}</Link>
                  {' · '}
                  {statusLabel(item.status, item.mediaType)}
                  {item.rating != null && ` · ${t('feedRating', { rating: item.rating })}`}
                </span>
              </div>
              <time dateTime={item.added} className="feed-stamp" dir="ltr">{formatStamp(item.added)}</time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function FollowButton({ profile, onChange }) {
  const { t } = useSiteLang();
  const user = useUser();
  const [busy, setBusy] = useState(false);
  const isSelf = user.me && user.me.username.toLowerCase() === profile.username.toLowerCase();
  if (!user.me || isSelf) return null;
  const follow = async () => {
    setBusy(true);
    try {
      if (profile.isFollowing) {
        const next = await userApi.unfollow(profile.username);
        onChange(next.followers, false);
      } else {
        const next = await userApi.follow(profile.username);
        onChange(next.followers, true);
      }
    } catch { /* surfaced via state */ } finally {
      setBusy(false);
    }
  };
  return (
    <Button
      type="button"
      size="sm"
      variant={profile.isFollowing ? 'outline' : 'default'}
      className="follow-button"
      disabled={busy}
      aria-pressed={Boolean(profile.isFollowing)}
      onClick={follow}
    >
      {profile.isFollowing ? t('followingAction') : t('followAction')}
    </Button>
  );
}

export function UserPublicProfile() {
  const { lang, t } = useSiteLang();
  const isMobile = useIsMobile();
  const { username = '' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const user = useUser();
  const { animeBySlug, mangaBySlug } = useEntryCatalogs();
  const [data, setData] = useState(null);
  const [listPage, setListPage] = useState({ mediaType: '', entries: [], total: 0, loading: false, failed: false });
  const [notFound, setNotFound] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [listTab, setListTab] = useState('anime');
  const [listQuery, setListQuery] = useState('');
  const [listStatus, setListStatus] = useState('');
  const [listSort, setListSort] = useState('recent');
  const [listView, setListView] = useState('grid');
  const [listReload, setListReload] = useState(0);
  const listRequestKey = `${username}:${listTab}:${listStatus}:${listSort}:${listQuery}`;
  const [followSheet, setFollowSheet] = useState(null); // 'followers' | 'following' | null
  const [card, setCard] = useState(null);
  const [profileMoreOpen, setProfileMoreOpen] = useState(false);
  // Follow-graph state: null until the profile loads, then a local override
  // { followers, following, isFollowing } after a follow/unfollow action.
  const [followCountsState, setFollowCountsState] = useState(null);
  const requestedTab = searchParams.get('tab');
  const profileTab = ['overview', 'list', 'activity', 'about'].includes(requestedTab) ? requestedTab : 'overview';
  const ProfileMain = isMobile ? 'div' : 'main';
  const onProfileTabChange = (next) => {
    const updated = new URLSearchParams(searchParams);
    if (next === 'overview') updated.delete('tab');
    else updated.set('tab', next);
    setSearchParams(updated);
  };

  useEffect(() => {
    let alive = true;
    setData(null);
    setNotFound(false);
    setLoadFailed(false);
    userApi.publicProfile(username)
      .then((result) => {
        if (!alive) return;
        setData(result);
        document.title = `${t('profileOf')} ${result.user.username} · ${t('siteName')}`;
      })
      .catch((error) => {
        if (!alive) return;
        if (error.status === 404) setNotFound(true); else setLoadFailed(true);
      });
    return () => { alive = false; };
  }, [username, t]);

  useEnsureTitles('anime', [...(data?.favorites?.anime || []).map((f) => f.slug || f.ref).filter(Boolean), ...(data?.reviews || []).filter((review) => review.mediaType !== 'manga').map((review) => review.slug), ...(listPage.mediaType === 'anime' ? listPage.entries.map((entry) => entry.slug) : [])]);
  useEnsureTitles('manga', [...(data?.favorites?.manga || []).map((f) => f.slug || f.ref).filter(Boolean), ...(data?.reviews || []).filter((review) => review.mediaType === 'manga').map((review) => review.slug), ...(listPage.mediaType === 'manga' ? listPage.entries.map((entry) => entry.slug) : [])]);

  useEffect(() => {
    if (!data || profileTab !== 'list' || data.hidden?.[listTab]) return undefined;
    let active = true;
    setListPage({ mediaType: listTab, key: listRequestKey, entries: [], total: 0, loading: true, failed: false });
    const timer = setTimeout(() => {
      userApi.publicProfileEntries(username, listTab, { offset: 0, limit: 20, status: listStatus, query: listQuery, sort: listSort })
        .then((result) => { if (active) setListPage({ mediaType: listTab, key: listRequestKey, entries: result.entries || [], total: result.total || 0, loading: false, failed: false }); })
        .catch(() => { if (active) setListPage({ mediaType: listTab, key: listRequestKey, entries: [], total: 0, loading: false, failed: true }); });
    }, listQuery ? 220 : 0);
    return () => { active = false; clearTimeout(timer); };
  }, [data, username, profileTab, listTab, listStatus, listQuery, listSort, listReload, listRequestKey]);

  const loadMoreList = async () => {
    const requestKey = listRequestKey;
    if (listPage.loading || (!listPage.failed && listPage.entries.length >= listPage.total)) return;
    setListPage((current) => ({ ...current, key: requestKey, loading: true, failed: false }));
    try {
      const result = await userApi.publicProfileEntries(username, listTab, {
        offset: listPage.entries.length, limit: 20, status: listStatus, query: listQuery, sort: listSort,
      });
      setListPage((current) => current.mediaType === listTab && current.key === requestKey
        ? { ...current, entries: [...current.entries, ...(result.entries || [])], total: result.total || 0, loading: false, failed: false }
        : current);
    } catch {
      setListPage((current) => ({ ...current, loading: false, failed: true }));
    }
  };

  const retryList = () => {
    if (listPage.entries.length < listPage.total) loadMoreList();
    else setListReload((current) => current + 1);
  };

  if (notFound) {
    return (
      <ProfileMain className="auth-shell">
        <section className="auth-card" aria-labelledby="profileMissingHeading">
          <h1 id="profileMissingHeading">{t('userNotFound')}</h1>
          <p className="auth-switch"><Link to="/">{t('backHome')}</Link></p>
        </section>
      </ProfileMain>
    );
  }
  if (loadFailed) {
    return (
      <ProfileMain className="profile-shell">
        <p className="media-note" role="alert">{t('authGenericError')}</p>
      </ProfileMain>
    );
  }
  if (!data) {
    return (
      <ProfileMain className="profile-shell" aria-busy="true"><Skeleton className="dash-skeleton" /></ProfileMain>
    );
  }

  const { user: profile } = data;
  const insights = data.summary;
  const isOwner = user.me && user.me.username.toLowerCase() === profile.username.toLowerCase();
  const listEntries = listPage.mediaType === listTab ? listPage.entries : [];
  const followCounts = followCountsState ?? { followers: data.followers ?? 0, following: data.following ?? 0, isFollowing: Boolean(data.isFollowing) };
  const openCard = () => setCard(profileCardData({ profile, insights, lang, t, formatNumber, formatScore, genreLabel, coverUrl }));
  const cardDialog = card && <ShareCardDialog kind="profile" data={card} fileName={`anitale-${profile.username}`} onClose={() => setCard(null)} />;

  if (isMobile) {
    return (
      <>
      <MobileProfile
        onShareCard={isOwner ? openCard : null}
        onOpenFollows={setFollowSheet}
        followSheet={followSheet}
        profile={profile}
        listEntries={listEntries}
        listTotal={listPage.total}
        listMedia={listTab}
        listLoading={listPage.loading}
        listFailed={listPage.failed}
        listQuery={listQuery}
        listStatus={listStatus}
        listSort={listSort}
        listView={listView}
        insights={insights}
        moreOpen={profileMoreOpen}
        onMoreToggle={setProfileMoreOpen}
        onListQueryChange={(value) => { setListQuery(value); setListPage((current) => ({ ...current, entries: [], total: 0, failed: false })); }}
        onListStatusChange={(value) => { setListStatus(value); setListPage((current) => ({ ...current, entries: [], total: 0, failed: false })); }}
        onListSortChange={(value) => { setListSort(value); setListPage((current) => ({ ...current, entries: [], total: 0, failed: false })); }}
        onListViewChange={setListView}
        onListMediaChange={(value) => { setListTab(value); setListPage({ mediaType: value, entries: [], total: 0, loading: false, failed: false }); }}
        onListLoadMore={loadMoreList}
        onListRetry={retryList}
        animeBySlug={animeBySlug}
        mangaBySlug={mangaBySlug}
        followCounts={followCounts}
        reviews={data.reviews || []}
        favorites={data.favorites}
        hidden={isOwner ? null : data.hidden}
        similarity={isOwner ? null : data.similarity}
        isOwner={Boolean(isOwner)}
        profileTab={profileTab}
        onProfileTabChange={onProfileTabChange}
        followButton={(
          <FollowButton
            profile={{ ...profile, isFollowing: followCounts.isFollowing }}
            onChange={(followTotal, nextFlag) => {
              setFollowCountsState({ followers: followTotal, following: followCounts.following, isFollowing: nextFlag });
            }}
          />
        )}
      />
      {cardDialog}
      </>
    );
  }

  return (
    <main className="profile-shell">
      <FollowListSheet username={profile.username} kind={followSheet} onClose={() => setFollowSheet(null)} />
      <div className="profile-layout">
      <aside className="profile-sidebar" aria-label={t('profileOf', { username: profile.username })}>
      <section className="profile-banner" style={{ '--bloom': profile.bloom ?? 12 }}>
        {isOwner && <Link className="own-chip" to="/dashboard">{t('profileEdit')}</Link>}
        <div className="profile-banner__identity">
          <Avatar name={profile.username} bloom={profile.bloom} size="lg" />
          <div className="profile-id-copy">
            <h1>{profile.username}</h1>
            <p className="profile-id-copy__joined"><time dateTime={profile.joinedAt}>{t('dashJoined', { date: new Date(profile.joinedAt).toLocaleDateString(lang === 'fa' ? 'fa-IR' : 'en-GB') })}</time></p>
            <div className="profile-follow-counts">
              <button type="button" disabled={!followCounts.followers} onClick={() => setFollowSheet('followers')}><strong>{formatNumber(followCounts.followers, lang)}</strong> {t('followersLabel')}</button>
              <button type="button" disabled={!followCounts.following} onClick={() => setFollowSheet('following')}><strong>{formatNumber(followCounts.following, lang)}</strong> {t('followingLabel')}</button>
            </div>
          </div>
          <div className="profile-banner__actions">
            <FollowButton
              profile={{ ...profile, isFollowing: followCounts.isFollowing }}
              onChange={(followTotal, nextFlag) => {
                setFollowCountsState({ followers: followTotal, following: followCounts.following, isFollowing: nextFlag });
              }}
            />
            {isOwner && <Button type="button" variant="outline" size="sm" onClick={openCard}>{t('cardMyStats')}</Button>}
            {!isOwner && <ReportButton kind="user" refId={profile.username} ownerName={profile.username} />}
          </div>
        </div>
        {!isOwner && <div className="profile-banner__social"><TasteMatch similarity={data.similarity} /><Together username={profile.username} /></div>}
      </section>

      <section className="profile-sidebar__links panel" aria-label={t('profileSections')}>
        <button type="button" onClick={() => onProfileTabChange('list')}>{t('profileLists')}</button>
        <button type="button" onClick={() => onProfileTabChange('activity')}>{t('dbTabActivity')}</button>
        <button type="button" onClick={() => onProfileTabChange('about')}>{t('dbTabAbout')}</button>
      </section>
      </aside>

      <div className="profile-main">
      <div className="dash-stats profile-stats" role="list">
        <div className="stamp" role="listitem" style={{ '--bloom': profile.bloom ?? 12 }}>
          <strong>{formatNumber(insights.entryCounts.anime, lang)}</strong><span>{t('dashAnimeTab')}</span>
        </div>
        <div className="stamp" role="listitem" style={{ '--bloom': profile.bloom ?? 12 }}>
          <strong>{formatNumber(insights.entryCounts.manga, lang)}</strong><span>{t('dashMangaTab')}</span>
        </div>
        {insights.average != null && (
          <div className="stamp" role="listitem" style={{ '--bloom': profile.bloom ?? 12 }}>
            <strong>{formatScore(insights.average, lang)}</strong><span>{t('dashAvgRating')} <small>{t('profileRatingCount', { n: formatNumber(insights.ratingCount, lang) })}</small></span>
          </div>
        )}
      </div>

      <ProfileTabs active={profileTab} onChange={onProfileTabChange} counts={{ list: insights.entryCounts.anime + insights.entryCounts.manga }} />

      {profileTab === 'overview' && (
        <section className="profile-tab-panel" id="profile-panel-active" role="tabpanel" aria-labelledby={`profile-tab-${profileTab}`} tabIndex={0}>
          {!isOwner && (data.hidden?.anime || data.hidden?.manga) && (
            <p className="profile-private panel" role="note">
              {t(data.hidden.anime && data.hidden.manga ? 'privateListBoth' : data.hidden.anime ? 'privateListAnime' : 'privateListManga')}
            </p>
          )}
          <ProfileFavorites favorites={data.favorites} animeBySlug={animeBySlug} mangaBySlug={mangaBySlug} />
          <RecentActivity insights={insights} />
          {insights.total > 0 && (
            <div className="pi-grid">
              <div className="pi-col">
                <StatusBreakdown insights={insights} />
                <FavoriteGenres insights={insights} />
              </div>
              <div className="pi-col">
                <TopRated insights={insights} />
              </div>
            </div>
          )}
          <details className="profile-secondary panel" onToggle={(event) => setProfileMoreOpen(event.currentTarget.open)}>
            <summary>{t('profileMoreSections')}</summary>
            {profileMoreOpen && <><ProfileStacks username={profile.username} /><Achievements insights={insights} reviews={data.reviews || []} /></>}
          </details>
        </section>
      )}

      {profileTab === 'activity' && (
        <div className="pi-grid profile-activity-grid profile-tab-panel" id="profile-panel-active" role="tabpanel" aria-labelledby={`profile-tab-${profileTab}`} tabIndex={0}>
          <div className="pi-col"><RecentActivity insights={insights} /></div>
          <div className="pi-col"><ProfileReviews reviews={data.reviews} animeBySlug={animeBySlug} mangaBySlug={mangaBySlug} /></div>
        </div>
      )}

      {profileTab === 'about' && (
        <section className="profile-about panel profile-tab-panel" id="profile-panel-active" role="tabpanel" aria-labelledby={`profile-tab-${profileTab}`} tabIndex={0}>
          <h2>{t('aboutTitle')}</h2>
          {profile.bio && <p className="profile-bio" dir="auto">{profile.bio}</p>}
          {profile.about ? <AboutRich text={profile.about} /> : !profile.bio && <p>{t('dbNoBio')}</p>}
          <p className="profile-about__joined"><time dateTime={profile.joinedAt}>{t('dashJoined', { date: new Date(profile.joinedAt).toLocaleDateString(lang === 'fa' ? 'fa-IR' : 'en-GB') })}</time></p>
        </section>
      )}

      {profileTab === 'list' && (
        <section className="profile-tab-panel" id="profile-panel-active" role="tabpanel" aria-labelledby={`profile-tab-${profileTab}`} tabIndex={0}>
          {!isOwner && (data.hidden?.anime || data.hidden?.manga) && (
            <p className="profile-private panel" role="note">
              {t(data.hidden.anime && data.hidden.manga ? 'privateListBoth' : data.hidden.anime ? 'privateListAnime' : 'privateListManga')}
            </p>
          )}
          <section className="dash-lists panel" aria-label={t('profileLists')}>
          <div className="list-tabs" role="group" aria-label={t('profileLists')}>
            <button type="button" aria-pressed={listTab === 'anime'} className={listTab === 'anime' ? 'is-active' : ''} onClick={() => { setListTab('anime'); setListPage({ mediaType: 'anime', entries: [], total: 0, loading: false, failed: false }); }}>{t('dashAnimeTab')} <span>{formatNumber(insights.entryCounts.anime, lang)}</span></button>
            <button type="button" aria-pressed={listTab === 'manga'} className={listTab === 'manga' ? 'is-active' : ''} onClick={() => { setListTab('manga'); setListPage({ mediaType: 'manga', entries: [], total: 0, loading: false, failed: false }); }}>{t('dashMangaTab')} <span>{formatNumber(insights.entryCounts.manga, lang)}</span></button>
          </div>
          <div className="profile-list-tools">
            <label className="profile-list-search">
              <span>{t('profileSearch')}</span>
              <input type="search" value={listQuery} onChange={(event) => { setListQuery(event.target.value); setListPage((current) => ({ ...current, entries: [], total: 0, failed: false })); }} />
            </label>
            <label><span>{t('profileStatusFilter')}</span><select value={listStatus} onChange={(event) => { setListStatus(event.target.value); setListPage((current) => ({ ...current, entries: [], total: 0, failed: false })); }}><option value="">{t('profileStatusAll')}</option>{['watching', 'completed', 'on_hold', 'dropped', 'planned'].map((status) => <option key={status} value={status}>{t(`status_${status}`)}</option>)}</select></label>
            <label><span>{t('profileSort')}</span><select value={listSort} onChange={(event) => { setListSort(event.target.value); setListPage((current) => ({ ...current, entries: [], total: 0, failed: false })); }}><option value="recent">{t('profileSortRecent')}</option><option value="title">{t('profileSortTitle')}</option><option value="rating">{t('profileSortRating')}</option></select></label>
          </div>
          <div className="profile-list-actions">
            <div className="profile-list-view" role="group" aria-label={t('profileViewMode')}>
              <button type="button" aria-pressed={listView === 'grid'} onClick={() => setListView('grid')}><LayoutGrid aria-hidden="true" />{t('profileViewGrid')}</button>
              <button type="button" aria-pressed={listView === 'rows'} onClick={() => setListView('rows')}><List aria-hidden="true" />{t('profileViewRows')}</button>
            </div>
            <p className="profile-results" aria-live="polite">{t('profileResults', { shown: formatNumber(listEntries.length, lang), total: formatNumber(listPage.total, lang) })}</p>
          </div>
          {listPage.loading && listEntries.length === 0 ? <p className="profile-list-feedback" role="status">{t('profileListLoading')}</p> : null}
          {listPage.failed && <p className="profile-list-feedback" role="alert">{t('profileListRetry')} <button type="button" onClick={retryList}>{t('profileRetry')}</button></p>}
          {!listPage.loading && !listPage.failed && listPage.total === 0 ? <div className="empty-list"><p>{listQuery || listStatus ? t('dashFilterNoMatch') : t('dbListEmpty')}</p>{(listQuery || listStatus || listSort !== 'recent') && <button type="button" className="profile-clear-filters" onClick={() => { setListQuery(''); setListStatus(''); setListSort('recent'); }}>{t('dashClearFilters')}</button>}</div> : null}
          {listEntries.length > 0 && listView === 'grid' && (
            <div className="entry-grid">
              {listEntries.map((entry) => {
                const item = (listTab === 'anime' ? animeBySlug : mangaBySlug).get(entry.slug);
                return <EntryCard key={entry.slug} entry={entry} item={item} mediaType={listTab} t={t} ariaLabel={item?.title} />;
              })}
            </div>
          )}
          {listEntries.length > 0 && listView === 'rows' && <ul className="profile-entry-rows">
            {listEntries.map((entry) => {
              const item = (listTab === 'anime' ? animeBySlug : mangaBySlug).get(entry.slug);
              return <li key={entry.slug}><Link className="lib-row" to={item ? mediaHref(item, listTab) : '#'}>
                <span className="lib-row__cover">{item?.image ? <img src={coverUrl(item.image, 120)} alt="" loading="lazy" decoding="async" /> : <span>{entry.slug.slice(0, 2)}</span>}</span>
                <span className="lib-row__copy"><span className="lib-row__title" dir="auto">{item ? displayTitle(item, lang) : entry.slug}</span><span className="lib-row__meta"><EntryBadge status={entry.status || 'watching'} mediaType={listTab} t={t} />{entry.progress != null && <span>{t('progressLabel')} {formatNumber(entry.progress, lang)}</span>}</span></span>
                {entry.rating != null && <span className="lib-row__score"><strong dir="ltr">{formatNumber(entry.rating, lang)}</strong><small dir="ltr">/10</small></span>}
              </Link></li>;
            })}
          </ul>}
          {listEntries.length < listPage.total && (
            <button type="button" className="profile-load-more" disabled={listPage.loading} onClick={loadMoreList}>
              {listPage.loading ? t('profileListLoading') : t('profileLoadMore', { shown: formatNumber(Math.min(listEntries.length + 20, listPage.total), lang), total: formatNumber(listPage.total, lang) })}
            </button>
          )}
          </section>
        </section>
      )}
      {cardDialog}
      </div>
      </div>
    </main>
  );
}
