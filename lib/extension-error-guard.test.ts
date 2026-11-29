import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isBrowserExtensionError,
  patchReadOnlyWindowFetch,
} from './extension-error-guard';

test('isBrowserExtensionError detects Chrome extension fetch getter TypeError', () => {
  const result = isBrowserExtensionError({
    filename: 'chrome-extension://eppiocemhmnlbhjplcgkofciiegomcon/executors/200.js',
    message: 'TypeError: Cannot set property fetch of #<Window> which has only a getter',
    stack: `TypeError: Cannot set property fetch of #<Window> which has only a getter
    at chrome-extension://eppiocemhmnlbhjplcgkofciiegomcon/executors/200.js:1:1090
    at chrome-extension://eppiocemhmnlbhjplcgkofciiegomcon/executors/200.js:1:2134`,
  });

  assert.equal(result, true);
});

test('isBrowserExtensionError detects getter-only window.fetch TypeError even when filename/stack are stripped', () => {
  assert.equal(
    isBrowserExtensionError({
      filename: '',
      message: 'Uncaught TypeError: Cannot set property fetch of #<Window> which has only a getter',
      stack: '',
    }),
    true
  );

  assert.equal(
    isBrowserExtensionError({
      filename: '',
      message: 'TypeError: Cannot set property fetch of #<Window> which has only a getter',
      stack: 'at myAppCode (http://localhost:3000/_next/static/chunks/main.js:10:2)',
    }),
    false
  );
});

test('isBrowserExtensionError never suppresses real app errors', () => {
  const appError = isBrowserExtensionError({
    filename: 'http://localhost:3000/_next/static/chunks/app/page.js',
    message: 'TypeError: Cannot read properties of undefined',
    stack: `TypeError: Cannot read properties of undefined
    at BreatheBetterApp (http://localhost:3000/_next/static/chunks/app/page.js:120:15)`,
  });

  assert.equal(appError, false);
});

test('isBrowserExtensionError does not suppress mixed stack traces containing app frames', () => {
  const mixed = isBrowserExtensionError({
    filename: 'chrome-extension://eppiocemhmnlbhjplcgkofciiegomcon/executors/200.js',
    stack: `TypeError: Something failed
    at chrome-extension://eppiocemhmnlbhjplcgkofciiegomcon/executors/200.js:1:1090
    at fetchLiveAqi (https://example.com/_next/static/chunks/app/page.js:42:10)`,
  });

  assert.equal(mixed, false);
});

test('patchReadOnlyWindowFetch prevents TypeError on assignment while preserving original fetch getter', () => {
  const realFetch = () => 'real-response';
  const mockWin: Record<string, unknown> = {};
  Object.defineProperty(mockWin, 'fetch', {
    configurable: true,
    enumerable: true,
    get: () => realFetch,
  });

  assert.throws(() => {
    mockWin.fetch = () => 'hijacked';
  }, TypeError);

  assert.equal(patchReadOnlyWindowFetch(mockWin), true);
  assert.doesNotThrow(() => {
    mockWin.fetch = () => 'hijacked';
  });
  assert.equal(mockWin.fetch, realFetch);

  // Also verify prototype-inherited getter-only fetch descriptor
  const proto: Record<string, unknown> = {};
  Object.defineProperty(proto, 'fetch', {
    configurable: true,
    enumerable: true,
    get: () => realFetch,
  });
  const childWin = Object.create(proto) as Record<string, unknown>;
  assert.throws(() => {
    childWin.fetch = () => 'hijacked';
  }, TypeError);
  assert.equal(patchReadOnlyWindowFetch(childWin), true);
  assert.doesNotThrow(() => {
    childWin.fetch = () => 'hijacked';
  });
  assert.equal(childWin.fetch, realFetch);
});
