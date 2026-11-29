import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractJsonString,
  formatGeminiError,
  getGeminiClient,
  withTransientRetry,
} from './gemini';

test('extractJsonString strips markdown fences and surrounding prose safely', () => {
  assert.equal(extractJsonString('```json\n{"a":1}\n```'), '{"a":1}');
  assert.equal(extractJsonString('Here is the JSON:\n{"ok":true,"n":2}\nThanks!'), '{"ok":true,"n":2}');
  assert.equal(extractJsonString('  plain text without braces  '), 'plain text without braces');
});

test('formatGeminiError maps auth, rate limit, model unavailable, and generic failures without leaking internals', () => {
  const authErr = formatGeminiError(new Error('403 PERMISSION_DENIED: secret stack'));
  assert.equal(authErr.status, 403);
  assert.ok(!authErr.message.includes('secret stack'));

  const rateErr = formatGeminiError(new Error('429 RESOURCE_EXHAUSTED'));
  assert.equal(rateErr.status, 429);

  const notFoundErr = formatGeminiError(new Error('404 NOT_FOUND'));
  assert.equal(notFoundErr.status, 502);

  const genericErr = formatGeminiError(new Error('Unexpected socket timeout'));
  assert.equal(genericErr.status, 502);
  assert.ok(!genericErr.message.includes('socket timeout'));
});

test('withTransientRetry retries retryable 503 errors and immediately throws non-retryable 403 errors', async () => {
  let transientCalls = 0;
  const recovered = await withTransientRetry(async () => {
    transientCalls += 1;
    if (transientCalls === 1) {
      throw new Error('503 UNAVAILABLE');
    }
    return 'ok';
  }, 2);
  assert.equal(recovered, 'ok');
  assert.equal(transientCalls, 2);

  let nonRetryableCalls = 0;
  await assert.rejects(
    () =>
      withTransientRetry(async () => {
        nonRetryableCalls += 1;
        throw new Error('403 PERMISSION_DENIED');
      }, 3),
    /403 PERMISSION_DENIED/
  );
  assert.equal(nonRetryableCalls, 1);
});

test('getGeminiClient returns null when GEMINI_API_KEY is unset, short, or placeholder', () => {
  const original = process.env.GEMINI_API_KEY;
  try {
    delete process.env.GEMINI_API_KEY;
    assert.equal(getGeminiClient(), null);

    process.env.GEMINI_API_KEY = 'MY_GEMINI_API_KEY';
    assert.equal(getGeminiClient(), null);

    process.env.GEMINI_API_KEY = 'short';
    assert.equal(getGeminiClient(), null);
  } finally {
    if (original === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = original;
    }
  }
});
