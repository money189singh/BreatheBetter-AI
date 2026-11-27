import type {
  DailyAqiHistoryPoint,
  ExposureActivityMode,
  ExposureLogEntry,
  HourlyAqiPoint,
  TravelMethod,
} from './types';

export interface ExposureModeMeta {
  id: ExposureActivityMode;
  label: string;
  shortLabel: string;
  multiplier: number;
  note: string;
}

export const EXPOSURE_MODE_META: Record<ExposureActivityMode, ExposureModeMeta> = {
  car: {
    id: 'car',
    label: 'Car / Rideshare',
    shortLabel: 'Car',
    multiplier: 0.55,
    note: 'Closed cabin recirculation lowers roadside particle intake',
  },
  public_transport: {
    id: 'public_transport',
    label: 'Public Transit',
    shortLabel: 'Transit',
    multiplier: 0.75,
    note: 'Partially enclosed transit with platform/walking exposure',
  },
  walking: {
    id: 'walking',
    label: 'Walking',
    shortLabel: 'Walk',
    multiplier: 1.0,
    note: 'Direct ambient street-level breathing rate',
  },
  outdoor_activity: {
    id: 'outdoor_activity',
    label: 'Outdoor Activity',
    shortLabel: 'Outdoors',
    multiplier: 1.25,
    note: 'Elevated breathing depth during exercise, play, or errands',
  },
  two_wheeler: {
    id: 'two_wheeler',
    label: 'Two-Wheeler',
    shortLabel: 'Scooter',
    multiplier: 1.3,
    note: 'Direct exposure in traffic exhaust lanes',
  },
  bicycle: {
    id: 'bicycle',
    label: 'Bicycle',
    shortLabel: 'Cycle',
    multiplier: 1.35,
    note: 'High minute ventilation near roadway corridors',
  },
};

export const MASK_DOSE_FACTOR = 0.45; // ~55% real-world particle reduction for well-fitted N95/KN95
const DOSE_SATURATION_SCALE = 1.75;

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export interface ExposureBand {
  level: 'None Logged' | 'Low' | 'Moderate' | 'High' | 'Severe';
  colorHex: string;
  pillClass: string;
}

export interface EvaluatedExposureEntry {
  entry: ExposureLogEntry;
  resolvedAqi: number | null;
  dose: number;
  contributionScore: number;
  modeMultiplier: number;
}

export interface DailyExposureSummary {
  date: string;
  dayLabel: string;
  isToday: boolean;
  score: number; // 0..100
  totalDose: number;
  totalMinutes: number;
  entryCount: number;
  avgMatchedAqi: number | null;
  band: ExposureBand;
  hasSampleOnly: boolean;
  entries: EvaluatedExposureEntry[];
}

export interface WeeklyExposureSummary {
  days: DailyExposureSummary[];
  today: DailyExposureSummary;
  weeklyAverageScore: number | null;
  totalWeeklyMinutes: number;
  loggedDaysCount: number;
  peakDay: DailyExposureSummary | null;
  cleanestLoggedDay: DailyExposureSummary | null;
  todayVsAvgDeltaPct: number | null;
  trendDirection: 'improving' | 'worsening' | 'steady' | 'insufficient';
  hasSampleEntries: boolean;
  actionableTip: string;
}

export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLastSevenDateKeys(
  referenceDate: Date = new Date()
): Array<{ date: string; dayLabel: string; isToday: boolean }> {
  const base = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const result: Array<{ date: string; dayLabel: string; isToday: boolean }> = [];
  for (let offset = 6; offset >= 0; offset--) {
    const dt = new Date(base);
    dt.setDate(base.getDate() - offset);
    const isToday = offset === 0;
    result.push({
      date: formatDateKey(dt),
      dayLabel: isToday ? 'Today' : WEEKDAY_SHORT[dt.getDay()],
      isToday,
    });
  }
  return result;
}

