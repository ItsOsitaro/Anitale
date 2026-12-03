import { useState } from 'react';
import { Download } from 'lucide-react';
import { useSiteLang } from '@/i18n';
import { useInstallPrompt } from '@/hooks/use-install-prompt';

export default function MobileInstallFab() {
  const { t } = useSiteLang();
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
        <div id="mobile-install-ios-help" className="mobile-install-fab__help" role="status">
          {t('installIos')}
        </div>
      )}
    </div>
  );
}
