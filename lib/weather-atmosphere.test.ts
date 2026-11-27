import test from 'node:test';
import assert from 'node:assert/strict';
import {
  deriveAtmosphereScene,
  deriveTimeOfDay,
  describeCloudFormation,
  describeWindStrength,
  formatLocalClock,
  windDegreesToCompass,
} from './weather-atmosphere';
import { analyzeAqiHistory } from './aqi-history';

test('windDegreesToCompass maps cardinal and intercardinal bearings accurately', () => {
  assert.equal(windDegreesToCompass(0), 'N');
  assert.equal(windDegreesToCompass(45), 'NE');
  assert.equal(windDegreesToCompass(90), 'E');
  assert.equal(windDegreesToCompass(225), 'SW');
  assert.equal(windDegreesToCompass(358), 'N');
  assert.equal(windDegreesToCompass(null), '');
});

test('deriveTimeOfDay distinguishes morning, day, dusk, and night from local city timestamps', () => {
  assert.equal(deriveTimeOfDay('2026-11-26T06:30', true), 'morning');
  assert.equal(deriveTimeOfDay('2026-11-26T10:15', true), 'morning');
  assert.equal(deriveTimeOfDay('2026-11-26T13:30', true), 'day');
  assert.equal(deriveTimeOfDay('2026-11-26T18:15', true), 'dusk');
  assert.equal(deriveTimeOfDay('2026-11-26T22:45', false), 'night');
  assert.equal(formatLocalClock('2026-11-26T08:05'), '8:05 AM');
  assert.equal(formatLocalClock('2026-11-26T22:30'), '10:30 PM');
});

test('morning city selects bright morning_day backdrop with sun and zero stars', () => {
  const morningScene = deriveAtmosphereScene({
    temperatureC: 18,
    humidityPct: 55,
    windKmh: 10,
    rainMm: 0,
    cloudCoverPct: 24,
    weatherCode: 1,
    isDay: true,
    localTimeIso: '2026-11-26T08:30',
    sunriseIso: '2026-11-26T06:40',
    sunsetIso: '2026-11-26T17:15',
    conditionLabel: 'Mainly clear',
  });
  assert.equal(morningScene.timeOfDay, 'morning');
  assert.equal(morningScene.backdropVariant, 'morning_day');
  assert.equal(morningScene.celestialMode, 'sun');
  assert.equal(morningScene.starsOpacity, 0);
  assert.ok(morningScene.summaryLabel.includes('Morning'));
});

test('deriveAtmosphereScene produces night heavy rain with fast wind slant', () => {
  const scene = deriveAtmosphereScene({
    temperatureC: 14,
    humidityPct: 92,
    windKmh: 46,
    windGustsKmh: 62,
    rainMm: 6.5,
    cloudCoverPct: 95,
    weatherCode: 65,
    isDay: false,
    localTimeIso: '2026-11-26T22:30',
    conditionLabel: 'Heavy rain',
  });
  assert.equal(scene.timeOfDay, 'night');
  assert.equal(scene.backdropVariant, 'storm_night');
  assert.equal(scene.weatherKind, 'heavy_rain');
  assert.ok(scene.rainIntensity >= 0.8, 'Heavy rain must have high rainIntensity');
  assert.ok(scene.windSpeedNorm >= 0.85, 'Heavy wind must yield high windSpeedNorm');
  assert.ok(scene.windAngleDeg >= 30, 'Heavy wind must slant rain steeply');
  assert.ok(scene.summaryLabel.includes('Night'));
  assert.ok(scene.summaryLabel.includes('Heavy Wind'));
});

test('describeCloudFormation identifies Cumulonimbus and Stratocumulus', () => {
  const stormClouds = describeCloudFormation({
    temperatureC: 18,
    humidityPct: 88,
    windKmh: 35,
    cloudCoverPct: 96,
    weatherCode: 95,
    conditionLabel: 'Thunderstorm',
  });
  assert.equal(stormClouds.name, 'Cumulonimbus');

  const lowClouds = describeCloudFormation({
    temperatureC: 15,
    humidityPct: 72,
    windKmh: 14,
    cloudCoverPct: 70,
    cloudCoverLowPct: 68,
    cloudCoverMidPct: 20,
    cloudCoverHighPct: 10,
    weatherCode: 2,
    conditionLabel: 'Partly cloudy',
  });
  assert.equal(lowClouds.name, 'Stratocumulus');
  assert.equal(describeWindStrength(45, 58), 'Heavy gale wind');
});

test('analyzeAqiHistory detects 7-day peak record break, cleanest air record, and rapid surge', () => {
  const dailyPeakBroken = [
    { date: '2026-11-20', dayLabel: 'Fri', peakAqi: 165, avgAqi: 130, minAqi: 102, peakPm25: 88, isToday: false },
    { date: '2026-11-21', dayLabel: 'Sat', peakAqi: 178, avgAqi: 142, minAqi: 112, peakPm25: 95, isToday: false },
    { date: '2026-11-22', dayLabel: 'Sun', peakAqi: 170, avgAqi: 136, minAqi: 108, peakPm25: 91, isToday: false },
    { date: '2026-11-26', dayLabel: 'Today', peakAqi: 215, avgAqi: 188, minAqi: 150, peakPm25: 132, isToday: true },
  ];
  const hourlySurge = [
    { time: '06:00', hourLabel: '06:00', aqi: 140, pm25: 65 },
    { time: '08:00', hourLabel: '08:00', aqi: 168, pm25: 85 },
    { time: '10:00', hourLabel: '10:00', aqi: 196, pm25: 110 },
    { time: '12:00', hourLabel: '12:00', aqi: 215, pm25: 132 },
  ];
  const peakResult = analyzeAqiHistory(215, 132, hourlySurge, dailyPeakBroken);
  assert.equal(peakResult.hasActiveRecordBreak, true);
  assert.ok(peakResult.records.some((r) => r.kind === 'peak_record_broken'));
  assert.ok(peakResult.records.some((r) => r.kind === 'pm25_record_broken'));
  assert.ok(peakResult.records.some((r) => r.kind === 'rapid_surge'));

  const dailyCleanest = [
    { date: '2026-11-20', dayLabel: 'Fri', peakAqi: 120, avgAqi: 95, minAqi: 72, peakPm25: 44, isToday: false },
    { date: '2026-11-21', dayLabel: 'Sat', peakAqi: 110, avgAqi: 88, minAqi: 66, peakPm25: 38, isToday: false },
    { date: '2026-11-26', dayLabel: 'Today', peakAqi: 62, avgAqi: 48, minAqi: 36, peakPm25: 14, isToday: true },
  ];
  const cleanResult = analyzeAqiHistory(48, 14, [], dailyCleanest);
  assert.ok(cleanResult.records.some((r) => r.kind === 'cleanest_record_broken'));
});
