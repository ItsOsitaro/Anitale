import { useSiteLang } from '@/i18n';
import { formatNumber } from '@/lib/digits.js';

const SECTIONS = [
  ['overview', 'profileOverview'],
  ['list', 'dbTabList'],
  ['activity', 'dbTabActivity'],
  ['favorites', 'favoritesLabel'],
  ['reviews', 'reviewsTitle'],
  ['about', 'dbTabAbout'],
];

export default function ProfileTabs({ active, onChange, counts = {}, mobile = false }) {
  const { t, lang } = useSiteLang();
  const className = mobile ? 'mobile-tabs mprofile__tabs' : 'profile-section-tabs';
  const handleKeyDown = (event) => {
    const tabs = [...event.currentTarget.parentElement.querySelectorAll('[role="tab"]')];
    const index = tabs.indexOf(event.currentTarget);
    const rtl = document.documentElement.dir === 'rtl';
    const previousKey = rtl ? 'ArrowRight' : 'ArrowLeft';
    const nextKey = rtl ? 'ArrowLeft' : 'ArrowRight';
    const targetIndex = event.key === previousKey ? (index - 1 + tabs.length) % tabs.length
      : event.key === nextKey ? (index + 1) % tabs.length
        : event.key === 'Home' ? 0
          : event.key === 'End' ? tabs.length - 1 : -1;
    if (targetIndex < 0) return;
    event.preventDefault();
    tabs[targetIndex].focus();
    tabs[targetIndex].click();
  };

  return (
    <div className={className} role="tablist" aria-label={t('profileSections')}>
      {SECTIONS.map(([id, key]) => (
        <button
          key={id}
          id={`profile-tab-${id}`}
          type="button"
          role="tab"
          aria-selected={active === id}
          aria-controls="profile-panel-active"
          tabIndex={active === id ? 0 : -1}
          className={`${mobile ? 'mobile-tabs__tab' : ''}${active === id ? ' is-active' : ''}`}
          onClick={() => onChange(id)}
          onKeyDown={handleKeyDown}
        >
          {t(key)}
          {id === 'list' && Number(counts.list) > 0 && <span className="profile-tab-count">{formatNumber(counts.list, lang)}</span>}
        </button>
      ))}
    </div>
  );
}
