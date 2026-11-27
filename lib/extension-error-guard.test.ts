import test from 'node:test';
import assert from 'node:assert/strict';
import { isBrowserExtensionError } from './extension-error-guard';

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
