import type { AtmospherePresetId, WeatherSnapshot } from './types';

export type TimeOfDay = 'morning' | 'day' | 'dusk' | 'night';

export type WeatherKind =
  | 'clear'
  | 'partly_cloudy'
  | 'overcast'
  | 'fog'
  | 'rain'
  | 'heavy_rain'
  | 'storm'
  | 'snow';

export interface CloudFormationInfo {
  name: string;
  summary: string;
  dominantLayer: 'Low' | 'Mid' | 'High' | 'Multi-layer' | 'Clear';
  coverPct: number | null;
}

export interface AtmosphereScene {
  timeOfDay: TimeOfDay;
  weatherKind: WeatherKind;
  backdropVariant: 'morning_day' | 'storm_night';
  rainIntensity: number; // 0..1
  snowIntensity: number; // 0..1
  windSpeedNorm: number; // 0..1
  windAngleDeg: number; // slant angle for rain/snow streaks (degrees)
  cloudDensity: number; // 0..1
  fogIntensity: number; // 0..1
  lightningActive: boolean;
  starsOpacity: number; // 0..1
  celestialMode: 'sun' | 'moon' | 'none';
  skyGradient: [string, string, string];
  photoOpacity: number;
  photoFilter: string;
  localClockLabel: string | null;
  summaryLabel: string;
}

export function weatherCodeToLabel(code: number | null | undefined): string {
  if (typeof code !== 'number' || !Number.isFinite(code)) return 'Variable conditions';
  if (code === 0) return 'Clear sky';
  if (code === 1) return 'Mainly clear';
  if (code === 2) return 'Partly cloudy';
  if (code === 3) return 'Overcast clouds';
  if (code === 45 || code === 48) return 'Fog or mist';
  if (code >= 51 && code <= 55) return 'Light drizzle';
  if (code === 56 || code === 57) return 'Freezing drizzle';
  if (code === 61) return 'Light rain';
  if (code === 63) return 'Moderate rain';
  if (code === 65) return 'Heavy rain';
  if (code === 66 || code === 67) return 'Freezing rain';
  if (code >= 71 && code <= 77) return 'Snowfall';
  if (code === 80) return 'Light rain showers';
  if (code === 81) return 'Rain showers';
  if (code === 82) return 'Heavy rain showers';
  if (code === 85 || code === 86) return 'Snow showers';
  if (code === 95) return 'Thunderstorm';
  if (code === 96 || code === 99) return 'Severe thunderstorm';
  return 'Variable conditions';
}

export function windDegreesToCompass(deg: number | null | undefined): string {
  if (typeof deg !== 'number' || !Number.isFinite(deg)) return '';
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const normalized = ((deg % 360) + 360) % 360;
  const idx = Math.round(normalized / 45) % 8;
  return dirs[idx];
}

export function describeWindStrength(
  windKmh: number | null | undefined,
  gustKmh?: number | null
): string {
  const effective = Math.max(windKmh ?? 0, (gustKmh ?? 0) * 0.8);
  if (windKmh === null || windKmh === undefined || !Number.isFinite(windKmh)) {
    return 'Calm / N/A';
  }
  if (effective < 6) return 'Calm air';
  if (effective < 15) return 'Light breeze';
  if (effective < 26) return 'Moderate breeze';
  if (effective < 40) return 'Strong wind';
  if (effective < 58) return 'Heavy gale wind';
  return 'Severe storm wind';
}

