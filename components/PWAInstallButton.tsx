'use client';

import { useState } from 'react';
import { Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { usePwaInstall } from '@/hooks/use-pwa-install';
import { useEscapeKey } from '@/hooks/use-escape-key';

export default function PWAInstallButton() {
  const { canNativeInstall, isIOS, isInstalled, promptInstall } = usePwaInstall();
  const [showIosGuide, setShowIosGuide] = useState(false);
  useEscapeKey(showIosGuide, () => setShowIosGuide(false));

  if (isInstalled) return null;

  const handleClick = async () => {
    if (canNativeInstall) {
      await promptInstall();
    } else {
      setShowIosGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label="Install BreatheBetter App"
        title={canNativeInstall ? 'Install BreatheBetter AI App' : 'Install as Mobile / Desktop App'}
        className="lg-tool anim-pop"
        style={{ '--d': '0.33s' } as React.CSSProperties}
      >
        <Download
          style={{ width: 'calc(18 * var(--u))', height: 'calc(18 * var(--u))' }}
          strokeWidth={1.85}
        />
      </button>

      {showIosGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="Install BreatheBetter AI App"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowIosGuide(false);
          }}
        >
          <div className="lg-panel w-full max-w-md p-6 text-white">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-white/10">
                  <Smartphone className="h-5 w-5 text-sky-200" />
                </div>
                <div>
                  <h2 className="text-base font-semibold">Install BreatheBetter AI</h2>
                  <p className="text-xs text-white/70">
                    Offline-ready mobile &amp; desktop home-screen app
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                aria-label="Close install guide"
                className="rounded-lg border border-white/15 bg-white/10 p-1.5 text-white/80 hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-sm text-white/85">
              {isIOS ? (
                <>
                  <p className="text-white/80">
                    On iPhone or iPad Safari, add BreatheBetter AI to your Home Screen in two steps:
                  </p>
                  <div className="flex items-center gap-3 rounded-xl border border-white/15 bg-white/8 p-3">
                    <Share className="h-4 w-4 shrink-0 text-sky-200" />
                    <span>
                      1. Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.
                    </span>
                  </div>
                  <div className="flex items-center gap-3 rounded-xl border border-white/15 bg-white/8 p-3">
                    <PlusSquare className="h-4 w-4 shrink-0 text-emerald-200" />
                    <span>
                      2. Scroll down and choose <strong>Add to Home Screen</strong>.
                    </span>
                  </div>
                </>
              ) : (
                <p className="rounded-xl border border-white/15 bg-white/8 p-3.5 leading-relaxed text-white/85">
                  Use your browser&apos;s address bar install icon (or browser menu →{' '}
                  <strong>Install App / Add to Home Screen</strong>) to launch BreatheBetter AI full
                  screen with cached AQI access offline.
                </p>
              )}
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                className="rounded-xl border border-white/25 bg-white/15 px-4 py-2 text-xs font-medium text-white hover:bg-white/25"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
