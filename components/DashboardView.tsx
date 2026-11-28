'use client';

import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDown,
  Award,
  CalendarClock,
  Check,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Compass,
  Droplets,
  Gauge,
  Home,
  Leaf,
  MapPin,
  MessageSquareText,
  Moon,
  Search,
  Sparkles,
  Sun,
  Sunrise,
  Thermometer,
  TrendingUp,
  Wind,
} from 'lucide-react';
import type {
  ActionPlanItem,
  ActiveTab,
  AirQualityData,
  AlertSettings,
  AtmospherePresetId,
  ExposureLogEntry,
  FamilyMemberProfile,
  UserProfile,
} from '@/lib/types';
import type { CalendarEventDraft } from '@/lib/alerts-scheduler';
import {
  classifyAqi,
  estimateExposureReduction,
  findBestOutdoorWindows,
  getVentilationDecision,
} from '@/lib/aqi-engine';
import { analyzeAqiHistory } from '@/lib/aqi-history';
import {
  calculateExposureIndicator,
  getDataStatusBadge,
} from '@/lib/dashboard-insights';
import {
  ATMOSPHERE_PRESETS,
  deriveAtmosphereScene,
  describeCloudFormation,
  describeWindStrength,
  resolveEffectiveWeather,
  windDegreesToCompass,
} from '@/lib/weather-atmosphere';
import DashboardInsightsDeck from './DashboardInsightsDeck';

interface DashboardViewProps {
  profile: UserProfile;
  airQuality: AirQualityData;
  atmospherePreset: AtmospherePresetId;
  onSelectAtmospherePreset: (preset: AtmospherePresetId) => void;
  loadingAqi: boolean;
  actions: ActionPlanItem[];
  completedActionIds: string[];
  onToggleAction: (id: string) => void;
  completedMissionIds: string[];
  onToggleMission: (id: string) => void;
  exposureLogs: ExposureLogEntry[];
  onAddExposureLog: (entry: ExposureLogEntry) => void;
  onRemoveExposureLog: (id: string) => void;
  onClearSampleExposureLogs: () => void;
  onLoadSampleExposureLogs: () => void;
  weeklyHealthScore?: number | null;
  pollutionImpactLevel?: string;
  wellnessUserName?: string;
  alertSettings: AlertSettings;
  onUpdateAlertSettings: (next: AlertSettings) => void;
  familyMembers: FamilyMemberProfile[];
  onOpenCalendarSchedule: (draft: CalendarEventDraft) => void;
  onOpenWeeklyReport: () => void;
  onRefreshLive: () => void;
  onOpenLocationModal: () => void;
  onAskAssistant: (question: string) => void;
  onNavigate: (tab: ActiveTab) => void;
}

type ForecastMode = 'hourly_weather' | 'daily_weather' | 'hourly_aqi' | 'daily_aqi';

