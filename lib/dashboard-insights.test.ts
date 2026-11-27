import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCleanAirGreeting,
  buildFamilyShieldSummary,
  calculateExposureIndicator,
  getDataStatusBadge,
  selectDailyCleanAirMission,
} from './dashboard-insights';
import { DEFAULT_PROFILE, findBestOutdoorWindows, getVentilationDecision } from './aqi-engine';

test('buildCleanAirGreeting personalizes message by time-of-day, household, and AQI severity', () => {
  const goodMorning = buildCleanAirGreeting('morning', 32, DEFAULT_PROFILE);
  assert.match(goodMorning.headline, /Good morning/i);
  assert.match(goodMorning.headline, /clean air/i);
  assert.match(goodMorning.headline, /family/i);

  const severeNight = buildCleanAirGreeting('night', 285, DEFAULT_PROFILE);
  assert.match(severeNight.headline, /Good night/i);
  assert.match(severeNight.headline, /severe smog/i);

  const unavailable = buildCleanAirGreeting('day', null, DEFAULT_PROFILE);
  assert.match(unavailable.headline, /Good afternoon/i);
  assert.match(unavailable.headline, /check local AQI/i);
});

test('buildFamilyShieldSummary escalates to High Alert on unhealthy AQI and Strong Protection on good AQI', () => {
  const ventClosed = getVentilationDecision(240, DEFAULT_PROFILE.facilities);
  const severeShield = buildFamilyShieldSummary(240, DEFAULT_PROFILE, ventClosed);
  assert.equal(severeShield.statusLabel, 'High Alert');
  assert.equal(severeShield.statusTone, 'rose');
  assert.ok(severeShield.sensitiveGroups.includes('Children'));

  const ventOpen = getVentilationDecision(35, DEFAULT_PROFILE.facilities);
  const goodShield = buildFamilyShieldSummary(35, DEFAULT_PROFILE, ventOpen);
  assert.equal(goodShield.statusLabel, 'Strong Protection');
  assert.equal(goodShield.statusTone, 'emerald');

  const unknownShield = buildFamilyShieldSummary(null, DEFAULT_PROFILE, getVentilationDecision(null, []));
  assert.equal(unknownShield.statusLabel, 'Check Local AQI');
});

test('calculateExposureIndicator computes bounded baseline and reduced scores without fabricating null AQI', () => {
  const exposureNone = {
    estimatedReductionPct: 0,
    maxPotentialPct: 50,
    completedCount: 0,
    totalCount: 4,
    label: 'None checked',
    assumptions: [],
  };
  const exposureProtected = {
    ...exposureNone,
    estimatedReductionPct: 40,
    completedCount: 2,
  };

  const highBase = calculateExposureIndicator(180, 95, exposureNone);
  const highProtected = calculateExposureIndicator(180, 95, exposureProtected);
  assert.equal(highBase.level, 'High');
  assert.equal(highBase.score, 60);
  assert.equal(highProtected.protectedScore, 36);
  assert.ok(highProtected.protectedScore < highBase.score);

  const missing = calculateExposureIndicator(null, null, exposureNone);
  assert.equal(missing.level, 'Unavailable');
  assert.equal(missing.score, 0);
});

test('selectDailyCleanAirMission adapts to severe smog vs clean air with best outdoor window', () => {
  const emptyWindows = findBestOutdoorWindows([], DEFAULT_PROFILE);
  const smogMission = selectDailyCleanAirMission(240, DEFAULT_PROFILE, emptyWindows);
  assert.equal(smogMission.category, 'indoor');
  assert.match(smogMission.title, /Clean-Air Bedroom/i);

  const goodWindows = findBestOutdoorWindows(
    [
      { time: '2026-01-01T09:00', hourLabel: '09:00', aqi: 42, pm25: 10 },
      { time: '2026-01-01T12:00', hourLabel: '12:00', aqi: 28, pm25: 7 },
      { time: '2026-01-01T15:00', hourLabel: '15:00', aqi: 30, pm25: 8 },
    ],
    DEFAULT_PROFILE
  );
  const cleanMission = selectDailyCleanAirMission(30, DEFAULT_PROFILE, goodWindows);
  assert.equal(cleanMission.category, 'outdoor');
  assert.match(cleanMission.description, /12:00–15:00/);
});

test('getDataStatusBadge clearly distinguishes live, simulated demo, manual, and unavailable sources', () => {
  const live = getDataStatusBadge('live', '2026-11-26T10:00:00.000Z');
  assert.equal(live.badgeLabel, 'Live AQI');
  assert.equal(live.isDemo, false);

  const demo = getDataStatusBadge('demo');
  assert.equal(demo.badgeLabel, 'Simulated Demo');
  assert.equal(demo.isDemo, true);

  const manual = getDataStatusBadge('manual');
  assert.equal(manual.badgeLabel, 'Manual Entry');
  assert.equal(manual.isDemo, false);

  const offline = getDataStatusBadge('unavailable');
  assert.equal(offline.badgeLabel, 'AQI Unavailable');
  assert.equal(offline.isDemo, false);
});
