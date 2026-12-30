import React, { useEffect, useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { Button } from './Button';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handlePrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handlePrompt);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handlePrompt);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return { isInstallable: Boolean(deferredPrompt), isInstalled, isIOS, install };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  return isOnline;
}

export const PWAInstallButton: React.FC<{ variant?: 'primary' | 'secondary' }> = ({
  variant = 'secondary',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  return (
    <>
      <Button
        variant={variant}
        icon={isIOS ? <Smartphone className="w-4 h-4" strokeWidth={1.75} /> : <Download className="w-4 h-4" strokeWidth={1.75} />}
        onClick={() => {
          if (isInstallable) {
            void install();
          } else {
            setShowGuide(true);
          }
        }}
      >
        {isIOS ? 'Install on iOS' : 'Install App'}
      </Button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div className="w-full max-w-md bg-white dark:bg-[#171A24] border border-[#E7E9EF] dark:border-[#2A3042] rounded-2xl p-6 text-left">
            <div className="flex items-start justify-between gap-4 mb-4">
              <h3 id="pwa-guide-title" className="text-lg font-semibold text-[#171923] dark:text-white">
                Install DINO SCHOLAR
              </h3>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-lg text-[#737987] hover:bg-[#F7F8FC] dark:hover:bg-[#1E2230]"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
            {isIOS ? (
              <ol className="space-y-2 text-sm text-[#737987] dark:text-slate-300 list-decimal list-inside leading-relaxed">
                <li>Tap the <strong>Share</strong> icon in Safari.</li>
                <li>Scroll down and select <strong>Add to Home Screen</strong>.</li>
                <li>Open DINO SCHOLAR from your home screen for offline study packs.</li>
              </ol>
            ) : (
              <div className="space-y-2 text-sm text-[#737987] dark:text-slate-300 leading-relaxed">
                <p>
                  Open your browser menu (Chrome, Edge, or Brave on Android/Desktop) and select{' '}
                  <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                </p>
                <p>
                  Once installed, downloaded chapter notes and practice banks work offline without an internet connection.
                </p>
              </div>
            )}
            <div className="mt-6 flex justify-end">
              <Button variant="primary" onClick={() => setShowGuide(false)}>
                Done
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineStatusBanner: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 md:bottom-6 left-4 z-40 flex items-center gap-2 px-4 py-2 rounded-xl bg-[#D58A20] text-white text-xs font-medium shadow-sm">
      <WifiOff className="w-4 h-4 shrink-0" strokeWidth={1.75} />
      <span>Offline mode — downloaded notes and questions remain available.</span>
    </div>
  );
};
