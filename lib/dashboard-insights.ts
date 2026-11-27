import type {
  DataSourceType,
  ExposureEstimate,
  OutdoorWindowResult,
  UserProfile,
  VentilationDecision,
} from './types';
import type { TimeOfDay } from './weather-atmosphere';
import { hasSensitiveHousehold } from './aqi-engine';

export interface CleanAirGreeting {
  headline: string;
  subline: string;
}

export interface FamilyShieldSummary {
  statusLabel: 'Strong Protection' | 'Caution Active' | 'High Alert' | 'Check Local AQI';
  statusTone: 'emerald' | 'amber' | 'orange' | 'rose' | 'slate';
  householdLabel: string;
  sensitiveGroups: string[];
  headline: string;
  shieldChecks: Array<{
    label: string;
    value: string;
    safe: boolean;
  }>;
}

export interface ExposureIndicator {
  level: 'Low' | 'Moderate' | 'Elevated' | 'High' | 'Severe' | 'Unavailable';
  score: number; // 0-100 baseline risk
  protectedScore: number; // 0-100 projected risk after planned actions
  colorHex: string;
  summary: string;
  pm25Note: string;
}

export interface DailyCleanAirMission {
  id: string;
  title: string;
  description: string;
  impact: string;
  badge: string;
  category: 'indoor' | 'commute' | 'outdoor' | 'community';
}

export interface DataStatusMeta {
  mode: DataSourceType;
  badgeLabel: 'Live AQI' | 'Simulated Demo' | 'Manual Entry' | 'AQI Unavailable';
  shortTag: 'Live' | 'Demo' | 'Manual' | 'Offline';
  dotHex: string;
  pillClass: string;
  detail: string;
  isDemo: boolean;
}

function getTimeSalutation(timeOfDay: TimeOfDay): string {
  if (timeOfDay === 'morning') return 'Good morning';
  if (timeOfDay === 'day') return 'Good afternoon';
  if (timeOfDay === 'dusk') return 'Good evening';
  return 'Good night';
}

function formatHouseholdLabel(householdType?: UserProfile['householdType']): string {
  switch (householdType) {
    case 'family':
      return 'Family household';
    case 'elderly':
      return 'Elderly household';
    case 'students':
      return 'Student household';
    case 'individual':
      return 'Personal profile';
    default:
      return 'Your household';
  }
}

export function buildCleanAirGreeting(
  timeOfDay: TimeOfDay,
  aqi: number | null,
  profile: UserProfile
): CleanAirGreeting {
  const salutation = getTimeSalutation(timeOfDay);
  const sensitive = hasSensitiveHousehold(profile);
  const audience =
    profile.householdType === 'family'
      ? 'your family'
      : profile.householdType === 'elderly'
        ? 'your household'
        : profile.householdType === 'students'
          ? 'your day on campus'
          : 'your day';

  if (aqi === null || !Number.isFinite(aqi)) {
    return {
      headline: `${salutation} — check local AQI before stepping out`,
      subline: 'Enter a manual reading or load live air data for tailored protection.',
    };
  }

  if (aqi <= 50) {
    return {
      headline: `${salutation} — crisp, clean air for ${audience}`,
      subline: 'Great conditions for outdoor movement and natural window ventilation.',
    };
  }

  if (aqi <= 100) {
    return {
      headline: sensitive
        ? `${salutation} — mild air ahead, pace outdoor time thoughtfully`
        : `${salutation} — moderate air for ${audience} today`,
      subline: 'Generally comfortable outside; check cleaner hours for longer exercise.',
    };
  }

  if (aqi <= 150) {
    return {
      headline: sensitive
        ? `${salutation} — extra air care needed for ${audience}`
        : `${salutation} — hazy air today, shorten heavy outdoor exertion`,
      subline: 'Favor cleaner midday windows and keep doors shut near rush-hour traffic.',
    };
  }

  if (aqi <= 200) {
    return {
      headline: `${salutation} — keep ${audience} shielded from unhealthy smog`,
      subline: 'Move workouts indoors, seal windows, and wear a fitted N95 outside.',
    };
  }

  return {
    headline: `${salutation} — severe smog alert, prioritize clean indoor air`,
    subline: 'Keep windows sealed, run filtration if available, and postpone non-essential trips.',
  };
}

