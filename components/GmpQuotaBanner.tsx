'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';

declare global {
  interface Window {
    gm_authFailure?: () => void;
  }
}

export default function GmpQuotaBanner() {
  const [quotaHit, setQuotaHit] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const trigger = () => setQuotaHit(true);

    // 1. Custom event dispatched by Maps components on 429 / quota failure
    const onCustomQuota = () => trigger();
    window.addEventListener('gmp-quota-exceeded', onCustomQuota);

    // 2. Maps JS SDK authentication / quota failure hook
    const prevAuthFailure = window.gm_authFailure;
    window.gm_authFailure = () => {
      trigger();
      if (typeof prevAuthFailure === 'function') {
        prevAuthFailure();
      }
    };

    // 3. Console error tap for Maps JS SDK quota errors
    const originalConsoleError = console.error;
    console.error = (...args: unknown[]) => {
      try {
        const joined = args.map((a) => (typeof a === 'string' ? a : String(a))).join(' ');
        if (
          /OverQuotaMapError|QuotaExceededError|OVER_QUERY_LIMIT|RESOURCE_EXHAUSTED|daily request limit/i.test(
            joined
          )
        ) {
          trigger();
        }
      } catch {
        // Ignore inspection failure
      }
      originalConsoleError.apply(console, args);
    };

    return () => {
      window.removeEventListener('gmp-quota-exceeded', onCustomQuota);
      window.gm_authFailure = prevAuthFailure;
      console.error = originalConsoleError;
    };
  }, []);

  if (!quotaHit || dismissed) return null;

  return (
    <div
      role="alert"
      className="no-print fixed inset-x-0 top-0 z-[100] flex items-center justify-center gap-3 border-b border-amber-500/40 bg-amber-950/95 px-4 py-2.5 text-xs font-medium text-amber-100 backdrop-blur-md"
    >
      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300" />
      <p className="text-center leading-snug">
        You&apos;ve reached the daily request limit for the free Google Maps Platform key. To
        continue with unlimited access, set up your own API key on the{' '}
        <a
          href="https://developers.google.com/maps/get-started"
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-amber-300 underline-offset-2 hover:text-white"
        >
          maps developer site
        </a>
        .
      </p>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="Dismiss Google Maps quota notice"
        className="rounded-md p-1 text-amber-200/80 hover:bg-amber-800/50 hover:text-white"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
