import { NextRequest, NextResponse } from 'next/server';
import type { AirQualityData, DailyAqiHistoryPoint, HourlyAqiPoint } from '@/lib/types';
import { analyzeAqiHistory } from '@/lib/aqi-history';

function weatherCodeToLabel(code: number | null | undefined): string | null {
  if (typeof code !== 'number' || !Number.isFinite(code)) return null;
  if (code === 0) return 'Clear sky';
  if (code <= 3) return 'Partly cloudy';
  if (code === 45 || code === 48) return 'Fog or haze';
  if (code >= 51 && code <= 57) return 'Light drizzle';
  if (code >= 61 && code <= 67) return 'Rain';
  if (code >= 71 && code <= 77) return 'Snow';
  if (code >= 80 && code <= 82) return 'Rain showers';
  if (code >= 95) return 'Thunderstorm';
  return 'Variable conditions';
}

function sanitizeCityInput(raw: string): string {
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, 100);
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const rawCity = searchParams.get('city');
  const rawLat = searchParams.get('lat');
  const rawLon = searchParams.get('lon');

  let latitude: number | null = null;
  let longitude: number | null = null;
  let resolvedCity = '';
  let resolvedRegion = '';
  let resolvedCountry = '';

  try {
    if (rawLat !== null && rawLon !== null) {
      const parsedLat = Number(rawLat);
      const parsedLon = Number(rawLon);
      if (
        !Number.isFinite(parsedLat) ||
        !Number.isFinite(parsedLon) ||
        parsedLat < -90 ||
        parsedLat > 90 ||
        parsedLon < -180 ||
        parsedLon > 180
      ) {
        return NextResponse.json(
          { error: 'Coordinates must be valid latitude (-90..90) and longitude (-180..180).' },
          { status: 400 }
        );
      }
      latitude = parsedLat;
      longitude = parsedLon;
      resolvedCity = sanitizeCityInput(rawCity || 'Selected Location');
    } else if (rawCity) {
      const city = sanitizeCityInput(rawCity);
      if (city.length < 2) {
        return NextResponse.json(
          { error: 'Please enter a city name with at least 2 characters.' },
          { status: 400 }
        );
      }

      const geoUrl = new URL('https://geocoding-api.open-meteo.com/v1/search');
      geoUrl.searchParams.set('name', city);
      geoUrl.searchParams.set('count', '1');
      geoUrl.searchParams.set('language', 'en');
      geoUrl.searchParams.set('format', 'json');

      const geoRes = await fetch(geoUrl.toString(), {
        signal: AbortSignal.timeout(7000),
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });

      if (!geoRes.ok) {
        return NextResponse.json(
          { error: 'Location lookup service is temporarily unavailable.' },
          { status: 502 }
        );
      }

      const geoData = (await geoRes.json()) as {
        results?: Array<{
          name: string;
          admin1?: string;
          country?: string;
          latitude: number;
          longitude: number;
        }>;
      };

      const match = geoData.results?.[0];
      if (!match) {
        return NextResponse.json(
          {
            error: `We could not find "${city}". Try a nearby major city, or enter your local AQI manually.`,
          },
          { status: 404 }
        );
      }

      latitude = match.latitude;
      longitude = match.longitude;
      resolvedCity = match.name;
      resolvedRegion = match.admin1 || '';
      resolvedCountry = match.country || '';
    } else {
      return NextResponse.json(
        { error: 'Provide either a city name or latitude/longitude.' },
        { status: 400 }
      );
    }

    const aqiUrl = new URL('https://air-quality-api.open-meteo.com/v1/air-quality');
    aqiUrl.searchParams.set('latitude', String(latitude));
    aqiUrl.searchParams.set('longitude', String(longitude));
    aqiUrl.searchParams.set(
      'current',
      [
        'us_aqi',
        'pm2_5',
        'pm10',
        'ozone',
        'nitrogen_dioxide',
        'sulphur_dioxide',
        'uv_index',
        'alder_pollen',
        'birch_pollen',
        'grass_pollen',
        'mugwort_pollen',
        'olive_pollen',
        'ragweed_pollen',
      ].join(',')
    );
    aqiUrl.searchParams.set('hourly', 'us_aqi,pm2_5');
    aqiUrl.searchParams.set('timezone', 'auto');
    aqiUrl.searchParams.set('past_days', '6');
    aqiUrl.searchParams.set('forecast_days', '1');

    const weatherUrl = new URL('https://api.open-meteo.com/v1/forecast');
    weatherUrl.searchParams.set('latitude', String(latitude));
    weatherUrl.searchParams.set('longitude', String(longitude));
    weatherUrl.searchParams.set(
      'current',
      [
        'temperature_2m',
        'apparent_temperature',
        'relative_humidity_2m',
        'is_day',
        'precipitation',
        'rain',
        'weather_code',
        'cloud_cover',
        'cloud_cover_low',
        'cloud_cover_mid',
        'cloud_cover_high',
        'wind_speed_10m',
        'wind_direction_10m',
        'wind_gusts_10m',
      ].join(',')
    );
    weatherUrl.searchParams.set(
      'hourly',
      [
        'temperature_2m',
        'precipitation_probability',
        'precipitation',
        'weather_code',
        'cloud_cover',
        'wind_speed_10m',
        'is_day',
      ].join(',')
    );
    weatherUrl.searchParams.set(
      'daily',
      [
        'weather_code',
        'temperature_2m_max',
        'temperature_2m_min',
        'precipitation_sum',
        'precipitation_probability_max',
        'wind_speed_10m_max',
        'uv_index_max',
        'sunrise',
        'sunset',
      ].join(',')
    );
    weatherUrl.searchParams.set('forecast_days', '7');
    weatherUrl.searchParams.set('timezone', 'auto');

    const [aqiRes, weatherRes] = await Promise.all([
      fetch(aqiUrl.toString(), {
        signal: AbortSignal.timeout(7000),
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      }),
      fetch(weatherUrl.toString(), {
        signal: AbortSignal.timeout(7000),
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      }).catch(() => null),
    ]);

    if (!aqiRes.ok) {
      return NextResponse.json(
        { error: 'Live air quality data is currently unavailable for this location.' },
        { status: 502 }
      );
    }

    const aqiJson = (await aqiRes.json()) as {
      current?: {
        us_aqi?: number | null;
        pm2_5?: number | null;
        pm10?: number | null;
        ozone?: number | null;
        nitrogen_dioxide?: number | null;
        sulphur_dioxide?: number | null;
        uv_index?: number | null;
        alder_pollen?: number | null;
        birch_pollen?: number | null;
        grass_pollen?: number | null;
        mugwort_pollen?: number | null;
        olive_pollen?: number | null;
        ragweed_pollen?: number | null;
      };
      hourly?: {
        time?: string[];
        us_aqi?: Array<number | null>;
        pm2_5?: Array<number | null>;
      };
    };

    interface WeatherApiResponse {
      current?: {
        time?: string | null;
        temperature_2m?: number | null;
        apparent_temperature?: number | null;
        relative_humidity_2m?: number | null;
        is_day?: number | null;
        precipitation?: number | null;
        rain?: number | null;
        weather_code?: number | null;
        cloud_cover?: number | null;
        cloud_cover_low?: number | null;
        cloud_cover_mid?: number | null;
        cloud_cover_high?: number | null;
        wind_speed_10m?: number | null;
        wind_direction_10m?: number | null;
        wind_gusts_10m?: number | null;
      };
      hourly?: {
        time?: string[];
        temperature_2m?: Array<number | null>;
        precipitation_probability?: Array<number | null>;
        precipitation?: Array<number | null>;
        weather_code?: Array<number | null>;
        cloud_cover?: Array<number | null>;
        wind_speed_10m?: Array<number | null>;
        is_day?: Array<number | null>;
      };
      daily?: {
        time?: string[];
        weather_code?: Array<number | null>;
        temperature_2m_max?: Array<number | null>;
        temperature_2m_min?: Array<number | null>;
        precipitation_sum?: Array<number | null>;
        precipitation_probability_max?: Array<number | null>;
        wind_speed_10m_max?: Array<number | null>;
        uv_index_max?: Array<number | null>;
        sunrise?: string[];
        sunset?: string[];
      };
    }

    let weatherJson: WeatherApiResponse | null = null;

    if (weatherRes && weatherRes.ok) {
      weatherJson = (await weatherRes.json()) as WeatherApiResponse;
    }

    const times = aqiJson.hourly?.time ?? [];
    const hourlyAqi = aqiJson.hourly?.us_aqi ?? [];
    const hourlyPm25 = aqiJson.hourly?.pm2_5 ?? [];

    const currentLocalTime = weatherJson?.current?.time ?? null;
    const todayDateStr =
      (currentLocalTime ? currentLocalTime.split('T')[0] : null) ??
      (times.length > 0 ? times[times.length - 1].split('T')[0] : null);

    // Group 7-day real hourly AQI history by calendar date
    const byDate = new Map<string, { aqis: number[]; pm25s: number[] }>();
    const hourly: HourlyAqiPoint[] = [];
    const hourlyAqiHistory: HourlyAqiPoint[] = [];

    for (let i = 0; i < times.length; i++) {
      const timeStr = times[i];
      const [datePart, rawHour] = timeStr.split('T');
      const hourPart = rawHour?.slice(0, 5) ?? '';
      const hourNum = Number(hourPart.slice(0, 2));
      const aqiVal = hourlyAqi[i];
      const pmVal = hourlyPm25[i];

      if (typeof aqiVal === 'number' && Number.isFinite(aqiVal) && datePart) {
        let bucket = byDate.get(datePart);
        if (!bucket) {
          bucket = { aqis: [], pm25s: [] };
          byDate.set(datePart, bucket);
        }
        bucket.aqis.push(Math.round(aqiVal));
        if (typeof pmVal === 'number' && Number.isFinite(pmVal)) {
          bucket.pm25s.push(Math.round(pmVal * 10) / 10);
        }

        // Collect today's checkpoints
        if (datePart === todayDateStr && Number.isFinite(hourNum) && hourNum % 2 === 0) {
          const point: HourlyAqiPoint = {
            time: timeStr,
            hourLabel: hourPart,
            aqi: Math.round(aqiVal),
            pm25:
              typeof pmVal === 'number' && Number.isFinite(pmVal)
                ? Math.round(pmVal * 10) / 10
                : null,
          };
          hourlyAqiHistory.push(point);
          if (hourNum >= 6 && hourNum <= 22) {
            hourly.push(point);
          }
        }
      }
    }

    const dayNamesShort = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const sortedDates = Array.from(byDate.keys()).sort();
    const dailyAqiHistory: DailyAqiHistoryPoint[] = sortedDates.slice(-7).map((dateStr) => {
      const bucket = byDate.get(dateStr)!;
      const peakAqi = Math.max(...bucket.aqis);
      const minAqi = Math.min(...bucket.aqis);
      const avgAqi = Math.round(bucket.aqis.reduce((s, v) => s + v, 0) / bucket.aqis.length);
      const peakPm25 = bucket.pm25s.length > 0 ? Math.max(...bucket.pm25s) : null;
      const isToday = dateStr === todayDateStr;
      const parts = dateStr.split('-').map(Number);
      const dayLabel = isToday
        ? 'Today'
        : parts.length === 3
          ? dayNamesShort[new Date(Date.UTC(parts[0], parts[1] - 1, parts[2])).getUTCDay()]
          : dateStr.slice(5);
      return {
        date: dateStr,
        dayLabel,
        peakAqi,
        avgAqi,
        minAqi,
        peakPm25,
        isToday,
      };
    });

    // Parse upcoming 24-hour weather checkpoints starting near current local hour
    const hourlyWeather: NonNullable<AirQualityData['hourlyWeather']> = [];
    const wTimes = weatherJson?.hourly?.time ?? [];
    const wTemps = weatherJson?.hourly?.temperature_2m ?? [];
    const wPrecipProb = weatherJson?.hourly?.precipitation_probability ?? [];
    const wPrecipMm = weatherJson?.hourly?.precipitation ?? [];
    const wCodes = weatherJson?.hourly?.weather_code ?? [];
    const wClouds = weatherJson?.hourly?.cloud_cover ?? [];
    const wWind = weatherJson?.hourly?.wind_speed_10m ?? [];
    const wIsDay = weatherJson?.hourly?.is_day ?? [];

    const currentPrefix = currentLocalTime ? currentLocalTime.slice(0, 13) : null;
    let startIdx = currentPrefix ? wTimes.findIndex((t) => t.startsWith(currentPrefix)) : 0;
    if (startIdx < 0) startIdx = 0;

    let currentHourPrecipProb: number | null = null;
    if (
      typeof wPrecipProb[startIdx] === 'number' &&
      Number.isFinite(wPrecipProb[startIdx] as number)
    ) {
      currentHourPrecipProb = Math.round(wPrecipProb[startIdx] as number);
    }

    // Collect 6 checkpoints spaced every 3 hours across the next 15-18 hours
    for (let offset = 0; offset < 18 && hourlyWeather.length < 6; offset += 3) {
      const idx = startIdx + offset;
      if (idx >= wTimes.length) break;
      const tStr = wTimes[idx];
      const hLabel = tStr.split('T')[1]?.slice(0, 5) ?? `${offset}h`;
      const tempVal = wTemps[idx];
      const probVal = wPrecipProb[idx];
      const mmVal = wPrecipMm[idx];
      const windVal = wWind[idx];
      const cloudVal = wClouds[idx];
      const codeVal = wCodes[idx];
      hourlyWeather.push({
        time: tStr,
        hourLabel: offset === 0 ? 'Now' : hLabel,
        temperatureC:
          typeof tempVal === 'number' && Number.isFinite(tempVal) ? Math.round(tempVal) : null,
        precipitationProbabilityPct:
          typeof probVal === 'number' && Number.isFinite(probVal) ? Math.round(probVal) : null,
        precipitationMm:
          typeof mmVal === 'number' && Number.isFinite(mmVal) ? Math.round(mmVal * 10) / 10 : null,
        windKmh:
          typeof windVal === 'number' && Number.isFinite(windVal) ? Math.round(windVal) : null,
        cloudCoverPct:
          typeof cloudVal === 'number' && Number.isFinite(cloudVal) ? Math.round(cloudVal) : null,
        weatherCode: typeof codeVal === 'number' && Number.isFinite(codeVal) ? codeVal : null,
        conditionLabel: weatherCodeToLabel(codeVal),
        isDay: wIsDay[idx] === 1,
      });
    }

    // Parse 6-day predicted daily weather
    const dailyWeather: NonNullable<AirQualityData['dailyWeather']> = [];
    const dTimes = weatherJson?.daily?.time ?? [];
    const dCodes = weatherJson?.daily?.weather_code ?? [];
    const dMax = weatherJson?.daily?.temperature_2m_max ?? [];
    const dMin = weatherJson?.daily?.temperature_2m_min ?? [];
    const dSum = weatherJson?.daily?.precipitation_sum ?? [];
    const dProb = weatherJson?.daily?.precipitation_probability_max ?? [];
    const dWind = weatherJson?.daily?.wind_speed_10m_max ?? [];

    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    for (let i = 0; i < Math.min(6, dTimes.length); i++) {
      const dateStr = dTimes[i];
      const parts = dateStr.split('-').map(Number);
      const dayLabel =
        i === 0
          ? 'Today'
          : parts.length === 3
            ? dayNames[new Date(Date.UTC(parts[0], parts[1] - 1, parts[2])).getUTCDay()]
            : `Day ${i + 1}`;
      const maxVal = dMax[i];
      const minVal = dMin[i];
      const probVal = dProb[i];
      const sumVal = dSum[i];
      const windVal = dWind[i];
      const codeVal = dCodes[i];
      dailyWeather.push({
        date: dateStr,
        dayLabel,
        tempMaxC:
          typeof maxVal === 'number' && Number.isFinite(maxVal) ? Math.round(maxVal) : null,
        tempMinC:
          typeof minVal === 'number' && Number.isFinite(minVal) ? Math.round(minVal) : null,
        precipitationProbabilityPct:
          typeof probVal === 'number' && Number.isFinite(probVal) ? Math.round(probVal) : null,
        precipitationSumMm:
          typeof sumVal === 'number' && Number.isFinite(sumVal) ? Math.round(sumVal * 10) / 10 : null,
        windMaxKmh:
          typeof windVal === 'number' && Number.isFinite(windVal) ? Math.round(windVal) : null,
        weatherCode: typeof codeVal === 'number' && Number.isFinite(codeVal) ? codeVal : null,
        conditionLabel: weatherCodeToLabel(codeVal),
      });
    }

    const currentAqi =
      typeof aqiJson.current?.us_aqi === 'number' && Number.isFinite(aqiJson.current.us_aqi)
        ? Math.round(aqiJson.current.us_aqi)
        : null;

    const currentPm25 =
      typeof aqiJson.current?.pm2_5 === 'number' && Number.isFinite(aqiJson.current.pm2_5)
        ? Math.round(aqiJson.current.pm2_5 * 10) / 10
        : null;

    const currentPm10 =
      typeof aqiJson.current?.pm10 === 'number' && Number.isFinite(aqiJson.current.pm10)
        ? Math.round(aqiJson.current.pm10 * 10) / 10
        : null;

    const rawRain = weatherJson?.current?.rain ?? weatherJson?.current?.precipitation;
    const rainMm =
      typeof rawRain === 'number' && Number.isFinite(rawRain)
        ? Math.round(rawRain * 10) / 10
        : null;

    const historyAnalysis = analyzeAqiHistory(
      currentAqi,
      currentPm25,
      hourlyAqiHistory,
      dailyAqiHistory
    );

    const numOrNull = (v: number | null | undefined, decimals = 1): number | null =>
      typeof v === 'number' && Number.isFinite(v)
        ? Math.round(v * 10 ** decimals) / 10 ** decimals
        : null;

    const pollenGrass = numOrNull(aqiJson.current?.grass_pollen, 1);
    const pollenBirch = numOrNull(aqiJson.current?.birch_pollen, 1);
    const pollenAlder = numOrNull(aqiJson.current?.alder_pollen, 1);
    const pollenMugwort = numOrNull(aqiJson.current?.mugwort_pollen, 1);
    const pollenOlive = numOrNull(aqiJson.current?.olive_pollen, 1);
    const pollenRagweed = numOrNull(aqiJson.current?.ragweed_pollen, 1);
    const hasPollenCoverage = [
      pollenGrass,
      pollenBirch,
      pollenAlder,
      pollenMugwort,
      pollenOlive,
      pollenRagweed,
    ].some((val) => val !== null);

    const payload: AirQualityData = {
      city: resolvedCity,
      region: resolvedRegion || undefined,
      country: resolvedCountry || undefined,
      latitude,
      longitude,
      aqi: currentAqi,
      pm25: currentPm25,
      pm10: currentPm10,
      pollutants: {
        ozoneUgM3: numOrNull(aqiJson.current?.ozone, 1),
        no2UgM3: numOrNull(aqiJson.current?.nitrogen_dioxide, 1),
        so2UgM3: numOrNull(aqiJson.current?.sulphur_dioxide, 1),
        uvIndex: numOrNull(aqiJson.current?.uv_index, 1),
        uvIndexMax: numOrNull(weatherJson?.daily?.uv_index_max?.[0], 1),
        pollen: {
          available: hasPollenCoverage,
          grass: pollenGrass,
          birch: pollenBirch,
          alder: pollenAlder,
          mugwort: pollenMugwort,
          olive: pollenOlive,
          ragweed: pollenRagweed,
        },
      },
      weather: {
        temperatureC:
          typeof weatherJson?.current?.temperature_2m === 'number'
            ? Math.round(weatherJson.current.temperature_2m)
            : null,
        feelsLikeC:
          typeof weatherJson?.current?.apparent_temperature === 'number'
            ? Math.round(weatherJson.current.apparent_temperature)
            : null,
        humidityPct:
          typeof weatherJson?.current?.relative_humidity_2m === 'number'
            ? Math.round(weatherJson.current.relative_humidity_2m)
            : null,
        windKmh:
          typeof weatherJson?.current?.wind_speed_10m === 'number'
            ? Math.round(weatherJson.current.wind_speed_10m)
            : null,
        windGustsKmh:
          typeof weatherJson?.current?.wind_gusts_10m === 'number'
            ? Math.round(weatherJson.current.wind_gusts_10m)
            : null,
        windDirectionDeg:
          typeof weatherJson?.current?.wind_direction_10m === 'number'
            ? Math.round(weatherJson.current.wind_direction_10m)
            : null,
        rainMm,
        precipitationProbabilityPct: currentHourPrecipProb,
        cloudCoverPct:
          typeof weatherJson?.current?.cloud_cover === 'number'
            ? Math.round(weatherJson.current.cloud_cover)
            : null,
        cloudCoverLowPct:
          typeof weatherJson?.current?.cloud_cover_low === 'number'
            ? Math.round(weatherJson.current.cloud_cover_low)
            : null,
        cloudCoverMidPct:
          typeof weatherJson?.current?.cloud_cover_mid === 'number'
            ? Math.round(weatherJson.current.cloud_cover_mid)
            : null,
        cloudCoverHighPct:
          typeof weatherJson?.current?.cloud_cover_high === 'number'
            ? Math.round(weatherJson.current.cloud_cover_high)
            : null,
        weatherCode:
          typeof weatherJson?.current?.weather_code === 'number'
            ? weatherJson.current.weather_code
            : null,
        isDay:
          typeof weatherJson?.current?.is_day === 'number'
            ? weatherJson.current.is_day === 1
            : null,
        localTimeIso: currentLocalTime,
        sunriseIso: weatherJson?.daily?.sunrise?.[0] ?? null,
        sunsetIso: weatherJson?.daily?.sunset?.[0] ?? null,
        conditionLabel: weatherCodeToLabel(weatherJson?.current?.weather_code),
      },
      hourly,
      hourlyAqiHistory,
      dailyAqiHistory,
      aqiRecords: historyAnalysis.records,
      hourlyWeather,
      dailyWeather,
      source: currentAqi !== null ? 'live' : 'unavailable',
      sourceLabel:
        currentAqi !== null
          ? 'Live Model Data · Open-Meteo Air Quality & Weather'
          : 'Live AQI reading unavailable for this location',
      updatedAt: new Date().toISOString(),
    };

    return NextResponse.json(payload);
  } catch {
    return NextResponse.json(
      {
        error:
          'Could not fetch live AQI right now (network timeout or offline). You can enter your AQI manually or load a clearly labeled Demo Scenario.',
      },
      { status: 503 }
    );
  }
}