export function formatHourLabel(hour: number): string {
  const clamped = Math.max(0, Math.min(23, Math.floor(hour)));
  return `${String(clamped).padStart(2, '0')}:00`;
}

export function sanitizeRouteName(raw: string): string {
  return raw
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
}

export function extractHourFromPoint(point: HourlyAqiPoint): number | null {
  const labelMatch = point.hourLabel.match(/^(\d{1,2}):\d{2}/);
  if (labelMatch) {
    const h = Number(labelMatch[1]);
    if (Number.isInteger(h) && h >= 0 && h <= 23) return h;
  }
  const isoMatch = point.time.match(/T(\d{2}):\d{2}/);
  if (isoMatch) {
    const h = Number(isoMatch[1]);
    if (Number.isInteger(h) && h >= 0 && h <= 23) return h;
  }
  return null;
}

export function resolveHourlyAqiForWindow(
  startHour: number,
  durationMinutes: number,
  hourly: HourlyAqiPoint[],
  fallbackAqi: number | null
): number | null {
  const safeStart = Math.max(0, Math.min(23, Math.floor(startHour)));
  const spanHours = Math.max(1, Math.min(6, Math.ceil(Math.max(5, durationMinutes) / 60)));

  const byHour = new Map<number, number[]>();
  for (const pt of hourly) {
    if (typeof pt.aqi !== 'number' || !Number.isFinite(pt.aqi)) continue;
    const h = extractHourFromPoint(pt);
    if (h === null) continue;
    const list = byHour.get(h) ?? [];
    list.push(pt.aqi);
    byHour.set(h, list);
  }

  if (byHour.size > 0) {
    const matchedValues: number[] = [];
    for (let offset = 0; offset < spanHours; offset++) {
      const h = (safeStart + offset) % 24;
      const vals = byHour.get(h);
      if (vals && vals.length > 0) {
        const avgForHour = vals.reduce((s, v) => s + v, 0) / vals.length;
        matchedValues.push(avgForHour);
      }
    }

    if (matchedValues.length > 0) {
      return Math.round(matchedValues.reduce((s, v) => s + v, 0) / matchedValues.length);
    }

    // Nearest available hour in hourly data
    let bestHour = -1;
    let bestDist = Infinity;
    for (const h of byHour.keys()) {
      const diff = Math.abs(h - safeStart);
      const circularDist = Math.min(diff, 24 - diff);
      if (circularDist < bestDist) {
        bestDist = circularDist;
        bestHour = h;
      }
    }
    if (bestHour >= 0) {
      const vals = byHour.get(bestHour)!;
      return Math.round(vals.reduce((s, v) => s + v, 0) / vals.length);
    }
  }

  if (fallbackAqi !== null && Number.isFinite(fallbackAqi)) {
    return Math.round(fallbackAqi);
  }

  return null;
}

export function doseToDailyExposureScore(totalDose: number): number {
  if (!Number.isFinite(totalDose) || totalDose <= 0) return 0;
  const raw = 100 * (1 - Math.exp(-totalDose / DOSE_SATURATION_SCALE));
  return Math.max(1, Math.min(100, Math.round(raw)));
}

export function classifyExposureScore(score: number, entryCount: number): ExposureBand {
  if (entryCount === 0 || score <= 0) {
    return {
      level: 'None Logged',
      colorHex: '#94a3b8',
      pillClass: 'bg-white/12 border-white/24 text-white/85',
    };
  }
  if (score <= 25) {
    return {
      level: 'Low',
      colorHex: '#34d399',
      pillClass: 'bg-emerald-500/22 border-emerald-300/45 text-emerald-100',
    };
  }
  if (score <= 55) {
    return {
      level: 'Moderate',
      colorHex: '#fbbf24',
      pillClass: 'bg-amber-500/22 border-amber-300/45 text-amber-100',
    };
  }
  if (score <= 78) {
    return {
      level: 'High',
      colorHex: '#fb923c',
      pillClass: 'bg-orange-500/24 border-orange-300/45 text-orange-100',
    };
  }
  return {
    level: 'Severe',
    colorHex: '#f43f5e',
    pillClass: 'bg-rose-500/26 border-rose-300/50 text-rose-100',
  };
}

