'use client';

import React from 'react';
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Compass,
  Moon,
  Sun,
  Thermometer,
  Wind,
} from 'lucide-react';
import type { AirQualityData, AtmospherePresetId, WeatherSnapshot } from '@/lib/types';
import { ATMOSPHERE_PRESETS, type AtmosphereScene, type CloudFormationInfo } from '@/lib/weather-atmosphere';
import { resolveWeatherIconKey, type ForecastIconKey } from '@/lib/dashboard-forecast';
import { useEscapeKey } from '@/hooks/use-escape-key';

const ICON_MAP: Record<ForecastIconKey, React.ComponentType<{ className?: string }>> = {
  sun: Sun,
  moon: Moon,
  cloud_sun: CloudSun,
  cloud: Cloud,
  cloud_fog: CloudFog,
  cloud_drizzle: CloudDrizzle,
  cloud_rain: CloudRain,
  cloud_snow: CloudSnow,
  cloud_lightning: CloudLightning,
};

interface WeatherAtmosphereDrawerProps {
  open: boolean;
  airQuality: AirQualityData;
  effectiveWeather: WeatherSnapshot;
  scene: AtmosphereScene;
  cloudInfo: CloudFormationInfo;
  windReadout: string;
  windStrength: string;
  atmospherePreset: AtmospherePresetId;
  onSelectAtmospherePreset: (preset: AtmospherePresetId) => void;
  onClose: () => void;
}

