import { useState } from 'react';
import { Download } from 'lucide-react';
import { useSiteLang } from '@/i18n';
import { useInstallPrompt } from '@/hooks/use-install-prompt';

function IosShareIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 14V3m-4 4 4-4 4 4" />
      <path d="M7 10H5.5A1.5 1.5 0 0 0 4 11.5v7A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5H17" />
    </svg>
  );
}

function IosAddHomeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3v8m-4-4h8" />
      <path d="M6 13v5.5A1.5 1.5 0 0 0 7.5 20h9a1.5 1.5 0 0 0 1.5-1.5V13" />
      <path d="M9 16h6" />
    </svg>
  );
}

export default function MobileInstallFab() {
  const { t, lang } = useSiteLang();
  const { canInstall, ios, install } = useInstallPrompt();
  const [showIosHelp, setShowIosHelp] = useState(false);

  if (!canInstall && !ios) return null;

  return (
    <div className="mobile-install-fab">
      <button
        type="button"
        className="mobile-install-fab__button"
        aria-label={t('installApp')}
        aria-expanded={ios ? showIosHelp : undefined}
        aria-controls={ios ? 'mobile-install-ios-help' : undefined}
        onClick={() => {
          if (canInstall) install();
          else setShowIosHelp((open) => !open);
        }}
      >
        <Download width={20} height={20} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" />
      </button>
      {ios && showIosHelp && (
        <div id="mobile-install-ios-help" className="mobile-install-fab__help" role="status" dir={lang === 'fa' ? 'rtl' : 'ltr'}>
          <p className="mobile-install-fab__intro">{t('installIosStart')}</p>
          <ol className="mobile-install-fab__steps">
            <li className="mobile-install-fab__step"><span className="mobile-install-fab__step-number">1</span><IosShareIcon /><bdi dir="ltr">Share</bdi></li>
            <li className="mobile-install-fab__step"><span className="mobile-install-fab__step-number">2</span><IosAddHomeIcon /><bdi dir="ltr">Add to Home Screen</bdi></li>
          </ol>
        </div>
      )}
    </div>
  );
}