export function formatLocalClock(localTimeIso?: string | null): string | null {
  if (!localTimeIso) return null;
  const match = localTimeIso.match(/T(\d{2}):(\d{2})/);
  if (!match) return null;
  const h24 = Number(match[1]);
  const mins = match[2];
  if (!Number.isFinite(h24)) return null;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${mins} ${period}`;
}

export function describeCloudFormation(weather: WeatherSnapshot): CloudFormationInfo {
  const cover =
    typeof weather.cloudCoverPct === 'number' && Number.isFinite(weather.cloudCoverPct)
      ? Math.round(weather.cloudCoverPct)
      : null;
  const low = weather.cloudCoverLowPct ?? 0;
  const mid = weather.cloudCoverMidPct ?? 0;
  const high = weather.cloudCoverHighPct ?? 0;
  const code = weather.weatherCode ?? null;

  if (code !== null && code >= 95) {
    return {
      name: 'Cumulonimbus',
      summary: 'Towering convective storm clouds with lightning and intense rain cells.',
      dominantLayer: 'Multi-layer',
      coverPct: cover ?? 92,
    };
  }
  if (code !== null && ((code >= 61 && code <= 67) || (code >= 80 && code <= 82))) {
    return {
      name: 'Nimbostratus',
      summary: 'Thick, dark low-to-mid rain cloud deck producing steady rainfall.',
      dominantLayer: 'Low',
      coverPct: cover ?? 88,
    };
  }
  if (code !== null && (code === 45 || code === 48)) {
    return {
      name: 'Low Stratus & Fog',
      summary: 'Ground-hugging moisture layer reducing horizontal visibility.',
      dominantLayer: 'Low',
      coverPct: cover ?? 75,
    };
  }
  if (cover !== null && cover < 15) {
    return {
      name: 'Clear Sky',
      summary: 'Minimal cloud development with wide visibility across all altitudes.',
      dominantLayer: 'Clear',
      coverPct: cover,
    };
  }
  if (low >= 50 && low >= mid && low >= high) {
    return {
      name: 'Stratocumulus',
      summary: 'Broad, low-altitude lumpy cloud sheets below 2 km altitude.',
      dominantLayer: 'Low',
      coverPct: cover,
    };
  }
  if (mid >= 45 && mid >= high) {
    return {
      name: 'Altostratus / Altocumulus',
      summary: 'Mid-level veiled cloud bands between 2–6 km diffusing sky light.',
      dominantLayer: 'Mid',
      coverPct: cover,
    };
  }
  if (high >= 40) {
    return {
      name: 'Cirrus Veil',
      summary: 'High-altitude wispy ice-crystal clouds above 6 km.',
      dominantLayer: 'High',
      coverPct: cover,
    };
  }
  if (cover !== null && cover >= 78) {
    return {
      name: 'Overcast Stratus',
      summary: 'Dense, uniform cloud canopy covering most of the sky.',
      dominantLayer: 'Multi-layer',
      coverPct: cover,
    };
  }
  if (cover !== null && cover >= 20) {
    return {
      name: 'Scattered Cumulus',
      summary: 'Broken fair-weather cloud puffs drifting with surface winds.',
      dominantLayer: 'Low',
      coverPct: cover,
    };
  }
  return {
    name: weather.conditionLabel || 'Variable Clouds',
    summary: 'Live cloud layer telemetry updates automatically with city forecast.',
    dominantLayer: 'Clear',
    coverPct: cover,
  };
}

function parseIsoMinutes(iso?: string | null): number | null {
  if (!iso) return null;
  const match = iso.match(/T(\d{2}):(\d{2})/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}

export function deriveTimeOfDay(
  localTimeIso?: string | null,
  isDay?: boolean | null,
  sunriseIso?: string | null,
  sunsetIso?: string | null
): TimeOfDay {
  const curMin = parseIsoMinutes(localTimeIso);
  const riseMin = parseIsoMinutes(sunriseIso);
  const setMin = parseIsoMinutes(sunsetIso);

  if (curMin !== null) {
    // Use exact local sunrise/sunset when provided by Open-Meteo
    if (riseMin !== null && setMin !== null) {
      if (curMin >= riseMin - 35 && curMin < Math.max(riseMin + 240, 11 * 60)) {
        return 'morning';
      }
      if (curMin >= Math.max(riseMin + 240, 11 * 60) && curMin < setMin - 65) {
        return 'day';
      }
      if (curMin >= setMin - 65 && curMin <= setMin + 45) {
        return 'dusk';
      }
      return 'night';
    }

    const hour = curMin / 60;
    if (hour >= 5 && hour < 11.25) return 'morning';
    if (hour >= 11.25 && hour < 16.75) return 'day';
    if (hour >= 16.75 && hour < 19.5) return 'dusk';
    return 'night';
  }

  if (isDay === true) return 'day';
  if (isDay === false) return 'night';

  // Fallback to real current local clock hour (never blindly default to night)
  const fallbackHour = new Date().getHours();
  if (fallbackHour >= 5 && fallbackHour < 11) return 'morning';
  if (fallbackHour >= 11 && fallbackHour < 17) return 'day';
  if (fallbackHour >= 17 && fallbackHour < 19) return 'dusk';
  return 'night';
}

export function classifyWeatherKind(weather: WeatherSnapshot): WeatherKind {
  const code = weather.weatherCode ?? null;
  const rain = weather.rainMm ?? 0;
  const cover = weather.cloudCoverPct ?? null;
  const label = (weather.conditionLabel ?? '').toLowerCase();

  if (code !== null) {
    if (code >= 95) return 'storm';
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
    if (code === 65 || code === 82 || rain >= 4) return 'heavy_rain';
    if ((code >= 51 && code <= 67) || (code >= 80 && code <= 81) || rain >= 0.2) return 'rain';
    if (code === 45 || code === 48) return 'fog';
    if (code === 3) return 'overcast';
    if (code === 1 || code === 2) return 'partly_cloudy';
    if (code === 0) return 'clear';
  }

  if (label.includes('thunder') || label.includes('storm')) return 'storm';
  if (label.includes('snow')) return 'snow';
  if (label.includes('heavy rain') || rain >= 4) return 'heavy_rain';
  if (label.includes('rain') || label.includes('drizzle') || label.includes('shower') || rain >= 0.2) {
    return 'rain';
  }
  if (label.includes('fog') || label.includes('haze') || label.includes('mist')) return 'fog';
  if (cover !== null) {
    if (cover >= 78) return 'overcast';
    if (cover >= 25) return 'partly_cloudy';
    return 'clear';
  }
  if (label.includes('overcast')) return 'overcast';
  if (label.includes('cloud')) return 'partly_cloudy';
  return 'clear';
}

export const ATMOSPHERE_PRESETS: Array<{
  id: AtmospherePresetId;
  label: string;
  description: string;
  weatherOverride?: WeatherSnapshot;
}> = [
  {
    id: 'live',
    label: 'Live Weather & Time',
    description: 'Automatically matches your selected city’s real weather & local clock',
  },
  {
    id: 'morning_sunrise',
    label: 'Morning · Golden Sunrise',
    description: 'Bright sunrise rays, sunlit cumulus clouds & crisp morning breeze',
    weatherOverride: {
      temperatureC: 19,
      feelsLikeC: 19,
      humidityPct: 58,
      windKmh: 12,
      windGustsKmh: 18,
      windDirectionDeg: 95,
      rainMm: 0,
      precipitationProbabilityPct: 10,
      cloudCoverPct: 32,
      cloudCoverLowPct: 22,
      cloudCoverMidPct: 28,
      cloudCoverHighPct: 18,
      weatherCode: 1,
      isDay: true,
      localTimeIso: '2026-11-26T07:45',
      sunriseIso: '2026-11-26T06:35',
      sunsetIso: '2026-11-26T17:45',
      conditionLabel: 'Bright morning sunrise',
    },
  },
  {
    id: 'sunny_day',
    label: 'Clear Sunny Day',
    description: 'Vibrant daylight azure sky with solar corona & gentle breeze',
    weatherOverride: {
      temperatureC: 25,
      feelsLikeC: 25,
      humidityPct: 44,
      windKmh: 14,
      windGustsKmh: 20,
      windDirectionDeg: 115,
      rainMm: 0,
      precipitationProbabilityPct: 5,
      cloudCoverPct: 18,
      cloudCoverLowPct: 12,
      cloudCoverMidPct: 10,
      cloudCoverHighPct: 15,
      weatherCode: 0,
      isDay: true,
      localTimeIso: '2026-11-26T13:15',
      sunriseIso: '2026-11-26T06:35',
      sunsetIso: '2026-11-26T17:45',
      conditionLabel: 'Clear sunny sky',
    },
  },
  {
    id: 'cloudy_dusk',
    label: 'Golden Dusk Breeze',
    description: 'Warm sunset twilight glow with drifting mid-level clouds',
    weatherOverride: {
      temperatureC: 19,
      feelsLikeC: 18,
      humidityPct: 62,
      windKmh: 24,
      windGustsKmh: 34,
      windDirectionDeg: 280,
      rainMm: 0,
      precipitationProbabilityPct: 20,
      cloudCoverPct: 60,
      cloudCoverLowPct: 35,
      cloudCoverMidPct: 58,
      cloudCoverHighPct: 40,
      weatherCode: 2,
      isDay: true,
      localTimeIso: '2026-11-26T17:35',
      sunriseIso: '2026-11-26T06:35',
      sunsetIso: '2026-11-26T17:45',
      conditionLabel: 'Partly cloudy dusk',
    },
  },
  {
    id: 'night_heavy_rain_wind',
    label: 'Night · Rain & Heavy Wind',
    description: 'Dark stormy night with wind-whipped diagonal rain & gusts',
    weatherOverride: {
      temperatureC: 14,
      feelsLikeC: 11,
      humidityPct: 91,
      windKmh: 46,
      windGustsKmh: 62,
      windDirectionDeg: 245,
      rainMm: 6.4,
      precipitationProbabilityPct: 95,
      cloudCoverPct: 94,
      cloudCoverLowPct: 90,
      cloudCoverMidPct: 75,
      cloudCoverHighPct: 50,
      weatherCode: 65,
      isDay: false,
      localTimeIso: '2026-11-26T22:30',
      conditionLabel: 'Heavy rain & strong wind',
    },
  },
  {
    id: 'storm_lightning',
    label: 'Thunderstorm',
    description: 'Cumulonimbus storm cells, branching lightning & driving rain',
    weatherOverride: {
      temperatureC: 18,
      feelsLikeC: 17,
      humidityPct: 88,
      windKmh: 38,
      windGustsKmh: 54,
      windDirectionDeg: 210,
      rainMm: 8.2,
      precipitationProbabilityPct: 98,
      cloudCoverPct: 98,
      cloudCoverLowPct: 92,
      cloudCoverMidPct: 85,
      cloudCoverHighPct: 70,
      weatherCode: 95,
      isDay: false,
      localTimeIso: '2026-11-26T21:00',
      conditionLabel: 'Thunderstorm',
    },
  },
  {
    id: 'starry_night',
    label: 'Starry Night',
    description: 'Deep midnight sky with crescent moon, twinkling stars & meteors',
    weatherOverride: {
      temperatureC: 12,
      feelsLikeC: 11,
      humidityPct: 58,
      windKmh: 8,
      windGustsKmh: 12,
      windDirectionDeg: 45,
      rainMm: 0,
      precipitationProbabilityPct: 0,
      cloudCoverPct: 10,
      cloudCoverLowPct: 5,
      cloudCoverMidPct: 5,
      cloudCoverHighPct: 10,
      weatherCode: 0,
      isDay: false,
      localTimeIso: '2026-11-26T23:15',
      conditionLabel: 'Clear night sky',
    },
  },
  {
    id: 'windy_snow',
    label: 'Windy Snowfall',
    description: 'Swirling bokeh snowflakes drifting across cold twilight air',
    weatherOverride: {
      temperatureC: -2,
      feelsLikeC: -7,
      humidityPct: 82,
      windKmh: 30,
      windGustsKmh: 42,
      windDirectionDeg: 330,
      rainMm: 2.1,
      precipitationProbabilityPct: 85,
      cloudCoverPct: 88,
      cloudCoverLowPct: 80,
      cloudCoverMidPct: 65,
      cloudCoverHighPct: 40,
      weatherCode: 73,
      isDay: false,
      localTimeIso: '2026-11-26T20:15',
      conditionLabel: 'Snowfall',
    },
  },
];

export function resolveEffectiveWeather(
  liveWeather: WeatherSnapshot,
  preset: AtmospherePresetId
): WeatherSnapshot {
  if (preset === 'live') return liveWeather;
  const found = ATMOSPHERE_PRESETS.find((p) => p.id === preset);
  return found?.weatherOverride ?? liveWeather;
}

export function deriveAtmosphereScene(weather: WeatherSnapshot): AtmosphereScene {
  const timeOfDay = deriveTimeOfDay(
    weather.localTimeIso,
    weather.isDay,
    weather.sunriseIso,
    weather.sunsetIso
  );
  const weatherKind = classifyWeatherKind(weather);
  const localClockLabel = formatLocalClock(weather.localTimeIso);

  const windKmh = weather.windKmh ?? 10;
  const gustKmh = weather.windGustsKmh ?? windKmh;
  const effectiveWind = Math.max(windKmh, gustKmh * 0.78);
  const windSpeedNorm = Math.max(0.06, Math.min(1, effectiveWind / 52));
  const windAngleDeg = Math.round(5 + windSpeedNorm * 35); // 7° calm -> 40° heavy gale slant

  const rainMm = weather.rainMm ?? 0;
  let rainIntensity = 0;
  if (weatherKind === 'storm') {
    rainIntensity = Math.max(0.8, Math.min(1, 0.75 + rainMm / 12));
  } else if (weatherKind === 'heavy_rain') {
    rainIntensity = Math.max(0.84, Math.min(1, 0.78 + rainMm / 10));
  } else if (weatherKind === 'rain') {
    rainIntensity = Math.max(0.42, Math.min(0.75, 0.44 + rainMm / 8));
  }

  const snowIntensity = weatherKind === 'snow' ? 0.8 : 0;
  const fogIntensity = weatherKind === 'fog' ? 0.82 : weatherKind === 'overcast' ? 0.25 : 0.08;
  const lightningActive = weatherKind === 'storm';

  const cloudDensity =
    typeof weather.cloudCoverPct === 'number' && Number.isFinite(weather.cloudCoverPct)
      ? Math.max(0.08, Math.min(1, weather.cloudCoverPct / 100))
      : weatherKind === 'storm' || weatherKind === 'heavy_rain' || weatherKind === 'overcast'
        ? 0.92
        : weatherKind === 'rain' || weatherKind === 'snow' || weatherKind === 'fog'
          ? 0.78
          : weatherKind === 'partly_cloudy'
            ? 0.48
            : 0.16;

  const isNight = timeOfDay === 'night';
  const starsOpacity = isNight
    ? Math.max(0.04, Math.min(0.95, (1 - cloudDensity * 0.88) * (rainIntensity > 0.2 ? 0.12 : 1)))
    : 0;

  const celestialMode: 'sun' | 'moon' | 'none' =
    weatherKind === 'storm' || weatherKind === 'heavy_rain' || cloudDensity > 0.88
      ? 'none'
      : isNight
        ? 'moon'
        : 'sun';

  // Choose luminous sunlit morning/day landscape vs dark storm/night landscape
  const useMorningDayPhoto =
    !isNight && weatherKind !== 'storm' && weatherKind !== 'heavy_rain';
  const backdropVariant: 'morning_day' | 'storm_night' = useMorningDayPhoto
    ? 'morning_day'
    : 'storm_night';

  let skyGradient: [string, string, string];
  let photoOpacity = 0.72;
  let photoFilter = 'brightness(0.92) saturate(1.04)';

  if (weatherKind === 'storm') {
    skyGradient = isNight
      ? ['#020810', '#061522', '#0b2230']
      : ['#091724', '#142c40', '#1e3e52'];
    photoOpacity = isNight ? 0.66 : 0.72;
    photoFilter = isNight ? 'brightness(0.68) contrast(1.14)' : 'brightness(0.86) contrast(1.08)';
  } else if (weatherKind === 'heavy_rain' || weatherKind === 'rain') {
    skyGradient = isNight
      ? ['#020912', '#071726', '#0d2334']
      : timeOfDay === 'morning'
        ? ['#1b3752', '#2d516b', '#416578']
        : timeOfDay === 'dusk'
          ? ['#182336', '#2c3c52', '#3a4b5c']
          : ['#142f47', '#234761', '#345c73'];
    photoOpacity = isNight ? 0.54 : 0.62;
    photoFilter = isNight
      ? 'brightness(0.54) saturate(0.85)'
      : 'brightness(0.76) saturate(0.78) contrast(1.04)';
  } else if (weatherKind === 'snow') {
    skyGradient = isNight
      ? ['#071322', '#13283f', '#213d57']
      : ['#2a4d6b', '#466e8c', '#6b91ad'];
    photoOpacity = isNight ? 0.46 : 0.68;
    photoFilter = isNight ? 'brightness(0.58) saturate(0.55)' : 'brightness(0.92) saturate(0.45)';
  } else if (timeOfDay === 'morning') {
    // Crisp, bright golden-blue morning atmosphere!
    skyGradient = ['#0e497a', '#2c77a6', '#d6975e'];
    photoOpacity = 0.84;
    photoFilter = 'brightness(0.94) saturate(1.12) contrast(1.02)';
  } else if (timeOfDay === 'day') {
    // Crisp sunlit cerulean daytime atmosphere!
    skyGradient =
      weatherKind === 'overcast' || weatherKind === 'fog'
        ? ['#223f54', '#385c73', '#52778c']
        : ['#0b467a', '#1d6fa3', '#4999b8'];
    photoOpacity = weatherKind === 'overcast' ? 0.66 : 0.82;
    photoFilter =
      weatherKind === 'overcast'
        ? 'brightness(0.82) saturate(0.75)'
        : 'brightness(0.92) saturate(1.06) hue-rotate(-6deg)';
  } else if (timeOfDay === 'dusk') {
    // Warm amber-violet sunset dusk
    skyGradient = ['#14223b', '#423f61', '#9c5c4a'];
    photoOpacity = 0.72;
    photoFilter = 'brightness(0.76) saturate(1.22) sepia(0.22)';
  } else {
    // Clear / partly cloudy night
    skyGradient = ['#020814', '#061529', '#0c233a'];
    photoOpacity = 0.44;
    photoFilter = 'brightness(0.42) saturate(0.82) hue-rotate(8deg)';
  }

  const timeLabel =
    timeOfDay === 'morning'
      ? 'Morning'
      : timeOfDay === 'day'
        ? 'Daytime'
        : timeOfDay === 'dusk'
          ? 'Dusk'
          : 'Night';

  const weatherShort =
    weatherKind === 'storm'
      ? 'Thunderstorm'
      : weatherKind === 'heavy_rain'
        ? 'Heavy Rain'
        : weatherKind === 'rain'
          ? 'Rain'
          : weatherKind === 'snow'
            ? 'Snow'
            : weatherKind === 'fog'
              ? 'Fog & Mist'
              : weatherKind === 'overcast'
                ? 'Overcast'
                : weatherKind === 'partly_cloudy'
                  ? 'Partly Cloudy'
                  : 'Clear Sky';

  const windNote = effectiveWind >= 28 ? ' · Heavy Wind' : effectiveWind >= 18 ? ' · Breezy' : '';

  return {
    timeOfDay,
    weatherKind,
    backdropVariant,
    rainIntensity,
    snowIntensity,
    windSpeedNorm,
    windAngleDeg,
    cloudDensity,
    fogIntensity,
    lightningActive,
    starsOpacity,
    celestialMode,
    skyGradient,
    photoOpacity,
    photoFilter,
    localClockLabel,
    summaryLabel: `${timeLabel}${localClockLabel ? ` (${localClockLabel})` : ''} · ${weatherShort}${windNote}`,
  };
}
