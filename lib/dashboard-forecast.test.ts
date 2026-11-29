import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildForecastStripData,
  buildWavePath,
  resolveAqiIconKey,
  resolveWeatherIconKey,
} from './dashboard-forecast';
import type { AirQualityData, WeatherSnapshot } from './types';

const BASE_WEATHER: WeatherSnapshot = {
  temperatureC: 27,
  apparentTemperatureC: 30,
  humidityPct: 72,
  windSpeedKmh: 14,
  precipitationMm: 0,
  precipitationProbabilityPct: 20,
  weatherCode: 2,
  conditionLabel: 'Partly Cloudy',
  isDay: true,
};

const BASE_AQI: AirQualityData = {
  city: 'Central Jakarta',
  source: 'live',
  aqi: 142,
  pm25: 54,
  pm10: 82,
  no2: 31,
  o3: 48,
  updatedAt: '2026-11-29T08:00:00.000Z',
  hourly: [
    { isoTime: '2026-11-29T06:00', hourLabel: '6 AM', aqi: 130, pm25: 48 },
    { isoTime: '2026-11-29T08:00', hourLabel: '8 AM', aqi: 155, pm25: 62 },
    { isoTime: '2026-11-29T10:00', hourLabel: '10 AM', aqi: 120, pm25: 44 },
    { isoTime: '2026-11-29T12:00', hourLabel: '12 PM', aqi: 95, pm25: 33 },
    { isoTime: '2026-11-29T14:00', hourLabel: '2 PM', aqi: 110, pm25: 39 },
    { isoTime: '2026-11-29T16:00', hourLabel: '4 PM', aqi: 145, pm25: 55 },
  ],
  hourlyWeather: [
    { isoTime: '2026-11-29T08:00', hourLabel: 'Now', temperatureC: 27, precipitationProbabilityPct: 10, weatherCode: 2, isDay: true },
    { isoTime: '2026-11-29T11:00', hourLabel: '11 AM', temperatureC: 30, precipitationProbabilityPct: 45, weatherCode: 61, isDay: true },
    { isoTime: '2026-11-29T14:00', hourLabel: '2 PM', temperatureC: 31, precipitationProbabilityPct: 60, weatherCode: 95, isDay: true },
  ],
  dailyWeather: [
    { dateIso: '2026-11-29', dayLabel: 'Today', tempMaxC: 32, tempMinC: 25, precipitationProbabilityPct: 40, weatherCode: 61 },
    { dateIso: '2026-11-30', dayLabel: 'Mon', tempMaxC: 31, tempMinC: 24, precipitationProbabilityPct: 20, weatherCode: 2 },
  ],
  dailyAqiHistory: [
    { dateIso: '2026-11-28', dayLabel: 'Sat', peakAqi: 168, avgAqi: 124, minAqi: 88, peakPm25: 69, isToday: false },
    { dateIso: '2026-11-29', dayLabel: 'Today', peakAqi: 155, avgAqi: 126, minAqi: 95, peakPm25: 62, isToday: true },
  ],
  weather: BASE_WEATHER,
};

test('buildWavePath handles empty, single-point, NaN-mixed, and multi-point arrays cleanly', () => {
  const fallback = buildWavePath([Number.NaN, 12]);
  assert.ok(fallback.strokePath.startsWith('M0,79'));
  assert.ok(fallback.fillPath.endsWith('L835,230 L0,230 Z'));

  const curve = buildWavePath([50, 120, 90, 160]);
  assert.ok(curve.strokePath.startsWith('M0,'));
  assert.ok(curve.strokePath.includes('C'));
  assert.ok(curve.fillPath.includes('L835,230 L0,230 Z'));
});

test('resolveWeatherIconKey and resolveAqiIconKey classify WMO weather codes and AQI bands accurately', () => {
  assert.equal(resolveWeatherIconKey(95, true), 'cloud_lightning');
  assert.equal(resolveWeatherIconKey(73, true), 'cloud_snow');
  assert.equal(resolveWeatherIconKey(63, true), 'cloud_rain');
  assert.equal(resolveWeatherIconKey(53, true), 'cloud_drizzle');
  assert.equal(resolveWeatherIconKey(45, true), 'cloud_fog');
  assert.equal(resolveWeatherIconKey(0, false), 'moon');
  assert.equal(resolveWeatherIconKey(0, true), 'sun');

  assert.equal(resolveAqiIconKey(42), 'sun');
  assert.equal(resolveAqiIconKey(88), 'cloud_sun');
  assert.equal(resolveAqiIconKey(140), 'cloud');
  assert.equal(resolveAqiIconKey(205), 'cloud_rain');
  assert.equal(resolveAqiIconKey(310), 'cloud_fog');
});

test('buildForecastStripData generates accurate slots for all 4 forecast modes and empty fallbacks', () => {
  const hw = buildForecastStripData('hourly_weather', BASE_AQI, BASE_WEATHER);
  assert.equal(hw.slots.length, 3);
  assert.equal(hw.slots[0].primary, '27°');
  assert.equal(hw.slots[0].secondary, null);
  assert.equal(hw.slots[1].secondary, 'Rain 45%');
  assert.equal(hw.slots[2].iconKey, 'cloud_lightning');

  const dw = buildForecastStripData('daily_weather', BASE_AQI, BASE_WEATHER);
  assert.equal(dw.slots.length, 2);
  assert.equal(dw.slots[0].primary, '32°');
  assert.equal(dw.slots[0].secondary, 'Low 25°');

  const da = buildForecastStripData('daily_aqi', BASE_AQI, BASE_WEATHER);
  assert.equal(da.slots.length, 2);
  assert.equal(da.slots[0].primary, '168');
  assert.ok(da.slots[0].secondary?.includes('7d Peak'));

  const ha = buildForecastStripData('hourly_aqi', BASE_AQI, BASE_WEATHER);
  assert.equal(ha.slots.length, 6);
  // Best hour is 12 PM (AQI 95, index 3)
  assert.equal(ha.slots[3].highlight, true);
  // Peak hour is 8 AM (AQI 155, index 1)
  assert.equal(ha.slots[1].secondary, 'Peak hr');

  // Empty fallback state
  const emptyAqi: AirQualityData = {
    city: 'Test',
    source: 'manual',
    aqi: null,
    pm25: null,
    pm10: null,
    no2: null,
    o3: null,
    updatedAt: '2026-11-29T08:00:00.000Z',
    hourly: [],
  };
  const fallbackDw = buildForecastStripData('daily_weather', emptyAqi, BASE_WEATHER);
  assert.equal(fallbackDw.slots.length, 6);
  assert.equal(fallbackDw.slots[0].primary, '—');
  assert.deepEqual(fallbackDw.values, []);
});
