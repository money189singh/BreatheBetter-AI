'use client';

import { useCallback, useState } from 'react';
import type { AirQualityData, AtmospherePresetId } from '@/lib/types';

function buildUnavailableAirQuality(
  city: string,
  sourceLabel: string,
  errorMessage?: string
): AirQualityData {
  return {
    city,
    aqi: null,
    pm25: null,
    pm10: null,
    weather: {
      temperatureC: null,
      humidityPct: null,
      windKmh: null,
      conditionLabel: null,
    },
    hourly: [],
    source: 'unavailable',
    sourceLabel,
    updatedAt: new Date().toISOString(),
    ...(errorMessage ? { errorMessage } : {}),
  };
}

export function useAqiFeed(defaultCity: string) {
  const [airQuality, setAirQuality] = useState<AirQualityData>(() =>
    buildUnavailableAirQuality(defaultCity, 'Checking live air quality...')
  );
  const [loadingAqi, setLoadingAqi] = useState(false);
  const [liveAqiError, setLiveAqiError] = useState<string | null>(null);
  const [atmospherePreset, setAtmospherePreset] = useState<AtmospherePresetId>('live');

  const fetchLiveAqi = useCallback(async (cityName: string) => {
    const clean = cityName.trim();
    if (!clean) return;
    setAtmospherePreset('live');
    setLoadingAqi(true);
    setLiveAqiError(null);
    try {
      const res = await fetch(`/api/aqi?city=${encodeURIComponent(clean)}`);
      const data = await res.json();
      if (!res.ok) {
        const msg =
          typeof data?.error === 'string'
            ? data.error
            : 'Live AQI data is currently unavailable.';
        setLiveAqiError(msg);
        setAirQuality(
          buildUnavailableAirQuality(
            clean,
            'Live AQI feed unavailable — enter manual AQI or load a Demo Scenario',
            msg
          )
        );
        return;
      }
      setAirQuality(data as AirQualityData);
    } catch {
      const msg =
        'Unable to reach live AQI data right now. You can enter a manual AQI reading or open a clearly labeled Demo Scenario.';
      setLiveAqiError(msg);
      setAirQuality(
        buildUnavailableAirQuality(
          clean,
          'Offline / unavailable — enter manual AQI or load Demo Mode',
          msg
        )
      );
    } finally {
      setLoadingAqi(false);
    }
  }, []);

  const applyManualAqi = useCallback(
    (data: { city: string; aqi: number; pm25: number | null; pm10: number | null }) => {
      setLiveAqiError(null);
      setAirQuality({
        city: data.city,
        aqi: data.aqi,
        pm25: data.pm25,
        pm10: data.pm10,
        weather: {
          temperatureC: null,
          humidityPct: null,
          windKmh: null,
          conditionLabel: null,
        },
        hourly: [],
        source: 'manual',
        sourceLabel: 'Manual Entry · User-provided AQI reading (not live sensor feed)',
        updatedAt: new Date().toISOString(),
      });
    },
    []
  );

  const applyDemoScenario = useCallback((scenario: AirQualityData) => {
    setAtmospherePreset('live');
    setLiveAqiError(null);
    setAirQuality(scenario);
  }, []);

  return {
    airQuality,
    loadingAqi,
    liveAqiError,
    atmospherePreset,
    setAtmospherePreset,
    fetchLiveAqi,
    applyManualAqi,
    applyDemoScenario,
  };
}
