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

const READONLY_FETCH_ERROR_SUBSTRING =
  'cannot set property fetch of #<window> which has only a getter';

/**
 * Identifies uncaught runtime errors originating exclusively from injected
 * browser extensions (e.g. VPN/adblock scripts patching window.fetch),
 * ensuring real application errors are never suppressed.
 */
export function isBrowserExtensionError(signal: ErrorSignal): boolean {
  const filename = (signal.filename ?? '').trim();
  const message = (signal.message ?? '').trim();
  const stack = (signal.stack ?? '').trim();

  if (filename && hasExtensionPrefix(filename)) {
    // Only treat as extension-only if no application stack frame is involved.
    return !stack || !hasAppFrame(stack);
  }

  if (stack && hasExtensionPrefix(stack) && !hasAppFrame(stack)) {
    return true;
  }

  if (
    message.toLowerCase().includes(READONLY_FETCH_ERROR_SUBSTRING) &&
    !hasAppFrame(stack)
  ) {
    return true;
  }

  return false;
}

/**
 * If a target global defines `fetch` as a configurable getter-only accessor,
 * attaches a safe no-op setter while keeping the original getter intact so
 * injected third-party extensions attempting `window.fetch = ...` do not throw.
 */
export function patchReadOnlyWindowFetch(target: object): boolean {
  try {
    const proto = Object.getPrototypeOf(target) as object | null;
    const ownDesc = Object.getOwnPropertyDescriptor(target, 'fetch');
    const protoDesc = !ownDesc && proto ? Object.getOwnPropertyDescriptor(proto, 'fetch') : undefined;
    const desc = ownDesc ?? protoDesc;
    if (desc && typeof desc.get === 'function' && !desc.set && (!ownDesc || ownDesc.configurable)) {
      Object.defineProperty(target, 'fetch', {
        configurable: true,
        enumerable: Boolean(desc.enumerable),
        get: desc.get,
        set: () => {
          // Ignore third-party attempts to overwrite getter-only fetch
        },
      });
      return true;
    }
    return false;
  } catch {
    return false;
  }
}
