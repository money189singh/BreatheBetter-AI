'use client';

import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  Bike,
  Car,
  Clock,
  Footprints,
  Plus,
  RotateCcw,
  Route,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrainFront,
  Trees,
  TrendingDown,
  TrendingUp,
  Wind,
} from 'lucide-react';
import type {
  AirQualityData,
  ExposureActivityMode,
  ExposureLogEntry,
  UserProfile,
} from '@/lib/types';
import {
  buildWeeklyExposureSummary,
  calculateEntryExposure,
  EXPOSURE_MODE_META,
  formatDateKey,
  formatHourLabel,
  getLastSevenDateKeys,
  resolveHourlyAqiForWindow,
  sanitizeRouteName,
} from '@/lib/exposure-tracker';

interface PollutionExposureTrackerProps {
  profile: UserProfile;
  airQuality: AirQualityData;
  entries: ExposureLogEntry[];
  onAddEntry: (entry: ExposureLogEntry) => void;
  onRemoveEntry: (id: string) => void;
  onClearSamples: () => void;
  onLoadSamples: () => void;
}

const MODE_ORDER: ExposureActivityMode[] = [
  'walking',
  'bicycle',
  'two_wheeler',
  'public_transport',
  'car',
  'outdoor_activity',
];

const MODE_ICONS: Record<ExposureActivityMode, React.ComponentType<{ className?: string }>> = {
  walking: Footprints,
  bicycle: Bike,
  two_wheeler: Wind,
  public_transport: TrainFront,
  car: Car,
  outdoor_activity: Trees,
};

const QUICK_ROUTE_PRESETS = [
  { label: 'Morning Commute', hour: 8, duration: 35 },
  { label: 'School Run', hour: 8, duration: 25 },
  { label: 'Park Walk', hour: 16, duration: 40 },
  { label: 'Evening Errands', hour: 18, duration: 30 },
];

const QUICK_DURATIONS = [15, 30, 45, 60];

