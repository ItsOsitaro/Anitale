import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from './api.js';
import { useAdmin } from './context.js';
import { adminCover, errText } from './util.js';
import { coverUrl } from '@/lib/cover';
import { mediaHref } from '@/catalog.js';

const KINDS = ['canon', 'filler', 'mixed', 'recap'];

export default function FillersPage() {
  const { t, notify, confirm, can } = useAdmin();
  const editable = can('catalog', 'edit');

  const [shows, setShows] = useState([]);
  const [showsTotal, setShowsTotal] = useState(0);
  const [showsPage, setShowsPage] = useState(1);
  const [showsHasMore, setShowsHasMore] = useState(false);
  const [listQ, setListQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  // Catalog search to add/fetch a new anime
  const [catQ, setCatQ] = useState('');
  const [catResults, setCatResults] = useState([]);
  const [searchingCat, setSearchingCat] = useState(false);
  const [fetchingSlug, setFetchingSlug] = useState('');
  const [manualCount, setManualCount] = useState({});

  // Selected show editor
  const [activeSlug, setActiveSlug] = useState('');
  const [activeShow, setActiveShow] = useState(null);
  const [loadingShow, setLoadingShow] = useState(false);
  const [epFilter, setEpFilter] = useState('all');
  const [dirtyKinds, setDirtyKinds] = useState({});
  const [notesFa, setNotesFa] = useState('');
  const [notesEn, setNotesEn] = useState('');
  const [saving, setSaving] = useState(false);

  // Quick range tool
  const [rangeKind, setRangeKind] = useState('filler');
  const [rangeText, setRangeText] = useState('');
  const [applyingRange, setApplyingRange] = useState(false);

  // Background bulk fetch all
  const [bulk, setBulk] = useState(null);
  const [bulkSkipExisting, setBulkSkipExisting] = useState(true);
  const [bulkMinEps, setBulkMinEps] = useState('2');
  const [bulkBusy, setBulkBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const poll = async () => {
      try {
        const s = await api.fillersBulkStatus();
        if (!cancelled) setBulk(s);
      } catch { /* ignore */ }
    };
    poll();
    const id = setInterval(() => {
      if (bulk?.running) poll();
    }, 2000);
    return () => { cancelled = true; clearInterval(id); };
  }, [bulk?.running]);

  const handleBulkStart = async () => {
    setBulkBusy(true);
    try {
      const s = await api.fillersBulkAction('start', { skipExisting: bulkSkipExisting, minEpisodes: Number(bulkMinEps) || 0 });
      setBulk(s);
    } catch (e) {
      notify(errText(e, t), 'error');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkStop = async () => {
    setBulkBusy(true);
    try {
      const s = await api.fillersBulkAction('stop');
      setBulk(s);
    } catch (e) {
      notify(errText(e, t), 'error');
    } finally {
      setBulkBusy(false);
    }
  };

  const loadShows = useCallback(async (q = listQ, page = 1, append = false) => {
    if (append) setLoadingMore(true);
    else setLoading(true);
    try {
      const res = await api.fillersList(q, page);
      setShows((prev) => (append ? [...prev, ...(res.items || [])] : (res.items || [])));
      setShowsTotal(res.total ?? (res.items || []).length);
      setShowsPage(page);
      setShowsHasMore(Boolean(res.hasMore));
    } catch (e) {
      notify(errText(e, t), 'error');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [listQ, notify, t]);

  useEffect(() => {
    const timer = setTimeout(() => loadShows(listQ, 1, false), 200);
    return () => clearTimeout(timer);
  }, [listQ, loadShows]);

  const openShow = useCallback(async (slug) => {
    setActiveSlug(slug);
    setLoadingShow(true);
    setDirtyKinds({});
    try {
      const res = await api.fillersGet(slug);
      setActiveShow(res.show);
      setNotesFa(res.show.notesFa || '');
      setNotesEn(res.show.notesEn || '');
    } catch (e) {
      notify(errText(e, t), 'error');
      setActiveSlug('');
    } finally {
      setLoadingShow(false);
    }
  }, [notify, t]);

  // Live catalog search
  useEffect(() => {
    const q = catQ.trim();
    if (q.length < 2) { setCatResults([]); return; }
    let cancelled = false;
    setSearchingCat(true);
    const timer = setTimeout(async () => {
      try {
        const res = await api.list(q, 1, 'updated', '');
        if (!cancelled) setCatResults((res.items || []).slice(0, 8));
      } catch {
        if (!cancelled) setCatResults([]);
      } finally {
        if (!cancelled) setSearchingCat(false);
      }
    }, 250);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [catQ]);

  const handleFetch = async (slug, overwrite = false) => {
    setFetchingSlug(slug);
    try {
      const res = await api.fillersFetch(slug, overwrite);
      notify(t('flFetchDone', { n: res.show.totalEpisodes }), 'ok');
      setCatQ('');
      setCatResults([]);
      await loadShows(listQ);
      setActiveSlug(slug);
      setActiveShow(res.show);
      setNotesFa(res.show.notesFa || '');
      setNotesEn(res.show.notesEn || '');
      setDirtyKinds({});
    } catch (e) {
      notify(errText(e, t), 'error');
    } finally {
      setFetchingSlug('');
    }
  };

  const handleInitManual = async (slug) => {
    const count = Number(manualCount[slug]);
    if (!Number.isInteger(count) || count < 1 || count > 5000) {
      notify(t('flErrCount'), 'error');
      return;
    }
    setFetchingSlug(slug);
    try {
      const res = await api.fillersInit(slug, count);
      notify(t('flInitDone', { n: count }), 'ok');
      setCatQ('');
      setCatResults([]);
      await loadShows(listQ);
      setActiveSlug(slug);
      setActiveShow(res.show);
      setNotesFa(res.show.notesFa || '');
      setNotesEn(res.show.notesEn || '');
      setDirtyKinds({});
    } catch (e) {
      notify(errText(e, t), 'error');
    } finally {
      setFetchingSlug('');
    }
  };

  const handleApplyRanges = async (e) => {
    e.preventDefault();
    if (!activeShow || !rangeText.trim()) return;
    setApplyingRange(true);
    try {
      const res = await api.fillersApplyRanges(activeShow.slug, rangeKind, rangeText.trim());
      setActiveShow(res.show);
      setRangeText('');
      setDirtyKinds({});
      notify(t('flRangesDone', { n: res.applied }), 'ok');
      loadShows(listQ);
    } catch (e2) {
      notify(errText(e2, t), 'error');
    } finally {
      setApplyingRange(false);
    }
  };

  const handleSaveChanges = async () => {
    if (!activeShow) return;
    setSaving(true);
    try {
      const episodes = Object.entries(dirtyKinds).map(([num, kind]) => ({ number: Number(num), kind }));
      const res = await api.fillersUpdate(activeShow.slug, { notesFa, notesEn, episodes });
      setActiveShow(res.show);
      setDirtyKinds({});
      notify(t('saved'), 'ok');
      loadShows(listQ);
    } catch (e) {
      notify(errText(e, t), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (slug, title) => {
    const ok = await confirm({
      title: t('delete'),
      message: t('flDeleteConfirm', { title }),
      danger: true,
    });
    if (!ok) return;
    try {
      await api.fillersRemove(slug);
      notify(t('deleted'), 'ok');
      if (activeSlug === slug) { setActiveSlug(''); setActiveShow(null); }
      loadShows(listQ);
    } catch (e) {
      notify(errText(e, t), 'error');
    }
  };

  const visibleEpisodes = useMemo(() => {
    if (!activeShow?.episodes) return [];
    if (epFilter === 'all') return activeShow.episodes;
    return activeShow.episodes.filter((ep) => (dirtyKinds[ep.number] || ep.kind) === epFilter);
  }, [activeShow, epFilter, dirtyKinds]);

  const dirtyCount = Object.keys(dirtyKinds).length
    + ((activeShow && (notesFa !== (activeShow.notesFa || '') || notesEn !== (activeShow.notesEn || ''))) ? 1 : 0);

  return (
    <div className="adm-page fl-admin">
      <div className="adm-head">
        <div>
          <h1 className="adm-h1">{t('fillersNav')}</h1>
          <p className="adm-muted">{t('flSub')}</p>
        </div>
      </div>

      {!editable && <p className="af-readonly">{t('afReadOnly')}</p>}

      {editable && (
        <section className="adm-card fl-bulk-card">
          <div className="fl-bulk-head">
            <div>
              <h2>{t('flBulkTitle')}</h2>
              <p className="adm-muted">{t('flBulkSub')}</p>
            </div>
            <div className="adm-actions">
              {bulk?.running ? (
                <button type="button" className="adm-btn adm-danger" disabled={bulkBusy || bulk.stopRequested} onClick={handleBulkStop}>
                  {bulk.stopRequested ? t('flBulkStopping') : t('flBulkStop')}
                </button>
              ) : (
                <button type="button" className="adm-btn adm-primary" disabled={bulkBusy} onClick={handleBulkStart}>
                  {t('flBulkStart')}
                </button>
              )}
            </div>
          </div>

          <div className="fl-bulk-opts">
            <label className="fl-bulk-check">
              <input type="checkbox" checked={bulkSkipExisting} disabled={bulk?.running} onChange={(e) => setBulkSkipExisting(e.target.checked)} />
              <span>{t('flBulkSkipExisting')}</span>
            </label>
            <label className="fl-bulk-min">
              <span>{t('flBulkMinEps')}</span>
              <select value={bulkMinEps} disabled={bulk?.running} onChange={(e) => setBulkMinEps(e.target.value)}>
                <option value="0">{t('flBulkMinAll')}</option>
                <option value="2">{t('flBulkMinSeries')}</option>
                <option value="12">{t('flBulkMin12')}</option>
              </select>
            </label>
          </div>

          {bulk && (bulk.running || bulk.total > 0) && (
            <div className="fl-bulk-progress">
              <div className="imp-meter">
                <div
                  className="imp-meter-bar"
                  style={{ '--done': `${bulk.total > 0 ? Math.min(100, Math.round((bulk.processed / bulk.total) * 100)) : 0}%` }}
                />
                <span>{bulk.processed} / {bulk.total}</span>
              </div>
              <p className="adm-muted">
                {t('flBulkStats', { added: bulk.added, skipped: bulk.skipped, failed: bulk.failed })}
                {bulk.running && bulk.currentTitle ? ` · ${bulk.currentTitle}` : ''}
              </p>
              {bulk.lastError && <p className="adm-field-err">{bulk.lastError}</p>}
            </div>
          )}
        </section>
      )}

      {editable && (
        <section className="adm-card fl-fetch-card">
          <h2>{t('flAddTitle')}</h2>
          <p className="adm-muted">{t('flAddHint')}</p>
          <div className="adm-inline">
            <input
              type="search"
              className="adm-search"
              placeholder={t('flSearchCat')}
              value={catQ}
              onChange={(e) => setCatQ(e.target.value)}
            />
          </div>
          {searchingCat && <p className="adm-muted">{t('loading')}</p>}
          {catResults.length > 0 && (
            <ul className="fl-cat-results">
              {catResults.map((item) => (
                <li key={item.slug}>
                  {(item.image || item.cover) && (
                    <img
                      src={adminCover(coverUrl(item.image || (item.cover.startsWith('/') ? item.cover : `/covers/${item.cover}`), 120), item.updatedAt)}
                      alt=""
                      className="adm-thumb"
                    />
                  )}
                  <div className="fl-cat-meta">
                    <strong>{item.title}</strong>
                    <small className="adm-muted">
                      {item.slug}{item.malId ? ` · MAL #${item.malId}` : ` · ${t('noMal')}`}
                    </small>
                  </div>
                  <div className="adm-actions">
                    <button
                      type="button"
                      className="adm-btn adm-primary"
                      disabled={fetchingSlug === item.slug || !item.malId}
                      onClick={() => handleFetch(item.slug, false)}
                    >
                      {fetchingSlug === item.slug ? t('flFetching') : t('flFetchBtn')}
                    </button>
                    <div className="fl-manual-init">
                      <input
                        type="number"
                        min={1}
                        max={5000}
                        placeholder={t('flEpCountPh')}
                        value={manualCount[item.slug] || ''}
                        onChange={(e) => setManualCount((prev) => ({ ...prev, [item.slug]: e.target.value }))}
                      />
                      <button
                        type="button"
                        className="adm-btn"
                        disabled={fetchingSlug === item.slug}
                        onClick={() => handleInitManual(item.slug)}
                      >
                        {t('flInitBtn')}
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <div className="fl-layout">
        <section className="adm-card fl-list-card">
          <div className="adm-toolbar">
            <input
              type="search"
              className="adm-search"
              placeholder={t('flSearchList')}
              value={listQ}
              onChange={(e) => setListQ(e.target.value)}
            />
            <span className="adm-muted">{t('flCountShows', { n: showsTotal })}</span>
          </div>

          {loading ? (
            <p className="adm-muted">{t('loading')}</p>
          ) : shows.length === 0 ? (
            <p className="adm-empty">{t('flEmpty')}</p>
          ) : (
            <>
              <ul className="fl-show-list">
                {shows.map((s) => (
                  <li key={s.slug} className={activeSlug === s.slug ? 'is-active' : ''}>
                    <button type="button" className="fl-show-btn" onClick={() => openShow(s.slug)}>
                      {s.cover && <img src={adminCover(coverUrl(s.cover, 120), s.coverVersion)} alt="" className="adm-thumb" />}
                      <span className="fl-show-info">
                        <strong>{s.title}</strong>
                        <small className="adm-muted">
                          {t('flShowStats', { total: s.totalEpisodes, filler: s.fillerCount, pct: s.fillerPercent })}
                        </small>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              {showsHasMore && (
                <button
                  type="button"
                  className="adm-btn"
                  style={{ width: '100%', marginBlockStart: '10px' }}
                  disabled={loadingMore}
                  onClick={() => loadShows(listQ, showsPage + 1, true)}
                >
                  {loadingMore ? t('loading') : t('cmMore')}
                </button>
              )}
            </>
          )}
        </section>

        <section className="adm-card fl-editor-card">
          {loadingShow ? (
            <p className="adm-muted">{t('loading')}</p>
          ) : !activeShow ? (
            <p className="adm-empty">{t('flPickHint')}</p>
          ) : (
            <div className="fl-editor">
              <div className="fl-editor-head">
                <div>
                  <h2>{activeShow.title}</h2>
                  <p className="adm-muted">
                    {activeShow.slug} · {t('flShowStats', { total: activeShow.totalEpisodes, filler: activeShow.fillerCount, pct: activeShow.fillerPercent })}
                  </p>
                </div>
                <div className="adm-actions">
                  <Link className="adm-btn" to={mediaHref(activeShow, 'fillers')} target="_blank" rel="noreferrer">
                    {t('afViewSite')}
                  </Link>
                  {editable && activeShow.malId && (
                    <button
                      type="button"
                      className="adm-btn"
                      disabled={fetchingSlug === activeShow.slug}
                      onClick={() => handleFetch(activeShow.slug, false)}
                    >
                      {fetchingSlug === activeShow.slug ? t('flFetching') : t('flRefreshBtn')}
                    </button>
                  )}
                  {editable && (
                    <button type="button" className="adm-btn adm-danger" onClick={() => handleDelete(activeShow.slug, activeShow.title)}>
                      {t('delete')}
                    </button>
                  )}
                </div>
              </div>

              {editable && (
                <form className="fl-range-form" onSubmit={handleApplyRanges}>
                  <label className="adm-field">
                    <span>{t('flRangeLabel')}</span>
                    <div className="adm-inline">
                      <select value={rangeKind} onChange={(e) => setRangeKind(e.target.value)}>
                        {KINDS.map((k) => <option key={k} value={k}>{t(`flKind_${k}`)}</option>)}
                      </select>
                      <input
                        type="text"
                        dir="ltr"
                        placeholder="26-52, 91, 95-102"
                        value={rangeText}
                        onChange={(e) => setRangeText(e.target.value)}
                      />
                      <button type="submit" className="adm-btn adm-primary" disabled={applyingRange || !rangeText.trim()}>
                        {t('flApplyRanges')}
                      </button>
                    </div>
                  </label>
                </form>
              )}

              <div className="fl-notes-grid">
                <label className="adm-field">
                  <span>{t('flNotesFa')}</span>
                  <textarea rows={2} value={notesFa} disabled={!editable} onChange={(e) => setNotesFa(e.target.value)} />
                </label>
                <label className="adm-field">
                  <span>{t('flNotesEn')}</span>
                  <textarea rows={2} dir="ltr" value={notesEn} disabled={!editable} onChange={(e) => setNotesEn(e.target.value)} />
                </label>
              </div>

              <div className="adm-toolbar">
                <div className="adm-filters">
                  {['all', ...KINDS].map((k) => (
                    <button
                      key={k}
                      type="button"
                      className={`adm-fchip ${epFilter === k ? 'is-active' : ''}`}
                      onClick={() => setEpFilter(k)}
                    >
                      {k === 'all' ? t('cmAll') : t(`flKind_${k}`)}
                    </button>
                  ))}
                </div>
                {editable && (
                  <button
                    type="button"
                    className="adm-btn adm-primary"
                    disabled={saving || dirtyCount === 0}
                    onClick={handleSaveChanges}
                  >
                    {saving ? t('saving') : t('save')}
                  </button>
                )}
              </div>

              <div className="fl-ep-table-wrap">
                <table className="adm-table fl-ep-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>{t('flEpTitle')}</th>
                      <th>{t('flEpAired')}</th>
                      <th>{t('flEpKind')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleEpisodes.map((ep) => {
                      const currentKind = dirtyKinds[ep.number] || ep.kind;
                      return (
                        <tr key={ep.number} className={dirtyKinds[ep.number] ? 'is-selected' : ''}>
                          <td>{ep.number}</td>
                          <td dir="auto">{ep.titleFa || ep.title || '—'}</td>
                          <td dir="ltr">{ep.aired || '—'}</td>
                          <td>
                            <select
                              disabled={!editable}
                              value={currentKind}
                              onChange={(e) => {
                                const val = e.target.value;
                                setDirtyKinds((prev) => {
                                  const next = { ...prev };
                                  if (val === ep.kind) delete next[ep.number];
                                  else next[ep.number] = val;
                                  return next;
                                });
                              }}
                            >
                              {KINDS.map((k) => <option key={k} value={k}>{t(`flKind_${k}`)}</option>)}
                            </select>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
