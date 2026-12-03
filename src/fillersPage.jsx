import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useSiteLang } from './i18n.js';
import { mediaHref, seoTitle } from './catalog.js';
import { coverUrl } from '@/lib/cover';
import { formatNumber } from '@/lib/digits';

const KINDS = ['canon', 'filler', 'mixed', 'recap'];

function fillerCover(item, width) {
  const url = coverUrl(item?.cover, width);
  if (!url || !item?.coverVersion) return url;
  return `${url}${url.includes('?') ? '&' : '?'}v=${encodeURIComponent(item.coverVersion)}`;
}

function PageBreadcrumb({ trail }) {
  return (
    <nav className="filler-crumb" aria-label="Breadcrumb">
      {trail.map((step, i) => (
        <React.Fragment key={step.label}>
          {i > 0 && <span aria-hidden="true">/</span>}
          {step.to ? <Link to={step.to}>{step.label}</Link> : <span>{step.label}</span>}
        </React.Fragment>
      ))}
    </nav>
  );
}

function formatRangeList(ranges, lang, t) {
  if (!ranges?.length) return '—';
  return ranges
    .map((r) => (r.start === r.end
      ? formatNumber(r.start, lang, { useGrouping: false })
      : t('fillersRangeSpan', {
          from: formatNumber(r.start, lang, { useGrouping: false }),
          to: formatNumber(r.end, lang, { useGrouping: false }),
        })))
    .join(lang === 'fa' ? '، ' : ', ');
}

function StackedBar({ show }) {
  const total = show.totalEpisodes || 0;
  if (!total) return null;
  const pct = (n) => `${((n / total) * 100).toFixed(2)}%`;
  return (
    <div className="fl-bar" aria-hidden="true">
      {show.canonCount > 0 && <span className="is-canon" style={{ width: pct(show.canonCount) }} />}
      {show.mixedCount > 0 && <span className="is-mixed" style={{ width: pct(show.mixedCount) }} />}
      {show.recapCount > 0 && <span className="is-recap" style={{ width: pct(show.recapCount) }} />}
      {show.fillerCount > 0 && <span className="is-filler" style={{ width: pct(show.fillerCount) }} />}
    </div>
  );
}

