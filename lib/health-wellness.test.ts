import test from 'node:test';
import assert from 'node:assert/strict';
import type { HealthCheckInEntry, HourlyAqiPoint } from './types';
import {
  buildDailyHealthCycle,
  buildDoctorLifestyleGuidance,
  buildStarterHealthLogs,
  buildWeeklyHealthSummary,
  calculateDailyHealthScore,
  estimatePollutionImpactOnLifestyle,
  sanitizeUserName,
} from './health-wellness';

const SAMPLE_HOURLY: HourlyAqiPoint[] = [
  { time: '2026-11-26T06:00', hourLabel: '06:00', aqi: 185, pm25: 110 },
  { time: '2026-11-26T09:00', hourLabel: '09:00', aqi: 195, pm25: 120 },
  { time: '2026-11-26T13:00', hourLabel: '13:00', aqi: 95, pm25: 32 },
  { time: '2026-11-26T17:00', hourLabel: '17:00', aqi: 170, pm25: 92 },
  { time: '2026-11-26T21:00', hourLabel: '21:00', aqi: 205, pm25: 135 },
  { time: '2026-11-26T00:00', hourLabel: '00:00', aqi: 180, pm25: 102 },
];

test('sanitizeUserName removes unsafe characters and limits length', () => {
  assert.equal(sanitizeUserName('  <b>Maya</b>\n '), 'bMaya/b');
  assert.equal(sanitizeUserName('X'.repeat(80)).length, 36);
});

test('calculateDailyHealthScore rewards strong sleep/diet/calm and penalizes stress/symptoms', () => {
  const thriving: HealthCheckInEntry = {
    id: 'h1',
    date: '2026-11-26',
    sleepHours: 8,
    sleepQuality: 5,
    feeling: 'energized',
    stressLevel: 1,
    symptoms: ['none'],
    dietHabit: 'balanced_fresh',
    hydrationCups: 9,
    matchedAqi: 42,
  };
  const strained: HealthCheckInEntry = {
    id: 'h2',
    date: '2026-11-26',
    sleepHours: 5,
    sleepQuality: 2,
    feeling: 'stressed',
    stressLevel: 5,
    symptoms: ['cough_throat', 'headache', 'fatigue'],
    dietHabit: 'irregular_fast',
    hydrationCups: 3,
    matchedAqi: 210,
  };

  const highScore = calculateDailyHealthScore(thriving);
  const lowScore = calculateDailyHealthScore(strained);
  assert.ok(highScore >= 90 && highScore <= 100);
  assert.ok(lowScore >= 10 && lowScore <= 45);
  assert.ok(highScore > lowScore + 45);
});

test('estimatePollutionImpactOnLifestyle detects higher lifestyle drag under heavy smog', () => {
  const logs: HealthCheckInEntry[] = [
    {
      id: 'c1',
      date: '2026-11-24',
      sleepHours: 8,
      sleepQuality: 5,
      feeling: 'energized',
      stressLevel: 2,
      symptoms: ['none'],
      dietHabit: 'balanced_fresh',
      hydrationCups: 8,
      matchedAqi: 45,
    },
    {
      id: 'c2',
      date: '2026-11-26',
      sleepHours: 5.5,
      sleepQuality: 2,
      feeling: 'tired',
      stressLevel: 4,
      symptoms: ['cough_throat', 'fatigue'],
      dietHabit: 'mostly_home',
      hydrationCups: 5,
      matchedAqi: 215,
    },
  ];
  const impact = estimatePollutionImpactOnLifestyle(logs, 215);
  assert.equal(impact.level, 'High Strain');
  assert.ok(impact.estimatedPointDrag >= 16);
});

test('buildDailyHealthCycle creates 6 diurnal phases aligned with hourly AQI', () => {
  const entry: HealthCheckInEntry = {
    id: 'd1',
    date: '2026-11-26',
    sleepHours: 6.5,
    sleepQuality: 3,
    feeling: 'stressed',
    stressLevel: 4,
    symptoms: ['headache'],
    dietHabit: 'mostly_home',
    hydrationCups: 5,
    matchedAqi: 180,
  };
  const cycle = buildDailyHealthCycle(entry, SAMPLE_HOURLY, 180);
  assert.equal(cycle.length, 6);
  const midday = cycle.find((p) => p.id === 'midday');
  const evening = cycle.find((p) => p.id === 'evening');
  assert.ok(midday && evening);
  assert.equal(midday.aqi, 95);
  assert.equal(evening.aqi, 205);
  assert.ok(midday.vitalityScore > evening.vitalityScore);
});

test('buildDoctorLifestyleGuidance provides tailored diet, stress, sleep advice and disclaimer', () => {
  const entry: HealthCheckInEntry = {
    id: 'g1',
    date: '2026-11-26',
    sleepHours: 5.5,
    sleepQuality: 2,
    feeling: 'stressed',
    stressLevel: 4,
    symptoms: ['fatigue'],
    dietHabit: 'irregular_fast',
    hydrationCups: 4,
    matchedAqi: 175,
  };
  const plan = buildDoctorLifestyleGuidance(entry, 175, 'New Delhi');
  assert.ok(plan.dietChanges.length >= 2);
  assert.ok(plan.stressGuidance.length >= 2);
  assert.ok(plan.dietChanges.some((d) => d.title.includes('Vitamin C')));
  assert.ok(plan.stressGuidance.some((s) => s.title.includes('Box Breathing')));
  assert.ok(plan.disclaimer.includes('not a medical diagnosis'));
});

test('buildWeeklyHealthSummary prefers real user entries over sample entries for the same date', () => {
  const ref = new Date(2026, 10, 26);
  const samples = buildStarterHealthLogs(ref, undefined, 140, true);
  const realToday: HealthCheckInEntry = {
    id: 'real-today',
    date: '2026-11-26',
    sleepHours: 8,
    sleepQuality: 5,
    feeling: 'energized',
    stressLevel: 1,
    symptoms: ['none'],
    dietHabit: 'balanced_fresh',
    hydrationCups: 9,
    matchedAqi: 140,
    isSample: false,
  };
  const summary = buildWeeklyHealthSummary(
    [...samples, realToday],
    ref,
    SAMPLE_HOURLY,
    undefined,
    140,
    'London'
  );
  assert.equal(summary.days.length, 7);
  assert.equal(summary.todayDay.entry?.id, 'real-today');
  assert.ok((summary.weeklyHealthScore ?? 0) > 60);
});
