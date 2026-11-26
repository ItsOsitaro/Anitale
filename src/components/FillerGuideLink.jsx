import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSiteLang } from '@/i18n.js';
import { mediaHref } from '@/catalog.js';

// Renders a subtle link to `/fillers/:malId/:seoTitle` (or `/fillers/:slug` if no MAL id).
export default function FillerGuideLink({ slug, mediaType, className = 'detail-filler-link' }) {
  const { t } = useSiteLang();
  const [show, setShow] = useState(null);

  useEffect(() => {
    if (mediaType !== 'anime' || !slug) { setShow(null); return undefined; }
    let cancelled = false;
    fetch(`/api/fillers/${encodeURIComponent(slug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data?.ok && data?.show) setShow(data.show);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [slug, mediaType]);

  if (!show) return null;
  return (
    <Link to={mediaHref(show, 'fillers')} className={className}>
      <span>{t('fillersGuideBtn')}</span>
      <small>{t('fillersPctBadge', { pct: show.fillerPercent })}</small>
    </Link>
  );
}
