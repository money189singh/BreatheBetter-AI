'use client';

import { useEffect } from 'react';

/**
 * Invokes `onEscape` whenever the user presses the Escape key while `active` is true.
 * Improves keyboard accessibility across all modal dialogs and drawers.
 */
export function useEscapeKey(active: boolean, onEscape: () => void): void {
  useEffect(() => {
    if (!active) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onEscape();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [active, onEscape]);
}