function FillersIndex() {
  const { lang, t } = useSiteLang();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('with_filler');
  const [sort, setSort] = useState('episodes_desc');
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);
  const sentinelRef = useRef(null);

  useEffect(() => {
    document.title = `${t('fillersTitle')} ${t('pageTitles').suffix}`;
  }, [t]);

  const effectiveFilter = q.trim() && filter === 'with_filler' ? 'all' : filter;

  const fetchPage = useCallback(async (nextPage, append) => {
    if (append) setLoadingMore(true);
    else setLoading(true);
    setError(false);
    try {
      const params = new URLSearchParams({
        sort,
        filter: effectiveFilter,
        page: String(nextPage),
        limit: '24',
      });
      if (q.trim()) params.set('q', q.trim());
      const res = await fetch(`/api/fillers?${params.toString()}`);
      if (!res.ok) throw new Error('HTTP');
      const data = await res.json();
      setItems((prev) => (append ? [...prev, ...(data?.items || [])] : (data?.items || [])));
      setTotal(data?.total ?? 0);
      setPage(nextPage);
      setHasMore(Boolean(data?.hasMore));
    } catch {
      if (!append) setError(true);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [q, sort, effectiveFilter]);

  useEffect(() => {
    const timer = setTimeout(() => fetchPage(1, false), 180);
    return () => clearTimeout(timer);
  }, [fetchPage]);

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !hasMore || loading || loadingMore) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) fetchPage(page + 1, true);
      },
      { rootMargin: '320px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, loading, loadingMore, page, fetchPage]);

  return (
    <main className="page-shell fillers-page">
      <PageBreadcrumb trail={[{ to: '/', label: t('breadcrumbHome') }, { label: t('fillersNav') }]} />

      <header className="section-head fillers-head">
        <div>
          <span className="eyebrow">{t('fillersEyebrow')}</span>
          <h1>{t('fillersTitle')}</h1>
          <p className="lead">{t('fillersLead')}</p>
        </div>
      </header>

      <div className="fillers-toolbar">
        <div className="fillers-search-box">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('fillersSearchPh')}
            aria-label={t('fillersSearchPh')}
          />
          {q && (
            <button type="button" className="fillers-clear" onClick={() => setQ('')} aria-label={t('searchClear')}>
              ×
            </button>
          )}
        </div>
        <label className="fillers-sort">
          <span>{t('fillersSortLabel')}</span>
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="episodes_desc">{t('fillersSort_episodes_desc')}</option>
            <option value="percent_desc">{t('fillersSort_percent_desc')}</option>
            <option value="percent_asc">{t('fillersSort_percent_asc')}</option>
            <option value="recent">{t('fillersSort_recent')}</option>
            <option value="title">{t('fillersSort_title')}</option>
          </select>
        </label>
      </div>

      <div className="fillers-filter-row">
        <div className="fillers-ep-tabs" role="tablist">
          {['with_filler', 'all', 'canon'].map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={effectiveFilter === key}
              className={`filler-ep-tab${effectiveFilter === key ? ' is-active' : ''}`}
              onClick={() => setFilter(key)}
            >
              {t(`fillersFilter_${key}`)}
            </button>
          ))}
        </div>
        {!loading && !error && (
          <span className="fillers-count">{t('fillersTotalCount', { n: formatNumber(total, lang) })}</span>
        )}
      </div>

      {loading ? (
        <p className="fillers-state">{t('loading')}</p>
      ) : error ? (
        <p className="fillers-state">{t('fillersLoadError')}</p>
      ) : items.length === 0 ? (
        <div className="fillers-state mobile-fillers-empty" role="status">
          <p>{q ? t('fillersNoMatch') : t('fillersEmpty')}</p>
          {q ? (
            <button type="button" className="btn-inline" onClick={() => setQ('')}>{t('fillersClearSearch')}</button>
          ) : effectiveFilter !== 'all' ? (
            <button type="button" className="btn-inline" onClick={() => setFilter('all')}>{t('fillersFilter_all')}</button>
          ) : (
            <Link className="btn-inline" to="/anime">{t('fillersBrowseAnime')}</Link>
          )}
        </div>
      ) : (
        <>
          <div className="fillers-grid">
            {items.map((item) => (
              <Link key={item.slug} to={mediaHref(item, 'fillers')} className="filler-card">
                <div className="filler-card__top">
                  {item.cover && (
                    <img
                      className="filler-card__cover"
                      src={fillerCover(item, 240)}
                      alt={item.title}
                      loading="lazy"
                    />
                  )}
                  <div className="filler-card__meta">
                    <strong dir="ltr">{item.title}</strong>
                    <div className="filler-card__badges">
                      <span className="filler-pct">{t('fillersPctBadge', { pct: formatNumber(item.fillerPercent, lang) })}</span>
                      <span>{t('fillersTotalEps', { n: formatNumber(item.totalEpisodes, lang) })}</span>
                    </div>
                  </div>
                </div>
                <StackedBar show={item} />
                <div className="filler-card__summary">
                  <span>
                    <b>{t('flKind_filler')}:</b>{' '}
                    {formatRangeList(item.ranges?.filler?.slice(0, 4), lang, t)}
                    {(item.ranges?.filler?.length || 0) > 4 ? ' …' : ''}
                  </span>
                </div>
              </Link>
            ))}
          </div>
          <div ref={sentinelRef} className="fillers-sentinel">
            {loadingMore && <span>{t('loading')}</span>}
          </div>
        </>
      )}
    </main>
  );
}