export function buildFamilyShieldSummary(
  aqi: number | null,
  profile: UserProfile,
  ventilation: VentilationDecision
): FamilyShieldSummary {
  const householdLabel = formatHouseholdLabel(profile.householdType);
  const sensitiveGroups: string[] = [];

  if (profile.concerns.includes('children')) sensitiveGroups.push('Children');
  if (profile.concerns.includes('elderly_members') || profile.householdType === 'elderly') {
    sensitiveGroups.push('Older adults');
  }
  if (profile.concerns.includes('allergies')) sensitiveGroups.push('Allergy / asthma care');
  if (sensitiveGroups.length === 0) sensitiveGroups.push('General household');

  const hasPurifier = profile.facilities.includes('air_purifier');

  if (aqi === null || !Number.isFinite(aqi)) {
    return {
      statusLabel: 'Check Local AQI',
      statusTone: 'slate',
      householdLabel,
      sensitiveGroups,
      headline: 'Live reading unavailable — confirm local AQI before opening windows or planning outdoor play.',
      shieldChecks: [
        { label: 'Outdoor Play', value: 'Verify AQI first', safe: false },
        { label: 'Windows', value: 'Check haze first', safe: false },
        { label: 'Indoor Air', value: hasPurifier ? 'HEPA ready' : 'Vent cooking smoke', safe: true },
      ],
    };
  }

  const sensitive = hasSensitiveHousehold(profile);

  if (aqi <= 50) {
    return {
      statusLabel: 'Strong Protection',
      statusTone: 'emerald',
      householdLabel,
      sensitiveGroups,
      headline: 'Safe outdoor play, commutes, and natural cross-ventilation for everyone at home.',
      shieldChecks: [
        { label: 'Outdoor Activity', value: 'Safe & open', safe: true },
        { label: 'Windows', value: 'Open 20–30 min', safe: true },
        { label: 'Mask Need', value: 'Not needed', safe: true },
      ],
    };
  }

  if (aqi <= 100) {
    return {
      statusLabel: sensitive ? 'Caution Active' : 'Strong Protection',
      statusTone: sensitive ? 'amber' : 'emerald',
      householdLabel,
      sensitiveGroups,
      headline: sensitive
        ? 'Mostly safe outside — keep sensitive family members away from busy main roads.'
        : 'Comfortable for daily routines; watch air levels during evening rush hour.',
      shieldChecks: [
        { label: 'Outdoor Activity', value: sensitive ? 'Light & away from traffic' : 'Safe today', safe: true },
        {
          label: 'Windows',
          value: ventilation.status === 'open' ? 'Safe to air out' : 'Brief midday airing',
          safe: true,
        },
        { label: 'Mask Need', value: 'Optional near traffic', safe: true },
      ],
    };
  }

  if (aqi <= 150) {
    return {
      statusLabel: 'Caution Active',
      statusTone: 'orange',
      householdLabel,
      sensitiveGroups,
      headline: sensitive
        ? 'Shorten outdoor play for children, older adults, and sensitive lungs; keep windows mostly shut.'
        : 'Keep outdoor exercise shorter and avoid congested arterial roads during rush hours.',
      shieldChecks: [
        { label: 'Outdoor Play', value: 'Keep brief (<30 min)', safe: false },
        { label: 'Windows', value: 'Closed at rush hour', safe: false },
        { label: 'Mask Need', value: 'N95 for sensitive trips', safe: false },
      ],
    };
  }

  return {
    statusLabel: 'High Alert',
    statusTone: 'rose',
    householdLabel,
    sensitiveGroups,
    headline:
      aqi > 200
        ? 'Severe pollution: keep children and older adults indoors with sealed windows and active filtration.'
        : 'Unhealthy air: move active play indoors, keep windows sealed, and use fitted N95 masks outside.',
    shieldChecks: [
      { label: 'Outdoor Play', value: 'Move indoors today', safe: false },
      { label: 'Windows', value: 'Keep sealed shut', safe: false },
      {
        label: 'Indoor Shield',
        value: hasPurifier ? 'Run HEPA medium-high' : 'Damp-mop & zero smoke',
        safe: hasPurifier,
      },
    ],
  };
}