export function calculateEntryExposure(
  entry: ExposureLogEntry,
  resolvedAqi: number | null
): EvaluatedExposureEntry {
  const meta = EXPOSURE_MODE_META[entry.mode] ?? EXPOSURE_MODE_META.walking;
  if (resolvedAqi === null || !Number.isFinite(resolvedAqi) || resolvedAqi <= 0) {
    return {
      entry,
      resolvedAqi,
      dose: 0,
      contributionScore: 0,
      modeMultiplier: meta.multiplier,
    };
  }

  const maskFactor = entry.masked ? MASK_DOSE_FACTOR : 1.0;
  const durationHours = Math.max(5, Math.min(360, entry.durationMinutes)) / 60;
  const dose = (resolvedAqi / 100) * durationHours * meta.multiplier * maskFactor;

  return {
    entry,
    resolvedAqi: Math.round(resolvedAqi),
    dose,
    contributionScore: doseToDailyExposureScore(dose),
    modeMultiplier: meta.multiplier,
  };
}

export function buildStarterSampleLogs(
  referenceDate: Date,
  hourly: HourlyAqiPoint[],
  dailyAqiHistory: DailyAqiHistoryPoint[] | undefined,
  fallbackAqi: number | null,
  preferredTravel?: TravelMethod
): ExposureLogEntry[] {
  const days = getLastSevenDateKeys(referenceDate);
  const commuteMode: ExposureActivityMode = preferredTravel ?? 'public_transport';
  const historyByDate = new Map<string, DailyAqiHistoryPoint>();
  for (const h of dailyAqiHistory ?? []) {
    historyByDate.set(h.date, h);
  }

  const getHistoricalAqi = (dateKey: string, hour: number): number | null => {
    const hist = historyByDate.get(dateKey);
    if (hist) {
      // Rush-hour mornings/evenings lean closer to daily peak; midday leans toward daily avg
      const isRush = (hour >= 7 && hour <= 10) || (hour >= 17 && hour <= 21);
      return Math.round(isRush ? (hist.avgAqi + hist.peakAqi) / 2 : hist.avgAqi);
    }
    const fromHourly = resolveHourlyAqiForWindow(hour, 45, hourly, fallbackAqi);
    if (fromHourly !== null) return fromHourly;
    return fallbackAqi;
  };

  // Starter pattern across the last 7 days so users immediately see an illustrative weekly trend
  // while clearly marked as "Sample" and removable with one click.
  const specs: Array<{
    dayOffsetFromOldest: number;
    id: string;
    routeName: string;
    mode: ExposureActivityMode;
    startHour: number;
    durationMinutes: number;
    masked: boolean;
  }> = [
    {
      dayOffsetFromOldest: 0,
      id: 'sample-d0-commute',
      routeName: 'Morning Commute',
      mode: commuteMode,
      startHour: 8,
      durationMinutes: 40,
      masked: false,
    },
    {
      dayOffsetFromOldest: 1,
      id: 'sample-d1-commute',
      routeName: 'Office Roundtrip',
      mode: commuteMode,
      startHour: 18,
      durationMinutes: 55,
      masked: false,
    },
    {
      dayOffsetFromOldest: 2,
      id: 'sample-d2-walk',
      routeName: 'Midday Errands Walk',
      mode: 'walking',
      startHour: 13,
      durationMinutes: 25,
      masked: true,
    },
    {
      dayOffsetFromOldest: 3,
      id: 'sample-d3-commute',
      routeName: 'Evening Transit Route',
      mode: commuteMode,
      startHour: 18,
      durationMinutes: 45,
      masked: false,
    },
    {
      dayOffsetFromOldest: 4,
      id: 'sample-d4-outdoor',
      routeName: 'Neighborhood Park Walk',
      mode: 'outdoor_activity',
      startHour: 16,
      durationMinutes: 35,
      masked: false,
    },
    {
      dayOffsetFromOldest: 5,
      id: 'sample-d5-commute',
      routeName: 'Masked Morning Commute',
      mode: commuteMode,
      startHour: 9,
      durationMinutes: 35,
      masked: true,
    },
    {
      dayOffsetFromOldest: 6,
      id: 'sample-d6-today',
      routeName: 'Morning Commute',
      mode: commuteMode,
      startHour: 8,
      durationMinutes: 30,
      masked: false,
    },
  ];

  return specs.map((spec) => {
    const day = days[spec.dayOffsetFromOldest];
    const matchedAqi = day.isToday
      ? resolveHourlyAqiForWindow(spec.startHour, spec.durationMinutes, hourly, fallbackAqi)
      : getHistoricalAqi(day.date, spec.startHour);

    return {
      id: spec.id,
      date: day.date,
      routeName: spec.routeName,
      mode: spec.mode,
      startHour: spec.startHour,
      durationMinutes: spec.durationMinutes,
      masked: spec.masked,
      matchedAqi,
      isSample: true,
    };
  });
}

