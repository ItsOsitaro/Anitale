import { Link } from 'react-router-dom';
import { mediaHref } from '@/catalog';
import { displayTitle } from '@/home-data';
import { AboutRich } from '@/lib/safe-markup.jsx';
import { coverUrl, hideBrokenCover } from '@/lib/cover';
import { formatNumber, formatScore } from '@/lib/digits.js';
import { useSiteLang } from '@/i18n';
import FollowListSheet from '../FollowListSheet';
import ProfileTabs from '../ProfileTabs';
import { ProfileFavorites } from '../Favorites';
import { ProfileReviews, RecentActivity, StatusBreakdown } from '../ProfileInsights';

const STATUS_ORDER = ['watching', 'completed', 'on_hold', 'planned', 'dropped'];

export default function MobileProfile({
  onOpenFollows, followSheet, profile, listEntries = [], listTotal = 0, listMedia, listLoading, listFailed,
  listQuery, listStatus, onListQueryChange, onListStatusChange, onListMediaChange, onListLoadMore, onListRetry,
  animeBySlug, mangaBySlug, followCounts, reviews = [], favorites, hidden, profileTab, onProfileTabChange, insights,
}) {
  const { t, lang } = useSiteLang();
  const joined = new Date(profile.joinedAt).toLocaleDateString(lang === 'fa' ? 'fa-IR' : 'en-GB');
  const resolve = (mediaType, slug) => (mediaType === 'manga' ? mangaBySlug : animeBySlug).get(slug);
  const statusLabel = (status, mediaType) => (status === 'watching' && mediaType === 'manga' ? t('status_reading') : t(`status_${status}`));
  const listHidden = Boolean(hidden?.[listMedia]);

  return (
    <div className="mprofile">
      <FollowListSheet username={profile.username} kind={followSheet} onClose={() => onOpenFollows(null)} />
      <header className="mprofile__identity panel">
        <span className="mprofile__avatar" aria-hidden="true">{String(profile.username || '؟').trim().charAt(0).toUpperCase()}</span>
        <div className="mprofile__identity-copy">
          <h1 className="mprofile__name">{profile.username}</h1>
          <p className="mprofile__joined"><time dateTime={profile.joinedAt}>{t('dashJoined', { date: joined })}</time></p>
          <div className="mprofile__follow-counts" aria-label={t('profileSocialCounts')}>
            <button type="button" disabled={!followCounts.followers} onClick={() => onOpenFollows('followers')}><strong>{formatNumber(followCounts.followers, lang)}</strong> {t('followersLabel')}</button>
            <button type="button" disabled={!followCounts.following} onClick={() => onOpenFollows('following')}><strong>{formatNumber(followCounts.following, lang)}</strong> {t('followingLabel')}</button>
          </div>
        </div>
      </header>

      <div className="mdash__stats mprofile__stats" role="list" aria-label={t('profileStats')}>
        <div role="listitem"><strong>{formatNumber(insights.entryCounts.anime, lang)}</strong><span>{t('dashAnimeTab')}</span></div>
        <div role="listitem"><strong>{formatNumber(insights.entryCounts.manga, lang)}</strong><span>{t('dashMangaTab')}</span></div>
        {insights.average != null && <div role="listitem"><strong dir="ltr">{formatScore(insights.average, lang)}</strong><span>{t('dashAvgRating')}</span></div>}
      </div>

      <ProfileTabs active={profileTab} onChange={onProfileTabChange} counts={{ list: insights.entryCounts.anime + insights.entryCounts.manga }} mobile />

      {profileTab === 'overview' && (
        <section className="mprofile__panel profile-tab-panel" id="profile-panel-active" role="tabpanel" aria-labelledby={`profile-tab-${profileTab}`} tabIndex={0}>
          {!hidden?.anime && <StatusBreakdown insights={insights} mediaType="anime" />}
          {!hidden?.manga && <StatusBreakdown insights={insights} mediaType="manga" />}
          {!hidden?.anime && <RecentActivity insights={insights} mediaType="anime" />}
          {!hidden?.manga && <RecentActivity insights={insights} mediaType="manga" />}
          {favorites && <ProfileFavorites favorites={favorites} animeBySlug={animeBySlug} mangaBySlug={mangaBySlug} />}
          {!hidden?.anime && !hidden?.manga && insights.entryCounts.anime + insights.entryCounts.manga === 0 && !favorites && <p className="mdash__none">{t('dbListEmpty')}</p>}
        </section>
      )}

      {profileTab === 'list' && (
        <section className="mprofile__panel profile-tab-panel" id="profile-panel-active" role="tabpanel" aria-labelledby={`profile-tab-${profileTab}`} tabIndex={0}>
          {(hidden?.anime || hidden?.manga) && <p className="profile-private panel" role="note">{t(hidden.anime && hidden.manga ? 'privateListBoth' : hidden.anime ? 'privateListAnime' : 'privateListManga')}</p>}
          <div className="profile-mal-media-tabs" role="group" aria-label={t('profileLists')}>
            {['anime', 'manga'].map((mediaType) => <button key={mediaType} type="button" aria-pressed={listMedia === mediaType} onClick={() => onListMediaChange(mediaType)}>{t(mediaType === 'anime' ? 'dashAnimeTab' : 'dashMangaTab')} <span>{formatNumber(insights.entryCounts[mediaType], lang)}</span></button>)}
          </div>
          {listHidden ? <p className="mdash__none">{t(listMedia === 'anime' ? 'privateListAnime' : 'privateListManga')}</p> : <>
            <label className="profile-list-search"><span>{t('profileSearch')}</span><input type="search" value={listQuery} onChange={(event) => onListQueryChange(event.target.value)} /></label>
            <div className="profile-status-tabs" role="group" aria-label={t('profileStatusFilter')}>
              <button type="button" aria-pressed={!listStatus} onClick={() => onListStatusChange('')}>{t('profileStatusAll')}</button>
              {STATUS_ORDER.map((status) => <button key={status} type="button" aria-pressed={listStatus === status} onClick={() => onListStatusChange(listStatus === status ? '' : status)}>{statusLabel(status, listMedia)}</button>)}
            </div>
            {listLoading && listEntries.length === 0 && <p className="profile-list-feedback" role="status">{t('profileListLoading')}</p>}
            {listFailed && <p className="profile-list-feedback" role="alert">{t('profileListRetry')} <button type="button" onClick={onListRetry}>{t('profileRetry')}</button></p>}
            {!listLoading && !listFailed && listTotal === 0 && <p className="mdash__none">{listQuery || listStatus ? t('dashFilterNoMatch') : t('dbListEmpty')}</p>}
            {listEntries.length > 0 && <ul className="profile-entry-rows">
              {listEntries.map((entry) => {
                const item = resolve(listMedia, entry.slug);
                const status = entry.status || 'watching';
                return <li key={entry.slug}><Link className="lib-row" to={item ? mediaHref(item, listMedia) : '#'}>
                  <span className="lib-row__cover">{item?.image ? <img src={coverUrl(item.image, 120)} alt="" loading="lazy" decoding="async" onError={hideBrokenCover} /> : <span>{entry.slug.slice(0, 2)}</span>}</span>
                  <span className="lib-row__copy"><span className="lib-row__title" dir="auto">{item ? displayTitle(item, lang) : entry.slug}</span><span className="lib-row__meta"><span className={`entry-status status-${status}`}>{statusLabel(status, listMedia)}</span>{entry.progress != null && <span>{formatNumber(entry.progress, lang)}</span>}</span></span>
                  {entry.rating != null && <span className="lib-row__score"><strong dir="ltr">{formatNumber(entry.rating, lang)}</strong><small dir="ltr">/10</small></span>}
                </Link></li>;
              })}
            </ul>}
            {listEntries.length < listTotal && <button type="button" className="profile-load-more" disabled={listLoading} onClick={onListLoadMore}>{listLoading ? t('profileListLoading') : t('profileLoadMore', { shown: formatNumber(Math.min(listEntries.length + 20, listTotal), lang), total: formatNumber(listTotal, lang) })}</button>}
          </>}
        </section>
      )}

      {profileTab === 'activity' && <section className="mprofile__panel profile-tab-panel" id="profile-panel-active" role="tabpanel" aria-labelledby={`profile-tab-${profileTab}`} tabIndex={0}>
        {!hidden?.anime && <RecentActivity insights={insights} mediaType="anime" />}
        {!hidden?.manga && <RecentActivity insights={insights} mediaType="manga" />}
      </section>}

      {profileTab === 'favorites' && <section className="mprofile__panel profile-tab-panel" id="profile-panel-active" role="tabpanel" aria-labelledby={`profile-tab-${profileTab}`} tabIndex={0}><ProfileFavorites favorites={favorites} animeBySlug={animeBySlug} mangaBySlug={mangaBySlug} /></section>}

      {profileTab === 'reviews' && <section className="mprofile__panel profile-tab-panel" id="profile-panel-active" role="tabpanel" aria-labelledby={`profile-tab-${profileTab}`} tabIndex={0}><ProfileReviews reviews={reviews} animeBySlug={animeBySlug} mangaBySlug={mangaBySlug} /></section>}

      {profileTab === 'about' && <section className="mprofile__panel mprofile__about profile-tab-panel" id="profile-panel-active" role="tabpanel" aria-labelledby={`profile-tab-${profileTab}`} tabIndex={0}>
        {profile.bio && <p className="mprofile__bio" dir="auto">{profile.bio}</p>}
        {profile.about && <AboutRich text={profile.about} />}
        {!profile.bio && !profile.about && <p className="mprofile__bio mprofile__empty-bio">{t('dbNoBio')}</p>}
        <p className="mprofile__joined"><time dateTime={profile.joinedAt}>{t('dashJoined', { date: joined })}</time></p>
      </section>}
    </div>
  );
}
