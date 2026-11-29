import test from 'node:test';
import assert from 'node:assert/strict';
import {
  safeParseJsonBody,
  sanitizeChatHistory,
  normalizeAssistantPayload,
  normalizeHealthCoachPayload,
  normalizeRoutinePlanPayload,
  normalizePhotoInspectionPayload,
  sanitizeAudioMimeType,
  sanitizeHttpsUrl,
} from './api-validation';

test('safeParseJsonBody accepts valid plain JSON objects and rejects malformed or non-object payloads', async () => {
  const validReq = new Request('http://localhost/test', {
    method: 'POST',
    body: JSON.stringify({ question: 'Safe to walk?' }),
    headers: { 'Content-Type': 'application/json' },
  });
  const valid = await safeParseJsonBody<{ question: string }>(validReq);
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.question, 'Safe to walk?');
  }

  const malformedReq = new Request('http://localhost/test', {
    method: 'POST',
    body: '{bad json',
    headers: { 'Content-Type': 'application/json' },
  });
  const malformed = await safeParseJsonBody(malformedReq);
  assert.equal(malformed.ok, false);

  const arrayReq = new Request('http://localhost/test', {
    method: 'POST',
    body: JSON.stringify(['not', 'an', 'object']),
  });
  const arrRes = await safeParseJsonBody(arrayReq);
  assert.equal(arrRes.ok, false);

  const nullReq = new Request('http://localhost/test', {
    method: 'POST',
    body: 'null',
  });
  const nullRes = await safeParseJsonBody(nullReq);
  assert.equal(nullRes.ok, false);
});

test('sanitizeChatHistory filters invalid roles, trims whitespace, caps length, and slices tail', () => {
  const raw = [
    null,
    { role: 'system', content: 'ignore me' },
    { role: 'user', content: '   ' },
    { role: 'user', content: 'Msg 1' },
    { role: 'assistant', content: 'Msg 2' },
    { role: 'user', content: 'A'.repeat(500) },
    { role: 'assistant', content: 'Msg 4' },
  ];

  const cleaned = sanitizeChatHistory(raw, 3, 20);
  assert.equal(cleaned.length, 3);
  assert.equal(cleaned[0].content, 'Msg 2');
  assert.equal(cleaned[1].content.length, 20);
  assert.equal(cleaned[2].role, 'assistant');
  assert.equal(cleaned[2].content, 'Msg 4');
  assert.deepEqual(sanitizeChatHistory('not-an-array'), []);
});

test('normalizeAssistantPayload parses fenced JSON, drops incomplete actions, and falls back on plain text', () => {
  const fenced =
    '```json\n{"answer":"Wear an N95 outdoors.","actions":[{"action":"Mask up","impact":"Reduces PM2.5"},{"action":"Missing impact"},{"invalid":true}],"evidenceNote":"Based on AQI 180."}\n```';
  const parsed = normalizeAssistantPayload(fenced);
  assert.equal(parsed.answer, 'Wear an N95 outdoors.');
  assert.equal(parsed.actions.length, 1);
  assert.equal(parsed.actions[0].action, 'Mask up');
  assert.equal(parsed.evidenceNote, 'Based on AQI 180.');

  const plain = normalizeAssistantPayload('Keep windows shut during rush hour.');
  assert.equal(plain.answer, 'Keep windows shut during rush hour.');
  assert.deepEqual(plain.actions, []);
  assert.ok(plain.evidenceNote.length > 0);
});

test('normalizeHealthCoachPayload handles structured JSON and malformed plain-text fallback', () => {
  const json = JSON.stringify({
    reply: 'Hydrate well and prioritize sleep tonight.',
    dietChanges: [{ title: 'Citrus fruit', reason: 'Antioxidant support' }, { title: '' }],
    stressTips: [{ title: 'Box breathing', reason: 'Lowers evening heart rate' }],
    followUpPrompt: 'Want an indoor stretch routine?',
  });
  const ok = normalizeHealthCoachPayload(json);
  assert.equal(ok.reply, 'Hydrate well and prioritize sleep tonight.');
  assert.equal(ok.dietChanges.length, 1);
  assert.equal(ok.stressTips.length, 1);
  assert.equal(ok.followUpPrompt, 'Want an indoor stretch routine?');

  const fallback = normalizeHealthCoachPayload('Take slow breaths indoors.');
  assert.equal(fallback.reply, 'Take slow breaths indoors.');
  assert.deepEqual(fallback.dietChanges, []);
  assert.ok(fallback.followUpPrompt.length > 0);
});

