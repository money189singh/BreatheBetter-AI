import type { AlertSettings, HourlyAqiPoint, UserProfile } from './types';

export interface SmartAlertItem {
  id: string;
  kind: 'spike_warning' | 'clean_window' | 'all_clear';
  severity: 'critical' | 'warning' | 'positive' | 'info';
  title: string;
  detail: string;
  windowLabel?: string;
  aqiValue?: number;
}

export interface CalendarEventDraft {
  id: string;
  summary: string;
  description: string;
  location: string;
  startIso: string;
  endIso: string;
  timeLabel: string;
  estimatedAqi: number | null;
  category: 'outdoor_walk' | 'ventilation';
}

export function getDefaultAlertSettings(profile: UserProfile): AlertSettings {
  const sensitive =
    profile.householdType === 'elderly' ||
    profile.concerns.includes('children') ||
    profile.concerns.includes('elderly_members') ||
    profile.concerns.includes('allergies') ||
    Boolean(
      profile.householdMembers?.some(
        (m) => m === 'young_children' || m === 'elderly' || m === 'sensitive_lungs'
      )
    );

  return {
    aqiSpikeThreshold: sensitive ? 100 : 150,
    cleanWindowThreshold: sensitive ? 75 : 100,
    browserNotificationsEnabled: false,
  };
}

export function evaluateSmartAlerts(params: {
  currentAqi: number | null;
  hourly: HourlyAqiPoint[];
  settings: AlertSettings;
  city: string;
}): SmartAlertItem[] {
  const alerts: SmartAlertItem[] = [];
  const { currentAqi, hourly, settings, city } = params;

  if (currentAqi !== null && currentAqi >= settings.aqiSpikeThreshold) {
    alerts.push({
      id: 'current-threshold-breach',
      kind: 'spike_warning',
      severity: currentAqi >= 200 ? 'critical' : 'warning',
      title: `AQI Alert in ${city}: ${currentAqi} exceeds your ${settings.aqiSpikeThreshold} limit`,
      detail:
        'Keep windows closed, switch HEPA filtration to medium/high, and wear a fitted N95/KN95 mask for essential errands.',
      aqiValue: currentAqi,
    });
  }

  const upcoming = hourly.slice(0, 18);
  const peakPoint = upcoming.reduce<HourlyAqiPoint | null>(
    (best, pt) => (!best || pt.aqi > best.aqi ? pt : best),
    null
  );

  if (
    peakPoint &&
    peakPoint.aqi >= settings.aqiSpikeThreshold &&
    (currentAqi === null || peakPoint.aqi > currentAqi + 12)
  ) {
    alerts.push({
      id: 'upcoming-spike',
      kind: 'spike_warning',
      severity: peakPoint.aqi >= 200 ? 'critical' : 'warning',
      title: `Upcoming Smog Spike at ${peakPoint.hourLabel} (Est. AQI ${peakPoint.aqi})`,
      detail: `Forecast rises above your ${settings.aqiSpikeThreshold} threshold around ${peakPoint.hourLabel}. Complete outdoor errands earlier.`,
      windowLabel: peakPoint.hourLabel,
      aqiValue: peakPoint.aqi,
    });
  }

  const bestClean = upcoming.reduce<HourlyAqiPoint | null>(
    (best, pt) => (!best || pt.aqi < best.aqi ? pt : best),
    null
  );

  if (bestClean && bestClean.aqi <= settings.cleanWindowThreshold) {
    alerts.push({
      id: 'clean-window-open',
      kind: 'clean_window',
      severity: 'positive',
      title: `Clean Outdoor Window at ${bestClean.hourLabel} (Est. AQI ${bestClean.aqi})`,
      detail: `Drops below your ${settings.cleanWindowThreshold} clean-air target—ideal for a walk, kids' outdoor play, or 15-minute cross-ventilation.`,
      windowLabel: bestClean.hourLabel,
      aqiValue: bestClean.aqi,
    });
  } else if (alerts.length === 0) {
    alerts.push({
      id: 'monitoring-normal',
      kind: 'all_clear',
      severity: 'info',
      title:
        currentAqi === null
          ? `Monitoring ${city} — live threshold alerts standby`
          : `No threshold breaches above AQI ${settings.aqiSpikeThreshold} detected`,
      detail:
        currentAqi === null
          ? 'Enter a manual AQI reading or refresh live data to trigger spike alerts.'
          : 'Forecast stays within your configured household alert boundary for the next 18 hours.',
    });
  }

  return alerts;
}

function buildIsoWindowFromHourlyPoint(point: HourlyAqiPoint | null, durationMinutes: number): {
  startIso: string;
  endIso: string;
  timeLabel: string;
} {
  let startDate = new Date();
  startDate.setMinutes(0, 0, 0);
  startDate.setHours(startDate.getHours() + 1);

  if (point?.time) {
    const parsed = new Date(point.time);
    if (!Number.isNaN(parsed.getTime()) && parsed.getTime() > Date.now() - 15 * 60 * 1000) {
      startDate = parsed;
    }
  }

  const endDate = new Date(startDate.getTime() + durationMinutes * 60 * 1000);
  const fmt = (d: Date) =>
    d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return {
    startIso: startDate.toISOString(),
    endIso: endDate.toISOString(),
    timeLabel: `${fmt(startDate)} – ${fmt(endDate)}`,
  };
}

export function buildCleanWindowCalendarDrafts(params: {
  city: string;
  hourly: HourlyAqiPoint[];
  currentAqi: number | null;
}): CalendarEventDraft[] {
  const upcoming = params.hourly.slice(0, 18);
  const cleanest = upcoming.reduce<HourlyAqiPoint | null>(
    (best, pt) => (!best || pt.aqi < best.aqi ? pt : best),
    null
  );

  const walkWindow = buildIsoWindowFromHourlyPoint(cleanest, 45);
  const ventWindow = buildIsoWindowFromHourlyPoint(cleanest, 20);
  const estAqi = cleanest?.aqi ?? params.currentAqi;
  const aqiSuffix = estAqi !== null ? ` · Est. AQI ${estAqi}` : '';

  return [
    {
      id: 'cal-outdoor-walk',
      summary: `BreatheBetter Clean-Air Walk${aqiSuffix}`,
      description: `Scheduled during the lowest forecast pollution window in ${params.city}${estAqi !== null ? ` (Est. AQI ${estAqi})` : ''}. Check live AQI before stepping outside.`,
      location: params.city,
      startIso: walkWindow.startIso,
      endIso: walkWindow.endIso,
      timeLabel: walkWindow.timeLabel,
      estimatedAqi: estAqi,
      category: 'outdoor_walk',
    },
    {
      id: 'cal-ventilation',
      summary: `Fresh-Air Cross-Ventilation Break${aqiSuffix}`,
      description: `Open opposite windows for 15–20 minutes in ${params.city} during the cleanest air window to flush indoor CO₂, then close before evening smog climbs.`,
      location: params.city,
      startIso: ventWindow.startIso,
      endIso: ventWindow.endIso,
      timeLabel: ventWindow.timeLabel,
      estimatedAqi: estAqi,
      category: 'ventilation',
    },
  ];
}
