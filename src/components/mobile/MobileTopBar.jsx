import { useEffect, useRef, useState } from 'react';
import { Bell, ChevronRight, LogIn, Menu, Moon, Search, Sun } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { useSiteLang } from '@/i18n';
import { useTheme } from '@/theme-context.jsx';
import { cn } from 'cn';

export default function MobileTopBar({
  title,
  user,
  onSearch,
  onLogin,
  onLogout,
  onBack,
  onMore,
  alerts,
  notifications,
  onAlerts,
  className,
}) {
  const { t, lang, setLang } = useSiteLang();
  const { isDark, toggle } = useTheme();
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef(null);
  const bellCount = (alerts?.unread || 0) + (notifications?.unread || 0);

  useEffect(() => {
    if (!accountOpen) return undefined;
    const onPointerDown = (event) => {
      if (!accountRef.current?.contains(event.target)) setAccountOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setAccountOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [accountOpen]);

  useEffect(() => {
    if (!user) setAccountOpen(false);
  }, [user]);

  return (
    <header className={cn('mobile-topbar', className)} aria-label="نوار بالای صفحه">
      {onBack ? (
        <button
          type="button"
          className="mobile-topbar__icon-btn mobile-topbar__back"
          onClick={onBack}
          aria-label="بازگشت"
        >
          <ChevronRight width={20} height={20} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
        </button>
      ) : (
        <NavLink to="/" end className="mobile-topbar__brand" aria-label={t('brandAria')}>
          <img className="mobile-topbar__logo logo-on-light" src="/logo-light.svg" alt="" aria-hidden="true" width={51} height={23} decoding="async" />
          <img className="mobile-topbar__logo logo-on-dark" src="/logo-dark.svg" alt="" aria-hidden="true" width={51} height={23} decoding="async" />
          <span className="mobile-topbar__title">{title ?? t('siteName')}</span>
        </NavLink>
      )}

      <div className="mobile-topbar__spacer" />

      <button
        type="button"
        className="mobile-topbar__search mobile-topbar__theme"
        onClick={toggle}
        aria-label={isDark ? t('themeOn') : t('themeOff')}
        aria-pressed={isDark}
      >
        {isDark
          ? <Sun width={20} height={20} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
          : <Moon width={20} height={20} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />}
      </button>

      <button
        type="button"
        className="mobile-topbar__search"
        onClick={onSearch}
        aria-label={t('searchAria')}
      >
        <Search width={20} height={20} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
      </button>

      {user ? (
        <button
          type="button"
          className="mobile-topbar__search mobile-topbar__bell"
          onClick={onAlerts}
          aria-label={bellCount ? t('notifAria', { n: bellCount }) : t('notifTitle')}
        >
          <Bell width={20} height={20} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
          {bellCount > 0 && <span className="mobile-topbar__badge" aria-hidden="true">{bellCount}</span>}
        </button>
      ) : null}

      {user ? (
        <div className="mobile-account" ref={accountRef}>
          <button
            type="button"
            className="mobile-topbar__avatar"
            onClick={() => setAccountOpen((open) => !open)}
            aria-label={t('accountMenu')}
            aria-expanded={accountOpen}
            aria-controls={accountOpen ? 'mobile-account-menu' : undefined}
          >
            {user.avatarUrl ? (
              <img
                className="mobile-topbar__avatar-img"
                src={user.avatarUrl}
                alt=""
                width={36}
                height={36}
                loading="lazy"
                decoding="async"
              />
            ) : (
              <span className="mobile-topbar__avatar-initials">
                {typeof user.name === 'string' && user.name.length > 0 ? user.name[0] : '?'}
              </span>
            )}
          </button>
          {accountOpen && (
            <div id="mobile-account-menu" className="mobile-account__menu" aria-label={t('accountMenu')}>
              <div className="mobile-account__name">{user.name}</div>
              {user.username && <Link className="mobile-account__item" to={`/user/${encodeURIComponent(user.username)}`} onClick={() => setAccountOpen(false)}>{t('dashViewProfile')}</Link>}
              <Link className="mobile-account__item" to="/dashboard/list" onClick={() => setAccountOpen(false)}>{t('tabMyList')}</Link>
              <Link className="mobile-account__item" to="/dashboard" onClick={() => setAccountOpen(false)}>{t('dashTitle')}</Link>
              <Link className="mobile-account__item" to="/suggestions" onClick={() => setAccountOpen(false)}>{t('sugMine')}</Link>
              <Link className="mobile-account__item" to="/account" onClick={() => setAccountOpen(false)}>{t('accountTitle')}</Link>
              <button
                type="button"
                className="mobile-account__item"
                onClick={() => setLang(lang === 'fa' ? 'en' : 'fa')}
              >
                {t('languageAction')} · {t('langButton')}
              </button>
              <button
                type="button"
                className="mobile-account__item mobile-account__item--logout"
                onClick={() => { setAccountOpen(false); onLogout?.(); }}
              >
                {t('dashLogout')}
              </button>
            </div>
          )}
        </div>
      ) : (
        <button type="button" className="mobile-topbar__login" onClick={onLogin} aria-label={t('authSubmitLogin')}>
          <LogIn width={16} height={16} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" />
          <span>{t('authSubmitLogin')}</span>
        </button>
      )}

      {onMore ? (
        <button
          type="button"
          className="mobile-topbar__icon-btn mobile-topbar__more"
          onClick={onMore}
          aria-label={t('more')}
        >
          <Menu width={20} height={20} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
        </button>
      ) : null}
    </header>
  );
}
