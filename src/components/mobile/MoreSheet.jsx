import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { sidebarSections } from '@/sectionData';
import { L, useSiteLang } from '@/i18n';
import { useUser } from '@/user';
import { cn } from 'cn';
import InstallButton from '@/components/InstallButton';

const MORE_GROUPS = [
  { title: 'moreScheduleGroup', paths: ['/seasonal', '/schedule'] },
  { title: 'moreRankingsGroup', paths: ['/top/anime', '/top/manga', '/top/characters'] },
  { title: 'moreExploreGroup', paths: ['/fillers', '/pick', '/genres', '/stacks', '/adapted', '/developers'] },
];
const MORE_LINKS = new Map(sidebarSections.flatMap((section) => section.links).map((link) => [link.to, link]));

export default function MoreSheet({ open, onClose }) {
  const { t, lang, setLang } = useSiteLang();
  const dialogRef = useRef(null);
  const user = useUser();

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const prev = document.activeElement;
    dialogRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="more-sheet__scrim" onClick={onClose} role="presentation">
      <div
        ref={dialogRef}
        className="more-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={t('more')}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="more-sheet__handle" aria-hidden="true" />
        <div className="more-sheet__groups">
          {MORE_GROUPS.map((group) => (
            <section key={group.title} className="more-sheet__group">
              <h3 className="more-sheet__group-title">{t(group.title)}</h3>
              <div className="more-sheet__tiles">
                {group.paths.map((path) => {
                  const link = MORE_LINKS.get(path);
                  if (!link) return null;
                  return (
                    <Link
                      key={link.to}
                      to={link.to}
                      className="more-sheet__tile"
                      onClick={onClose}
                    >
                      {L(link.label, lang)}
                    </Link>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
        <div className="more-sheet__footer">
          <InstallButton className="more-sheet__footer-btn" />
          <button
            type="button"
            className="more-sheet__footer-btn"
            onClick={() => setLang(lang === 'fa' ? 'en' : 'fa')}
            aria-label={lang === 'fa' ? 'Switch to English' : 'تغییر به فارسی'}
          >
            {t('langButton')}
          </button>
          {user?.me && (
            <div className="more-sheet__account-actions">
              <Link to="/account" className="more-sheet__footer-btn more-sheet__footer-link" onClick={onClose}>{t('accountTitle')}</Link>
              <button
                type="button"
                className="more-sheet__footer-btn"
                onClick={() => { onClose(); user.logout(); }}
              >
                {t('dashLogout')}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
