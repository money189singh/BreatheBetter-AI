import type { AirQualityData, WeatherSnapshot } from './types';

export type ForecastMode = 'hourly_weather' | 'daily_weather' | 'hourly_aqi' | 'daily_aqi';

export type ForecastIconKey =
  | 'sun'
  | 'moon'
  | 'cloud_sun'
  | 'cloud'
  | 'cloud_fog'
  | 'cloud_drizzle'
  | 'cloud_rain'
  | 'cloud_snow'
  | 'cloud_lightning';

export interface ForecastStripSlot {
  primary: string;
  secondary: string | null;
  label: string;
  numeric: number;
  iconKey: ForecastIconKey;
  highlight: boolean;
}

export interface ForecastStripData {
  slots: ForecastStripSlot[];
  values: number[];
}

const DEFAULT_WAVE_STROKE =
  'M0,79 C65,112 105,152 167,138 C229,124 268,62 334,58 C400,54 445,146 501,152 C557,158 612,72 668,66 C724,60 778,82 835,86';

export function buildWavePath(values: number[]): { strokePath: string; fillPath: string } {
  const finite = values.filter((v) => Number.isFinite(v));
  if (finite.length < 2) {
    return {
      strokePath: DEFAULT_WAVE_STROKE,
      fillPath: `${DEFAULT_WAVE_STROKE} L835,230 L0,230 Z`,
    };
  }

  const minVal = Math.min(...finite);
  const maxVal = Math.max(...finite);
  const span = Math.max(6, maxVal - minVal);
  const n = finite.length;
  const points = finite.map((v, idx) => {
    const x = Math.round((idx / (n - 1)) * 835);
    const norm = (v - minVal) / span;
    const y = Math.round(148 - norm * 90);
    return { x, y };
  });

  let d = `M${points[0].x},${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = Math.round((p0.x + p1.x) / 2);
    d += ` C${cx},${p0.y} ${cx},${p1.y} ${p1.x},${p1.y}`;
  }

  return {
    strokePath: d,
    fillPath: `${d} L835,230 L0,230 Z`,
  };
}

export function resolveWeatherIconKey(
  code: number | null | undefined,
  isDay = true
): ForecastIconKey {
  if (code === null || code === undefined) return isDay ? 'cloud_sun' : 'moon';
  if (code >= 95) return 'cloud_lightning';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'cloud_snow';
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'cloud_rain';
  if (code >= 51 && code <= 57) return 'cloud_drizzle';
  if (code === 45 || code === 48) return 'cloud_fog';
  if (code === 3) return 'cloud';
  if (code === 1 || code === 2) return isDay ? 'cloud_sun' : 'cloud';
  return isDay ? 'sun' : 'moon';
}

export function resolveAqiIconKey(aqi: number): ForecastIconKey {
  if (aqi <= 50) return 'sun';
  if (aqi <= 100) return 'cloud_sun';
  if (aqi <= 150) return 'cloud';
  if (aqi <= 220) return 'cloud_rain';
  return 'cloud_fog';
}

export function buildForecastStripData(
  forecastMode: ForecastMode,
  airQuality: AirQualityData,
  effectiveWeather: WeatherSnapshot
): ForecastStripData {
  if (forecastMode === 'hourly_weather') {
    const src = airQuality.hourlyWeather ?? [];
    if (src.length >= 2) {
      const slots: ForecastStripSlot[] = src.slice(0, 6).map((pt) => ({
        primary: pt.temperatureC !== null ? `${pt.temperatureC}°` : '—',
        secondary:
          pt.precipitationProbabilityPct !== null && pt.precipitationProbabilityPct >= 15
            ? `Rain ${pt.precipitationProbabilityPct}%`
            : null,
        label: pt.hourLabel,
        numeric: pt.temperatureC ?? 18,
        iconKey: resolveWeatherIconKey(pt.weatherCode, pt.isDay),
        highlight: pt.hourLabel === 'Now',
      }));
      return { slots, values: slots.map((s) => s.numeric) };
    }
    const fallbackTemp = effectiveWeather.temperatureC;
    const slots: ForecastStripSlot[] = ['Now', '+3h', '+6h', '+9h', '+12h', '+15h'].map(
      (label, i) => ({
        primary: fallbackTemp !== null ? `${fallbackTemp}°` : '—',
        secondary: null,
        label,
        numeric: fallbackTemp ?? 18,
        iconKey: resolveWeatherIconKey(effectiveWeather.weatherCode, effectiveWeather.isDay ?? true),
        highlight: i === 0,
      })
    );
    return { slots, values: [] };
  }

  if (forecastMode === 'daily_weather') {
    const src = airQuality.dailyWeather ?? [];
    if (src.length >= 2) {
      const slots: ForecastStripSlot[] = src.slice(0, 6).map((pt, i) => ({
        primary: pt.tempMaxC !== null ? `${pt.tempMaxC}°` : '—',
        secondary: pt.tempMinC !== null ? `Low ${pt.tempMinC}°` : null,
        label: pt.dayLabel,
        numeric: pt.tempMaxC ?? 18,
        iconKey: resolveWeatherIconKey(pt.weatherCode, true),
        highlight: i === 0,
      }));
      return { slots, values: slots.map((s) => s.numeric) };
    }
    const slots: ForecastStripSlot[] = ['Today', 'Day 2', 'Day 3', 'Day 4', 'Day 5', 'Day 6'].map(
      (label, i) => ({
        primary: '—',
        secondary: null,
        label,
        numeric: 18,
        iconKey: 'cloud_sun',
        highlight: i === 0,
      })
    );
    return { slots, values: [] };
  }

  if (forecastMode === 'daily_aqi') {
    const src = airQuality.dailyAqiHistory ?? [];
    if (src.length >= 2) {
      const recentSix = src.slice(-6);
      const maxPeak = Math.max(...recentSix.map((d) => d.peakAqi));
      const slots: ForecastStripSlot[] = recentSix.map((day) => ({
        primary: `${day.peakAqi}`,
        secondary: day.peakAqi === maxPeak ? `7d Peak · Avg ${day.avgAqi}` : `Avg ${day.avgAqi}`,
        label: day.dayLabel,
        numeric: day.peakAqi,
        iconKey: resolveAqiIconKey(day.peakAqi),
        highlight: day.isToday || day.peakAqi === maxPeak,
      }));
      return { slots, values: slots.map((s) => s.numeric) };
    }
    const base = airQuality.aqi;
    const slots: ForecastStripSlot[] = ['5d ago', '4d ago', '3d ago', '2d ago', 'Yest', 'Today'].map(
      (label, i) => ({
        primary: base !== null && i === 5 ? `${base}` : '—',
        secondary: null,
        label,
        numeric: base ?? 100,
        iconKey: resolveAqiIconKey(base ?? 100),
        highlight: i === 5,
      })
    );
    return { slots, values: [] };
  }

  // Hourly AQI History mode
  const hourlySrc =
    airQuality.hourlyAqiHistory && airQuality.hourlyAqiHistory.length >= 6
      ? airQuality.hourlyAqiHistory
      : airQuality.hourly;

  let aqiPoints: Array<{ label: string; aqi: number | null }> = [];
  if (hourlySrc.length >= 6) {
    const step = (hourlySrc.length - 1) / 5;
    aqiPoints = Array.from({ length: 6 }, (_, idx) => {
      const pt = hourlySrc[Math.round(idx * step)];
      return { label: pt.hourLabel, aqi: pt.aqi };
    });
  } else {
    const base = airQuality.aqi;
    aqiPoints = ['06:00', '09:00', '12:00', '15:00', '18:00', '21:00'].map((label) => ({
      label,
      aqi: base,
    }));
  }

  const valid = aqiPoints
    .map((p, i) => ({ aqi: p.aqi, i }))
    .filter((x): x is { aqi: number; i: number } => x.aqi !== null);
  const maxAqi = valid.length > 0 ? Math.max(...valid.map((v) => v.aqi)) : null;
  const bestIdx =
    valid.length > 0
      ? valid.reduce((best, curr) => (curr.aqi < best.aqi ? curr : best), valid[0]).i
      : 0;

  const slots: ForecastStripSlot[] = aqiPoints.map((pt, i) => ({
    primary: pt.aqi !== null ? `${pt.aqi}` : '—',
    secondary: pt.aqi !== null && pt.aqi === maxAqi ? 'Peak hr' : null,
    label: pt.label,
    numeric: pt.aqi ?? 100,
    iconKey: resolveAqiIconKey(pt.aqi ?? 100),
    highlight: i === bestIdx,
  }));
  const values = hourlySrc.length >= 4 ? hourlySrc.map((h) => h.aqi) : [];
  return { slots, values };
}
