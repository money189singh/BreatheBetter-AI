const EXTENSION_PREFIXES = [
  'chrome-extension://',
  'moz-extension://',
  'safari-extension://',
  'safari-web-extension://',
  'edge-extension://',
];

const APP_ORIGIN_MARKERS = ['http://', 'https://', '/_next/', 'webpack-internal://'];

export interface ErrorSignal {
  filename?: string | null;
  message?: string | null;
  stack?: string | null;
}

function hasExtensionPrefix(value: string): boolean {
  const lower = value.toLowerCase();
  return EXTENSION_PREFIXES.some((prefix) => lower.includes(prefix));
}

function hasAppFrame(stack: string): boolean {
  const lines = stack
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('at ') || line.includes('@'));

  return lines.some(
    (line) =>
      APP_ORIGIN_MARKERS.some((marker) => line.includes(marker)) && !hasExtensionPrefix(line)
  );
}

/**
 * Identifies uncaught runtime errors originating exclusively from injected
 * browser extensions (e.g. VPN/adblock scripts patching window.fetch),
 * ensuring real application errors are never suppressed.
 */
export function isBrowserExtensionError(signal: ErrorSignal): boolean {
  const filename = (signal.filename ?? '').trim();
  const stack = (signal.stack ?? '').trim();

  if (filename && hasExtensionPrefix(filename)) {
    // Only treat as extension-only if no application stack frame is involved.
    return !stack || !hasAppFrame(stack);
  }

  if (stack && hasExtensionPrefix(stack) && !hasAppFrame(stack)) {
    return true;
  }

  return false;
}
