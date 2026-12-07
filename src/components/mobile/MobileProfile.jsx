import { ProfileFavorites } from '../Favorites';
import { ProfileStacks } from '@/stacksPages.jsx';
import Achievements from '@/components/Achievements';
import TasteMatch from '../TasteMatch';
import Together from '../Together';
import ReportButton from '../ReportButton';
import { AboutRich } from '@/lib/safe-markup.jsx';
import { Link } from 'react-router-dom';
import { LayoutGrid, List } from 'lucide-react';
import { displayTitle } from '@/home-data';
import { mediaHref } from '@/catalog';
import { useSiteLang } from '@/i18n';
import { cn } from 'cn';
import ProfileTabs from '../ProfileTabs';
import { FavoriteGenres, ProfileReviews, RecentActivity, StatusBreakdown, TopRated } from '../ProfileInsights';
import { coverUrl, hideBrokenCover } from '@/lib/cover';
import { formatNumber, formatScore } from '@/lib/digits.js';
import FollowListSheet from '../FollowListSheet';

const STATUSES = ['watching', 'completed', 'on_hold', 'dropped', 'planned'];

export default function MobileProfile({
  onOpenFollows, followSheet, profile, listEntries = [], listTotal = 0, listMedia, listLoading, listFailed,
  listQuery, listStatus, listSort, onListQueryChange, onListStatusChange, onListSortChange,
  listView, onListViewChange, onListMediaChange, onListLoadMore, onListRetry, animeBySlug, mangaBySlug, followCounts, isOwner, followButton,
  reviews = [], favorites, hidden, similarity, onShareCard, profileTab, onProfileTabChange, insights,
  moreOpen, onMoreToggle,
}) {
  const { t, lang } = useSiteLang();
  const bloom = profile.bloom ?? 12;
  const resolve = (mediaType, slug) => (mediaType === 'manga' ? mangaBySlug : animeBySlug).get(slug);
  const collage = [...insights.topRated, ...insights.recent]
    .map(({ item }) => item?.image)
    .filter((image, index, list) => image && list.indexOf(image) === index)
    .slice(0, 4);
  const statusLabel = (status, mediaType) => (status === 'watching' && mediaType === 'manga' ? t('status_reading') : t(`status_${status}`));
  const joined = new Date(profile.joinedAt).toLocaleDateString(lang === 'fa' ? 'fa-IR' : 'en-GB');
  const listHidden = Boolean(hidden?.[listMedia]);
  const listCount = insights.entryCounts[listMedia];

  return (
    <div className="mprofile" style={{ '--bloom': bloom }}>
      <FollowListSheet username={profile.username} kind={followSheet} onClose={() => onOpenFollows(null)} />
      <header className="mprofile__hero">
        <div className="mprofile__backdrop" aria-hidden="true">
          {collage.map((src) => <img key={src} src={coverUrl(src, 240)} alt="" onError={hideBrokenCover} />)}
        </div>
        <span className="mprofile__avatar" aria-hidden="true">{String(profile.username || '؟').trim().charAt(0).toUpperCase()}</span>
        <h1 className="mprofile__name">{profile.username}</h1>
        <p className="mprofile__joined"><time dateTime={profile.joinedAt}>{t('dashJoined', { date: joined })}</time></p>
        <div className="mprofile__follow-counts" aria-label={t('profileSocialCounts')}>
          <button type="button" disabled={!followCounts.followers} onClick={() => onOpenFollows('followers')}><strong>{formatNumber(followCounts.followers, lang)}</strong> {t('followersLabel')}</button>
          <button type="button" disabled={!followCounts.following} onClick={() => onOpenFollows('following')}><strong>{formatNumber(followCounts.following, lang)}</strong> {t('followingLabel')}</button>
        </div>
        <TasteMatch similarity={similarity} />
        {!isOwner && <Together username={profile.username} />}
        {!isOwner && <ReportButton kind="user" refId={profile.username} ownerName={profile.username} />}
        {isOwner ? (
          <div className="mprofile__owner-actions">
            <span className="mprofile__owner-chip">{t('ownProfile')}</span>
            <Link className="mprofile__own" to="/dashboard">{t('profileEdit')}</Link>
            {onShareCard && <button type="button" className="mprofile__share" onClick={onShareCard}>{t('cardMyStats')}</button>}
          </div>
        ) : followButton}
      </header>

      <div className="mdash__stats mprofile__stats" role="list" aria-label={t('profileStats')}>
        <div role="listitem"><strong>{formatNumber(insights.entryCounts.anime, lang)}</strong><span>{t('dashAnimeTab')}</span></div>
        <div role="listitem"><strong>{formatNumber(insights.entryCounts.manga, lang)}</strong><span>{t('dashMangaTab')}</span></div>
        <div role="listitem"><strong dir="ltr">{insights.average == null ? '—' : formatScore(insights.average, lang)}</strong><span>{t('dashAvgRating')}<small>{insights.ratingCount ? t('profileRatingCount', { n: formatNumber(insights.ratingCount, lang) }) : ''}</small></span></div>
      </div>

      <ProfileTabs active={profileTab} onChange={onProfileTabChange} counts={{ list: insights.entryCounts.anime + insights.entryCounts.manga }} mobile />

      {profileTab === 'overview' && (
        <section className="mprofile__panel mprofile__overview profile-tab-panel" id="profile-panel-active" role="tabpanel" aria-labelledby={`profile-tab-${profileTab}`} tabIndex={0}>
          {!isOwner && (hidden?.anime || hidden?.manga) && (
            <p className="profile-private panel" role="note">
              {t(hidden.anime && hidden.manga ? 'privateListBoth' : hidden.anime ? 'privateListAnime' : 'privateListManga')}
            </p>
          )}
          <ProfileFavorites favorites={favorites} animeBySlug={animeBySlug} mangaBySlug={mangaBySlug} />
          <RecentActivity insights={insights} />
          {insights.total > 0 && <>
            <StatusBreakdown insights={insights} />
            <TopRated insights={insights} />
            <FavoriteGenres insights={insights} />
          </>}
          <details className="profile-secondary panel" onToggle={(event) => onMoreToggle(event.currentTarget.open)}>
            <summary>{t('profileMoreSections')}</summary>
            {moreOpen && <><ProfileStacks username={profile.username} /><Achievements insights={insights} reviews={reviews} /></>}
          </details>
        </section>
      )}

      {profileTab === 'list' && (
        <section className="mprofile__panel profile-tab-panel" id="profile-panel-active" role="tabpanel" aria-labelledby={`profile-tab-${profileTab}`} tabIndex={0}>
          <div className="mdash__filters" role="group" aria-label={t('profileLists')}>
            {['anime', 'manga'].map((mediaType) => (
              <button key={mediaType} type="button" aria-pressed={listMedia === mediaType} className={cn('mobile-chip', listMedia === mediaType && 'is-active')} onClick={() => onListMediaChange(mediaType)}>
                {t(mediaType === 'anime' ? 'dashAnimeTab' : 'dashMangaTab')}
                <span className="mdash__chipcount">{formatNumber(insights.entryCounts[mediaType], lang)}</span>
              </button>
            ))}
          </div>
          {!listHidden && <div className="profile-list-tools">
            <label className="profile-list-search"><span>{t('profileSearch')}</span><input type="search" value={listQuery} onChange={(event) => onListQueryChange(event.target.value)} /></label>
            <label><span>{t('profileStatusFilter')}</span><select value={listStatus} onChange={(event) => onListStatusChange(event.target.value)}><option value="">{t('profileStatusAll')}</option>{STATUSES.map((status) => <option key={status} value={status}>{t(`status_${status}`)}</option>)}</select></label>
            <label><span>{t('profileSort')}</span><select value={listSort} onChange={(event) => onListSortChange(event.target.value)}><option value="recent">{t('profileSortRecent')}</option><option value="title">{t('profileSortTitle')}</option><option value="rating">{t('profileSortRating')}</option></select></label>
          </div>}
          {listHidden ? <p className="mdash__none">{t(listMedia === 'anime' ? 'privateListAnime' : 'privateListManga')}</p> : (
            <>
              <div className="profile-list-actions">
                <div className="profile-list-view" role="group" aria-label={t('profileViewMode')}>
                  <button type="button" aria-pressed={listView === 'grid'} onClick={() => onListViewChange('grid')}><LayoutGrid aria-hidden="true" />{t('profileViewGrid')}</button>
                  <button type="button" aria-pressed={listView === 'rows'} onClick={() => onListViewChange('rows')}><List aria-hidden="true" />{t('profileViewRows')}</button>
                </div>
                <p className="profile-results" aria-live="polite">{t('profileResults', { shown: formatNumber(listEntries.length, lang), total: formatNumber(listTotal, lang) })}</p>
              </div>
              {listLoading && listEntries.length === 0 && <p className="profile-list-feedback" role="status">{t('profileListLoading')}</p>}
              {listFailed && <p className="profile-list-feedback" role="alert">{t('profileListRetry')} <button type="button" onClick={onListRetry}>{t('profileRetry')}</button></p>}
              {!listLoading && !listFailed && listTotal === 0 && <div className="mdash__none"><p>{listQuery || listStatus ? t('dashFilterNoMatch') : t('dbListEmpty')}</p>{(listQuery || listStatus || listSort !== 'recent') && <button type="button" className="profile-clear-filters" onClick={() => { onListQueryChange(''); onListStatusChange(''); onListSortChange('recent'); }}>{t('dashClearFilters')}</button>}</div>}
              {listEntries.length > 0 && listView === 'grid' && <ul className="wall">
                {listEntries.map((entry) => {
                  const item = resolve(listMedia, entry.slug);
                  const status = entry.status || 'watching';
                  return (
                    <li key={entry.slug}>
                      <Link className="wall__tile" to={item ? mediaHref(item, listMedia) : '#'} aria-label={`${item ? displayTitle(item, lang) : entry.slug} · ${statusLabel(status, listMedia)}`}>
                        {item?.image ? <img src={coverUrl(item.image, 120)} alt="" loading="lazy" decoding="async" onError={hideBrokenCover} /> : <span>{entry.slug.slice(0, 2)}</span>}
                        <span className={`wall__status-label status-${status}`}>{statusLabel(status, listMedia)}</span>
                        {entry.rating != null && <span className="wall__rating" dir="ltr">{formatNumber(entry.rating, lang)}</span>}
                      </Link>
                      <span className="wall__title" dir="auto">{item ? displayTitle(item, lang) : entry.slug}</span>
                    </li>
                  );
                })}
              </ul>}
              {listEntries.length > 0 && listView === 'rows' && <ul className="profile-entry-rows">
                {listEntries.map((entry) => {
                  const item = resolve(listMedia, entry.slug);
                  return <li key={entry.slug}><Link className="lib-row" to={item ? mediaHref(item, listMedia) : '#'}>
                    <span className="lib-row__cover">{item?.image ? <img src={coverUrl(item.image, 120)} alt="" loading="lazy" decoding="async" onError={hideBrokenCover} /> : <span>{entry.slug.slice(0, 2)}</span>}</span>
                    <span className="lib-row__copy"><span className="lib-row__title" dir="auto">{item ? displayTitle(item, lang) : entry.slug}</span><span className="lib-row__meta"><span className={`entry-status status-${entry.status || 'watching'}`}>{statusLabel(entry.status || 'watching', listMedia)}</span>{entry.progress != null && <span>{t('progressLabel')}: {formatNumber(entry.progress, lang)}</span>}</span></span>
                    {entry.rating != null && <span className="lib-row__score"><strong dir="ltr">{formatNumber(entry.rating, lang)}</strong><small dir="ltr">/10</small></span>}
                  </Link></li>;
                })}
              </ul>}
              {listEntries.length < listTotal && <button type="button" className="profile-load-more" disabled={listLoading} onClick={onListLoadMore}>{listLoading ? t('profileListLoading') : t('profileLoadMore', { shown: formatNumber(Math.min(listEntries.length + 20, listTotal), lang), total: formatNumber(listTotal, lang) })}</button>}
            </>
          )}
        </section>
      )}

      {profileTab === 'activity' && (
        <section className="mprofile__panel profile-tab-panel" id="profile-panel-active" role="tabpanel" aria-labelledby={`profile-tab-${profileTab}`} tabIndex={0}>
          {insights.activity.length === 0 && !reviews.length ? <p className="mdash__none">{t('dbActivityEmpty')}</p> : <ul className="mdash__list">
            {insights.activity.map(({ entry, mediaType, item }) => {
              const date = entry.updated || entry.added;
              return (
                <li key={`${mediaType}-${entry.slug}`}>
                  <Link className="lib-row" to={item ? mediaHref(item, mediaType) : '#'}>
                    <span className="lib-row__cover">{item?.image ? <img src={coverUrl(item.image, 120)} alt="" loading="lazy" decoding="async" onError={hideBrokenCover} /> : <span>{entry.slug.slice(0, 2)}</span>}</span>
                    <span className="lib-row__copy">
                      <span className="lib-row__title" dir="auto">{item ? displayTitle(item, lang) : entry.slug}</span>
                      <span className="lib-row__meta"><span className={`entry-status status-${entry.status || 'watching'}`}>{statusLabel(entry.status || 'watching', mediaType)}</span></span>
                      {date && <time className="profile-activity-date" dateTime={date}>{new Date(date).toLocaleDateString(lang === 'fa' ? 'fa-IR' : 'en-GB', { year: 'numeric', month: 'short', day: 'numeric' })}</time>}
                    </span>
                    {entry.rating != null && <span className="lib-row__score"><strong dir="ltr">{formatNumber(entry.rating, lang)}</strong><small dir="ltr">/10</small></span>}
                  </Link>
                </li>
              );
            })}
          </ul>}
          <ProfileReviews reviews={reviews} animeBySlug={animeBySlug} mangaBySlug={mangaBySlug} />
        </section>
      )}

      {profileTab === 'about' && (
        <section className="mprofile__panel mprofile__about profile-tab-panel" id="profile-panel-active" role="tabpanel" aria-labelledby={`profile-tab-${profileTab}`} tabIndex={0}>
          {profile.bio && <p className="mprofile__bio" dir="auto">{profile.bio}</p>}
          {profile.about && <AboutRich text={profile.about} />}
          {!profile.bio && !profile.about && <p className="mprofile__bio mprofile__empty-bio">{t('dbNoBio')}</p>}
          <p className="mprofile__joined"><time dateTime={profile.joinedAt}>{t('dashJoined', { date: joined })}</time></p>
        </section>
      )}
    </div>
  );
}
