import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSiteLang } from '@/i18n';

export default function AccountMenu({ user }) {
  const { t, lang, setLang } = useSiteLang();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (!user?.me) return null;
  const profileUrl = `/user/${encodeURIComponent(user.me.username)}`;

  return (
    <div className="account-menu" ref={rootRef}>
      <button
        type="button"
        className="account-menu__trigger"
        onClick={() => setOpen((value) => !value)}
        aria-label={t('accountMenu')}
        aria-expanded={open}
        aria-controls={open ? 'desktop-account-menu' : undefined}
      >
        {user.me.avatarUrl ? (
          <img src={user.me.avatarUrl} alt="" width="38" height="38" />
        ) : (
          <span aria-hidden="true">{user.me.username?.[0]?.toUpperCase() || '?'}</span>
        )}
      </button>
      {open && (
        <div id="desktop-account-menu" className="account-menu__panel" aria-label={t('accountMenu')}>
          <div className="account-menu__name">{user.me.username}</div>
          <Link className="account-menu__item" to={profileUrl} onClick={() => setOpen(false)}>{t('dashViewProfile')}</Link>
          <Link className="account-menu__item" to="/dashboard/list" onClick={() => setOpen(false)}>{t('tabMyList')}</Link>
          <Link className="account-menu__item" to="/dashboard" onClick={() => setOpen(false)}>{t('dashTitle')}</Link>
          <Link className="account-menu__item" to="/suggestions" onClick={() => setOpen(false)}>{t('sugMine')}</Link>
          <Link className="account-menu__item" to="/account" onClick={() => setOpen(false)}>{t('accountTitle')}</Link>
          <button type="button" className="account-menu__item" onClick={() => setLang(lang === 'fa' ? 'en' : 'fa')}>
            {t('languageAction')} · {t('langButton')}
          </button>
          <button type="button" className="account-menu__item account-menu__item--logout" onClick={() => { setOpen(false); user.logout?.(); }}>
            {t('dashLogout')}
          </button>
        </div>
      )}
    </div>
  );
}
