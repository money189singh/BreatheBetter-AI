import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeAqiHistory } from './aqi-history';
import type { DailyAqiHistoryPoint, HourlyAqiPoint } from './types';

function makeDaily(
  overrides: Array<Partial<DailyAqiHistoryPoint> & { dateIso: string; dayLabel: string }>
): DailyAqiHistoryPoint[] {
  return overrides.map((d) => ({
    dateIso: d.dateIso,
    dayLabel: d.dayLabel,
    peakAqi: d.peakAqi ?? 100,
    avgAqi: d.avgAqi ?? 80,
    minAqi: d.minAqi ?? 60,
    peakPm25: d.peakPm25 ?? 40,
    isToday: d.isToday ?? false,
  }));
}

test('analyzeAqiHistory detects 7-day peak record, PM2.5 record, rapid surge, and hazardous 300+ breach', () => {
  const daily = makeDaily([
    { dateIso: '2026-11-26', dayLabel: 'Thu', peakAqi: 180, avgAqi: 130, minAqi: 90, peakPm25: 95 },
    { dateIso: '2026-11-27', dayLabel: 'Fri', peakAqi: 210, avgAqi: 155, minAqi: 110, peakPm25: 120 },
    { dateIso: '2026-11-28', dayLabel: 'Sat', peakAqi: 195, avgAqi: 140, minAqi: 100, peakPm25: 105 },
    { dateIso: '2026-11-29', dayLabel: 'Today', peakAqi: 315, avgAqi: 240, minAqi: 150, peakPm25: 230, isToday: true },
  ]);

  const hourly: HourlyAqiPoint[] = [
    { isoTime: '2026-11-29T04:00', hourLabel: '4 AM', aqi: 140, pm25: 60 },
    { isoTime: '2026-11-29T05:00', hourLabel: '5 AM', aqi: 175, pm25: 85 },
    { isoTime: '2026-11-29T06:00', hourLabel: '6 AM', aqi: 220, pm25: 130 },
    { isoTime: '2026-11-29T07:00', hourLabel: '7 AM', aqi: 290, pm25: 190 },
  ];

  const analysis = analyzeAqiHistory(315, 230, hourly, daily);
  assert.equal(analysis.hasActiveRecordBreak, true);
  assert.equal(analysis.sevenDayPeak?.aqi, 315);
  assert.equal(analysis.sevenDayLow?.aqi, 90);

  const kinds = new Set(analysis.records.map((r) => r.kind));
  assert.ok(kinds.has('peak_record_broken'));
  assert.ok(kinds.has('pm25_record_broken'));
  assert.ok(kinds.has('rapid_surge'));
  assert.ok(kinds.has('threshold_breach'));
});

test('analyzeAqiHistory detects 7-day cleanest air record when today average improves over past week', () => {
  const daily = makeDaily([
    { dateIso: '2026-11-27', dayLabel: 'Fri', peakAqi: 140, avgAqi: 110, minAqi: 85 },
    { dateIso: '2026-11-28', dayLabel: 'Sat', peakAqi: 130, avgAqi: 95, minAqi: 75 },
    { dateIso: '2026-11-29', dayLabel: 'Today', peakAqi: 72, avgAqi: 54, minAqi: 40, isToday: true },
  ]);

  const analysis = analyzeAqiHistory(52, 14, [], daily);
  assert.equal(analysis.hasActiveRecordBreak, true);
  assert.ok(analysis.records.some((r) => r.kind === 'cleanest_record_broken' && r.severity === 'positive'));
});

test('analyzeAqiHistory returns within_range fallback when no records are broken or inputs are empty', () => {
  const empty = analyzeAqiHistory(null, null, [], []);
  assert.equal(empty.hasActiveRecordBreak, false);
  assert.equal(empty.sevenDayPeak, null);
  assert.equal(empty.sevenDayLow, null);
  assert.equal(empty.records.length, 1);
  assert.equal(empty.records[0].kind, 'within_range');

  const normalDaily = makeDaily([
    { dateIso: '2026-11-27', dayLabel: 'Fri', peakAqi: 160, avgAqi: 90, minAqi: 50 },
    { dateIso: '2026-11-28', dayLabel: 'Sat', peakAqi: 150, avgAqi: 85, minAqi: 45 },
    { dateIso: '2026-11-29', dayLabel: 'Today', peakAqi: 120, avgAqi: 95, minAqi: 60, isToday: true },
  ]);
  const calm = analyzeAqiHistory(110, 35, [], normalDaily);
  assert.equal(calm.hasActiveRecordBreak, false);
  assert.equal(calm.records[0].kind, 'within_range');
});