export default function PollutionExposureTracker({
  profile,
  airQuality,
  entries,
  onAddEntry,
  onRemoveEntry,
  onClearSamples,
  onLoadSamples,
}: PollutionExposureTrackerProps) {
  const referenceDate = useMemo(() => new Date(), []);
  const dateSlots = useMemo(() => getLastSevenDateKeys(referenceDate), [referenceDate]);
  const todayKey = useMemo(() => formatDateKey(referenceDate), [referenceDate]);

  const hourlySource = useMemo(
    () =>
      airQuality.hourly && airQuality.hourly.length > 0
        ? airQuality.hourly
        : airQuality.hourlyAqiHistory ?? [],
    [airQuality.hourly, airQuality.hourlyAqiHistory]
  );

  const weekly = useMemo(
    () =>
      buildWeeklyExposureSummary(
        entries,
        referenceDate,
        hourlySource,
        airQuality.dailyAqiHistory,
        airQuality.aqi
      ),
    [entries, referenceDate, hourlySource, airQuality.dailyAqiHistory, airQuality.aqi]
  );

  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [routeName, setRouteName] = useState('');
  const [routeError, setRouteError] = useState('');
  const [logDate, setLogDate] = useState<string>(todayKey);
  const [mode, setMode] = useState<ExposureActivityMode>(
    profile.travelMethod ?? 'public_transport'
  );
  const [startHour, setStartHour] = useState<number>(8);
  const [durationMinutes, setDurationMinutes] = useState<number>(30);
  const [masked, setMasked] = useState<boolean>(false);

  const selectedDay = useMemo(
    () => weekly.days.find((d) => d.date === selectedDate) ?? weekly.today,
    [weekly.days, weekly.today, selectedDate]
  );

  // Resolve hourly AQI for every hour 0..23 so the hour dropdown shows live matched AQI
  const hourOptions = useMemo(() => {
    return Array.from({ length: 24 }, (_, hour) => {
      const aqi = resolveHourlyAqiForWindow(hour, 30, hourlySource, airQuality.aqi);
      return {
        hour,
        label: aqi !== null ? `${formatHourLabel(hour)} · AQI ${aqi}` : formatHourLabel(hour),
        aqi,
      };
    });
  }, [hourlySource, airQuality.aqi]);

  // Live preview of the trip currently being configured in the form
  const previewEval = useMemo(() => {
    const isLogToday = logDate === todayKey;
    const histDay = (airQuality.dailyAqiHistory ?? []).find((d) => d.date === logDate);
    const matchedAqi = isLogToday
      ? resolveHourlyAqiForWindow(startHour, durationMinutes, hourlySource, airQuality.aqi)
      : histDay
        ? Math.round(
            (startHour >= 7 && startHour <= 10) || (startHour >= 17 && startHour <= 21)
              ? (histDay.avgAqi + histDay.peakAqi) / 2
              : histDay.avgAqi
          )
        : resolveHourlyAqiForWindow(startHour, durationMinutes, hourlySource, airQuality.aqi);

    const draft: ExposureLogEntry = {
      id: 'preview',
      date: logDate,
      routeName: routeName || 'Preview',
      mode,
      startHour,
      durationMinutes,
      masked,
      matchedAqi,
    };
    return calculateEntryExposure(draft, matchedAqi);
  }, [
    logDate,
    todayKey,
    airQuality.dailyAqiHistory,
    airQuality.aqi,
    startHour,
    durationMinutes,
    hourlySource,
    routeName,
    mode,
    masked,
  ]);

  // Build smooth SVG polyline coordinates across the 7 weekly day slots
  const trendPolylinePoints = useMemo(() => {
    const logged = weekly.days
      .map((day, idx) => ({
        idx,
        score: day.score,
        logged: day.entryCount > 0,
      }))
      .filter((p) => p.logged);

    if (logged.length < 2) return '';
    return logged
      .map((pt) => {
        const x = ((pt.idx + 0.5) / 7) * 700;
        const y = 114 - (Math.min(100, pt.score) / 100) * 98;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [weekly.days]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeRouteName(routeName);
    if (cleaned.length < 2) {
      setRouteError('Please enter a route or outdoor activity name (at least 2 characters).');
      return;
    }
    const clampedDuration = Math.max(5, Math.min(360, Math.round(Number(durationMinutes) || 30)));
    const newEntry: ExposureLogEntry = {
      id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: logDate,
      routeName: cleaned,
      mode,
      startHour,
      durationMinutes: clampedDuration,
      masked,
      matchedAqi: previewEval.resolvedAqi,
      isSample: false,
    };

    onAddEntry(newEntry);
    setSelectedDate(logDate);
    setRouteName('');
    setRouteError('');
  };

  const aqiSourceBasis =
    airQuality.source === 'live'
      ? 'Live Hourly AQI'
      : airQuality.source === 'demo'
        ? 'Demo Hourly AQI'
        : airQuality.source === 'manual'
          ? 'Manual AQI'
          : 'AQI Unavailable';

  return (
    <article
      className="lg-panel p-5 sm:p-6 space-y-5"
      aria-label="Pollution Exposure Tracker"
      data-testid="pollution-exposure-tracker"
    >
      {/* Header Row: Title + Today's Daily Exposure Score */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/14 pb-4">
        <div className="space-y-1 max-w-xl">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-sky-200/90 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5" aria-hidden="true" />
              Pollution Exposure Tracker
            </p>
            <span className="px-2 py-0.5 rounded-full bg-white/10 border border-white/18 text-[10.5px] font-medium text-white/80">
              {aqiSourceBasis}
            </span>
            {weekly.hasSampleEntries && (
              <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-300/35 text-[10.5px] font-medium text-amber-100">
                Includes Sample Week
              </span>
            )}
          </div>
          <h3 className="font-tight text-xl sm:text-2xl font-medium text-white">
            Daily Exposure Score & Weekly Trends
          </h3>
          <p className="text-xs text-white/75 leading-relaxed">
            Log your travel routes and time outdoors to calculate inhaled exposure relative to{' '}
            {airQuality.city}’s hourly AQI.
          </p>
        </div>

        {/* Prominent Today's Exposure Score Badge */}
        <div className="flex items-center gap-4 rounded-2xl bg-white/10 border border-white/18 px-4 py-3 shrink-0">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-white/65">
              Today’s Exposure Score
            </p>
            <div className="flex items-baseline gap-1.5 mt-0.5 tabular-nums">
              <span
                className="text-3xl font-semibold leading-none"
                style={{ color: weekly.today.band.colorHex }}
                data-testid="today-exposure-score"
              >
                {weekly.today.score}
              </span>
              <span className="text-xs text-white/65">/ 100</span>
            </div>
            <p className="text-[11px] text-white/75 mt-1 tabular-nums">
              {weekly.today.totalMinutes} min outdoors · {weekly.today.entryCount}{' '}
              {weekly.today.entryCount === 1 ? 'trip' : 'trips'}
            </p>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full border text-[11px] font-semibold ${weekly.today.band.pillClass}`}
          >
            {weekly.today.band.level}
          </span>
        </div>
      </div>

      {/* Main 2-Column Workspace: Left = Weekly Chart & Route Log | Right = Log Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN (7 cols): 7-Day Trend Chart + Selected Day's Logged Routes */}
        <div className="lg:col-span-7 space-y-4">
          {/* 7-Day Exposure Trend Chart Card */}
          <div className="rounded-2xl bg-white/8 border border-white/14 p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-white">7-Day Exposure Trend</p>
                <p className="text-[11px] text-white/65">
                  Select any day to inspect its logged routes and hourly AQI match
                </p>
              </div>

              {weekly.todayVsAvgDeltaPct !== null ? (
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-semibold tabular-nums ${
                    weekly.trendDirection === 'improving'
                      ? 'bg-emerald-500/20 border-emerald-300/40 text-emerald-100'
                      : weekly.trendDirection === 'worsening'
                        ? 'bg-rose-500/22 border-rose-300/40 text-rose-100'
                        : 'bg-white/12 border-white/22 text-white/85'
                  }`}
                >
                  {weekly.trendDirection === 'improving' ? (
                    <TrendingDown className="w-3 h-3" aria-hidden="true" />
                  ) : (
                    <TrendingUp className="w-3 h-3" aria-hidden="true" />
                  )}
                  <span>
                    {weekly.todayVsAvgDeltaPct > 0
                      ? `+${weekly.todayVsAvgDeltaPct}%`
                      : `${weekly.todayVsAvgDeltaPct}%`}{' '}
                    vs 6d avg
                  </span>
                </span>
              ) : (
                <span className="text-[11px] text-white/60">Log routes to compare weekly trend</span>
              )}
            </div>

            {/* Interactive 7-Day Bar + Trend Curve Visualization */}
            <div className="relative pt-3 pb-1">
              {/* Background Risk Threshold Guides + Connecting Trend Line */}
              <svg
                viewBox="0 0 700 124"
                preserveAspectRatio="none"
                className="w-full h-[132px] absolute inset-x-0 top-3 pointer-events-none"
                aria-hidden="true"
              >
                {/* Threshold lines at 78 (High), 55 (Moderate), 25 (Low) */}
                {[78, 55, 25].map((thresh) => {
                  const y = 114 - (thresh / 100) * 98;
                  return (
                    <line
                      key={thresh}
                      x1="0"
                      y1={y}
                      x2="700"
                      y2={y}
                      stroke="rgba(255,255,255,0.12)"
                      strokeWidth="1"
                      strokeDasharray="4 4"
                    />
                  );
                })}
                {trendPolylinePoints && (
                  <polyline
                    points={trendPolylinePoints}
                    fill="none"
                    stroke="rgba(255,255,255,0.68)"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
              </svg>

              {/* 7 Clickable Day Columns */}
              <div
                className="relative z-10 grid grid-cols-7 gap-1.5 sm:gap-2.5 items-end"
                role="group"
                aria-label="Weekly daily exposure scores"
              >
                {weekly.days.map((day) => {
                  const isSelected = day.date === selectedDay.date;
                  const barPct = day.entryCount > 0 ? Math.max(10, day.score) : 0;
                  return (
                    <button
                      key={day.date}
                      type="button"
                      onClick={() => setSelectedDate(day.date)}
                      aria-pressed={isSelected}
                      aria-label={`${day.dayLabel}: Exposure score ${day.score} out of 100, ${day.totalMinutes} minutes outdoors`}
                      className={`group flex flex-col items-center rounded-xl py-1.5 px-1 transition cursor-pointer focus-visible:outline-2 focus-visible:outline-white ${
                        isSelected
                          ? 'bg-white/14 ring-1 ring-white/35'
                          : 'hover:bg-white/8'
                      }`}
                    >
                      <span
                        className={`text-[11px] font-semibold tabular-nums mb-1.5 ${
                          day.entryCount > 0 ? 'text-white' : 'text-white/45'
                        }`}
                      >
                        {day.entryCount > 0 ? day.score : '—'}
                      </span>

                      {/* Bar Well */}
                      <div className="w-full max-w-[30px] h-[98px] rounded-lg bg-white/8 border border-white/10 flex items-end overflow-hidden p-0.5">
                        {day.entryCount > 0 ? (
                          <motion.div
                            className="w-full rounded-md"
                            style={{
                              backgroundColor: day.band.colorHex,
                              opacity: day.hasSampleOnly ? 0.72 : 0.96,
                            }}
                            initial={false}
                            animate={{ height: `${barPct}%` }}
                            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                          />
                        ) : (
                          <div className="w-full h-1.5 rounded-full bg-white/15" />
                        )}
                      </div>

                      <span
                        className={`text-[11px] mt-2 leading-none ${
                          day.isToday
                            ? 'font-semibold text-white'
                            : isSelected
                              ? 'font-medium text-white'
                              : 'text-white/70'
                        }`}
                      >
                        {day.dayLabel}
                      </span>
                      <span className="text-[10px] text-white/50 tabular-nums mt-0.5">
                        {day.totalMinutes > 0 ? `${day.totalMinutes}m` : '0m'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Weekly Metrics Summary Strip */}
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/12">
              <div className="rounded-xl bg-white/6 px-3 py-2">
                <p className="text-[10.5px] text-white/60">7-Day Average</p>
                <p className="text-sm font-semibold text-white tabular-nums mt-0.5">
                  {weekly.weeklyAverageScore !== null ? `${weekly.weeklyAverageScore} / 100` : '—'}
                </p>
              </div>
              <div className="rounded-xl bg-white/6 px-3 py-2">
                <p className="text-[10.5px] text-white/60">Peak Exposure Day</p>
                <p className="text-sm font-semibold text-white tabular-nums mt-0.5 truncate">
                  {weekly.peakDay ? `${weekly.peakDay.dayLabel} (${weekly.peakDay.score})` : '—'}
                </p>
              </div>
              <div className="rounded-xl bg-white/6 px-3 py-2">
                <p className="text-[10.5px] text-white/60">Logged This Week</p>
                <p className="text-sm font-semibold text-white tabular-nums mt-0.5">
                  {weekly.totalWeeklyMinutes} min
                </p>
              </div>
            </div>
          </div>

          {/* Selected Day's Logged Routes List */}
          <div className="rounded-2xl bg-white/8 border border-white/14 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Route className="w-4 h-4 text-sky-200" aria-hidden="true" />
                <p className="text-xs font-semibold text-white">
                  Logged Routes — {selectedDay.isToday ? 'Today' : `${selectedDay.dayLabel} (${selectedDay.date})`}
                </p>
                <span className="px-2 py-0.5 rounded-full bg-white/12 text-[10.5px] font-medium text-white/85 tabular-nums">
                  Score {selectedDay.score}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {weekly.hasSampleEntries ? (
                  <button
                    type="button"
                    onClick={onClearSamples}
                    className="text-[11px] text-white/75 hover:text-white underline underline-offset-2 bg-transparent border-0 p-0 cursor-pointer"
                  >
                    Clear sample logs
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onLoadSamples}
                    className="inline-flex items-center gap-1 text-[11px] text-white/75 hover:text-white underline underline-offset-2 bg-transparent border-0 p-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    <span>Load sample week</span>
                  </button>
                )}
              </div>
            </div>

            {selectedDay.entries.length > 0 ? (
              <ul className="divide-y divide-white/10" data-testid="exposure-route-list">
                {selectedDay.entries.map((item) => {
                  const Icon = MODE_ICONS[item.entry.mode] ?? Footprints;
                  const meta = EXPOSURE_MODE_META[item.entry.mode];
                  return (
                    <li
                      key={item.entry.id}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-8 h-8 rounded-xl bg-white/12 border border-white/16 flex items-center justify-center shrink-0 text-white">
                          <Icon className="w-4 h-4" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="text-sm font-medium text-white truncate">
                              {item.entry.routeName}
                            </p>
                            {item.entry.isSample && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-300/35 text-[10px] font-medium text-amber-100">
                                Sample
                              </span>
                            )}
                            {item.entry.masked && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-300/35 text-[10px] font-medium text-emerald-100">
                                <ShieldCheck className="w-2.5 h-2.5" aria-hidden="true" />
                                N95
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-white/70 tabular-nums mt-0.5">
                            {meta.shortLabel} · {formatHourLabel(item.entry.startHour)} ·{' '}
                            {item.entry.durationMinutes} min ·{' '}
                            {item.resolvedAqi !== null
                              ? `Hourly AQI ${item.resolvedAqi}`
                              : 'AQI unavailable'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs font-semibold text-white/90 tabular-nums">
                          +{item.contributionScore} pts
                        </span>
                        <button
                          type="button"
                          onClick={() => onRemoveEntry(item.entry.id)}
                          aria-label={`Remove route ${item.entry.routeName}`}
                          className="p-1.5 rounded-lg text-white/60 hover:text-rose-200 hover:bg-rose-500/20 transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="rounded-xl bg-white/6 border border-dashed border-white/18 px-4 py-5 text-center space-y-1">
                <p className="text-xs font-medium text-white/85">
                  No routes or outdoor time logged for {selectedDay.isToday ? 'today' : selectedDay.dayLabel}
                </p>
                <p className="text-[11px] text-white/60">
                  Add a commute, errand, or outdoor activity on the right to compute your exposure
                  score.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN (5 cols): Interactive Route & Outdoor Time Logger */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="lg:col-span-5 rounded-2xl bg-white/10 border border-white/18 p-4 sm:p-5 space-y-4"
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-200/95 flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Log Travel Route or Outdoor Time
            </p>
            <p className="text-[11px] text-white/70 mt-0.5">
              Automatically matched to hourly AQI for the selected time window
            </p>
          </div>

          {/* Route Name Input + Quick Presets */}
          <div className="space-y-1.5">
            <label htmlFor="exposure-route-name" className="block text-xs font-medium text-white/85">
              Route or outdoor activity
            </label>
            <input
              id="exposure-route-name"
              type="text"
              value={routeName}
              onChange={(e) => {
                setRouteName(e.target.value);
                if (routeError) setRouteError('');
              }}
              placeholder="e.g., Downtown Commute, Park Run, School Pickup"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/20 text-sm text-white placeholder:text-white/50 focus:outline-none focus:border-emerald-300/80"
            />
            {routeError && (
              <p role="alert" className="text-[11px] text-rose-200">
                {routeError}
              </p>
            )}
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {QUICK_ROUTE_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setRouteName(preset.label);
                    setStartHour(preset.hour);
                    setDurationMinutes(preset.duration);
                    setRouteError('');
                  }}
                  className="px-2.5 py-1 rounded-full bg-white/8 hover:bg-white/16 border border-white/14 text-[11px] text-white/85 transition cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Travel Mode / Activity Selector */}
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-white/85">Travel mode / activity</span>
            <div className="grid grid-cols-3 gap-1.5">
              {MODE_ORDER.map((m) => {
                const Icon = MODE_ICONS[m];
                const meta = EXPOSURE_MODE_META[m];
                const active = mode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    aria-pressed={active}
                    className={`flex flex-col items-center justify-center gap-1 py-2 px-1.5 rounded-xl border text-[11px] font-medium transition cursor-pointer ${
                      active
                        ? 'bg-white text-[#04121b] border-white shadow-sm'
                        : 'bg-white/8 text-white/85 border-white/16 hover:bg-white/14'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="truncate max-w-full">{meta.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Day & Start Hour Row */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label htmlFor="exposure-day" className="block text-xs font-medium text-white/85">
                Day
              </label>
              <select
                id="exposure-day"
                value={logDate}
                onChange={(e) => setLogDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#0b2331] border border-white/20 text-xs text-white focus:outline-none focus:border-emerald-300/80"
              >
                {dateSlots
                  .slice()
                  .reverse()
                  .map((slot) => (
                    <option key={slot.date} value={slot.date}>
                      {slot.isToday ? `Today (${slot.date.slice(5)})` : `${slot.dayLabel} (${slot.date.slice(5)})`}
                    </option>
                  ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="exposure-hour" className="block text-xs font-medium text-white/85">
                Start hour (AQI)
              </label>
              <select
                id="exposure-hour"
                value={startHour}
                onChange={(e) => setStartHour(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-[#0b2331] border border-white/20 text-xs text-white tabular-nums focus:outline-none focus:border-emerald-300/80"
              >
                {hourOptions.map((opt) => (
                  <option key={opt.hour} value={opt.hour}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Duration Row */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="exposure-duration"
                className="text-xs font-medium text-white/85 flex items-center gap-1"
              >
                <Clock className="w-3.5 h-3.5 text-white/70" aria-hidden="true" />
                Time outdoors (minutes)
              </label>
              <div className="flex items-center gap-1">
                {QUICK_DURATIONS.map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setDurationMinutes(mins)}
                    className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium border transition cursor-pointer tabular-nums ${
                      durationMinutes === mins
                        ? 'bg-white text-[#04121b] border-white'
                        : 'bg-white/8 text-white/80 border-white/16 hover:bg-white/16'
                    }`}
                  >
                    {mins}m
                  </button>
                ))}
              </div>
            </div>
            <input
              id="exposure-duration"
              type="number"
              min={5}
              max={360}
              step={5}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
              className="w-full px-3.5 py-2 rounded-xl bg-white/10 border border-white/20 text-sm text-white tabular-nums focus:outline-none focus:border-emerald-300/80"
            />
          </div>

          {/* N95 / KN95 Mask Toggle */}
          <button
            type="button"
            role="switch"
            aria-checked={masked}
            onClick={() => setMasked((prev) => !prev)}
            className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border text-left transition cursor-pointer ${
              masked
                ? 'bg-emerald-500/20 border-emerald-300/45 text-white'
                : 'bg-white/6 border-white/16 text-white/85 hover:bg-white/10'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <ShieldCheck
                className={`w-4 h-4 shrink-0 ${masked ? 'text-emerald-300' : 'text-white/60'}`}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-xs font-medium leading-tight">Wearing fitted N95 / KN95 mask</p>
                <p className="text-[10.5px] text-white/65">
                  Reduces modeled particle dose by ~55%
                </p>
              </div>
            </div>
            <span
              className={`w-9 h-5 rounded-full p-0.5 transition flex items-center shrink-0 ${
                masked ? 'bg-emerald-400 justify-end' : 'bg-white/20 justify-start'
              }`}
              aria-hidden="true"
            >
              <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
            </span>
          </button>

          {/* Live Trip Impact Preview + Submit */}
          <div className="rounded-xl bg-white/8 border border-white/14 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
            <span className="text-white/75">
              Matched AQI:{' '}
              <strong className="text-white tabular-nums">
                {previewEval.resolvedAqi !== null ? previewEval.resolvedAqi : 'N/A'}
              </strong>
            </span>
            <span className="text-white/75">
              Trip load:{' '}
              <strong className="text-sky-200 tabular-nums">
                +{previewEval.contributionScore} pts
              </strong>
            </span>
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-full bg-white text-[#04121b] hover:bg-emerald-50 text-sm font-semibold transition shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Log Exposure</span>
          </button>
        </form>
      </div>

      {/* Bottom Actionable Exposure Timing Tip */}
      <div className="rounded-2xl bg-white/8 border border-white/14 px-4 py-3 flex items-start gap-2.5 text-xs text-white/85 leading-relaxed">
        <Sparkles className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" aria-hidden="true" />
        <p>{weekly.actionableTip}</p>
      </div>
    </article>
  );
}
