import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PencilLine, Star } from 'lucide-react';
import { mediaHref } from '@/catalog';
import { displayTitle } from '@/home-data';
import { useSiteLang } from '@/i18n';
import EntrySheet from './EntrySheet';
import { entryTotal, progressPercent } from './entry-utils';
import { cn } from 'cn';
import { coverUrl, hideBrokenCover } from '@/lib/cover';
import { formatNumber } from '@/lib/digits.js';

const STATUS_ORDER = ['watching', 'completed', 'on_hold', 'dropped', 'planned'];

function ProgressBar({ entry, total, t, lang }) {
  const current = formatNumber(entry.progress ?? 0, lang, { useGrouping: false });
  const text = total ? `${current} / ${formatNumber(total, lang, { useGrouping: false })}` : current;
  if (!total) {
    return <span className="dash-progress__plain"><span>{t('progressLabel')}</span><span dir="ltr">{text}</span></span>;
  }
  return (
    <div className="dash-progress" dir="ltr">
      <div className="dash-progress__bar" role="progressbar" aria-label={t('progressLabel')} aria-valuemin="0" aria-valuemax={total} aria-valuenow={entry.progress ?? 0} style={{ '--p': `${progressPercent(entry.progress, total)}%` }} />
      <span className="dash-progress__text">{text}</span>
    </div>
  );
}