function FillerDetail({ idOrSlug, urlTitle = '' }) {
  const { lang, t } = useSiteLang();
  const [show, setShow] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNotFound(false);
    fetch(`/api/fillers/${encodeURIComponent(idOrSlug)}`)
      .then((r) => {
        if (r.status === 404) { setNotFound(true); return null; }
        return r.ok ? r.json() : Promise.reject(new Error('HTTP'));
      })
      .then((data) => {
        if (!cancelled && data?.show) {
          const s = data.show;
          const valid = s.malId
            ? String(s.malId) === idOrSlug && urlTitle === seoTitle(s.title)
            : s.slug === idOrSlug && !urlTitle;
          if (!valid) {
            setShow(null);
            setNotFound(true);
            return;
          }
          setShow(s);
          document.title = `${t('fillersDetailDocTitle', { title: s.title })} ${t('pageTitles').suffix}`;
        }
      })
      .catch(() => {
        if (!cancelled) setNotFound(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [idOrSlug, urlTitle, lang, t]);

  const filteredEpisodes = useMemo(() => {
    if (!show?.episodes) return [];
    if (filter === 'all') return show.episodes;
    return show.episodes.filter((ep) => ep.kind === filter);
  }, [show, filter]);

  if (loading) {
    return <main className="page-shell fillers-page"><p className="fillers-state">{t('loading')}</p></main>;
  }
  if (notFound || !show) {
    return (
      <main className="page-shell fillers-page">
        <PageBreadcrumb trail={[{ to: '/', label: t('breadcrumbHome') }, { to: '/fillers', label: t('fillersNav') }, { label: t('fillersNotFound') }]} />
        <p className="fillers-state">{t('fillersNotFound')}</p>
        <p className="fillers-state"><Link className="btn-inline" to="/fillers">{t('fillersBackAll')}</Link></p>
      </main>
    );
  }

  const displayName = show.title;
  const note = lang === 'fa' ? (show.notesFa || show.notesEn) : (show.notesEn || show.notesFa);

  return (
    <main className="page-shell fillers-page">
      <PageBreadcrumb trail={[
        { to: '/', label: t('breadcrumbHome') },
        { to: '/fillers', label: t('fillersNav') },
        { label: displayName },
      ]} />

      <section className="filler-hero">
        {show.cover && (
          <img className="filler-hero__cover" src={fillerCover(show, 360)} alt={displayName} />
        )}
        <div className="filler-hero__body">
          <h1 dir="ltr">{displayName}</h1>

          <div className="filler-stats">
            <div><strong>{formatNumber(show.fillerPercent, lang)}٪</strong><span>{t('fillersPctLabel')}</span></div>
            <div><strong>{formatNumber(show.totalEpisodes, lang)}</strong><span>{t('fillersTotalLabel')}</span></div>
            <div className="is-canon"><strong>{formatNumber(show.canonCount, lang)}</strong><span>{t('flKind_canon')}</span></div>
            <div className="is-filler"><strong>{formatNumber(show.fillerCount, lang)}</strong><span>{t('flKind_filler')}</span></div>
            {show.mixedCount > 0 && (
              <div className="is-mixed"><strong>{formatNumber(show.mixedCount, lang)}</strong><span>{t('flKind_mixed')}</span></div>
            )}
            {show.recapCount > 0 && (
              <div className="is-recap"><strong>{formatNumber(show.recapCount, lang)}</strong><span>{t('flKind_recap')}</span></div>
            )}
          </div>

          <StackedBar show={show} />

          {note && <p className="filler-note">{note}</p>}

          <div className="filler-hero__links">
            <Link className="btn-primary-link" to={mediaHref(show, 'anime')}>{t('fillersOpenAnime')}</Link>
            <Link className="btn-outline-link" to="/fillers">{t('fillersBackAll')}</Link>
          </div>
        </div>
      </section>

      <section className="filler-ranges-grid" aria-label={t('fillersRangesHead')}>
        {KINDS.map((kind) => {
          const list = show.ranges?.[kind] || [];
          if (list.length === 0 && kind !== 'filler' && kind !== 'canon') return null;
          return (
            <div key={kind} className={`filler-range-box is-${kind}`}>
              <h2>{t(`flKind_${kind}`)}</h2>
              <p>{formatRangeList(list, lang, t)}</p>
            </div>
          );
        })}
      </section>

      <section className="filler-episodes-section">
        <div className="filler-ep-bar">
          <h2>{t('fillersEpListHead')}</h2>
          <div className="filler-ep-tabs" role="tablist">
            {['all', ...KINDS].map((k) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={filter === k}
                className={`filler-ep-tab${filter === k ? ' is-active' : ''}`}
                onClick={() => setFilter(k)}
              >
                {k === 'all' ? t('fillersFilterAll') : t(`flKind_${k}`)}
              </button>
            ))}
          </div>
        </div>

        <ul className="filler-ep-list">
          {filteredEpisodes.map((ep) => (
            <li key={ep.number} className={`filler-ep-row is-${ep.kind}`}>
              <span className="filler-ep-num">{formatNumber(ep.number, lang, { useGrouping: false })}</span>
              <div className="filler-ep-main">
                <strong dir="auto">{(lang === 'fa' && ep.titleFa) ? ep.titleFa : (ep.title || t('fillersEpFallback', { n: formatNumber(ep.number, lang, { useGrouping: false }) }))}</strong>
                {ep.aired && <small dir="ltr">{ep.aired}</small>}
              </div>
              <span className={`filler-kind-pill is-${ep.kind}`}>{t(`flKind_${ep.kind}`)}</span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

export default function FillersPage() {
  const { idOrSlug, title } = useParams();
  return idOrSlug ? <FillerDetail idOrSlug={idOrSlug} urlTitle={title || ''} /> : <FillersIndex />;
}
