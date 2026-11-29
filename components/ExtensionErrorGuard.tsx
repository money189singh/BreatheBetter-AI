'use client';

import { useEffect } from 'react';
import {
  isBrowserExtensionError,
  patchReadOnlyWindowFetch,
} from '@/lib/extension-error-guard';

/**
 * Prevents uncaught errors thrown solely by injected third-party browser extensions
 * (such as VPN/privacy extensions attempting to overwrite read-only window.fetch)
 * from bubbling into the application error overlay.
 */
export default function ExtensionErrorGuard() {
  useEffect(() => {
    patchReadOnlyWindowFetch(window);

    const handleWindowError = (event: ErrorEvent) => {
      const stack =
        event.error && typeof event.error === 'object' && 'stack' in event.error
          ? String((event.error as { stack?: unknown }).stack ?? '')
          : '';

      if (
        isBrowserExtensionError({
          filename: event.filename,
          message: event.message,
          stack,
        })
      ) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };

    const handleRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      const stack =
        reason && typeof reason === 'object' && 'stack' in reason
          ? String((reason as { stack?: unknown }).stack ?? '')
          : '';
      const message =
        reason && typeof reason === 'object' && 'message' in reason
          ? String((reason as { message?: unknown }).message ?? '')
          : typeof reason === 'string'
            ? reason
            : '';

      if (isBrowserExtensionError({ message, stack })) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };

    window.addEventListener('error', handleWindowError, true);
    window.addEventListener('unhandledrejection', handleRejection, true);

    return () => {
      window.removeEventListener('error', handleWindowError, true);
      window.removeEventListener('unhandledrejection', handleRejection, true);
    };
  }, []);

  return null;
}
