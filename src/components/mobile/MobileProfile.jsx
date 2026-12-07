import { ProfileFavorites } from '../Favorites';
import { ProfileStacks } from '@/stacksPages.jsx';
import Achievements from '@/components/Achievements';
import TasteMatch from '../TasteMatch';
import Together from '../Together';
import ReportButton from '../ReportButton';
import { AboutRich } from '@/lib/safe-markup.jsx';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { displayTitle } from '@/home-data';
import { mediaHref } from '@/catalog';
import { useSiteLang } from '@/i18n';
import { initialOf } from './entry-utils';
import { cn } from 'cn';
import { profileInsights } from '@/lib/profile-insights';
import { FavoriteGenres, ProfileReviews, RecentActivity, StatusBreakdown, TopRated } from '../ProfileInsights';
import { coverUrl, hideBrokenCover } from '@/lib/cover';
import { formatNumber, formatScore } from '@/lib/digits.js';
import FollowListSheet from '../FollowListSheet';

const TABS = ['overview', 'list', 'activity', 'about'];
const TAB_KEYS = { overview: 'profileOverview', list: 'dbTabList', activity: 'dbTabActivity', about: 'dbTabAbout' };

export default function MobileProfile({ onOpenFollows, followSheet, profile, entries, animeBySlug, mangaBySlug, followCounts, isOwner, followButton, reviews = [], favorites, hidden, similarity, onShareCard, profileTab, onProfileTabChange }) {
  const { t, lang } = useSiteLang();
  const [media, setMedia] = useState('anime');
  const [visibleCount, setVisibleCount] = useState(20);
  const bloom = profile.bloom ?? 12;

  const resolve = (mediaType, slug) => (mediaType === 'manga' ? mangaBySlug : animeBySlug).get(slug);
  const all = useMemo(() => ['anime', 'manga'].flatMap((mediaType) => entries[mediaType].map((entry) => ({ entry, mediaType }))), [entries]);

  // The banner is a blurred collage of the user's best-rated covers.
  const collage = useMemo(() => {
    const ranked = [...all].sort((x, y) => (y.entry.rating ?? -1) - (x.entry.rating ?? -1));
    const covers = [];
    for (const { entry, mediaType } of ranked) {
      const image = resolve(mediaType, entry.slug)?.image;
      if (image && !covers.includes(image)) covers.push(image);
      if (covers.length === 4) break;
    }
    return covers;
  }, [all, animeBySlug, mangaBySlug]); // eslint-disable-line react-hooks/exhaustive-deps

  const rated = all.filter(({ entry }) => entry.rating != null);
  const avg = rated.length ? formatScore(rated.reduce((s, { entry }) => s + entry.rating, 0) / rated.length, lang) : '—';
  const insights = useMemo(() => profileInsights(entries, animeBySlug, mangaBySlug), [entries, animeBySlug, mangaBySlug]);
  // Newest change first (a rating or progress update counts, not just adding a title).
  const activity = useMemo(
    () => [...all].sort((a, b) => String(b.entry.updated || b.entry.added || '').localeCompare(String(a.entry.updated || a.entry.added || ''))).slice(0, 30),
    [all],
  );
  const statusLabel = (status, mediaType) => (status === 'watching' && mediaType === 'manga' ? t('status_reading') : t(`status_${status}`));
  const joined = new Date(profile.joinedAt).toLocaleDateString(lang === 'fa' ? 'fa-IR' : 'en-GB');
  const list = entries[media];
  const visibleList = list.slice(0, visibleCount);

  return (
    <main className="mprofile" style={{ '--bloom': bloom }}>
      <FollowListSheet username={profile.username} kind={followSheet} onClose={() => onOpenFollows(null)} />
      <header className="mprofile__hero">
        <div className="mprofile__backdrop" aria-hidden="true">
          {collage.map((src) => <img key={src} src={coverUrl(src, 240)} alt="" onError={hideBrokenCover} />)}
        </div>
        <div className="mprofile__idrow">
          <span className="mprofile__avatar" aria-hidden="true">{initialOf(profile.username)}</span>
        </div>
        <h1 className="mprofile__name">{profile.username}</h1>
        <p className="mprofile__joined"><time dateTime={profile.joinedAt}>{t('dashJoined', { date: joined })}</time></p>
        <p className="mprofile__follow-counts">
          <button type="button" onClick={() => onOpenFollows('followers')}><strong>{formatNumber(followCounts.followers, lang)}</strong> {t('followersLabel')}</button>
          <button type="button" onClick={() => onOpenFollows('following')}><strong>{formatNumber(followCounts.following, lang)}</strong> {t('followingLabel')}</button>
        </p>
        <TasteMatch similarity={similarity} />
        {!isOwner && <Together username={profile.username} />}
        {!isOwner && <ReportButton kind="user" refId={profile.username} ownerName={profile.username} />}
        {isOwner ? (
          <>
            <Link className="mprofile__own" to="/dashboard">{t('ownProfile')}</Link>
            {onShareCard && <button type="button" className="mprofile__own" onClick={onShareCard}>{t('cardMyStats')}</button>}
          </>
        ) : followButton}
      </header>

      <div className="mdash__stats mprofile__stats" role="list">
        <div role="listitem"><strong>{formatNumber(entries.anime.length, lang)}</strong><span>{t('dashAnimeTab')}</span></div>
        <div role="listitem"><strong>{formatNumber(entries.manga.length, lang)}</strong><span>{t('dashMangaTab')}</span></div>
        <div role="listitem"><strong dir="ltr">{avg}</strong><span>{t('dashAvgRating')}</span></div>
      </div>

      <div className="mobile-tabs mprofile__tabs" role="tablist" aria-label={t('profileSections')}>
        {TABS.map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={profileTab === id}
            className={cn('mobile-tabs__tab', profileTab === id && 'is-active')}
            onClick={() => onProfileTabChange(id)}
          >
            {t(TAB_KEYS[id])}
          </button>
        ))}
      </div>

      {profileTab === 'overview' && (
        <section className="mprofile__panel mprofile__overview">
          {!isOwner && (hidden?.anime || hidden?.manga) && (
            <p className="profile-private panel" role="note">
              {t(hidden.anime && hidden.manga ? 'privateListBoth' : hidden.anime ? 'privateListAnime' : 'privateListManga')}
            </p>
          )}
          <ProfileFavorites favorites={favorites} animeBySlug={animeBySlug} mangaBySlug={mangaBySlug} />
          <ProfileStacks username={profile.username} />
          <Achievements insights={insights} reviews={reviews} />
          <StatusBreakdown insights={insights} />
          <FavoriteGenres insights={insights} />
          <TopRated insights={insights} />
        </section>
      )}

      {profileTab === 'list' && (
        <section className="mprofile__panel">
          <div className="mdash__filters" role="group" aria-label={t('profileLists')}>
            {['anime', 'manga'].map((m) => (
              <button key={m} type="button" aria-pressed={media === m} className={cn('mobile-chip', media === m && 'is-active')} onClick={() => { setMedia(m); setVisibleCount(20); }}>
                {t(m === 'anime' ? 'dashAnimeTab' : 'dashMangaTab')}
                <span className="mdash__chipcount">{formatNumber(entries[m].length, lang)}</span>
              </button>
            ))}
          </div>
          {hidden?.[media] ? (
            <p className="mdash__none">{t(media === 'anime' ? 'privateListAnime' : 'privateListManga')}</p>
          ) : list.length === 0 ? (
            <p className="mdash__none">{t('dbListEmpty')}</p>
          ) : (
            <ul className="wall">
            {visibleList.map((entry) => {
                const item = resolve(media, entry.slug);
                return (
                  <li key={entry.slug}>
                    <Link className="wall__tile" to={item ? mediaHref(item, media) : '#'} aria-label={item ? displayTitle(item, lang) : entry.slug}>
                      {item?.image ? <img src={coverUrl(item.image, 120)} alt="" loading="lazy" decoding="async" onError={hideBrokenCover} /> : <span>{entry.slug.slice(0, 2)}</span>}
                      <span className={`wall__status status-${entry.status || 'watching'}`} aria-hidden="true" />
                      {entry.rating != null && <span className="wall__rating" dir="ltr">{formatNumber(entry.rating, lang)}</span>}
                    </Link>
                    <span className="wall__title" dir="auto">{item ? displayTitle(item, lang) : entry.slug}</span>
                  </li>
                );
              })}
            </ul>
          )}
          {!hidden?.[media] && visibleCount < list.length && (
            <button type="button" className="profile-load-more" onClick={() => setVisibleCount((count) => Math.min(count + 20, list.length))}>
              {t('profileLoadMore', { shown: formatNumber(Math.min(visibleCount + 20, list.length), lang), total: formatNumber(list.length, lang) })}
            </button>
          )}
        </section>
      )}

      {profileTab === 'activity' && (
        <section className="mprofile__panel">
          {activity.length === 0 && !reviews.length ? (
            <p className="mdash__none">{t('dbActivityEmpty')}</p>
          ) : activity.length > 0 ? (
            <ul className="mdash__list">
              {activity.map(({ entry, mediaType }) => {
                const item = resolve(mediaType, entry.slug);
                return (
                  <li key={`${mediaType}-${entry.slug}`}>
                    <Link className="lib-row" to={item ? mediaHref(item, mediaType) : '#'}>
                      <span className="lib-row__cover">
                        {item?.image ? <img src={coverUrl(item.image, 120)} alt="" loading="lazy" decoding="async" onError={hideBrokenCover} /> : <span>{entry.slug.slice(0, 2)}</span>}
                      </span>
                      <span className="lib-row__copy">
                        <span className="lib-row__title" dir="auto">{item ? displayTitle(item, lang) : entry.slug}</span>
                        <span className="lib-row__meta">
                          <span className={`entry-status status-${entry.status || 'watching'}`}>{statusLabel(entry.status || 'watching', mediaType)}</span>
                        </span>
                      </span>
                      {entry.rating != null && (
                        <span className="lib-row__score"><strong dir="ltr">{formatNumber(entry.rating, lang)}</strong><small dir="ltr">/10</small></span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : null}
          <ProfileReviews reviews={reviews} animeBySlug={animeBySlug} mangaBySlug={mangaBySlug} />
        </section>
      )}

      {profileTab === 'about' && (
        <section className="mprofile__panel mprofile__about">
          <p className="mprofile__bio" dir="auto">{profile.bio || t('dbNoBio')}</p>
          {profile.about && <AboutRich text={profile.about} />}
          <p className="mprofile__joined"><time dateTime={profile.joinedAt}>{t('dashJoined', { date: joined })}</time></p>
        </section>
      )}
    </main>
  );
}
