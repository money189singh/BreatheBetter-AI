import test from 'node:test';
import assert from 'node:assert/strict';
import type { ExposureLogEntry, HourlyAqiPoint } from './types';
import {
  buildStarterSampleLogs,
  buildWeeklyExposureSummary,
  calculateEntryExposure,
  classifyExposureScore,
  doseToDailyExposureScore,
  formatDateKey,
  resolveHourlyAqiForWindow,
  sanitizeRouteName,
} from './exposure-tracker';

const SAMPLE_HOURLY: HourlyAqiPoint[] = [
  { time: '2026-11-26T08:00', hourLabel: '08:00', aqi: 185, pm25: 108 },
  { time: '2026-11-26T09:00', hourLabel: '09:00', aqi: 165, pm25: 90 },
  { time: '2026-11-26T13:00', hourLabel: '13:00', aqi: 95, pm25: 34 },
  { time: '2026-11-26T14:00', hourLabel: '14:00', aqi: 88, pm25: 30 },
  { time: '2026-11-26T18:00', hourLabel: '18:00', aqi: 210, pm25: 138 },
];

test('sanitizeRouteName strips unsafe HTML/control chars and caps length', () => {
  assert.equal(sanitizeRouteName('  <script>Ring   Road</script>\n '), 'scriptRing Road/script');
  assert.equal(sanitizeRouteName('A'.repeat(100)).length, 60);
});

test('resolveHourlyAqiForWindow averages spanned hourly AQI points and avoids fabricating null data', () => {
  // 90 min starting at 08:00 spans 08:00 (185) and 09:00 (165) -> avg 175
  assert.equal(resolveHourlyAqiForWindow(8, 90, SAMPLE_HOURLY, 120), 175);
  // Single hour at 14:00 -> 88
  assert.equal(resolveHourlyAqiForWindow(14, 30, SAMPLE_HOURLY, 120), 88);
  // Nearest hour when exact hour absent (17:00 is nearest to 18:00 -> 210)
  assert.equal(resolveHourlyAqiForWindow(17, 30, SAMPLE_HOURLY, 120), 210);
  // Never fabricates when both hourly and fallback are missing
  assert.equal(resolveHourlyAqiForWindow(8, 30, [], null), null);
});

test('calculateEntryExposure weights travel mode, duration, hourly AQI, and N95 mask reduction', () => {
  const baseEntry: ExposureLogEntry = {
    id: 'e1',
    date: '2026-11-26',
    routeName: 'Evening Bike Ride',
    mode: 'bicycle',
    startHour: 18,
    durationMinutes: 60,
    masked: false,
    matchedAqi: 210,
  };

  const unmaskedBike = calculateEntryExposure(baseEntry, 210);
  const maskedBike = calculateEntryExposure({ ...baseEntry, masked: true }, 210);
  const carCommute = calculateEntryExposure({ ...baseEntry, mode: 'car' }, 210);

  assert.ok(unmaskedBike.dose > maskedBike.dose);
  assert.ok(unmaskedBike.contributionScore > maskedBike.contributionScore);
  assert.ok(carCommute.dose < unmaskedBike.dose);
  assert.ok(unmaskedBike.contributionScore <= 100 && unmaskedBike.contributionScore >= 70);
});

test('doseToDailyExposureScore is monotonic and bounded between 0 and 100', () => {
  assert.equal(doseToDailyExposureScore(0), 0);
  assert.equal(doseToDailyExposureScore(-1), 0);
  const low = doseToDailyExposureScore(0.25);
  const mid = doseToDailyExposureScore(1.0);
  const high = doseToDailyExposureScore(3.5);
  assert.ok(low > 0 && low < mid && mid < high && high <= 100);
  assert.equal(classifyExposureScore(0, 0).level, 'None Logged');
  assert.equal(classifyExposureScore(20, 1).level, 'Low');
  assert.equal(classifyExposureScore(45, 1).level, 'Moderate');
  assert.equal(classifyExposureScore(70, 1).level, 'High');
  assert.equal(classifyExposureScore(90, 2).level, 'Severe');
});

test('buildWeeklyExposureSummary computes 7-day trend, average, peak day, and timing tip', () => {
  const refDate = new Date(2026, 10, 26); // 2026-11-26
  const todayKey = formatDateKey(refDate);
  const yesterday = new Date(2026, 10, 25);
  const yestKey = formatDateKey(yesterday);

  const logs: ExposureLogEntry[] = [
    {
      id: 'y1',
      date: yestKey,
      routeName: 'Short Morning Walk',
      mode: 'walking',
      startHour: 13,
      durationMinutes: 20,
      masked: false,
      matchedAqi: 85,
    },
    {
      id: 't1',
      date: todayKey,
      routeName: 'Evening Two-Wheeler',
      mode: 'two_wheeler',
      startHour: 18,
      durationMinutes: 60,
      masked: false,
      matchedAqi: 210,
    },
  ];

  const summary = buildWeeklyExposureSummary(logs, refDate, SAMPLE_HOURLY, undefined, 160);
  assert.equal(summary.days.length, 7);
  assert.equal(summary.today.date, todayKey);
  assert.equal(summary.today.totalMinutes, 60);
  assert.equal(summary.peakDay?.date, todayKey);
  assert.equal(summary.cleanestLoggedDay?.date, yestKey);
  assert.equal(summary.trendDirection, 'worsening');
  assert.ok(summary.actionableTip.includes('14:00') || summary.actionableTip.includes('18:00'));
});

test('buildStarterSampleLogs marks all starter entries as isSample and covers 7 days', () => {
  const refDate = new Date(2026, 10, 26);
  const samples = buildStarterSampleLogs(refDate, SAMPLE_HOURLY, undefined, 140, 'bicycle');
  assert.equal(samples.length, 7);
  assert.ok(samples.every((s) => s.isSample === true));
  assert.equal(samples[samples.length - 1].date, '2026-11-26');
});