test('normalizeRoutinePlanPayload validates steps and returns null when empty or unparseable', () => {
  const fixedNow = new Date('2026-11-29T08:00:00.000Z');
  const valid = normalizeRoutinePlanPayload(
    JSON.stringify({
      summary: 'High-smog day plan',
      morning: [
        {
          timeWindow: '7:00 AM',
          title: 'Close street-facing windows',
          detail: 'Keep morning inversion haze outside.',
          impact: 'Lower indoor PM2.5',
          evidenceType: 'evidence_based',
        },
      ],
      afternoon: [
        {
          title: 'Brief airing',
          detail: 'Ventilate for 10 mins if AQI dips.',
          impact: 'Fresh CO2 exchange',
          evidenceType: 'general_guidance',
        },
      ],
      evening: [],
    }),
    fixedNow
  );
  assert.ok(valid);
  assert.equal(valid.source, 'ai');
  assert.equal(valid.generatedAt, '2026-11-29T08:00:00.000Z');
  assert.equal(valid.morning.length, 1);
  assert.equal(valid.afternoon[0].timeWindow, 'Today');
  assert.equal(valid.afternoon[0].evidenceType, 'general_guidance');

  assert.equal(normalizeRoutinePlanPayload('{"morning":[],"afternoon":[],"evening":[]}'), null);
  assert.equal(normalizeRoutinePlanPayload('not valid json'), null);
});

test('normalizePhotoInspectionPayload validates conditionRating allowlist and returns null on bad JSON', () => {
  const valid = normalizePhotoInspectionPayload(
    JSON.stringify({
      summary: 'HEPA filter shows dark grey dust buildup.',
      conditionRating: 'replace_soon',
      findings: [{ title: 'Heavy discoloration', detail: 'Pleats are clogged', impact: 'Reduced CADR' }],
      zeroCostTips: ['Vacuum the washable pre-filter'],
      caveat: 'Visual inspection only.',
    }),
    'filter_check'
  );
  assert.ok(valid);
  assert.equal(valid.conditionRating, 'replace_soon');
  assert.equal(valid.findings.length, 1);
  assert.equal(valid.zeroCostTips.length, 1);

  const badRating = normalizePhotoInspectionPayload(
    JSON.stringify({
      summary: 'Room check',
      conditionRating: 'unknown_enum_value',
      findings: [],
      zeroCostTips: [],
    }),
    'room_placement'
  );
  assert.ok(badRating);
  assert.equal(badRating.conditionRating, 'attention');

  assert.equal(normalizePhotoInspectionPayload('{broken', 'sky_haze'), null);
});

test('sanitizeAudioMimeType allows safe audio formats with codec params and blocks non-allowlisted types', () => {
  assert.equal(sanitizeAudioMimeType('audio/webm;codecs=opus'), 'audio/webm');
  assert.equal(sanitizeAudioMimeType('AUDIO/MP4'), 'audio/mp4');
  assert.equal(sanitizeAudioMimeType('audio/ogg; codecs=vorbis'), 'audio/ogg');
  assert.equal(sanitizeAudioMimeType('audio/svg+xml'), 'audio/webm');
  assert.equal(sanitizeAudioMimeType('text/html'), 'audio/webm');
  assert.equal(sanitizeAudioMimeType(null), 'audio/webm');
});

test('sanitizeHttpsUrl permits https links and rejects javascript, http, and malformed URLs', () => {
  assert.equal(
    sanitizeHttpsUrl('https://calendar.google.com/event?eid=123'),
    'https://calendar.google.com/event?eid=123'
  );
  assert.equal(sanitizeHttpsUrl('http://calendar.google.com/event'), '');
  assert.equal(sanitizeHttpsUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeHttpsUrl('not a url'), '');
  assert.equal(sanitizeHttpsUrl(undefined), '');
});