export default function WeatherAtmosphereDrawer({
  open,
  airQuality,
  effectiveWeather,
  scene,
  cloudInfo,
  windReadout,
  windStrength,
  atmospherePreset,
  onSelectAtmospherePreset,
  onClose,
}: WeatherAtmosphereDrawerProps) {
  useEscapeKey(open, onClose);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#04121b]/65 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="weather-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="lg-panel w-full max-w-3xl max-h-[88vh] overflow-y-auto p-6 space-y-6">
        <div className="flex items-start justify-between gap-4 border-b border-white/15 pb-4">
          <div>
            <h2 id="weather-drawer-title" className="text-lg font-semibold text-white">
              Weather, Cloud Formation &amp; Live Atmosphere — {airQuality.city}
            </h2>
            <p className="text-xs text-white/75 mt-1">
              Active sky animation: <strong className="text-white">{scene.summaryLabel}</strong>
              {atmospherePreset !== 'live'
                ? ' (Preview Mode — switch back to Live Weather anytime)'
                : ' (Synced to real city weather & local clock)'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-full text-xs font-medium bg-white/15 hover:bg-white/25 text-white cursor-pointer"
          >
            Close
          </button>
        </div>

        {/* 4 Core Weather Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-4 rounded-2xl bg-white/10 border border-white/15 space-y-1">
            <div className="flex items-center gap-1.5 text-xs text-white/70">
              <Thermometer className="w-3.5 h-3.5" aria-hidden="true" />
              Temperature
            </div>
            <p className="text-2xl font-semibold tabular-nums">
              {effectiveWeather.temperatureC !== null ? `${effectiveWeather.temperatureC}°C` : 'N/A'}
            </p>
            <p className="text-xs text-white/75">
              Feels like{' '}
              {effectiveWeather.feelsLikeC !== null && effectiveWeather.feelsLikeC !== undefined
                ? `${effectiveWeather.feelsLikeC}°C`
                : '—'}{' '}
              · Humidity {effectiveWeather.humidityPct !== null ? `${effectiveWeather.humidityPct}%` : '—'}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-white/10 border border-white/15 space-y-1">
            <div className="flex items-center gap-1.5 text-xs text-white/70">
              <Wind className="w-3.5 h-3.5" aria-hidden="true" />
              Wind &amp; Gusts
            </div>
            <p className="text-2xl font-semibold tabular-nums">{windReadout}</p>
            <p className="text-xs text-white/75">
              {windStrength}
              {effectiveWeather.windGustsKmh ? ` · Gusts ${effectiveWeather.windGustsKmh} km/h` : ''}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-white/10 border border-white/15 space-y-1">
            <div className="flex items-center gap-1.5 text-xs text-white/70">
              <CloudRain className="w-3.5 h-3.5" aria-hidden="true" />
              Rain &amp; Precipitation
            </div>
            <p className="text-2xl font-semibold tabular-nums">
              {effectiveWeather.rainMm !== null && effectiveWeather.rainMm !== undefined
                ? `${effectiveWeather.rainMm} mm`
                : '0 mm'}
            </p>
            <p className="text-xs text-white/75">
              Rain chance:{' '}
              {effectiveWeather.precipitationProbabilityPct !== null &&
              effectiveWeather.precipitationProbabilityPct !== undefined
                ? `${effectiveWeather.precipitationProbabilityPct}%`
                : 'Low'}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-white/10 border border-white/15 space-y-1">
            <div className="flex items-center gap-1.5 text-xs text-white/70">
              <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
              Cloud Formation
            </div>
            <p className="text-lg font-semibold leading-tight">{cloudInfo.name}</p>
            <p className="text-xs text-white/75">
              {cloudInfo.coverPct !== null ? `${cloudInfo.coverPct}% total cover` : 'Live layers'} ·{' '}
              {cloudInfo.dominantLayer} layer
            </p>
          </div>
        </div>

        {/* Cloud Formation Altitude Layers */}
        <div className="p-4 rounded-2xl bg-white/8 border border-white/15 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-white/80">
              Cloud Formation &amp; Vertical Layers
            </p>
            <span className="text-xs text-white/75">{cloudInfo.summary}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { label: 'Low Clouds (< 2 km)', pct: effectiveWeather.cloudCoverLowPct },
              { label: 'Mid Clouds (2–6 km)', pct: effectiveWeather.cloudCoverMidPct },
              { label: 'High Cirrus (> 6 km)', pct: effectiveWeather.cloudCoverHighPct },
            ].map((layer) => {
              const val = typeof layer.pct === 'number' ? layer.pct : 0;
              return (
                <div key={layer.label} className="space-y-1.5">
                  <div className="flex justify-between text-xs text-white/85">
                    <span>{layer.label}</span>
                    <span className="tabular-nums font-medium">
                      {typeof layer.pct === 'number' ? `${layer.pct}%` : '—'}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-white/85 transition-all"
                      style={{ width: `${Math.min(100, Math.max(0, val))}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 6-Day Predicted Weather Breakdown */}
        {airQuality.dailyWeather && airQuality.dailyWeather.length > 0 && (
          <div className="space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-white/80">
              6-Day Predicted Weather
            </p>
            <div className="divide-y divide-white/12 rounded-2xl bg-white/8 border border-white/15 px-4">
              {airQuality.dailyWeather.map((day) => {
                const DayIcon = ICON_MAP[resolveWeatherIconKey(day.weatherCode, true)];
                return (
                  <div
                    key={day.date}
                    className="py-2.5 grid grid-cols-12 items-center gap-2 text-xs sm:text-sm"
                  >
                    <span className="col-span-3 font-semibold text-white">{day.dayLabel}</span>
                    <div className="col-span-4 flex items-center gap-2 text-white/85 min-w-0">
                      <DayIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{day.conditionLabel || 'Variable'}</span>
                    </div>
                    <span className="col-span-2 text-right tabular-nums text-sky-200">
                      {day.precipitationProbabilityPct !== null
                        ? `${day.precipitationProbabilityPct}% rain`
                        : '—'}
                    </span>
                    <span className="col-span-3 text-right tabular-nums font-medium text-white">
                      {day.tempMaxC !== null ? `${day.tempMaxC}°` : '—'}{' '}
                      <span className="text-white/60">
                        / {day.tempMinC !== null ? `${day.tempMinC}°` : '—'}
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Background Weather & Time Animation Switcher */}
        <div className="space-y-2.5 pt-2 border-t border-white/15">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-white/80 flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5" aria-hidden="true" />
              Background Weather &amp; Time Animation
            </p>
            <span className="text-xs text-white/65">
              Automatically matches live city local time; click any scene to preview
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {ATMOSPHERE_PRESETS.map((preset) => {
              const selected = atmospherePreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectAtmospherePreset(preset.id)}
                  aria-pressed={selected}
                  className={`text-left p-3 rounded-xl border transition cursor-pointer ${
                    selected
                      ? 'bg-white text-[#04121b] border-white'
                      : 'bg-white/10 text-white border-white/18 hover:bg-white/18'
                  }`}
                >
                  <p className="text-xs font-semibold">{preset.label}</p>
                  <p
                    className={`text-[11px] mt-0.5 leading-snug ${
                      selected ? 'text-[#04121b]/75' : 'text-white/70'
                    }`}
                  >
                    {preset.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