function buildWavePath(values: number[]): { strokePath: string; fillPath: string } {
  if (values.length < 2) {
    const strokePath =
      'M0,79 C65,112 105,152 167,138 C229,124 268,62 334,58 C400,54 445,146 501,152 C557,158 612,72 668,66 C724,60 778,82 835,86';
    return {
      strokePath,
      fillPath: `${strokePath} L835,230 L0,230 Z`,
    };
  }

  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const span = Math.max(6, maxVal - minVal);
  const n = values.length;
  const points = values.map((v, idx) => {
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

function pickWeatherIcon(code: number | null | undefined, isDay = true) {
  if (code === null || code === undefined) return isDay ? CloudSun : Moon;
  if (code >= 95) return CloudLightning;
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return CloudSnow;
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return CloudRain;
  if (code >= 51 && code <= 57) return CloudDrizzle;
  if (code === 45 || code === 48) return CloudFog;
  if (code === 3) return Cloud;
  if (code === 1 || code === 2) return isDay ? CloudSun : Cloud;
  return isDay ? Sun : Moon;
}

function pickAqiIcon(aqi: number) {
  if (aqi <= 50) return Sun;
  if (aqi <= 100) return CloudSun;
  if (aqi <= 150) return Cloud;
  if (aqi <= 220) return CloudRain;
  return CloudFog;
}

function getAqiBadgeHex(aqi: number | null): string {
  if (aqi === null) return '#94a3b8';
  if (aqi <= 50) return '#34d399';
  if (aqi <= 100) return '#fbbf24';
  if (aqi <= 150) return '#fb923c';
  if (aqi <= 200) return '#f87171';
  if (aqi <= 300) return '#c084fc';
  return '#f43f5e';
}

export default function DashboardView({
  profile,
  airQuality,
  atmospherePreset,
  onSelectAtmospherePreset,
  loadingAqi,
  actions,
  completedActionIds,
  onToggleAction,
  completedMissionIds,
  onToggleMission,
  exposureLogs,
  onAddExposureLog,
  onRemoveExposureLog,
  onClearSampleExposureLogs,
  onLoadSampleExposureLogs,
  weeklyHealthScore,
  pollutionImpactLevel,
  wellnessUserName,
  alertSettings,
  onUpdateAlertSettings,
  familyMembers,
  onOpenCalendarSchedule,
  onOpenWeeklyReport,
  onOpenLocationModal,
  onAskAssistant,
  onNavigate,
}: DashboardViewProps) {
  const [quickQuestion, setQuickQuestion] = useState('');
  const [forecastMode, setForecastMode] = useState<ForecastMode>('hourly_weather');
  const [showPlanPopover, setShowPlanPopover] = useState(false);
  const [showWeatherDrawer, setShowWeatherDrawer] = useState(false);
  const [showAqiHistoryDrawer, setShowAqiHistoryDrawer] = useState(false);

  const effectiveWeather = useMemo(
    () => resolveEffectiveWeather(airQuality.weather, atmospherePreset),
    [airQuality.weather, atmospherePreset]
  );

  const scene = useMemo(() => deriveAtmosphereScene(effectiveWeather), [effectiveWeather]);
  const cloudInfo = useMemo(() => describeCloudFormation(effectiveWeather), [effectiveWeather]);
  const windCompass = windDegreesToCompass(effectiveWeather.windDirectionDeg);
  const windStrength = describeWindStrength(effectiveWeather.windKmh, effectiveWeather.windGustsKmh);

  const classification = classifyAqi(airQuality.aqi);
  const aqiHex = getAqiBadgeHex(airQuality.aqi);
  const outdoorWindows = findBestOutdoorWindows(airQuality.hourly, profile);
  const ventilation = getVentilationDecision(airQuality.aqi, profile.facilities);
  const exposure = estimateExposureReduction(actions, completedActionIds);
  const exposureIndicator = calculateExposureIndicator(airQuality.aqi, airQuality.pm25, exposure);
  const dataStatus = getDataStatusBadge(airQuality.source, airQuality.updatedAt);

  const scrollToCleanAirDeck = () => {
    const el = document.getElementById('clean-air-deck');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Compute AQI history records (uses API records if present, or analyzes locally)
  const historyAnalysis = useMemo(() => {
    const daily = airQuality.dailyAqiHistory ?? [];
    const hourlyHist = airQuality.hourlyAqiHistory ?? airQuality.hourly;
    const computed = analyzeAqiHistory(airQuality.aqi, airQuality.pm25, hourlyHist, daily);
    const records =
      airQuality.aqiRecords && airQuality.aqiRecords.length > 0
        ? airQuality.aqiRecords
        : computed.records;
    const hasActiveRecordBreak = records.some((r) => r.kind !== 'within_range');
    return {
      records,
      sevenDayPeak: computed.sevenDayPeak,
      sevenDayLow: computed.sevenDayLow,
      hasActiveRecordBreak,
      primaryRecord: records[0] ?? null,
    };
  }, [airQuality]);

  // Unified 6-slot forecast & history strip: Hourly Weather | 6-Day Weather | AQI Hourly | AQI 7-Day
  const forecastStrip = useMemo(() => {
    if (forecastMode === 'hourly_weather') {
      const src = airQuality.hourlyWeather ?? [];
      if (src.length >= 2) {
        const slots = src.slice(0, 6).map((pt) => ({
          primary: pt.temperatureC !== null ? `${pt.temperatureC}°` : '—',
          secondary:
            pt.precipitationProbabilityPct !== null && pt.precipitationProbabilityPct >= 15
              ? `Rain ${pt.precipitationProbabilityPct}%`
              : null,
          label: pt.hourLabel,
          numeric: pt.temperatureC ?? 18,
          icon: pickWeatherIcon(pt.weatherCode, pt.isDay),
          highlight: pt.hourLabel === 'Now',
        }));
        return { slots, values: slots.map((s) => s.numeric) };
      }
      const fallbackTemp = effectiveWeather.temperatureC;
      const slots = ['Now', '+3h', '+6h', '+9h', '+12h', '+15h'].map((label, i) => ({
        primary: fallbackTemp !== null ? `${fallbackTemp}°` : '—',
        secondary: null,
        label,
        numeric: fallbackTemp ?? 18,
        icon: pickWeatherIcon(effectiveWeather.weatherCode, effectiveWeather.isDay ?? true),
        highlight: i === 0,
      }));
      return { slots, values: [] as number[] };
    }

    if (forecastMode === 'daily_weather') {
      const src = airQuality.dailyWeather ?? [];
      if (src.length >= 2) {
        const slots = src.slice(0, 6).map((pt, i) => ({
          primary: pt.tempMaxC !== null ? `${pt.tempMaxC}°` : '—',
          secondary: pt.tempMinC !== null ? `Low ${pt.tempMinC}°` : null,
          label: pt.dayLabel,
          numeric: pt.tempMaxC ?? 18,
          icon: pickWeatherIcon(pt.weatherCode, true),
          highlight: i === 0,
        }));
        return { slots, values: slots.map((s) => s.numeric) };
      }
      const slots = ['Today', 'Day 2', 'Day 3', 'Day 4', 'Day 5', 'Day 6'].map((label, i) => ({
        primary: '—',
        secondary: null,
        label,
        numeric: 18,
        icon: CloudSun,
        highlight: i === 0,
      }));
      return { slots, values: [] as number[] };
    }

    if (forecastMode === 'daily_aqi') {
      const src = airQuality.dailyAqiHistory ?? [];
      if (src.length >= 2) {
        const recentSix = src.slice(-6);
        const maxPeak = Math.max(...recentSix.map((d) => d.peakAqi));
        const slots = recentSix.map((day) => ({
          primary: `${day.peakAqi}`,
          secondary: day.peakAqi === maxPeak ? `7d Peak · Avg ${day.avgAqi}` : `Avg ${day.avgAqi}`,
          label: day.dayLabel,
          numeric: day.peakAqi,
          icon: pickAqiIcon(day.peakAqi),
          highlight: day.isToday || day.peakAqi === maxPeak,
        }));
        return { slots, values: slots.map((s) => s.numeric) };
      }
      const base = airQuality.aqi;
      const slots = ['5d ago', '4d ago', '3d ago', '2d ago', 'Yest', 'Today'].map((label, i) => ({
        primary: base !== null && i === 5 ? `${base}` : '—',
        secondary: null,
        label,
        numeric: base ?? 100,
        icon: pickAqiIcon(base ?? 100),
        highlight: i === 5,
      }));
      return { slots, values: [] as number[] };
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

    const slots = aqiPoints.map((pt, i) => ({
      primary: pt.aqi !== null ? `${pt.aqi}` : '—',
      secondary: pt.aqi !== null && pt.aqi === maxAqi ? 'Peak hr' : null,
      label: pt.label,
      numeric: pt.aqi ?? 100,
      icon: pickAqiIcon(pt.aqi ?? 100),
      highlight: i === bestIdx,
    }));
    const values = hourlySrc.length >= 4 ? hourlySrc.map((h) => h.aqi) : ([] as number[]);
    return { slots, values };
  }, [
    forecastMode,
    airQuality.hourlyWeather,
    airQuality.dailyWeather,
    airQuality.dailyAqiHistory,
    airQuality.hourlyAqiHistory,
    airQuality.hourly,
    airQuality.aqi,
    effectiveWeather,
  ]);

  const { strokePath, fillPath } = useMemo(
    () => buildWavePath(forecastStrip.values),
    [forecastStrip.values]
  );

  // Dynamic two-line atmospheric headline reflecting live morning/day/dusk/night + weather + AQI
  const [line1, line2] = useMemo(() => {
    if (loadingAqi) return ['Checking Live', 'Weather & Air'];
    const windHeavy =
      (effectiveWeather.windKmh ?? 0) >= 28 || (effectiveWeather.windGustsKmh ?? 0) >= 40;
    if (scene.weatherKind === 'storm') {
      return ['Thunderstorm', windHeavy ? 'with Heavy Wind' : 'with Heavy Rain'];
    }
    if (scene.weatherKind === 'heavy_rain') {
      return ['Heavy Rain', windHeavy ? 'with Fast Wind' : 'across the City'];
    }
    if (scene.weatherKind === 'rain') {
      return ['Rain Showers', windHeavy ? 'with Strong Wind' : 'in the Forecast'];
    }
    if (scene.weatherKind === 'snow') {
      return ['Winter Snow', windHeavy ? 'with Brisk Wind' : 'and Cold Air'];
    }
    if (airQuality.aqi !== null && airQuality.aqi > 200) {
      return [
        'Severe Smog',
        scene.timeOfDay === 'morning' ? 'this Morning' : 'Stay Protected',
      ];
    }
    if (airQuality.aqi !== null && airQuality.aqi > 150) {
      return [
        'Unhealthy Air',
        scene.timeOfDay === 'morning'
          ? 'on Bright Morning'
          : scene.timeOfDay === 'day'
            ? 'with Urban Haze'
            : 'on Calm Night',
      ];
    }
    if (scene.timeOfDay === 'morning') {
      return [
        scene.weatherKind === 'clear' ? 'Bright Morning' : 'Crisp Morning',
        windHeavy ? 'with Brisk Wind' : 'with Fresh Air',
      ];
    }
    if (scene.timeOfDay === 'dusk') {
      return ['Golden Dusk', windHeavy ? 'with Breezy Wind' : 'and Mild Air'];
    }
    if (scene.timeOfDay === 'night') {
      return [
        scene.weatherKind === 'clear' ? 'Clear Night' : 'Cloudy Night',
        windHeavy ? 'with Strong Wind' : 'and Steady Air',
      ];
    }
    if (scene.weatherKind === 'clear') {
      return ['Sunny Skies', windHeavy ? 'with Brisk Wind' : 'with Fresh Air'];
    }
    return [cloudInfo.name, windHeavy ? 'with Gusty Wind' : 'and Mild Breeze'];
  }, [loadingAqi, scene, effectiveWeather.windKmh, effectiveWeather.windGustsKmh, airQuality.aqi, cloudInfo.name]);

  const handleQuickAsk = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickQuestion.trim();
    if (!trimmed) return;
    onAskAssistant(trimmed);
    setQuickQuestion('');
  };

  const rainSummaryText =
    effectiveWeather.rainMm !== null &&
    effectiveWeather.rainMm !== undefined &&
    effectiveWeather.rainMm > 0
      ? `${effectiveWeather.rainMm} mm`
      : effectiveWeather.precipitationProbabilityPct !== null &&
          effectiveWeather.precipitationProbabilityPct !== undefined
        ? `${effectiveWeather.precipitationProbabilityPct}% chance`
        : '0 mm';

  const windReadout =
    effectiveWeather.windKmh !== null
      ? `${effectiveWeather.windKmh} km/h${windCompass ? ` ${windCompass}` : ''}`
      : 'N/A';

  const primaryRecord = historyAnalysis.primaryRecord;

  return (
    <>
      <div className="lg-dashboard-scroll">
        <div className="lg-mobile-scroll">
          <div className="lg-hero-canvas">
            {/* HERO SECTION */}
            <section className="lg-hero" aria-label="Current atmospheric weather and air forecast">
        <div className="flex flex-wrap items-center" style={{ gap: 'calc(8 * var(--u))' }}>
          <div className="lg-chip lg-sheen">
            <span>Weather & Air</span>
          </div>

          {/* Live Atmosphere Scene Button */}
          <button
            type="button"
            onClick={() => setShowWeatherDrawer(true)}
            className="inline-flex items-center rounded-full border border-white/24 bg-white/14 hover:bg-white/24 text-white transition cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
            style={{
              height: 'calc(34 * var(--u))',
              paddingInline: 'calc(12 * var(--u))',
              gap: 'calc(6 * var(--u))',
              fontSize: 'calc(12 * var(--u))',
              fontWeight: 500,
              backdropFilter: 'blur(14px)',
            }}
            title="Inspect weather layers or preview morning, day, night & storm animations"
          >
            {scene.timeOfDay === 'morning' ? (
              <Sunrise style={{ width: 'calc(13 * var(--u))', height: 'calc(13 * var(--u))' }} aria-hidden="true" />
            ) : (
              <Sparkles style={{ width: 'calc(13 * var(--u))', height: 'calc(13 * var(--u))' }} aria-hidden="true" />
            )}
            <span>
              {atmospherePreset === 'live' ? scene.summaryLabel : `Preview: ${scene.summaryLabel}`}
            </span>
          </button>

          {/* AQI Record-Break / 7-Day History Alert Pill */}
          {primaryRecord && (
            <button
              type="button"
              onClick={() => setShowAqiHistoryDrawer(true)}
              className={`inline-flex items-center rounded-full border transition cursor-pointer focus-visible:outline-2 focus-visible:outline-white ${
                primaryRecord.severity === 'critical'
                  ? 'bg-rose-500/30 border-rose-300/50 text-white hover:bg-rose-500/45'
                  : primaryRecord.severity === 'warning'
                    ? 'bg-amber-500/28 border-amber-300/45 text-white hover:bg-amber-500/40'
                    : primaryRecord.severity === 'positive'
                      ? 'bg-emerald-500/28 border-emerald-300/45 text-white hover:bg-emerald-500/40'
                      : 'bg-white/12 border-white/22 text-white/90 hover:bg-white/20'
              }`}
              style={{
                height: 'calc(34 * var(--u))',
                paddingInline: 'calc(11 * var(--u))',
                gap: 'calc(5 * var(--u))',
                fontSize: 'calc(11.8 * var(--u))',
                fontWeight: 600,
                backdropFilter: 'blur(14px)',
              }}
              title="Open 7-Day & Hourly AQI History and Record Alerts"
            >
              {primaryRecord.severity === 'positive' ? (
                <Award style={{ width: 'calc(13 * var(--u))', height: 'calc(13 * var(--u))' }} aria-hidden="true" />
              ) : primaryRecord.kind === 'within_range' ? (
                <Activity style={{ width: 'calc(13 * var(--u))', height: 'calc(13 * var(--u))' }} aria-hidden="true" />
              ) : (
                <AlertTriangle style={{ width: 'calc(13 * var(--u))', height: 'calc(13 * var(--u))' }} aria-hidden="true" />
              )}
              <span>{primaryRecord.metricLabel}</span>
            </button>
          )}
        </div>

        <h1 className="lg-h1">
          <span className="ln">
            <span className="anim-line1">{line1}</span>
          </span>
          <span className="ln">
            <span className="anim-line2">{line2}</span>
          </span>
        </h1>

        <p className="lg-blurb">
          {effectiveWeather.conditionLabel || 'Current conditions'} · {windStrength} ({windReadout})
          {effectiveWeather.windGustsKmh ? `, gusts ${effectiveWeather.windGustsKmh} km/h` : ''}.{' '}
          {cloudInfo.name}
          {cloudInfo.coverPct !== null ? ` (${cloudInfo.coverPct}% cover)` : ''}.{' '}
          {classification.healthGuidance}
        </p>

        {/* Compact Weather Telemetry Strip: Temp · Wind · Rain · Clouds */}
        <div
          className="anim-rise flex flex-wrap items-center"
          style={
            {
              marginTop: 'calc(13 * var(--u))',
              gap: 'calc(7 * var(--u))',
              '--d': '0.96s',
            } as React.CSSProperties
          }
        >
          <button
            type="button"
            onClick={() => setShowWeatherDrawer(true)}
            className="inline-flex items-center rounded-full bg-white/14 hover:bg-white/22 border border-white/20 text-white transition cursor-pointer"
            style={{
              height: 'calc(31 * var(--u))',
              paddingInline: 'calc(10 * var(--u))',
              gap: 'calc(5 * var(--u))',
              fontSize: 'calc(12.2 * var(--u))',
              backdropFilter: 'blur(12px)',
            }}
          >
            <Thermometer style={{ width: 'calc(13 * var(--u))', height: 'calc(13 * var(--u))' }} aria-hidden="true" />
            <span className="tabular-nums font-medium">
              {effectiveWeather.temperatureC !== null ? `${effectiveWeather.temperatureC}°C` : '—'}
              {effectiveWeather.feelsLikeC !== null && effectiveWeather.feelsLikeC !== undefined
                ? ` · Feels ${effectiveWeather.feelsLikeC}°`
                : ''}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowWeatherDrawer(true)}
            className="inline-flex items-center rounded-full bg-white/14 hover:bg-white/22 border border-white/20 text-white transition cursor-pointer"
            style={{
              height: 'calc(31 * var(--u))',
              paddingInline: 'calc(10 * var(--u))',
              gap: 'calc(5 * var(--u))',
              fontSize: 'calc(12.2 * var(--u))',
              backdropFilter: 'blur(12px)',
            }}
          >
            <Wind style={{ width: 'calc(13 * var(--u))', height: 'calc(13 * var(--u))' }} aria-hidden="true" />
            <span className="tabular-nums font-medium">{windReadout}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowWeatherDrawer(true)}
            className="inline-flex items-center rounded-full bg-white/14 hover:bg-white/22 border border-white/20 text-white transition cursor-pointer"
            style={{
              height: 'calc(31 * var(--u))',
              paddingInline: 'calc(10 * var(--u))',
              gap: 'calc(5 * var(--u))',
              fontSize: 'calc(12.2 * var(--u))',
              backdropFilter: 'blur(12px)',
            }}
          >
            <CloudRain style={{ width: 'calc(13 * var(--u))', height: 'calc(13 * var(--u))' }} aria-hidden="true" />
            <span className="tabular-nums font-medium">Rain {rainSummaryText}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowWeatherDrawer(true)}
            className="inline-flex items-center rounded-full bg-white/14 hover:bg-white/22 border border-white/20 text-white transition cursor-pointer"
            style={{
              height: 'calc(31 * var(--u))',
              paddingInline: 'calc(10 * var(--u))',
              gap: 'calc(5 * var(--u))',
              fontSize: 'calc(12.2 * var(--u))',
              backdropFilter: 'blur(12px)',
            }}
          >
            <Cloud style={{ width: 'calc(13 * var(--u))', height: 'calc(13 * var(--u))' }} aria-hidden="true" />
            <span className="font-medium">
              {cloudInfo.name}
              {cloudInfo.coverPct !== null ? ` · ${cloudInfo.coverPct}%` : ''}
            </span>
          </button>
        </div>

        {/* Compact Liquid-Glass AI Natural-Language Search Bar */}
        <form
          onSubmit={handleQuickAsk}
          className="anim-rise flex items-center"
          style={
            {
              marginTop: 'calc(13 * var(--u))',
              width: 'calc(490 * var(--u))',
              maxWidth: '100%',
              gap: 'calc(10 * var(--u))',
              '--d': '1.08s',
            } as React.CSSProperties
          }
        >
          <label htmlFor="hero-ai-ask" className="sr-only">
            Ask BreatheBetter AI a question
          </label>
          <div
            className="relative flex-1 flex items-center rounded-full overflow-hidden"
            style={{
              height: 'calc(42 * var(--u))',
              background: 'rgba(255,255,255,0.16)',
              backdropFilter: 'blur(calc(16 * var(--u))) saturate(115%)',
              WebkitBackdropFilter: 'blur(calc(16 * var(--u))) saturate(115%)',
              border: '1px solid rgba(255,255,255,0.24)',
            }}
          >
            <Search
              className="shrink-0"
              style={{
                width: 'calc(15 * var(--u))',
                height: 'calc(15 * var(--u))',
                marginLeft: 'calc(15 * var(--u))',
                color: 'rgba(255,255,255,0.82)',
              }}
              aria-hidden="true"
            />
            <input
              id="hero-ai-ask"
              type="text"
              value={quickQuestion}
              onChange={(e) => setQuickQuestion(e.target.value)}
              placeholder={`Ask AI about weather or air in ${airQuality.city}...`}
              className="w-full h-full bg-transparent border-0 text-white placeholder:text-white/75 focus:outline-none"
              style={{
                fontSize: 'calc(13 * var(--u))',
                paddingInline: 'calc(10 * var(--u))',
              }}
            />
          </div>
          <button
            type="submit"
            className="rounded-full font-semibold text-[#04121b] bg-white hover:bg-white/90 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2"
            style={{
              height: 'calc(40 * var(--u))',
              paddingInline: 'calc(18 * var(--u))',
              fontSize: 'calc(13 * var(--u))',
            }}
          >
            Ask AI
          </button>
        </form>

        {/* Sleek Liquid-Glass Quick-Action Bar */}
        <div
          className="anim-rise flex flex-wrap items-center"
          style={
            {
              marginTop: 'calc(10 * var(--u))',
              gap: 'calc(6 * var(--u))',
              '--d': '1.14s',
            } as React.CSSProperties
          }
          aria-label="Quick actions"
        >
          {[
            { label: 'Ask AI', tab: 'assistant' as const, icon: MessageSquareText },
            { label: 'Create Daily Plan', tab: 'routine' as const, icon: CalendarClock },
            { label: 'Indoor Air Tips', tab: 'indoor' as const, icon: Home },
            { label: 'Safer Commute', tab: 'sustainable' as const, icon: Leaf },
          ].map((qa) => {
            const Icon = qa.icon;
            return (
              <button
                key={qa.label}
                type="button"
                onClick={() => onNavigate(qa.tab)}
                className="inline-flex items-center rounded-full bg-white/12 hover:bg-white/24 border border-white/20 text-white transition cursor-pointer focus-visible:outline-2 focus-visible:outline-white whitespace-nowrap"
                style={{
                  height: 'calc(30 * var(--u))',
                  paddingInline: 'calc(10 * var(--u))',
                  gap: 'calc(5 * var(--u))',
                  fontSize: 'calc(11.4 * var(--u))',
                  fontWeight: 500,
                  backdropFilter: 'blur(12px)',
                }}
              >
                <Icon
                  style={{ width: 'calc(12 * var(--u))', height: 'calc(12 * var(--u))' }}
                  aria-hidden="true"
                />
                <span>{qa.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={scrollToCleanAirDeck}
            className="inline-flex items-center rounded-full bg-emerald-400/20 hover:bg-emerald-400/32 border border-emerald-300/40 text-emerald-50 transition cursor-pointer focus-visible:outline-2 focus-visible:outline-white whitespace-nowrap"
            style={{
              height: 'calc(30 * var(--u))',
              paddingInline: 'calc(10 * var(--u))',
              gap: 'calc(4 * var(--u))',
              fontSize: 'calc(11.4 * var(--u))',
              fontWeight: 600,
              backdropFilter: 'blur(12px)',
            }}
          >
            <span>Clean-Air Deck</span>
            <ArrowDown
              style={{ width: 'calc(11.5 * var(--u))', height: 'calc(11.5 * var(--u))' }}
              aria-hidden="true"
            />
          </button>
        </div>
      </section>

      {/* BOTTOM FORECAST & AQI HISTORY STRIP */}
      <section className="lg-forecast" aria-label="Predicted weather and AQI history wave chart">
        {/* 4-Mode Segmented Switcher: Hourly Weather | 6-Day Weather | AQI Hourly | AQI 7-Day */}
        <div
          className="anim-rise flex flex-wrap items-center justify-between gap-2"
          style={
            {
              marginBottom: 'calc(12 * var(--u))',
              '--d': '1.16s',
            } as React.CSSProperties
          }
        >
          <div
            className="inline-flex flex-wrap items-center rounded-full p-0.5 border border-white/22"
            style={{
              background: 'rgba(6, 18, 28, 0.28)',
              backdropFilter: 'blur(14px)',
            }}
            role="tablist"
            aria-label="Forecast and AQI history mode"
          >
            {[
              { id: 'hourly_weather' as const, label: 'Hourly Weather' },
              { id: 'daily_weather' as const, label: '6-Day Weather' },
              { id: 'hourly_aqi' as const, label: 'AQI Hourly' },
              { id: 'daily_aqi' as const, label: 'AQI 7-Day' },
            ].map((tab) => {
              const active = forecastMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setForecastMode(tab.id)}
                  className={`rounded-full font-medium transition-colors cursor-pointer ${
                    active ? 'bg-white text-[#04121b]' : 'text-white/86 hover:text-white'
                  }`}
                  style={{
                    padding: 'calc(4 * var(--u)) calc(11 * var(--u))',
                    fontSize: 'calc(11.8 * var(--u))',
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setShowAqiHistoryDrawer(true)}
            className="hidden sm:inline-flex items-center gap-1.5 text-white/85 hover:text-white underline-offset-2 hover:underline bg-transparent border-0 p-0 cursor-pointer"
            style={{ fontSize: 'calc(12 * var(--u))' }}
          >
            <TrendingUp style={{ width: 'calc(13 * var(--u))', height: 'calc(13 * var(--u))' }} aria-hidden="true" />
            <span>
              {forecastMode === 'daily_aqi' || forecastMode === 'hourly_aqi'
                ? 'View full AQI history & record breaks'
                : forecastMode === 'daily_weather'
                  ? '6-day predicted high / low °C'
                  : 'Next 15h predicted temperature & rain'}
            </span>
          </button>
        </div>

        {/* 6 Checkpoints */}
        <div className="flex items-end justify-between">
          {forecastStrip.slots.map((slot, idx) => {
            const Icon = slot.icon;
            const delay = `${(1.26 + idx * 0.07).toFixed(2)}s`;
            return (
              <div
                key={`slot-${idx}`}
                className="anim-rise flex flex-col items-start"
                style={{ '--d': delay } as React.CSSProperties}
              >
                <div className="flex items-center" style={{ gap: 'calc(6 * var(--u))' }}>
                  <span className="lg-forecast-val tabular-nums">{slot.primary}</span>
                  <Icon className="lg-forecast-icon shrink-0" aria-hidden="true" />
                </div>
                {slot.secondary && (
                  <span
                    className="tabular-nums text-white/80"
                    style={{
                      fontSize: 'calc(11 * var(--u))',
                      marginTop: 'calc(2 * var(--u))',
                    }}
                  >
                    {slot.secondary}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Signature SVG Wave Chart */}
        <svg
          viewBox="0 0 835 230"
          preserveAspectRatio="none"
          aria-label="Forecast and AQI trend curve"
          style={{
            width: '100%',
            height: 'calc(180 * var(--u))',
            marginTop: 'calc(16 * var(--u))',
            display: 'block',
            overflow: 'visible',
          }}
        >
          <defs>
            <linearGradient id="wg" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.28" />
              <stop offset="16%" stopColor="#ffffff" stopOpacity="0.96" />
              <stop offset="84%" stopColor="#ffffff" stopOpacity="0.96" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0.32" />
            </linearGradient>

            <linearGradient id="wf" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.28" />
              <stop offset="58%" stopColor="#ffffff" stopOpacity="0.11" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0.01" />
            </linearGradient>

            <linearGradient id="wfadeGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
              <stop offset="88%" stopColor="#ffffff" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>

            <mask id="wfade">
              <rect x="0" y="0" width="835" height="230" fill="url(#wfadeGrad)" />
            </mask>

            <clipPath id="wclip">
              <rect className="wclipr" x="0" y="0" width="835" height="230" />
            </clipPath>
          </defs>

          <path d={fillPath} fill="url(#wf)" mask="url(#wfade)" clipPath="url(#wclip)" />

          <path
            className="wline"
            d={strokePath}
            fill="none"
            stroke="url(#wg)"
            strokeWidth="6.2"
            strokeOpacity="0.17"
            strokeLinecap="round"
            pathLength={1}
          />
          <path
            className="wline"
            d={strokePath}
            fill="none"
            stroke="url(#wg)"
            strokeWidth="4.6"
            strokeOpacity="0.26"
            strokeLinecap="round"
            pathLength={1}
          />
          <path
            className="wline"
            d={strokePath}
            fill="none"
            stroke="url(#wg)"
            strokeWidth="3.4"
            strokeOpacity="1"
            strokeLinecap="round"
            pathLength={1}
          />
        </svg>

        {/* Time / Day Labels underneath wave */}
        <div
          className="flex items-center justify-between"
          style={{ marginTop: 'calc(-22 * var(--u))' }}
        >
          {forecastStrip.slots.map((slot, idx) => {
            const delay = `${(2.1 + idx * 0.055).toFixed(3)}s`;
            return (
              <span
                key={`day-${idx}`}
                className="lg-forecast-time anim-rise tabular-nums"
                style={
                  {
                    fontWeight: slot.highlight ? 600 : 500,
                    color: slot.highlight ? '#ffffff' : 'rgba(255,255,255,0.85)',
                    '--d': delay,
                  } as React.CSSProperties
                }
              >
                {slot.label}
              </span>
            );
          })}
        </div>
      </section>

      {/* RIGHT FLOATING LIQUID-GLASS RAIL */}
      <aside className="lg-rail" aria-label="Live weather, AQI history and air quality summary cards">
        {/* Card A: Main Big Liquid-Glass Temperature + AQI Card */}
        <div
          className="lg-card lg-card-big lg-sheen anim-slideR flex flex-col justify-between"
          style={
            {
              flex: '1 1 auto',
              padding: 'calc(18 * var(--u)) calc(22 * var(--u))',
              '--d': '0.80s',
            } as React.CSSProperties
          }
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onOpenLocationModal}
              className="lg-card-btn inline-flex items-center bg-transparent border-0 p-0 text-white cursor-pointer hover:opacity-85 min-w-0"
              style={{
                gap: 'calc(7 * var(--u))',
                fontSize: 'calc(15.5 * var(--u))',
                fontWeight: 500,
              }}
            >
              <MapPin
                className="shrink-0"
                style={{ width: 'calc(16 * var(--u))', height: 'calc(16 * var(--u))' }}
                aria-hidden="true"
              />
              <span className="truncate">{airQuality.city}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAqiHistoryDrawer(true)}
              className="inline-flex items-center rounded-full border border-white/22 bg-white/12 hover:bg-white/22 text-white transition cursor-pointer shrink-0"
              style={{
                padding: 'calc(3 * var(--u)) calc(8 * var(--u))',
                gap: 'calc(5 * var(--u))',
                fontSize: 'calc(11 * var(--u))',
                fontWeight: 600,
              }}
              title="Open 7-Day & Hourly AQI History and Record Alerts"
            >
              <span
                className="rounded-full shrink-0"
                style={{
                  width: 'calc(7 * var(--u))',
                  height: 'calc(7 * var(--u))',
                  backgroundColor: aqiHex,
                }}
                aria-hidden="true"
              />
              <span>{classification.shortLabel}</span>
            </button>
          </div>

          {/* Primary Temp + Interactive AQI Badge Dual Display */}
          <div
            className="flex items-end justify-between gap-2 tabular-nums"
            style={{ marginBlock: 'calc(6 * var(--u))' }}
          >
            <div className="flex items-baseline">
              <span
                style={{
                  fontSize: 'calc(76 * var(--u))',
                  fontWeight: 500,
                  lineHeight: 0.94,
                  letterSpacing: 'calc(-3.6 * var(--u))',
                }}
              >
                {effectiveWeather.temperatureC !== null ? `${effectiveWeather.temperatureC}°` : '—'}
              </span>
              <i
                className="not-italic"
                style={{
                  fontSize: 'calc(24 * var(--u))',
                  fontWeight: 400,
                  fontStyle: 'italic',
                  marginLeft: 'calc(3 * var(--u))',
                  opacity: 0.9,
                }}
              >
                C
              </i>
            </div>

            <button
              type="button"
              onClick={() => setShowAqiHistoryDrawer(true)}
              className="text-right pb-1 bg-transparent border-0 p-0 cursor-pointer hover:opacity-90 transition"
              title="View AQI History by Days & Hours + Record Breaks"
            >
              <div className="inline-flex items-center justify-end gap-1" style={{ fontSize: 'calc(11.5 * var(--u))', opacity: 0.85 }}>
                <Gauge style={{ width: 'calc(12 * var(--u))', height: 'calc(12 * var(--u))', color: aqiHex }} aria-hidden="true" />
                <span>AQI History</span>
              </div>
              <p
                style={{
                  fontSize: 'calc(28 * var(--u))',
                  fontWeight: 600,
                  lineHeight: 1.05,
                }}
              >
                {airQuality.aqi !== null ? airQuality.aqi : '—'}{' '}
                <span style={{ fontSize: 'calc(11.5 * var(--u))', fontWeight: 600, color: aqiHex }}>
                  AQI
                </span>
              </p>
              <p style={{ fontSize: 'calc(11 * var(--u))', opacity: 0.82, marginTop: 'calc(2 * var(--u))' }}>
                {airQuality.pm25 !== null ? `PM2.5 ${Math.round(airQuality.pm25)} µg/m³` : 'PM2.5 N/A'}
              </p>
            </button>
          </div>

          {/* Compact Pollution Exposure + Data Status Micro-Bar inside Big Card */}
          <div
            className="space-y-1.5"
            style={{ marginBottom: 'calc(8 * var(--u))' }}
          >
            <div
              className="flex items-center justify-between gap-2"
              style={{ fontSize: 'calc(11 * var(--u))' }}
            >
              <span className="text-white/80 font-medium">
                Exposure:{' '}
                <strong style={{ color: exposureIndicator.colorHex }}>
                  {exposureIndicator.level}
                </strong>
                {exposure.estimatedReductionPct > 0
                  ? ` (−${exposure.estimatedReductionPct}%)`
                  : ''}
              </span>
              <span className="inline-flex items-center gap-1 text-white/75 shrink-0">
                <span
                  className="rounded-full"
                  style={{
                    width: 'calc(6 * var(--u))',
                    height: 'calc(6 * var(--u))',
                    backgroundColor: dataStatus.dotHex,
                  }}
                  aria-hidden="true"
                />
                <span>{dataStatus.shortTag}</span>
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-white/16 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${exposureIndicator.protectedScore}%`,
                  backgroundColor: exposureIndicator.colorHex,
                }}
              />
            </div>
          </div>

          {/* 3-Metric Strip: Wind | Rain | Humidity */}
          <div
            className="flex items-center justify-between border-t border-white/20"
            style={{
              paddingTop: 'calc(10 * var(--u))',
              gap: 'calc(6 * var(--u))',
              fontSize: 'calc(12 * var(--u))',
              fontWeight: 500,
            }}
          >
            <div className="flex items-center" style={{ gap: 'calc(4 * var(--u))' }} title="Wind speed & direction">
              <Wind
                className="shrink-0 opacity-85"
                style={{ width: 'calc(14 * var(--u))', height: 'calc(14 * var(--u))' }}
                aria-hidden="true"
              />
              <span className="tabular-nums truncate">{windReadout}</span>
            </div>
            <div className="flex items-center" style={{ gap: 'calc(4 * var(--u))' }} title="Rain & precipitation">
              <CloudRain
                className="shrink-0 opacity-85"
                style={{ width: 'calc(14 * var(--u))', height: 'calc(14 * var(--u))' }}
                aria-hidden="true"
              />
              <span className="tabular-nums truncate">{rainSummaryText}</span>
            </div>
            <div className="flex items-center" style={{ gap: 'calc(4 * var(--u))' }} title="Relative humidity">
              <Droplets
                className="shrink-0 opacity-85"
                style={{ width: 'calc(14 * var(--u))', height: 'calc(14 * var(--u))' }}
                aria-hidden="true"
              />
              <span className="tabular-nums truncate">
                {effectiveWeather.humidityPct !== null ? `${effectiveWeather.humidityPct}%` : 'N/A'}
              </span>
            </div>
          </div>
        </div>

        {/* Card B: AQI History (7-Day & Hourly) + Record Breaks */}
        <button
          type="button"
          onClick={() => setShowAqiHistoryDrawer(true)}
          className="lg-card lg-sheen lg-card-btn anim-slideR text-left flex items-center justify-between cursor-pointer hover:brightness-105 transition"
          style={
            {
              height: 'calc(112 * var(--u))',
              padding: 'calc(15 * var(--u)) calc(20 * var(--u))',
              '--d': '0.92s',
            } as React.CSSProperties
          }
        >
          <div className="min-w-0 pr-2">
            <p style={{ fontSize: 'calc(12 * var(--u))', opacity: 0.78 }}>
              AQI History & Records
            </p>
            <p
              className="truncate"
              style={{
                fontSize: 'calc(16.5 * var(--u))',
                fontWeight: 600,
                marginTop: 'calc(3 * var(--u))',
              }}
            >
              {historyAnalysis.hasActiveRecordBreak
                ? primaryRecord?.title || 'Record Alert'
                : '7-Day & Hourly Log'}
            </p>
            <p
              className="truncate"
              style={{
                fontSize: 'calc(12 * var(--u))',
                opacity: 0.85,
                marginTop: 'calc(3 * var(--u))',
              }}
            >
              {historyAnalysis.sevenDayPeak && historyAnalysis.sevenDayLow
                ? `7d Peak ${historyAnalysis.sevenDayPeak.aqi} (${historyAnalysis.sevenDayPeak.dayLabel}) · Low ${historyAnalysis.sevenDayLow.aqi}`
                : 'Tap to inspect hourly & daily history'}
            </p>
          </div>
          <span
            className="tabular-nums shrink-0"
            style={{
              fontSize: 'calc(24 * var(--u))',
              fontWeight: 500,
              color: historyAnalysis.hasActiveRecordBreak ? aqiHex : '#ffffff',
            }}
          >
            {historyAnalysis.sevenDayPeak ? historyAnalysis.sevenDayPeak.aqi : '—'}
          </span>
        </button>

        {/* Card C: Cloud Formation, Wind Gusts & Live Atmosphere Controls */}
        <button
          type="button"
          onClick={() => setShowWeatherDrawer(true)}
          className="lg-card lg-sheen lg-card-btn anim-slideR text-left flex items-center justify-between cursor-pointer hover:brightness-105 transition"
          style={
            {
              height: 'calc(112 * var(--u))',
              padding: 'calc(15 * var(--u)) calc(20 * var(--u))',
              '--d': '1.03s',
            } as React.CSSProperties
          }
        >
          <div className="min-w-0 pr-2">
            <p style={{ fontSize: 'calc(12 * var(--u))', opacity: 0.78 }}>
              Clouds & Atmosphere
            </p>
            <p
              className="truncate"
              style={{
                fontSize: 'calc(16.5 * var(--u))',
                fontWeight: 600,
                marginTop: 'calc(3 * var(--u))',
              }}
            >
              {cloudInfo.name}
            </p>
            <p
              className="truncate"
              style={{
                fontSize: 'calc(12 * var(--u))',
                opacity: 0.85,
                marginTop: 'calc(3 * var(--u))',
              }}
            >
              {cloudInfo.coverPct !== null ? `${cloudInfo.coverPct}% cover` : 'Live layers'} ·{' '}
              {windStrength}
            </p>
          </div>
          <span
            className="tabular-nums shrink-0"
            style={{
              fontSize: 'calc(26 * var(--u))',
              fontWeight: 400,
              letterSpacing: 'calc(-0.8 * var(--u))',
            }}
          >
            {cloudInfo.coverPct !== null ? `${cloudInfo.coverPct}%` : '—'}
          </span>
        </button>

        {/* Card D: Today's Clean-Air Plan & Best Outdoor Window */}
        <button
          type="button"
          onClick={() => setShowPlanPopover(true)}
          className="lg-card lg-sheen lg-card-btn anim-slideR text-left flex items-center justify-between cursor-pointer hover:brightness-105 transition"
          style={
            {
              height: 'calc(108 * var(--u))',
              padding: 'calc(14 * var(--u)) calc(20 * var(--u))',
              '--d': '1.14s',
            } as React.CSSProperties
          }
        >
          <div className="min-w-0 pr-2">
            <p style={{ fontSize: 'calc(12 * var(--u))', opacity: 0.78 }}>
              Today’s Clean-Air Plan
            </p>
            <p
              className="truncate"
              style={{
                fontSize: 'calc(16 * var(--u))',
                fontWeight: 600,
                marginTop: 'calc(3 * var(--u))',
              }}
            >
              {ventilation.status === 'open'
                ? 'Open Windows'
                : ventilation.status === 'closed'
                  ? 'Keep Sealed'
                  : 'Brief Airing'}{' '}
              · {exposure.completedCount}/{exposure.totalCount}
            </p>
            <p
              className="truncate"
              style={{
                fontSize: 'calc(11.8 * var(--u))',
                opacity: 0.85,
                marginTop: 'calc(3 * var(--u))',
              }}
            >
              {outdoorWindows.windows[0]
                ? `Best out: ${outdoorWindows.windows[0].startLabel}–${outdoorWindows.windows[0].endLabel}`
                : `Est. ~${exposure.estimatedReductionPct}% lower exposure`}
            </p>
          </div>
          <Home
            className="shrink-0 opacity-90"
            style={{ width: 'calc(24 * var(--u))', height: 'calc(24 * var(--u))' }}
            aria-hidden="true"
          />
        </button>
      </aside>
        </div>

        {/* BELOW-THE-FOLD LIQUID-GLASS CLEAN-AIR INTELLIGENCE DECK */}
        <DashboardInsightsDeck
          profile={profile}
          airQuality={airQuality}
          actions={actions}
          completedActionIds={completedActionIds}
          onToggleAction={onToggleAction}
          completedMissionIds={completedMissionIds}
          onToggleMission={onToggleMission}
          outdoorWindows={outdoorWindows}
          ventilation={ventilation}
          exposure={exposure}
          exposureLogs={exposureLogs}
          onAddExposureLog={onAddExposureLog}
          onRemoveExposureLog={onRemoveExposureLog}
          onClearSampleExposureLogs={onClearSampleExposureLogs}
          onLoadSampleExposureLogs={onLoadSampleExposureLogs}
          weeklyHealthScore={weeklyHealthScore}
          pollutionImpactLevel={pollutionImpactLevel}
          wellnessUserName={wellnessUserName}
          alertSettings={alertSettings}
          onUpdateAlertSettings={onUpdateAlertSettings}
          familyMembers={familyMembers}
          onOpenCalendarSchedule={onOpenCalendarSchedule}
          onOpenWeeklyReport={onOpenWeeklyReport}
          onNavigate={onNavigate}
          onOpenLocationModal={onOpenLocationModal}
        />
      </div>
      </div>

      {/* AQI HISTORY (7-DAY & HOURLY) + RECORD BREAKS DRAWER */}
      {showAqiHistoryDrawer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#04121b]/65 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="aqi-history-drawer-title"
        >
          <div className="lg-panel w-full max-w-3xl max-h-[88vh] overflow-y-auto p-6 space-y-6">
            <div className="flex items-start justify-between gap-4 border-b border-white/15 pb-4">
              <div>
                <h2 id="aqi-history-drawer-title" className="text-lg font-semibold text-white">
                  AQI History & Record Breaks — {airQuality.city}
                </h2>
                <p className="text-xs text-white/75 mt-1">
                  Real 7-day daily history, today’s hourly progression, and automated pollution
                  record-break detection.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAqiHistoryDrawer(false)}
                className="px-3.5 py-1.5 rounded-full text-xs font-medium bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              >
                Close
              </button>
            </div>

            {/* Record Breaks & Threshold Alerts */}
            <div className="space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-white/80">
                Record Breaks & Air Quality Alerts
              </p>
              <div className="grid grid-cols-1 gap-2.5">
                {historyAnalysis.records.map((rec) => {
                  const accent =
                    rec.severity === 'critical'
                      ? 'bg-rose-500/22 border-rose-300/40'
                      : rec.severity === 'warning'
                        ? 'bg-amber-500/20 border-amber-300/38'
                        : rec.severity === 'positive'
                          ? 'bg-emerald-500/20 border-emerald-300/38'
                          : 'bg-white/8 border-white/15';
                  return (
                    <div
                      key={rec.id}
                      className={`p-4 rounded-2xl border flex flex-wrap items-start justify-between gap-3 ${accent}`}
                    >
                      <div className="space-y-1 max-w-xl">
                        <p className="text-sm font-semibold text-white flex items-center gap-2">
                          {rec.severity === 'positive' ? (
                            <Award className="w-4 h-4 text-emerald-300 shrink-0" aria-hidden="true" />
                          ) : rec.kind === 'within_range' ? (
                            <Activity className="w-4 h-4 text-sky-300 shrink-0" aria-hidden="true" />
                          ) : (
                            <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
                          )}
                          <span>{rec.title}</span>
                        </p>
                        <p className="text-xs text-white/85 leading-relaxed">{rec.detail}</p>
                      </div>
                      <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-white/15 text-white tabular-nums shrink-0">
                        {rec.metricLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 7-Day Daily AQI History */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-white/80">
                  7-Day Daily AQI History (Peak / Avg / Low)
                </p>
                {historyAnalysis.sevenDayPeak && (
                  <span className="text-xs text-white/75 tabular-nums">
                    7d High: {historyAnalysis.sevenDayPeak.aqi} ({historyAnalysis.sevenDayPeak.dayLabel})
                  </span>
                )}
              </div>

              {airQuality.dailyAqiHistory && airQuality.dailyAqiHistory.length > 0 ? (
                <div className="space-y-2 rounded-2xl bg-white/8 border border-white/15 p-4">
                  {airQuality.dailyAqiHistory.map((day) => {
                    const maxScale = Math.max(
                      200,
                      historyAnalysis.sevenDayPeak?.aqi ?? 200
                    );
                    const widthPct = Math.min(100, Math.max(8, Math.round((day.peakAqi / maxScale) * 100)));
                    const barHex = getAqiBadgeHex(day.peakAqi);
                    const isPeakDay =
                      historyAnalysis.sevenDayPeak &&
                      day.peakAqi === historyAnalysis.sevenDayPeak.aqi;

                    return (
                      <div key={day.date} className="grid grid-cols-12 items-center gap-2 text-xs">
                        <div className="col-span-2 font-semibold text-white flex items-center gap-1.5">
                          <span>{day.dayLabel}</span>
                          {isPeakDay && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-400/25 text-rose-100">
                              Peak
                            </span>
                          )}
                        </div>
                        <div className="col-span-5">
                          <div className="h-2.5 rounded-full bg-white/12 overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all"
                              style={{ width: `${widthPct}%`, backgroundColor: barHex }}
                            />
                          </div>
                        </div>
                        <div className="col-span-5 text-right tabular-nums text-white/85">
                          <strong className="text-white">{day.peakAqi}</strong> peak · {day.avgAqi}{' '}
                          avg · {day.minAqi} low
                          {day.peakPm25 !== null ? ` · PM2.5 ${Math.round(day.peakPm25)}` : ''}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-white/70 p-4 rounded-2xl bg-white/8 border border-white/15">
                  Daily AQI history is available in Live mode or Demo Scenarios.
                </p>
              )}
            </div>

            {/* Hourly AQI History */}
            <div className="space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-white/80">
                Today’s Hourly AQI History
              </p>
              {(airQuality.hourlyAqiHistory && airQuality.hourlyAqiHistory.length > 0
                ? airQuality.hourlyAqiHistory
                : airQuality.hourly
              ).length > 0 ? (
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {(airQuality.hourlyAqiHistory && airQuality.hourlyAqiHistory.length > 0
                    ? airQuality.hourlyAqiHistory
                    : airQuality.hourly
                  ).map((pt) => (
                    <div
                      key={pt.time}
                      className="p-2.5 rounded-xl bg-white/8 border border-white/14 text-center space-y-1"
                    >
                      <p className="text-[11px] text-white/70 tabular-nums">{pt.hourLabel}</p>
                      <p
                        className="text-base font-semibold tabular-nums"
                        style={{ color: getAqiBadgeHex(pt.aqi) }}
                      >
                        {pt.aqi}
                      </p>
                      <p className="text-[10px] text-white/70 tabular-nums">
                        {pt.pm25 !== null ? `PM2.5 ${Math.round(pt.pm25)}` : 'AQI'}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-white/70 p-4 rounded-2xl bg-white/8 border border-white/15">
                  Hourly AQI points are currently unavailable for manual-only entries.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* FULL WEATHER, CLOUD FORMATION & LIVE ATMOSPHERE DRAWER */}
      {showWeatherDrawer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#04121b]/65 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="weather-drawer-title"
        >
          <div className="lg-panel w-full max-w-3xl max-h-[88vh] overflow-y-auto p-6 space-y-6">
            <div className="flex items-start justify-between gap-4 border-b border-white/15 pb-4">
              <div>
                <h2 id="weather-drawer-title" className="text-lg font-semibold text-white">
                  Weather, Cloud Formation & Live Atmosphere — {airQuality.city}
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
                onClick={() => setShowWeatherDrawer(false)}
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
                  Wind & Gusts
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
                  Rain & Precipitation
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
                  Cloud Formation & Vertical Layers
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
                    const DayIcon = pickWeatherIcon(day.weatherCode, true);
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
                  Background Weather & Time Animation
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
      )}

      {/* Interactive Liquid-Glass Action Plan & Exposure Reduction Drawer */}
      {showPlanPopover && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#04121b]/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="action-plan-dialog-title"
        >
          <div className="lg-panel w-full max-w-2xl max-h-[85vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-white/15 pb-4">
              <div>
                <h2 id="action-plan-dialog-title" className="text-lg font-semibold text-white">
                  Today’s Personalized Action Plan
                </h2>
                <p className="text-xs text-white/75 mt-1">
                  Check off actions to estimate personal PM2.5 inhalation reduction (capped
                  conservatively at 65%).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPlanPopover(false)}
                className="px-3 py-1.5 rounded-full text-xs font-medium bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="flex flex-wrap items-baseline justify-between gap-3 p-4 rounded-2xl bg-white/10 border border-white/15">
              <div>
                <p className="text-xs text-white/75">Estimated exposure reduction</p>
                <p className="text-3xl font-semibold tabular-nums text-white mt-0.5">
                  ~{exposure.estimatedReductionPct}%
                </p>
              </div>
              <p className="text-xs text-white/80 max-w-sm leading-relaxed">{exposure.label}</p>
            </div>

            <div className="divide-y divide-white/15">
              {actions.map((item) => {
                const checked = completedActionIds.includes(item.id);
                return (
                  <div key={item.id} className="py-4 flex items-start gap-3.5">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      aria-label={`Mark "${item.title}" as planned`}
                      onClick={() => onToggleAction(item.id)}
                      className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                        checked
                          ? 'bg-white border-white text-[#04121b]'
                          : 'border-white/40 bg-white/10 text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <div className="space-y-1 text-sm">
                      <p className="font-semibold text-white">{item.title}</p>
                      <p className="text-xs text-white/80 leading-relaxed">{item.detail}</p>
                      <p className="text-xs text-sky-200 leading-relaxed">
                        <strong>Direct impact:</strong> {item.impact}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-3 border-t border-white/15 space-y-2">
              <p className="text-xs font-semibold text-white/90">Assumptions & transparency</p>
              <ul className="list-disc pl-4 space-y-1 text-xs text-white/75 leading-relaxed">
                {exposure.assumptions.slice(0, 3).map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </ul>
              <div className="pt-2 flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowPlanPopover(false);
                    onNavigate('indoor');
                  }}
                  className="px-4 py-2 rounded-full text-xs font-semibold bg-white/15 text-white hover:bg-white/25 cursor-pointer"
                >
                  Indoor Air Guide
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowPlanPopover(false);
                    onNavigate('routine');
                  }}
                  className="px-4 py-2 rounded-full text-xs font-semibold bg-white text-[#04121b] hover:bg-white/90 cursor-pointer"
                >
                  Open Full Daily Routine
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