export function calculateExposureIndicator(
  aqi: number | null,
  pm25: number | null,
  exposureEstimate: ExposureEstimate
): ExposureIndicator {
  if (aqi === null || !Number.isFinite(aqi)) {
    return {
      level: 'Unavailable',
      score: 0,
      protectedScore: 0,
      colorHex: '#94a3b8',
      summary: 'Load live data, a demo scenario, or enter manual AQI to estimate daily exposure.',
      pm25Note: 'PM2.5 unavailable',
    };
  }

  const clampedScore = Math.max(4, Math.min(100, Math.round((aqi / 300) * 100)));
  const reductionFraction = Math.min(0.65, Math.max(0, exposureEstimate.estimatedReductionPct / 100));
  const protectedScore = Math.max(2, Math.round(clampedScore * (1 - reductionFraction)));

  const pm25Note =
    pm25 !== null && Number.isFinite(pm25)
      ? `Fine particles (PM2.5): ${Math.round(pm25)} µg/m³`
      : 'PM2.5 sensor reading unavailable';

  if (aqi <= 50) {
    return {
      level: 'Low',
      score: clampedScore,
      protectedScore,
      colorHex: '#34d399',
      summary: 'Low ambient particulate exposure across normal daily routines.',
      pm25Note,
    };
  }

  if (aqi <= 100) {
    return {
      level: 'Moderate',
      score: clampedScore,
      protectedScore,
      colorHex: '#fbbf24',
      summary:
        exposureEstimate.estimatedReductionPct > 0
          ? `Moderate ambient exposure; your checked actions cut personal intake by ~${exposureEstimate.estimatedReductionPct}%.`
          : 'Moderate exposure — check off plan steps to lower peak roadside & cooking intake.',
      pm25Note,
    };
  }

  if (aqi <= 150) {
    return {
      level: 'Elevated',
      score: clampedScore,
      protectedScore,
      colorHex: '#fb923c',
      summary:
        exposureEstimate.estimatedReductionPct > 0
          ? `Elevated outdoor smog; planned precautions reduce personal exposure by ~${exposureEstimate.estimatedReductionPct}%.`
          : 'Elevated exposure for sensitive lungs — complete clean-air steps to cut inhaled PM2.5.',
      pm25Note,
    };
  }

  if (aqi <= 200) {
    return {
      level: 'High',
      score: clampedScore,
      protectedScore,
      colorHex: '#f87171',
      summary:
        exposureEstimate.estimatedReductionPct > 0
          ? `High ambient risk; your active plan lowers estimated inhalation by ~${exposureEstimate.estimatedReductionPct}%.`
          : 'High exposure risk — indoor sealing, filtration, and N95 masks make a measurable difference.',
      pm25Note,
    };
  }

  return {
    level: 'Severe',
    score: clampedScore,
    protectedScore,
    colorHex: '#f43f5e',
    summary:
      exposureEstimate.estimatedReductionPct > 0
        ? `Severe smog level; active indoor protection lowers personal intake by ~${exposureEstimate.estimatedReductionPct}%.`
        : 'Severe particulate load — check off indoor & mask protections to reduce daily exposure.',
    pm25Note,
  };
}