export default function MobileListPage({ me, entries, animeBySlug, mangaBySlug, user }) {
  const { t, lang } = useSiteLang();
  const [tab, setTab] = useState('anime');
  const [filter, setFilter] = useState('all');
  const [tagFilter, setTagFilter] = useState('');
  const [planSort, setPlanSort] = useState('recent');
  const [selected, setSelected] = useState(null);
  const bySlug = (mediaType) => (mediaType === 'manga' ? mangaBySlug : animeBySlug);
  const tabEntries = entries[tab];
  const counts = tabEntries.reduce((acc, entry) => {
    const status = entry.status || 'watching';
    acc[status] = (acc[status] || 0) + 1;
    return acc;
  }, { all: tabEntries.length });
  const filters = ['all', ...STATUS_ORDER];
  const byStatus = filter === 'all' ? tabEntries : tabEntries.filter((entry) => (entry.status || 'watching') === filter);
  const tagCounts = tabEntries.reduce((acc, entry) => { for (const tag of entry.tags || []) acc[tag] = (acc[tag] || 0) + 1; return acc; }, {});
  const tagList = Object.keys(tagCounts).sort((a, b) => tagCounts[b] - tagCounts[a] || a.localeCompare(b));
  const activeTag = tagFilter && tagCounts[tagFilter] ? tagFilter : '';
  const byTag = activeTag ? byStatus.filter((entry) => (entry.tags || []).includes(activeTag)) : byStatus;
  const priorityRank = { high: 0, medium: 1, low: 2 };
  const list = filter === 'planned' && planSort === 'priority'
    ? [...byTag].sort((a, b) => (priorityRank[a.priority] ?? 3) - (priorityRank[b.priority] ?? 3))
    : byTag;
  const statusLabel = (status, mediaType) => (status === 'watching' && mediaType === 'manga' ? t('status_reading') : t(`status_${status}`));
  const selectedEntry = selected ? entries[selected.mediaType].find((entry) => entry.slug === selected.slug) : null;
  const selectedItem = selected ? bySlug(selected.mediaType).get(selected.slug) : null;

  return (
    <main className="mdash" style={{ '--bloom': me.bloom ?? 12 }}>
      <header className="mdash__list-head">
        <div>
          <h1>{t('dashUserLists')}</h1>
          <p>{t('dashGreeting', { name: me.username })}</p>
        </div>
        <Link to="/dashboard">{t('dashTitle')}</Link>
      </header>
      <div className="mdash__filters mdash__media" role="group" aria-label={t('dashUserLists')}>
        {['anime', 'manga'].map((mediaType) => (
          <button key={mediaType} type="button" aria-pressed={tab === mediaType} className={cn('mobile-chip', tab === mediaType && 'is-active')} onClick={() => { setTab(mediaType); setFilter('all'); setTagFilter(''); setPlanSort('recent'); }}>
            {t(mediaType === 'anime' ? 'dashAnimeTab' : 'dashMangaTab')}
            <span className="mdash__tabcount">{formatNumber(entries[mediaType].length, lang)}</span>
          </button>
        ))}
      </div>
      {tabEntries.length > 0 && (
        <div className="mdash__status-tabs" role="group" aria-label={t('dashFilterLabel')}>
          {filters.map((key) => (
            <button key={key} type="button" aria-pressed={filter === key} className={cn('mdash__status-tab', filter === key && 'is-active')} onClick={() => setFilter(key)}>
              <span>{key === 'all' ? t('dashFilterAll') : statusLabel(key, tab)}</span>
              <span className="mdash__status-count">{formatNumber(counts[key] || 0, lang)}</span>
            </button>
          ))}
        </div>
      )}
      {(tagList.length > 0 || filter === 'planned') && (
        <div className="mdash__filters mdash__tags" role="group" aria-label={t('dbTags')}>
          {tagList.map((tag) => (
            <button key={tag} type="button" aria-pressed={activeTag === tag} className={cn('mobile-chip', activeTag === tag && 'is-active')} onClick={() => setTagFilter(activeTag === tag ? '' : tag)}>
              <span dir="auto">{tag}</span><span className="mdash__chipcount">{formatNumber(tagCounts[tag], lang)}</span>
            </button>
          ))}
          {filter === 'planned' && <button type="button" aria-pressed={planSort === 'priority'} className={cn('mobile-chip', planSort === 'priority' && 'is-active')} onClick={() => setPlanSort(planSort === 'priority' ? 'recent' : 'priority')}>{t('dashSortLabel')}: {t('dashSortPriority')}</button>}
        </div>
      )}
      {list.length === 0 ? (
        <div className="mdash__none" role="status">
          <h2>{tabEntries.length === 0 ? t('dashEmpty') : t('dashFilterNoMatch')}</h2>
          <p>{tabEntries.length === 0 ? t('dashEmptyHint') : t('dashFilterEmptyHint')}</p>
          {tabEntries.length === 0 ? <Link className="mdash__cta" to={tab === 'manga' ? '/manga' : '/anime'}>{t('dbBrowse')}</Link> : <button type="button" className="mdash__cta" onClick={() => { setFilter('all'); setTagFilter(''); setPlanSort('recent'); }}>{t('dashClearFilters')}</button>}
        </div>
      ) : (
        <ul className="mdash__list">
          {list.map((entry) => {
            const item = bySlug(tab).get(entry.slug);
            const total = entryTotal(item, tab);
            return (
              <li key={entry.slug}>
                <article className="lib-row">
                  {item ? <Link to={mediaHref(item, tab)} className="lib-row__cover" aria-label={displayTitle(item, lang)}>{item.image ? <img src={coverUrl(item.image, 120)} alt={displayTitle(item, lang)} loading="lazy" decoding="async" onError={hideBrokenCover} /> : <span>{entry.slug.slice(0, 2)}</span>}</Link> : <span className="lib-row__cover" aria-hidden="true">{entry.slug.slice(0, 2)}</span>}
                  <span className="lib-row__copy">
                    {item ? <Link to={mediaHref(item, tab)} className="lib-row__title" dir="auto">{displayTitle(item, lang)}</Link> : <span className="lib-row__title" dir="auto">{entry.slug}</span>}
                    <span className="lib-row__meta" dir="auto"><span>{item?.format || statusLabel(entry.status || 'watching', tab)}</span>{item?.year && <><span aria-hidden="true">·</span><span dir="ltr">{formatNumber(item.year, lang, { useGrouping: false })}</span></>}</span>
                    {entry.progress != null && <ProgressBar entry={entry} total={total} t={t} lang={lang} />}
                    {entry.rating != null && <span className="lib-row__score" aria-label={t('ratingAria')}><Star width={14} height={14} fill="currentColor" aria-hidden="true" /><span dir="ltr">{formatNumber(entry.rating, lang)}</span></span>}
                  </span>
                  <button type="button" className="lib-row__edit" onClick={() => setSelected({ mediaType: tab, slug: entry.slug })} aria-label={`${t('dbEditEntry')}: ${item ? displayTitle(item, lang) : entry.slug}`}><PencilLine width={19} height={19} aria-hidden="true" /></button>
                </article>
              </li>
            );
          })}
        </ul>
      )}
      <EntrySheet open={Boolean(selectedEntry)} onClose={() => setSelected(null)} entry={selectedEntry} item={selectedItem} mediaType={selected?.mediaType} user={user} />
    </main>
  );
}
