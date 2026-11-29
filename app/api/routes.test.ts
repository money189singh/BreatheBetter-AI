import test from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { POST as assistantPost } from './assistant/route';
import { POST as planPost } from './plan/route';
import { POST as healthCoachPost } from './health-coach/route';
import { POST as inspectPhotoPost } from './inspect-photo/route';
import { POST as voiceCoachPost } from './voice-coach/route';
import { POST as calendarPost } from './calendar/route';
import { GET as aqiGet } from './aqi/route';
import { GET as mapsConfigGet } from './maps-config/route';

function makePost(path: string, body: string, headers?: Record<string, string>) {
  return new NextRequest(`http://localhost:3000${path}`, {
    method: 'POST',
    body,
    headers: { 'Content-Type': 'application/json', ...(headers ?? {}) },
  });
}

async function withNoGeminiKey(fn: () => Promise<void>) {
  const prev = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    await fn();
  } finally {
    if (prev !== undefined) {
      process.env.GEMINI_API_KEY = prev;
    } else {
      delete process.env.GEMINI_API_KEY;
    }
  }
}

test('/api/assistant validates JSON, question length, and missing API key', async () => {
  const badJson = await assistantPost(makePost('/api/assistant', '{broken'));
  assert.equal(badJson.status, 400);

  const tooShort = await assistantPost(makePost('/api/assistant', JSON.stringify({ question: 'a' })));
  assert.equal(tooShort.status, 400);

  const tooLong = await assistantPost(
    makePost('/api/assistant', JSON.stringify({ question: 'x'.repeat(1005) }))
  );
  assert.equal(tooLong.status, 400);

  await withNoGeminiKey(async () => {
    const noKey = await assistantPost(
      makePost('/api/assistant', JSON.stringify({ question: 'Should I wear a mask today?' }))
    );
    assert.equal(noKey.status, 503);
  });
});

test('/api/plan validates malformed JSON and returns 503 when Gemini key is unconfigured', async () => {
  const badJson = await planPost(makePost('/api/plan', 'not-json'));
  assert.equal(badJson.status, 400);

  await withNoGeminiKey(async () => {
    const noKey = await planPost(makePost('/api/plan', JSON.stringify({ profile: { city: 'Delhi' } })));
    assert.equal(noKey.status, 503);
  });
});

test('/api/health-coach validates JSON, message length, and missing API key', async () => {
  const badJson = await healthCoachPost(makePost('/api/health-coach', '[]'));
  assert.equal(badJson.status, 400);

  const empty = await healthCoachPost(makePost('/api/health-coach', JSON.stringify({ message: ' ' })));
  assert.equal(empty.status, 400);

  const overlong = await healthCoachPost(
    makePost('/api/health-coach', JSON.stringify({ message: 'y'.repeat(1205) }))
  );
  assert.equal(overlong.status, 400);

  await withNoGeminiKey(async () => {
    const noKey = await healthCoachPost(
      makePost('/api/health-coach', JSON.stringify({ message: 'Slept 6 hours with mild sore throat' }))
    );
    assert.equal(noKey.status, 503);
  });
});

test('/api/inspect-photo enforces JSON shape, mode allowlist, image MIME type, size bounds, and API key', async () => {
  const badJson = await inspectPhotoPost(makePost('/api/inspect-photo', '{bad'));
  assert.equal(badJson.status, 400);

  const badMode = await inspectPhotoPost(
    makePost(
      '/api/inspect-photo',
      JSON.stringify({ mode: 'invalid_mode', imageBase64: 'A'.repeat(200), mimeType: 'image/jpeg' })
    )
  );
  assert.equal(badMode.status, 400);

  const badMime = await inspectPhotoPost(
    makePost(
      '/api/inspect-photo',
      JSON.stringify({ mode: 'filter_check', imageBase64: 'A'.repeat(200), mimeType: 'image/svg+xml' })
    )
  );
  assert.equal(badMime.status, 400);

  const tooSmall = await inspectPhotoPost(
    makePost(
      '/api/inspect-photo',
      JSON.stringify({ mode: 'filter_check', imageBase64: 'short', mimeType: 'image/png' })
    )
  );
  assert.equal(tooSmall.status, 400);

  await withNoGeminiKey(async () => {
    const noKey = await inspectPhotoPost(
      makePost(
        '/api/inspect-photo',
        JSON.stringify({ mode: 'room_placement', imageBase64: 'A'.repeat(200), mimeType: 'image/webp' })
      )
    );
    assert.equal(noKey.status, 503);
  });
});

test('/api/voice-coach validates JSON, audio size bounds, and missing API key', async () => {
  const badJson = await voiceCoachPost(makePost('/api/voice-coach', 'null'));
  assert.equal(badJson.status, 400);

  const tinyAudio = await voiceCoachPost(
    makePost('/api/voice-coach', JSON.stringify({ audioBase64: 'tiny', mimeType: 'audio/webm' }))
  );
  assert.equal(tinyAudio.status, 400);

  await withNoGeminiKey(async () => {
    const noKey = await voiceCoachPost(
      makePost(
        '/api/voice-coach',
        JSON.stringify({ audioBase64: 'A'.repeat(300), mimeType: 'audio/webm;codecs=opus' })
      )
    );
    assert.equal(noKey.status, 503);
  });
});

test('/api/calendar enforces Bearer token auth, valid JSON, and valid chronological timestamps', async () => {
  const noAuth = await calendarPost(
    makePost(
      '/api/calendar',
      JSON.stringify({
        summary: 'Clean walk',
        startIso: '2026-11-29T10:00:00Z',
        endIso: '2026-11-29T11:00:00Z',
      })
    )
  );
  assert.equal(noAuth.status, 401);

  const badJson = await calendarPost(
    makePost('/api/calendar', '{bad', { Authorization: 'Bearer valid_length_token_123456' })
  );
  assert.equal(badJson.status, 400);

  const reversedRange = await calendarPost(
    makePost(
      '/api/calendar',
      JSON.stringify({
        summary: 'Clean walk',
        startIso: '2026-11-29T12:00:00Z',
        endIso: '2026-11-29T11:00:00Z',
      }),
      { Authorization: 'Bearer valid_length_token_123456' }
    )
  );
  assert.equal(reversedRange.status, 400);
});

test('/api/aqi rejects missing params, short city names, and out-of-range coordinates', async () => {
  const empty = await aqiGet(new NextRequest('http://localhost:3000/api/aqi'));
  assert.equal(empty.status, 400);

  const shortCity = await aqiGet(new NextRequest('http://localhost:3000/api/aqi?city=a'));
  assert.equal(shortCity.status, 400);

  const badCoords = await aqiGet(new NextRequest('http://localhost:3000/api/aqi?lat=999&lon=10'));
  assert.equal(badCoords.status, 400);
});

test('/api/maps-config returns configured boolean with no-store Cache-Control header', async () => {
  const res = await mapsConfigGet();
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  const body = (await res.json()) as { apiKey: string; configured: boolean };
  assert.equal(typeof body.apiKey, 'string');
  assert.equal(typeof body.configured, 'boolean');
});