export function buildWeeklyExposureSummary(
  entries: ExposureLogEntry[],
  referenceDate: Date,
  hourly: HourlyAqiPoint[],
  dailyAqiHistory: DailyAqiHistoryPoint[] | undefined,
  fallbackAqi: number | null
): WeeklyExposureSummary {
  const dateSlots = getLastSevenDateKeys(referenceDate);
  const historyByDate = new Map<string, DailyAqiHistoryPoint>();
  for (const h of dailyAqiHistory ?? []) {
    historyByDate.set(h.date, h);
  }

  const days: DailyExposureSummary[] = dateSlots.map((slot) => {
    const dayEntries = entries
      .filter((e) => e.date === slot.date)
      .sort((a, b) => a.startHour - b.startHour);

    const evaluated: EvaluatedExposureEntry[] = dayEntries.map((entry) => {
      let resolvedAqi: number | null = entry.matchedAqi;
      if (slot.isToday) {
        const liveWindowAqi = resolveHourlyAqiForWindow(
          entry.startHour,
          entry.durationMinutes,
          hourly,
          fallbackAqi
        );
        if (liveWindowAqi !== null) {
          resolvedAqi = liveWindowAqi;
        }
      } else if (resolvedAqi === null) {
        const hist = historyByDate.get(slot.date);
        resolvedAqi = hist ? Math.round(hist.avgAqi) : fallbackAqi;
      }

      return calculateEntryExposure(entry, resolvedAqi);
    });

    const totalDose = evaluated.reduce((sum, item) => sum + item.dose, 0);
    const totalMinutes = evaluated.reduce((sum, item) => sum + item.entry.durationMinutes, 0);
    const score = doseToDailyExposureScore(totalDose);

    const validAqis = evaluated
      .map((item) => item.resolvedAqi)
      .filter((v): v is number => v !== null && Number.isFinite(v));
    const avgMatchedAqi =
      validAqis.length > 0
        ? Math.round(validAqis.reduce((s, v) => s + v, 0) / validAqis.length)
        : null;

    const hasSampleOnly =
      dayEntries.length > 0 && dayEntries.every((item) => Boolean(item.isSample));

    return {
      date: slot.date,
      dayLabel: slot.dayLabel,
      isToday: slot.isToday,
      score,
      totalDose,
      totalMinutes,
      entryCount: dayEntries.length,
      avgMatchedAqi,
      band: classifyExposureScore(score, dayEntries.length),
      hasSampleOnly,
      entries: evaluated,
    };
  });

  const today = days[days.length - 1];
  const loggedDays = days.filter((d) => d.entryCount > 0);
  const priorLoggedDays = loggedDays.filter((d) => !d.isToday);

  const weeklyAverageScore =
    loggedDays.length > 0
      ? Math.round(loggedDays.reduce((s, d) => s + d.score, 0) / loggedDays.length)
      : null;

  const totalWeeklyMinutes = days.reduce((s, d) => s + d.totalMinutes, 0);

  const peakDay =
    loggedDays.length > 0
      ? loggedDays.reduce((best, curr) => (curr.score > best.score ? curr : best), loggedDays[0])
      : null;

  const cleanestLoggedDay =
    loggedDays.length > 0
      ? loggedDays.reduce((best, curr) => (curr.score < best.score ? curr : best), loggedDays[0])
      : null;

  let todayVsAvgDeltaPct: number | null = null;
  let trendDirection: WeeklyExposureSummary['trendDirection'] = 'insufficient';

  if (today.entryCount > 0 && priorLoggedDays.length > 0) {
    const priorAvg =
      priorLoggedDays.reduce((s, d) => s + d.score, 0) / priorLoggedDays.length;
    if (priorAvg > 0) {
      todayVsAvgDeltaPct = Math.round(((today.score - priorAvg) / priorAvg) * 100);
      if (todayVsAvgDeltaPct <= -8) {
        trendDirection = 'improving';
      } else if (todayVsAvgDeltaPct >= 8) {
        trendDirection = 'worsening';
      } else {
        trendDirection = 'steady';
      }
    }
  }

  const hasSampleEntries = entries.some((e) => Boolean(e.isSample));

  // Build concise, data-driven exposure tip
  let actionableTip =
    'Log your daily commute or outdoor walk to see how hourly AQI shifts your inhaled exposure score.';

  if (today.entries.length > 0) {
    const topEntry = today.entries.reduce(
      (best, curr) => (curr.dose > best.dose ? curr : best),
      today.entries[0]
    );
    const validHourly = hourly.filter((h) => typeof h.aqi === 'number' && Number.isFinite(h.aqi));
    const cleanestHour =
      validHourly.length > 0
        ? validHourly.reduce((best, curr) => (curr.aqi < best.aqi ? curr : best), validHourly[0])
        : null;

    if (
      cleanestHour &&
      topEntry.resolvedAqi !== null &&
      topEntry.resolvedAqi - cleanestHour.aqi >= 15
    ) {
      actionableTip = `Shifting “${topEntry.entry.routeName}” from ${formatHourLabel(
        topEntry.entry.startHour
      )} (AQI ${topEntry.resolvedAqi}) closer to ${cleanestHour.hourLabel} (AQI ${
        cleanestHour.aqi
      }) noticeably lowers your daily exposure score.`;
    } else if (!topEntry.entry.masked && (topEntry.resolvedAqi ?? 0) >= 101) {
      actionableTip = `Wearing a well-fitted N95/KN95 on “${topEntry.entry.routeName}” (${topEntry.entry.durationMinutes} min at AQI ${topEntry.resolvedAqi}) would cut that trip’s inhaled exposure by roughly 55%.`;
    } else if (today.score <= 25) {
      actionableTip = `Today’s logged outdoor exposure is Low (${today.score}/100 across ${today.totalMinutes} min). Keep timing errands near cleaner midday hours.`;
    } else {
      actionableTip = `Today’s highest-dose activity is “${topEntry.entry.routeName}” (${topEntry.entry.durationMinutes} min). Combining shorter roadside stays or cabin recirculation helps flatten your weekly curve.`;
    }
  }

  return {
    days,
    today,
    weeklyAverageScore,
    totalWeeklyMinutes,
    loggedDaysCount: loggedDays.length,
    peakDay,
    cleanestLoggedDay,
    todayVsAvgDeltaPct,
    trendDirection,
    hasSampleEntries,
    actionableTip,
  };
}
