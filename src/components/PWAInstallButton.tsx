import React, { useEffect, useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export const PWAInstallButton: React.FC<{ variant?: 'card' | 'compact' }> = ({
  variant = 'card',
}) => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setIsInstalled(true);
        setDeferredPrompt(null);
      }
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      {variant === 'compact' ? (
        <button
          type="button"
          onClick={handleClick}
          className="h-9 px-3 rounded-xl bg-[#D9A441] text-[#24060E] hover:bg-[#e5b352] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Install App
        </button>
      ) : (
        <div className="bg-white rounded-2xl p-5 border border-[#EAE0D5] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#0E7C47]/10 text-[#0E7C47] flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <p className="font-display font-bold text-base text-[#1F1215]">
                Download APNA BASKET App
              </p>
              <p className="text-xs text-[#6B5A5E] mt-0.5">
                Install directly on Android / iPhone home screen, or export via GitHub for Play Store & App Store.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClick}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0E7C47] hover:bg-[#095B33] text-white text-xs font-bold cursor-pointer shadow-sm"
          >
            <Download className="w-4 h-4" />
            {deferredPrompt ? 'Install Now' : isIOS ? 'Install on iPhone' : 'Install / Store Guide'}
          </button>
        </div>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-[75] bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#FAF6F0] rounded-3xl p-6 space-y-4 shadow-2xl border border-[#E6DCD0]"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-[#24060E]">
                Install & Store Publish Guide
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-[#3B0A18] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-[#EAE0D5] space-y-2 text-xs text-[#4F3E42]">
              <p className="font-bold text-sm text-[#1F1215]">1. Phone Home Screen (Instant)</p>
              {isIOS ? (
                <p>
                  Safari mein <strong>Share</strong> icon dabaiye, phir <strong>Add to Home Screen</strong> chuniye.
                </p>
              ) : (
                <p>
                  Chrome menu (<strong>⋮</strong>) dabaiye aur <strong>Install app</strong> / <strong>Add to Home screen</strong> chuniye.
                </p>
              )}
            </div>

            <div className="bg-white rounded-2xl p-4 border border-[#EAE0D5] space-y-2 text-xs text-[#4F3E42]">
              <p className="font-bold text-sm text-[#1F1215]">2. Google Play Store & Apple App Store</p>
              <p>
                Project mein <strong>capacitor.config.json</strong> (ID: <code>in.apnabasket.purnia</code>) aur{' '}
                <strong>PLAYSTORE_APPSTORE_GUIDE.md</strong> add kar diya gaya hai.
              </p>
              <p>
                GitHub se code download karke Android Studio mein <strong>.aab / .apk</strong> aur Xcode mein <strong>iOS .ipa</strong> build banakar store par upload kar sakte hain.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full h-11 rounded-xl bg-[#3B0A18] text-white text-xs font-bold cursor-pointer"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};
