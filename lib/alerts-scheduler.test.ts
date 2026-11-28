import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCleanWindowCalendarDrafts,
  evaluateSmartAlerts,
  getDefaultAlertSettings,
} from './alerts-scheduler';
import type { HourlyAqiPoint, UserProfile } from './types';

const baseProfile: UserProfile = {
  city: 'New Delhi',
  householdType: 'family',
  householdMembers: ['adults', 'young_children'],
  concerns: ['children'],
  facilities: ['air_purifier'],
  onboardingCompleted: true,
};

test('getDefaultAlertSettings applies stricter thresholds for sensitive households', () => {
  const sensitive = getDefaultAlertSettings(baseProfile);
  assert.equal(sensitive.aqiSpikeThreshold, 100);
  assert.equal(sensitive.cleanWindowThreshold, 75);

  const standard = getDefaultAlertSettings({
    city: 'Tokyo',
    concerns: [],
    facilities: [],
    onboardingCompleted: true,
  });
  assert.equal(standard.aqiSpikeThreshold, 150);
  assert.equal(standard.cleanWindowThreshold, 100);
});

test('evaluateSmartAlerts detects spike breach and cleanest window simultaneously', () => {
  const hourly: HourlyAqiPoint[] = [
    { time: '2026-11-28T06:00:00Z', hourLabel: '06:00', aqi: 68, pm25: 20 },
    { time: '2026-11-28T12:00:00Z', hourLabel: '12:00', aqi: 132, pm25: 48 },
    { time: '2026-11-28T18:00:00Z', hourLabel: '18:00', aqi: 185, pm25: 95 },
  ];

  const alerts = evaluateSmartAlerts({
    currentAqi: 140,
    hourly,
    settings: { aqiSpikeThreshold: 120, cleanWindowThreshold: 80, browserNotificationsEnabled: false },
    city: 'New Delhi',
  });

  assert.ok(alerts.some((a) => a.id === 'current-threshold-breach'));
  assert.ok(alerts.some((a) => a.id === 'upcoming-spike'));
  assert.ok(alerts.some((a) => a.id === 'clean-window-open' && a.windowLabel === '06:00'));
});

test('buildCleanWindowCalendarDrafts builds valid walk and ventilation drafts', () => {
  const futureStart = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
  const drafts = buildCleanWindowCalendarDrafts({
    city: 'Bengaluru',
    currentAqi: 84,
    hourly: [{ time: futureStart, hourLabel: '07:00', aqi: 54, pm25: 14 }],
  });

  assert.equal(drafts.length, 2);
  assert.equal(drafts[0].category, 'outdoor_walk');
  assert.equal(drafts[0].estimatedAqi, 54);
  assert.ok(Date.parse(drafts[0].endIso) > Date.parse(drafts[0].startIso));
  assert.equal(drafts[1].category, 'ventilation');
});