export function selectDailyCleanAirMission(
  aqi: number | null,
  profile: UserProfile,
  outdoorWindows: OutdoorWindowResult
): DailyCleanAirMission {
  const effectiveAqi = aqi ?? 110;
  const hasPurifier = profile.facilities.includes('air_purifier');

  if (effectiveAqi > 180) {
    return {
      id: 'mission-clean-sanctuary',
      title: hasPurifier
        ? 'Run a Clean-Air Bedroom Sanctuary Tonight'
        : 'Zero-Smoke Indoor Air Reset',
      description: hasPurifier
        ? 'Close bedroom windows and run your HEPA purifier 60 minutes before bedtime so everyone breathes cleaner air for 8 hours.'
        : 'Skip incense, candles, and high-smoke frying today; damp-wipe surfaces and keep exterior door gaps sealed.',
      impact:
        'Because sleep accounts for a third of the day, cleaner bedroom air delivers the largest single drop in 24-hour PM2.5 exposure.',
      badge: 'High-Impact Indoor',
      category: 'indoor',
    };
  }

  if (effectiveAqi > 120) {
    return {
      id: 'mission-zero-idle-batch',
      title:
        profile.travelMethod === 'car' || profile.travelMethod === 'two_wheeler'
          ? 'Combine Errands & Turn Off Engine Idling'
          : 'Use Side-Street Routes & Masked Waiting',
      description:
        profile.travelMethod === 'car' || profile.travelMethod === 'two_wheeler'
          ? 'Group two short vehicle trips into one and switch cabin air to recirculate in slow traffic.'
          : 'Walk one block off main traffic corridors and keep a fitted N95 handy at busy transit stops.',
      impact:
        'Cuts both your household’s personal roadside exhaust exposure and local neighborhood tailpipe emissions.',
      badge: 'Safer Commute',
      category: 'commute',
    };
  }

  const bestWin = outdoorWindows.windows[0];
  if (effectiveAqi <= 75) {
    return {
      id: 'mission-cross-vent-walk',
      title: '20-Minute Fresh-Air Flush & Green Walk',
      description: bestWin
        ? `Open opposite windows for 20 minutes and take a walk during ${bestWin.startLabel}–${bestWin.endLabel} (est. AQI ${bestWin.averageAqi}).`
        : 'Open opposite windows for 20 minutes to flush indoor CO₂ and enjoy an outdoor walk away from heavy traffic.',
      impact:
        'Refreshes stale indoor air without bringing in heavy smog and replaces a short car trip with zero-emission movement.',
      badge: 'Clean-Air Opportunity',
      category: 'outdoor',
    };
  }

  return {
    id: 'mission-midday-window',
    title: 'Time Outdoor Errands to the Cleanest Window',
    description: bestWin
      ? `Shift outdoor errands or kids’ play into ${bestWin.startLabel}–${bestWin.endLabel} (est. AQI ${bestWin.averageAqi}) and run kitchen exhaust while cooking.`
      : 'Schedule outdoor errands away from morning/evening rush hour and vent kitchen smoke thoroughly.',
    impact:
      'Avoids peak commuter particle spikes while keeping indoor PM2.5 low during meals.',
    badge: 'Smart Timing',
    category: 'outdoor',
  };
}

export function getDataStatusBadge(
  source: DataSourceType,
  updatedAt?: string
): DataStatusMeta {
  const timeText = (() => {
    if (!updatedAt) return '';
    const d = new Date(updatedAt);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  })();

  if (source === 'live') {
    return {
      mode: 'live',
      badgeLabel: 'Live AQI',
      shortTag: 'Live',
      dotHex: '#34d399',
      pillClass: 'bg-emerald-500/20 border-emerald-300/40 text-emerald-100',
      detail: timeText
        ? `Live Open-Meteo feed · Updated ${timeText}`
        : 'Live Open-Meteo air & weather feed',
      isDemo: false,
    };
  }

  if (source === 'demo') {
    return {
      mode: 'demo',
      badgeLabel: 'Simulated Demo',
      shortTag: 'Demo',
      dotHex: '#fbbf24',
      pillClass: 'bg-amber-500/24 border-amber-300/45 text-amber-100',
      detail: 'Simulated demo scenario — illustrative values, not live sensors',
      isDemo: true,
    };
  }

  if (source === 'manual') {
    return {
      mode: 'manual',
      badgeLabel: 'Manual Entry',
      shortTag: 'Manual',
      dotHex: '#38bdf8',
      pillClass: 'bg-sky-500/22 border-sky-300/45 text-sky-100',
      detail: timeText
        ? `Manually entered reading · Saved ${timeText}`
        : 'User-entered manual AQI reading',
      isDemo: false,
    };
  }

  return {
    mode: 'unavailable',
    badgeLabel: 'AQI Unavailable',
    shortTag: 'Offline',
    dotHex: '#94a3b8',
    pillClass: 'bg-white/12 border-white/25 text-white/85',
    detail: 'Live AQI unavailable — enter a manual reading or load a demo scenario',
    isDemo: false,
  };
}
