import { Link } from 'react-router-dom';
import { Star } from 'lucide-react';
import { mediaHref } from '@/catalog';
import { displayTitle } from '@/home-data';
import { useSiteLang } from '@/i18n';
import { coverUrl, hideBrokenCover } from '@/lib/cover';
import { formatNumber, formatScore } from '@/lib/digits.js';

export default function PosterCard({ item, mediaType = 'anime' }) {
  const { lang } = useSiteLang();
  const title = displayTitle(item, lang);
  const href = mediaHref(item, mediaType);
  const showScore = item.sampleScore != null && item.sampleScore !== 0;
  return (
    <article className="mobile-poster-card">
      <Link className="mobile-poster-card__link" to={href}>
        <img
          className="mobile-poster-card__image"
          src={coverUrl(item.image, 360)}
          alt={title}
          loading="lazy"
          decoding="async"
          width="124"
          height="178"
          onError={hideBrokenCover}
        />
        {showScore && (
          <span className="mobile-poster-card__badge">
            <Star width={11} height={11} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" style={{ color: '#fff' }} aria-hidden="true" />
            <span dir="ltr">{formatScore(item.sampleScore, lang)}</span>
          </span>
        )}
      </Link>
      <div className="mobile-poster-card__body">
        <Link className="mobile-poster-card__title" to={href}>
          {title}
        </Link>
        <div className="mobile-poster-card__meta" aria-hidden="true">
          {item.category}
          <span aria-hidden="true">·</span>
          <span dir="ltr">{formatNumber(item.year, lang, { useGrouping: false })}</span>
        </div>
      </div>
    </article>
  );
}

