import type {
  ActionPlanItem,
  AirQualityData,
  AqiClassification,
  CommunityChallenge,
  CommunityTip,
  DailyRoutinePlan,
  ExposureEstimate,
  HourlyAqiPoint,
  IndoorFacility,
  IndoorGuidanceItem,
  OutdoorWindowResult,
  SustainableOption,
  UserProfile,
  VentilationDecision,
} from './types';

export const DEFAULT_PROFILE: UserProfile = {
  city: 'New Delhi',
  householdType: 'family',
  dailyRoutine: 'office',
  travelMethod: 'car',
  concerns: ['outdoor_pollution', 'children', 'indoor_air'],
  facilities: ['air_purifier', 'exhaust_fan'],
  onboardingCompleted: false,
};

export function getAqiAccentHex(aqi: number | null): string {
  if (aqi === null || !Number.isFinite(aqi) || aqi < 0) return '#94a3b8';
  if (aqi <= 50) return '#34d399';
  if (aqi <= 100) return '#fbbf24';
  if (aqi <= 150) return '#fb923c';
  if (aqi <= 200) return '#f87171';
  if (aqi <= 300) return '#c084fc';
  return '#f43f5e';
}

export function classifyAqi(aqi: number | null): AqiClassification {
  if (aqi === null || !Number.isFinite(aqi) || aqi < 0) {
    return {
      key: 'unknown',
      label: 'Air Quality Unavailable',
      shortLabel: 'Unavailable',
      summary: 'No live or manual AQI value is currently loaded.',
      healthGuidance:
        'Check a local government monitor or enter your current AQI reading manually to unlock exact exposure and ventilation guidance.',
      maskAdvice: 'Keep a well-fitted N95/KN95 mask ready if outdoor haze is visible.',
      accentText: 'text-slate-600 dark:text-slate-300',
      surfaceTint: 'bg-slate-100/80 dark:bg-slate-800/70',
      barColor: 'bg-slate-400 dark:bg-slate-500',
      borderTint: 'border-slate-200 dark:border-slate-700',
    };
  }

  if (aqi <= 50) {
    return {
      key: 'good',
      label: 'Good',
      shortLabel: 'Good',
      summary: 'Air quality is satisfactory with minimal health risk.',
      healthGuidance:
        'Safe for regular outdoor play, walking, cycling, and opening windows for natural cross-ventilation.',
      maskAdvice: 'No mask needed for air quality.',
      accentText: 'text-emerald-700 dark:text-emerald-300',
      surfaceTint: 'bg-emerald-50/90 dark:bg-emerald-950/40',
      barColor: 'bg-emerald-500',
      borderTint: 'border-emerald-200/80 dark:border-emerald-800/60',
    };
  }

  if (aqi <= 100) {
    return {
      key: 'moderate',
      label: 'Moderate',
      shortLabel: 'Moderate',
      summary: 'Acceptable air quality; unusually sensitive individuals may feel mild irritation.',
      healthGuidance:
        'Most families can enjoy outdoor activities. People with asthma or allergies should watch for symptoms during long exertion.',
      maskAdvice: 'Optional for highly sensitive individuals near heavy traffic.',
      accentText: 'text-amber-700 dark:text-amber-300',
      surfaceTint: 'bg-amber-50/90 dark:bg-amber-950/35',
      barColor: 'bg-amber-500',
      borderTint: 'border-amber-200/80 dark:border-amber-800/60',
    };
  }

  if (aqi <= 150) {
    return {
      key: 'sensitive',
      label: 'Unhealthy for Sensitive Groups',
      shortLabel: 'Sensitive Risk',
      summary: 'Children, older adults, and people with respiratory conditions are at higher risk.',
      healthGuidance:
        'Shorten vigorous outdoor play and exercise. Prefer quieter side streets away from busy roadways.',
      maskAdvice: 'Recommended N95/KF94 for children, older adults, and asthmatics near traffic.',
      accentText: 'text-orange-700 dark:text-orange-300',
      surfaceTint: 'bg-orange-50/90 dark:bg-orange-950/35',
      barColor: 'bg-orange-500',
      borderTint: 'border-orange-200/80 dark:border-orange-800/60',
    };
  }

  if (aqi <= 200) {
    return {
      key: 'unhealthy',
      label: 'Unhealthy',
      shortLabel: 'Unhealthy',
      summary: 'Everyone may begin to experience irritation; sensitive groups face stronger effects.',
      healthGuidance:
        'Move workouts indoors, keep children’s outdoor play brief, and close windows during peak traffic hours.',
      maskAdvice: 'Wear a properly sealed N95/KN95 mask for commutes and outdoor errands.',
      accentText: 'text-rose-700 dark:text-rose-300',
      surfaceTint: 'bg-rose-50/90 dark:bg-rose-950/35',
      barColor: 'bg-rose-500',
      borderTint: 'border-rose-200/80 dark:border-rose-800/60',
    };
  }

  if (aqi <= 300) {
    return {
      key: 'very_unhealthy',
      label: 'Very Unhealthy',
      shortLabel: 'Very Unhealthy',
      summary: 'Health alert: elevated respiratory risk for all household members.',
      healthGuidance:
        'Avoid outdoor exercise completely. Keep windows sealed, run indoor filtration if available, and minimize outdoor time for children and older adults.',
      maskAdvice: 'Strongly wear a well-fitted N95/N99 mask for any outdoor trip.',
      accentText: 'text-purple-700 dark:text-purple-300',
      surfaceTint: 'bg-purple-50/90 dark:bg-purple-950/35',
      barColor: 'bg-purple-600',
      borderTint: 'border-purple-200/80 dark:border-purple-800/60',
    };
  }

  return {
    key: 'hazardous',
    label: 'Hazardous',
    shortLabel: 'Hazardous',
    summary: 'Severe winter smog / emergency air conditions affecting everyone.',
    healthGuidance:
      'Stay indoors with windows and door gaps sealed as tightly as practical. Postpone non-essential trips and move all physical activity indoors.',
    maskAdvice: 'Mandatory well-fitted N95/N99 mask if stepping outside is unavoidable.',
    accentText: 'text-red-800 dark:text-red-300',
    surfaceTint: 'bg-red-50/95 dark:bg-red-950/45',
    barColor: 'bg-red-700',
    borderTint: 'border-red-300/80 dark:border-red-800/70',
  };
}

export function hasSensitiveHousehold(profile: UserProfile): boolean {
  const members = profile.householdMembers ?? [];
  return (
    profile.householdType === 'elderly' ||
    profile.concerns.includes('children') ||
    profile.concerns.includes('elderly_members') ||
    profile.concerns.includes('allergies') ||
    members.includes('young_children') ||
    members.includes('school_kids') ||
    members.includes('elderly') ||
    members.includes('sensitive_lungs')
  );
}

export function findBestOutdoorWindows(
  hourly: HourlyAqiPoint[],
  profile: UserProfile
): OutdoorWindowResult {
  if (!hourly || hourly.length === 0) {
    return {
      hasSafeWindow: false,
      windows: [],
      summary:
        'Hourly AQI forecast is unavailable. Check local conditions before planning outdoor activity.',
    };
  }

  const sensitive = hasSensitiveHousehold(profile);
  const safeThreshold = sensitive ? 100 : 125;

  // Compute 2-hour sliding windows during waking daytime hours (06:00 to 21:00 when available)
  const candidates: Array<{
    startLabel: string;
    endLabel: string;
    averageAqi: number;
    index: number;
  }> = [];

  for (let i = 0; i < hourly.length - 1; i++) {
    const a = hourly[i];
    const b = hourly[i + 1];
    const avg = Math.round((a.aqi + b.aqi) / 2);
    candidates.push({
      startLabel: a.hourLabel,
      endLabel: b.hourLabel,
      averageAqi: avg,
      index: i,
    });
  }

  // Sort by lowest AQI first
  const sorted = [...candidates].sort((a, b) => a.averageAqi - b.averageAqi);

  // Pick up to 2 non-overlapping lowest windows
  const selected: typeof candidates = [];
  for (const cand of sorted) {
    const overlaps = selected.some((s) => Math.abs(s.index - cand.index) < 2);
    if (!overlaps) {
      selected.push(cand);
    }
    if (selected.length === 2) break;
  }

  const windows = selected.map((w) => {
    let advisory = 'Good window for walking or outdoor play.';
    if (w.averageAqi > 200) {
      advisory = 'Lowest smog hours, but still severe — keep outdoor errands brief and masked.';
    } else if (w.averageAqi > safeThreshold) {
      advisory = 'Relatively lower pollution than peak hours; keep exertion light and short.';
    } else if (w.averageAqi > 50) {
      advisory = 'Reasonable window for light outdoor activity away from busy roads.';
    }
    return {
      startLabel: w.startLabel,
      endLabel: w.endLabel,
      averageAqi: w.averageAqi,
      advisory,
    };
  });

  const bestAqi = windows[0]?.averageAqi ?? 999;
  const hasSafeWindow = bestAqi <= safeThreshold;

  const summary = hasSafeWindow
    ? `Best outdoor window is ${windows[0].startLabel}–${windows[0].endLabel} (est. AQI ${windows[0].averageAqi}).`
    : `No truly low-pollution window today (lowest period is ${windows[0].startLabel}–${windows[0].endLabel} around AQI ${windows[0].averageAqi}). Keep outdoor time brief.`;

  return {
    hasSafeWindow,
    windows,
    summary,
  };
}

export function getVentilationDecision(
  aqi: number | null,
  facilities: IndoorFacility[]
): VentilationDecision {
  const hasPurifier = facilities.includes('air_purifier');
  const hasExhaust = facilities.includes('exhaust_fan');

  if (aqi === null || !Number.isFinite(aqi)) {
    return {
      status: 'unknown',
      headline: 'Check local AQI before opening windows',
      guidance:
        'Without a current reading, ventilate briefly during midday when haze looks clearest and always vent kitchen smoke while cooking.',
      purifierTip: hasPurifier
        ? 'Run your HEPA purifier on auto or medium speed when outdoor air looks hazy.'
        : 'Use damp wiping for dust and exhaust fans while cooking to keep indoor air cleaner.',
      impact: 'Prevents bringing heavy outdoor particulates indoors while avoiding stale indoor air.',
    };
  }

  if (aqi <= 75) {
    return {
      status: 'open',
      headline: 'Safe to open windows for cross-ventilation',
      guidance:
        'Open opposite windows for 20–30 minutes to flush out indoor CO₂, cooking fumes, and trapped dust.',
      purifierTip: hasPurifier
        ? 'You can pause or run your air purifier on low while windows are open to save filter life.'
        : 'Natural cross-ventilation is effective right now when outdoor air is cleaner than indoor air.',
      impact: 'Lowers indoor CO₂ and household pollutants quickly without raising indoor PM2.5.',
    };
  }

  if (aqi <= 150) {
    return {
      status: 'brief',
      headline: 'Ventilate briefly only during cleaner midday hours',
      guidance:
        'Keep windows mostly closed during morning and evening rush hours. Open for 10–15 minutes in the early afternoon when mixing is better.',
      purifierTip: hasPurifier
        ? 'Keep doors and windows closed while running your HEPA purifier on medium in the room you occupy most.'
        : hasExhaust
          ? 'Run your kitchen exhaust fan while cooking and keep bedroom doors closed to limit smoke spread.'
          : 'Keep windows closed during rush hours and minimize indoor smoke or frying.',
      impact: 'Balances fresh air exchange while limiting fine particle infiltration during traffic peaks.',
    };
  }

  return {
    status: 'closed',
    headline: 'Keep windows and exterior doors closed today',
    guidance:
      'Outdoor PM2.5 is too high for natural ventilation. Seal obvious window gaps with damp towels or draft stoppers and rely on indoor filtration.',
    purifierTip: hasPurifier
      ? 'Run your HEPA purifier continuously on medium-high in your main living room and move it to the bedroom 1 hour before sleep.'
      : 'Without a commercial purifier, focus on zero indoor smoke, damp mopping, and a low-cost DIY box-fan MERV-13 filter if available.',
    impact: 'Reduces outdoor smog infiltration indoors, helping keep indoor particulate levels substantially lower than outside.',
  };
}

export function buildPersonalizedBaselineActions(
  aqi: number | null,
  profile: UserProfile
): ActionPlanItem[] {
  const effectiveAqi = aqi ?? 120;
  const sensitive = hasSensitiveHousehold(profile);
  const hasPurifier = profile.facilities.includes('air_purifier');
  const hasExhaust = profile.facilities.includes('exhaust_fan');
  const actions: ActionPlanItem[] = [];

  const isLowCostFocus =
    profile.monthlyBudget === 'zero_low_cost' || profile.monthlyBudget === 'under_25';
  const highOutdoorActivity =
    profile.outdoorActivity === 'daily_exercise' || profile.outdoorActivity === 'daily_walks';

  if (effectiveAqi > 150) {
    actions.push({
      id: 'shift-exercise-indoors',
      title: highOutdoorActivity
        ? 'Swap today’s outdoor workout or daily walk indoors'
        : 'Move outdoor exercise and kids’ active play indoors',
      detail: sensitive
        ? 'With children, older adults, or sensitive lungs in your household, avoid vigorous outdoor breathing during high smog.'
        : 'Breathing rate rises 3–5× during brisk exercise, pulling far more PM2.5 deep into the lungs.',
      impact: 'Significantly reduces the total volume of polluted air inhaled during peak smog hours.',
      category: 'health',
      evidenceType: 'evidence_based',
      estimatedExposureFactor: 0.22,
      assumptionNote: 'Assumes replacing 45–60 min of moderate outdoor exertion with indoor activity.',
    });
  } else {
    actions.push({
      id: 'time-outdoor-window',
      title: highOutdoorActivity
        ? 'Time your daily outdoor exercise to the lowest-AQI window'
        : 'Schedule walks or play during the lowest-AQI window',
      detail: 'Prefer early afternoon or park paths set back from main traffic lanes where particle levels drop.',
      impact: 'Cuts exposure to concentrated roadside exhaust while keeping daily movement comfortable.',
      category: 'health',
      evidenceType: 'evidence_based',
      estimatedExposureFactor: 0.12,
      assumptionNote: 'Based on typical diurnal urban PM2.5 drops between rush hour and midday.',
    });
  }

  if (effectiveAqi > 120) {
    actions.push({
      id: 'seal-and-filter-indoor',
      title: hasPurifier
        ? 'Close windows and run HEPA purifier in the main room'
        : isLowCostFocus
          ? 'Zero-cost smog shield: seal window gaps & damp-mop floors'
          : 'Keep windows shut during peak smog and seal major drafts',
      detail: hasPurifier
        ? 'Close exterior windows and run your purifier continuously in the room your household uses most, then move it to the bedroom before sleep.'
        : isLowCostFocus
          ? 'No purifier required: close exterior windows during rush hours, place damp towels along drafty door sills, and wet-mop instead of dry sweeping.'
          : 'Close windows tightly during morning and evening haze and wet-mop floors instead of dry sweeping.',
      impact: hasPurifier
        ? 'Helps cut indoor fine particulate matter (PM2.5) by trapping smog particles before they accumulate.'
        : 'Slows outdoor smog from entering indoor living and sleeping spaces at zero extra monthly cost.',
      category: 'indoor',
      evidenceType: 'evidence_based',
      estimatedExposureFactor: hasPurifier ? 0.28 : 0.14,
      assumptionNote: hasPurifier
        ? 'Assumes properly sized HEPA CADR in a closed room (typical indoor PM2.5 reduction range 30–50%).'
        : 'Conservative estimate for reduced outdoor-to-indoor infiltration with closed windows.',
    });
  } else {
    actions.push({
      id: 'timed-ventilation',
      title: 'Cross-ventilate for 20 minutes during cleaner air hours',
      detail: 'Open opposite windows briefly to refresh indoor air without letting evening traffic smog linger.',
      impact: 'Flushes accumulated indoor cooking particles and CO₂ for fresher sleeping and working air.',
      category: 'indoor',
      evidenceType: 'evidence_based',
      estimatedExposureFactor: 0.1,
      assumptionNote: 'Applies when outdoor AQI is lower than typical indoor post-cooking air.',
    });
  }

  actions.push({
    id: 'clean-cooking-vent',
    title: hasExhaust
      ? 'Run kitchen exhaust fan during and 15 minutes after cooking'
      : 'Cover pots and minimize high-smoke frying indoors',
    detail:
      'Cooking on high heat, incense, and candles can briefly spike indoor PM2.5 higher than outdoor smog.',
    impact: 'Prevents indoor smoke spikes that linger in living rooms and bedrooms for hours.',
    category: 'indoor',
    evidenceType: 'evidence_based',
    estimatedExposureFactor: 0.14,
    assumptionNote: 'Indoor combustion and high-heat frying are major indoor PM2.5 sources.',
  });

  if (profile.travelMethod === 'car' || profile.travelMethod === 'two_wheeler') {
    actions.push({
      id: 'smarter-commute-swap',
      title:
        profile.travelMethod === 'two_wheeler' && effectiveAqi > 150
          ? 'Switch from two-wheeler to enclosed transit or wear a sealed N95'
          : 'Combine errands into one trip and avoid engine idling',
      detail:
        profile.travelMethod === 'two_wheeler'
          ? 'Open-air two-wheelers expose riders directly to tailpipe plumes. Use metro/bus when practical or wear a tight N95.'
          : 'Use cabin air recirculation in heavy traffic and batch errands or share a commute to cut tailpipe emissions.',
      impact:
        profile.travelMethod === 'two_wheeler'
          ? 'Directly lowers personal exposure to roadside exhaust while reducing trip emissions when using shared transit.'
          : 'Reduces both in-cabin exhaust intake and your household’s local vehicle emissions.',
      category: 'commute',
      evidenceType: 'evidence_based',
      estimatedExposureFactor: 0.15,
      assumptionNote: 'Cabin recirculation or N95 filtration reduces in-transit PM2.5 intake; trip batching reduces emissions.',
    });
  } else if (profile.travelMethod === 'walking' || profile.travelMethod === 'bicycle') {
    actions.push({
      id: 'protected-active-route',
      title:
        effectiveAqi > 150
          ? 'Pause cycling/long walks today; use enclosed transit with an N95'
          : 'Take tree-lined side streets instead of main arterial roads',
      detail:
        effectiveAqi > 150
          ? 'Deep breathing while cycling in severe smog increases inhaled particles substantially.'
          : 'Particle concentrations drop noticeably even one block away from congested traffic lanes.',
      impact: 'Protects lung health during daily travel without giving up low-emission mobility on cleaner days.',
      category: 'commute',
      evidenceType: 'evidence_based',
      estimatedExposureFactor: 0.16,
      assumptionNote: 'Side-street routing and reduced breathing rate during peak AQI lower inhaled dose.',
    });
  } else {
    actions.push({
      id: 'transit-mask-prep',
      title:
        effectiveAqi > 150
          ? 'Wear a fitted N95 mask while waiting at bus stops or stations'
          : 'Keep using public transit and avoid peak roadside waiting spots',
      detail: 'Stand away from idling bus exhaust and check hourly AQI before leaving home.',
      impact: 'Sustains low per-passenger emissions while minimizing personal exposure at busy transit hubs.',
      category: 'commute',
      evidenceType: 'evidence_based',
      estimatedExposureFactor: 0.14,
      assumptionNote: 'Well-fitted N95/KN95 masks filter a high fraction of fine particulates when sealed properly.',
    });
  }

  return actions;
}

export function estimateExposureReduction(
  actions: ActionPlanItem[],
  completedIds: string[]
): ExposureEstimate {
  const completedSet = new Set(completedIds);
  const completedItems = actions.filter((a) => completedSet.has(a.id));

  // Multiplicative independent-reduction model capped conservatively at 65%
  // Avoids overstating combined savings as simple linear addition.
  let remainingExposure = 1;
  for (const item of completedItems) {
    remainingExposure *= 1 - item.estimatedExposureFactor;
  }
  const estimatedReductionPct = Math.min(65, Math.round((1 - remainingExposure) * 100));

  let maxRemaining = 1;
  for (const item of actions) {
    maxRemaining *= 1 - item.estimatedExposureFactor;
  }
  const maxPotentialPct = Math.min(65, Math.round((1 - maxRemaining) * 100));

  const label =
    completedItems.length === 0
      ? 'Check off actions you plan to follow today to see an estimated exposure-reduction range.'
      : `Estimated ~${estimatedReductionPct}% lower daily PM2.5 inhalation compared with an unmodified routine.`;

  const assumptions = [
    'Estimates reflect relative personal PM2.5 exposure reduction, not guaranteed zero exposure.',
    'Combined actions use a diminishing-returns model capped at 65% because real homes and commutes always have some air leakage.',
    'Assumes standard indoor-to-outdoor infiltration factors, fitted N95 use outdoors when AQI > 150, and closed-room HEPA filtration where selected.',
    ...completedItems.map((i) => `${i.title}: ${i.assumptionNote}`),
  ];

  return {
    estimatedReductionPct,
    maxPotentialPct,
    completedCount: completedItems.length,
    totalCount: actions.length,
    label,
    assumptions,
  };
}

export function buildBaselineRoutinePlan(
  aqi: number | null,
  profile: UserProfile
): DailyRoutinePlan {
  const effectiveAqi = aqi ?? 140;
  const severe = effectiveAqi > 180;
  const elevated = effectiveAqi > 100;
  const hasPurifier = profile.facilities.includes('air_purifier');

  return {
    generatedAt: new Date().toISOString(),
    source: 'baseline',
    summary: severe
      ? `Adapted for severe air conditions (AQI ${effectiveAqi}) and your ${profile.householdType ?? 'household'} routine in ${profile.city}. Focus is on indoor protection and minimizing peak-hour breathing exposure.`
      : elevated
        ? `Balanced for elevated pollution (AQI ${effectiveAqi}) in ${profile.city}. Keeps outdoor errands short and protects indoor air during morning and evening smog peaks.`
        : `Air quality in ${profile.city} is relatively manageable (AQI ${effectiveAqi}). Take advantage of cleaner daylight hours for ventilation and low-emission travel.`,
    morning: [
      {
        id: 'm1',
        timeWindow: '06:30 – 08:30',
        title: severe
          ? 'Skip early morning outdoor walks or runs'
          : 'Check AQI before stepping outside',
        detail: severe
          ? 'Cold winter air traps smog close to the ground in early morning inversions. Stretch or exercise indoors instead.'
          : 'Early morning traffic and cool air can cause brief AQI spikes; check your dashboard before leaving.',
        impact: 'Prevents breathing concentrated ground-level smog when pollution dispersion is lowest.',
        evidenceType: 'evidence_based',
      },
      {
        id: 'm2',
        timeWindow: '08:30 – 10:00',
        title:
          profile.dailyRoutine === 'wfh'
            ? 'Set up a clean indoor workspace before traffic peaks'
            : 'Choose a lower-exposure, lower-emission commute',
        detail:
          profile.dailyRoutine === 'wfh'
            ? hasPurifier
              ? 'Keep windows shut during rush hour and run your HEPA purifier on medium near your desk.'
              : 'Close road-facing windows during morning traffic and use kitchen exhaust when preparing breakfast.'
            : severe
              ? 'Use enclosed public transit or carpool with cabin air on recirculation, and wear a fitted N95 outdoors.'
              : 'Take public transit, carpool, or quieter side streets away from idling congestion.',
        impact:
          profile.dailyRoutine === 'wfh'
            ? 'Keeps work-hour indoor particulate levels lower while avoiding morning traffic infiltration.'
            : 'Reduces personal exhaust exposure and cuts per-person traffic emissions.',
        evidenceType: 'evidence_based',
      },
    ],
    afternoon: [
      {
        id: 'a1',
        timeWindow: '12:30 – 15:30',
        title: severe
          ? 'Keep outdoor errands short and grouped into one trip'
          : 'Use the midday window for brief fresh air or errands',
        detail: severe
          ? 'If you must step out, midday usually has slightly better dispersion than dawn or night—batch all errands together.'
          : 'Sunlight warms the lower atmosphere, often making early afternoon the cleanest window to ventilate for 15 minutes or take a walk.',
        impact: 'Minimizes total hours spent in peak pollution and avoids extra vehicle trips.',
        evidenceType: 'evidence_based',
      },
      {
        id: 'a2',
        timeWindow: '15:30 – 17:30',
        title: 'Control indoor dust and cooking sources early',
        detail:
          'Wipe surfaces with a damp microfiber cloth instead of dry dusting, and turn on kitchen exhaust before heating oil.',
        impact: 'Stops settled dust and cooking smoke from re-suspending into breathable indoor air.',
        evidenceType: 'evidence_based',
      },
    ],
    evening: [
      {
        id: 'e1',
        timeWindow: '18:00 – 20:30',
        title: 'Close windows before evening temperature inversion',
        detail:
          'Evening rush hour plus cooling air often causes PM2.5 to climb sharply after sunset. Keep kids’ activities indoors if AQI is elevated.',
        impact: 'Prevents overnight smog buildup inside living rooms and bedrooms.',
        evidenceType: 'evidence_based',
      },
      {
        id: 'e2',
        timeWindow: '21:00 – 22:30',
        title: 'Prepare a cleaner sleeping room for 7–8 hours of recovery',
        detail: hasPurifier
          ? 'Close bedroom doors, run your purifier on medium for 45 minutes before bed, then switch to quiet sleep mode.'
          : 'Avoid incense or scented candles in bedrooms, keep doors/windows closed during smog, and wash bedding regularly to lower dust.',
        impact: 'Reduces overnight particulate exposure during the longest continuous period you spend in one room.',
        evidenceType: 'evidence_based',
      },
    ],
  };
}

export function buildIndoorGuidance(
  aqi: number | null,
  profile: UserProfile
): IndoorGuidanceItem[] {
  const highAqi = (aqi ?? 140) > 150;
  const hasPurifier = profile.facilities.includes('air_purifier');

  return [
    {
      id: 'ventilation-timing',
      topic: 'Ventilation',
      title: highAqi
        ? 'Keep windows closed during smog; ventilate only when AQI drops'
        : 'Time cross-ventilation for the cleanest midday hours',
      detail: highAqi
        ? 'Opening windows when outdoor AQI is above 150 rapidly equalizes indoor and outdoor PM2.5. Keep doors and window seals closed, and seal large gaps with weatherstripping or rolled damp towels.'
        : 'Open two opposite windows for 15–30 minutes in early afternoon to replace stale indoor CO₂ and kitchen fumes without pulling in rush-hour exhaust.',
      impact: 'Controls indoor PM2.5 infiltration while keeping indoor air fresh when outdoor levels allow.',
      evidenceType: 'evidence_based',
      lowCost: true,
    },
    {
      id: 'cooking-emissions',
      topic: 'Cooking & Smoke',
      title: 'Ventilate every cooking session and reduce high-heat smoke',
      detail:
        'Gas burners, high-heat frying, and charred oils release ultra-fine particles and nitrogen dioxide. Turn on your exhaust hood/fan before lighting the stove, cover pots with lids, and keep it running 15 minutes afterward.',
      impact: 'Prevents sharp indoor particulate spikes that can exceed severe outdoor smog levels.',
      evidenceType: 'evidence_based',
      lowCost: true,
    },
    {
      id: 'purifier-efficiency',
      topic: 'Air Purifiers',
      title: hasPurifier
        ? 'Optimize your HEPA purifier placement and room sizing'
        : 'How to get the most from a HEPA purifier (or DIY alternative)',
      detail:
        'Place a true HEPA purifier at least 30 cm away from walls in the room you occupy most, keep doors/windows closed while it runs, and avoid ozone-generating ionizers. Vacuum pre-filters monthly and replace HEPA filters on schedule.',
      impact: 'Properly sized true HEPA filtration can meaningfully lower indoor PM2.5 concentrations in closed rooms.',
      evidenceType: 'evidence_based',
      lowCost: false,
    },
    {
      id: 'low-cost-corsi-rosenthal',
      topic: 'Low-Cost Solutions',
      title: 'Practical steps if you cannot afford a commercial air purifier',
      detail:
        'Create one "clean room" (usually the bedroom) by sealing window drafts with affordable foam tape, wet-mopping instead of dry sweeping, keeping shoes at the door, and—where MERV-13 HVAC filters are sold—taping a filter to a standard box fan (Corsi-Rosenthal box) for effective low-cost filtration.',
      impact: 'Delivers measurable particulate reduction on a modest household budget without expensive appliances.',
      evidenceType: 'evidence_based',
      lowCost: true,
    },
    {
      id: 'dust-control',
      topic: 'Dust Control',
      title: 'Wet-mop floors and use damp microfiber cloths instead of dry sweeping',
      detail:
        'Dry brooms and feather dusters kick settled particulate matter and allergens straight back into the breathing zone. Damp mopping and wiping trap dust immediately.',
      impact: 'Lowers re-suspended coarse (PM10) and fine (PM2.5) dust particles inside the home.',
      evidenceType: 'evidence_based',
      lowCost: true,
    },
    {
      id: 'avoid-indoor-burning',
      topic: 'Smoke & Burning',
      title: 'Eliminate indoor incense, mosquito coils, candles, and tobacco smoke',
      detail:
        'Burning a single incense stick or mosquito coil in a closed winter room produces dense fine particulate smoke that lingers for hours. Switch to plug-in liquid repellents, window screens, or unscented alternatives.',
      impact: 'Removes one of the easiest-to-prevent sources of indoor particulate pollution.',
      evidenceType: 'evidence_based',
      lowCost: true,
    },
    {
      id: 'cleaner-sleep-room',
      topic: 'Sleep Environment',
      title: 'Designate the bedroom as your cleanest air zone overnight',
      detail:
        'You spend roughly a third of every day asleep in one room. Keep bedroom doors shut during cooking, wash pillowcases weekly in warm water, avoid clutter that traps dust, and run filtration (if owned) before bedtime.',
      impact: 'Gives lungs 7–8 uninterrupted hours of lower-particulate recovery every night.',
      evidenceType: 'general_guidance',
      lowCost: true,
    },
    {
      id: 'plants-myth-clarification',
      topic: 'Indoor Plants',
      title: 'Enjoy indoor plants for comfort, not as a substitute for air filtration',
      detail:
        'Scientific reviews show that potted houseplants remove pollutants far too slowly in real homes—you would need hundreds of plants per room to match a single small HEPA purifier. Keep plants for wellbeing, but rely on sealing, source control, and mechanical filtration for smog.',
      impact: 'Prevents false confidence during severe smog so families use interventions that actually protect lung health.',
      evidenceType: 'evidence_based',
      lowCost: true,
      highlightNote: 'Important science note: Indoor plants do NOT replace proper HEPA air filtration.',
    },
  ];
}

export function buildSustainableAlternatives(
  aqi: number | null,
  profile: UserProfile
): SustainableOption[] {
  const highSmog = (aqi ?? 120) > 150;

  return [
    {
      id: 'public-transit',
      category: 'commute',
      title: 'Use metro, rail, or bus for solo city trips',
      swapDescription:
        profile.travelMethod === 'car'
          ? 'Replace even 2–3 solo car commutes per week with metro or bus—especially on congested winter mornings.'
          : 'Continue choosing electric metro or bus routes over solo rideshares when traveling across town.',
      impact:
        'Reduces individual vehicle exhaust emissions and helps lower neighborhood traffic pollution when adopted widely.',
      assumptionNote: 'Emissions savings depend on local transit occupancy and fuel mix; strongest impact on solo car replacement.',
      recommendedNow: true,
    },
    {
      id: 'shared-carpool',
      category: 'commute',
      title: 'Share a commute or school run with neighbors or coworkers',
      swapDescription:
        profile.householdType === 'family'
          ? 'Rotate school drop-offs with 1–2 nearby families so fewer cars queue and idle near school gates.'
          : 'Coordinate a 2–3 person carpool for regular office or campus commutes.',
      impact:
        'Cuts total vehicle kilometers driven and directly reduces tailpipe emissions around schools and workplaces.',
      assumptionNote: 'Two households sharing one ride eliminates roughly half of that trip’s vehicle exhaust.',
      recommendedNow: true,
    },
    {
      id: 'safe-walking-cycling',
      category: 'commute',
      title: 'Walk or cycle for short trips under 3 km—only when AQI is safe',
      swapDescription: highSmog
        ? 'Today’s AQI is elevated—hold off on cycling or brisk walks until air quality improves below AQI 150, and use enclosed transit instead.'
        : 'Swap short car or scooter errands for walking or cycling along quieter side streets.',
      impact:
        'Produces zero tailpipe emissions while keeping personal inhalation safe by matching active travel to cleaner air days.',
      assumptionNote: 'Health benefit outweighs pollution risk best when AQI is Good to Moderate (≤ 100) and away from heavy traffic.',
      aqiSafetyNote: highSmog
        ? 'Paused today due to high AQI — prioritize lung safety first.'
        : 'Conditions are suitable for short active trips on low-traffic streets.',
      recommendedNow: !highSmog,
    },
    {
      id: 'trip-chaining',
      category: 'errands',
      title: 'Combine groceries, pharmacy, and pickups into one chained trip',
      swapDescription:
        'Cold vehicle engines emit noticeably higher pollutants during the first few minutes of driving. Group errands into a single planned loop.',
      impact:
        'Avoids repeated cold-start exhaust spikes and cuts total weekly fuel burned without disrupting your schedule.',
      assumptionNote: 'Warm-engine chained trips produce fewer cold-start emissions than separate short trips.',
      recommendedNow: true,
    },
    {
      id: 'no-idling',
      category: 'commute',
      title: 'Switch off your engine during stops longer than 30–60 seconds',
      swapDescription:
        'Turn off the ignition at long railway crossings, school pickup lines, and curbside waits instead of letting the engine idle.',
      impact:
        'Eliminates concentrated localized exhaust plumes right where pedestrians and children breathe.',
      assumptionNote: 'Modern fuel-injected engines use less fuel restarting than idling for over ~30–60 seconds.',
      recommendedNow: true,
    },
    {
      id: 'cleaner-cooking',
      category: 'cooking',
      title: 'Choose electric induction, pressure cooking, or clean LPG over open burning',
      swapDescription:
        'Use a pressure cooker or electric kettle to shorten burner time, keep burner flames clean blue, and never burn garden waste or trash.',
      impact:
        'Lowers both indoor kitchen particulate spikes and neighborhood smoke emissions.',
      assumptionNote: 'Shorter cooking times and electric appliances reduce indoor combustion byproducts.',
      recommendedNow: true,
    },
    {
      id: 'home-energy',
      category: 'home_energy',
      title: 'Reduce winter heating and appliance energy waste',
      swapDescription:
        'Seal drafty windows, layer warm clothing before cranking electric heaters, and switch off standby appliances at night.',
      impact:
        'Lower electricity demand can help reduce regional power-plant emissions while also keeping smog drafts out of your home.',
      assumptionNote: 'Regional air benefit depends on the share of coal or gas in your local electricity grid.',
      recommendedNow: true,
    },
  ];
}

export const WEEKLY_COMMUNITY_CHALLENGES: CommunityChallenge[] = [
  {
    id: 'no-idling',
    title: 'Zero Unnecessary Vehicle Idling',
    category: 'Neighborhood Air',
    description:
      'Switch off car or scooter engines whenever waiting more than 30 seconds at signals, school gates, or pickups.',
    impact: 'Prevents dense pockets of tailpipe fumes right at breathing height near homes and schools.',
    weeklyTargetDays: 5,
  },
  {
    id: 'one-shared-commute',
    title: 'One Shared Commute or Transit Day',
    category: 'Cleaner Mobility',
    description:
      'Replace at least one solo car or two-wheeler trip this week with metro, bus, or a shared carpool.',
    impact: 'Reduces individual vehicle emissions and eases peak-hour road congestion.',
    weeklyTargetDays: 2,
  },
  {
    id: 'cleaner-cooking',
    title: 'Smoke-Free Cooking & Zero Indoor Burning',
    category: 'Indoor Clean Air',
    description:
      'Use exhaust ventilation while cooking, cover pans to shorten stove time, and skip indoor incense or coils.',
    impact: 'Directly lowers indoor PM2.5 spikes for everyone in the household.',
    weeklyTargetDays: 7,
  },
  {
    id: 'combined-errands',
    title: 'Batch Errands Into One Loop',
    category: 'Smart Trips',
    description:
      'Plan groceries, pickups, and errands in a single trip instead of making separate cold-start drives.',
    impact: 'Cuts cold-start exhaust emissions and saves commute time during hazy winter days.',
    weeklyTargetDays: 3,
  },
];

export const INITIAL_COMMUNITY_TIPS: CommunityTip[] = [
  {
    id: 'tip-school-zone',
    author: 'Local Clean-Air Guide',
    neighborhood: 'School & Family Zones',
    category: 'Commute',
    tip: 'Coordinate a 2-family school drop-off rotation and turn off engines while waiting outside the gate.',
    impact: 'Cuts idling exhaust right where children line up every morning and afternoon.',
    createdAt: 'Starter guide',
    isReference: true,
  },
  {
    id: 'tip-wet-mopping',
    author: 'Local Clean-Air Guide',
    neighborhood: 'Apartment & Home Care',
    category: 'Indoor Air',
    tip: 'Ask building staff or household helpers to damp-mop corridors and balconies instead of dry sweeping dust into hallways.',
    impact: 'Keeps coarse PM10 dust from blowing straight back into neighboring windows.',
    createdAt: 'Starter guide',
    isReference: true,
  },
  {
    id: 'tip-leaf-compost',
    author: 'Local Clean-Air Guide',
    neighborhood: 'Community Parks',
    category: 'Zero Burning',
    tip: 'Never burn dry winter leaves or yard waste; bag them for municipal composting instead.',
    impact: 'Open biomass burning releases heavy local smoke plumes that spike neighborhood PM2.5 overnight.',
    createdAt: 'Starter guide',
    isReference: true,
  },
];

export const DEMO_SCENARIOS: Record<'severe_winter_smog' | 'moderate_urban', AirQualityData> = {
  severe_winter_smog: {
    city: 'New Delhi',
    region: 'Delhi NCR',
    country: 'India',
    aqi: 312,
    pm25: 238,
    pm10: 364,
    weather: {
      temperatureC: 11,
      feelsLikeC: 9,
      humidityPct: 78,
      windKmh: 5,
      windGustsKmh: 9,
      windDirectionDeg: 315,
      rainMm: 0,
      precipitationProbabilityPct: 5,
      cloudCoverPct: 82,
      cloudCoverLowPct: 78,
      cloudCoverMidPct: 25,
      cloudCoverHighPct: 10,
      weatherCode: 45,
      isDay: false,
      localTimeIso: '2026-11-26T21:00',
      conditionLabel: 'Dense winter fog & low wind',
    },
    hourly: [
      { time: '06:00', hourLabel: '06:00', aqi: 348, pm25: 274 },
      { time: '08:00', hourLabel: '08:00', aqi: 332, pm25: 258 },
      { time: '10:00', hourLabel: '10:00', aqi: 296, pm25: 222 },
      { time: '12:00', hourLabel: '12:00', aqi: 254, pm25: 185 },
      { time: '14:00', hourLabel: '14:00', aqi: 228, pm25: 162 },
      { time: '16:00', hourLabel: '16:00', aqi: 244, pm25: 176 },
      { time: '18:00', hourLabel: '18:00', aqi: 298, pm25: 225 },
      { time: '20:00', hourLabel: '20:00', aqi: 342, pm25: 268 },
      { time: '22:00', hourLabel: '22:00', aqi: 356, pm25: 281 },
    ],
    hourlyAqiHistory: [
      { time: '06:00', hourLabel: '06:00', aqi: 348, pm25: 274 },
      { time: '08:00', hourLabel: '08:00', aqi: 332, pm25: 258 },
      { time: '10:00', hourLabel: '10:00', aqi: 296, pm25: 222 },
      { time: '12:00', hourLabel: '12:00', aqi: 254, pm25: 185 },
      { time: '14:00', hourLabel: '14:00', aqi: 228, pm25: 162 },
      { time: '16:00', hourLabel: '16:00', aqi: 244, pm25: 176 },
      { time: '18:00', hourLabel: '18:00', aqi: 298, pm25: 225 },
      { time: '20:00', hourLabel: '20:00', aqi: 342, pm25: 268 },
      { time: '22:00', hourLabel: '22:00', aqi: 356, pm25: 281 },
    ],
    dailyAqiHistory: [
      { date: '2026-11-20', dayLabel: 'Fri', peakAqi: 242, avgAqi: 196, minAqi: 158, peakPm25: 168, isToday: false },
      { date: '2026-11-21', dayLabel: 'Sat', peakAqi: 264, avgAqi: 214, minAqi: 172, peakPm25: 192, isToday: false },
      { date: '2026-11-22', dayLabel: 'Sun', peakAqi: 251, avgAqi: 205, minAqi: 166, peakPm25: 180, isToday: false },
      { date: '2026-11-23', dayLabel: 'Mon', peakAqi: 278, avgAqi: 228, minAqi: 184, peakPm25: 206, isToday: false },
      { date: '2026-11-24', dayLabel: 'Tue', peakAqi: 295, avgAqi: 248, minAqi: 198, peakPm25: 224, isToday: false },
      { date: '2026-11-25', dayLabel: 'Wed', peakAqi: 304, avgAqi: 258, minAqi: 210, peakPm25: 234, isToday: false },
      { date: '2026-11-26', dayLabel: 'Today', peakAqi: 356, avgAqi: 299, minAqi: 228, peakPm25: 281, isToday: true },
    ],
    aqiRecords: [
      {
        id: 'demo-peak-broken',
        kind: 'peak_record_broken',
        severity: 'critical',
        title: '7-Day Peak AQI Record Broken',
        detail: 'Sample scenario reached AQI 356, breaking the previous 7-day peak of 304 (Wed) by +52 points.',
        metricLabel: '+52 above 7d peak',
      },
      {
        id: 'demo-hazardous-breach',
        kind: 'threshold_breach',
        severity: 'critical',
        title: 'Hazardous AQI Threshold Breached (300+)',
        detail: 'AQI crossed the 300 Hazardous emergency threshold in this sample winter smog scenario.',
        metricLabel: 'Peak 356 AQI',
      },
    ],
    hourlyWeather: [
      { time: '21:00', hourLabel: 'Now', temperatureC: 11, precipitationProbabilityPct: 5, precipitationMm: 0, windKmh: 5, cloudCoverPct: 82, weatherCode: 45, conditionLabel: 'Fog or mist', isDay: false },
      { time: '00:00', hourLabel: '00:00', temperatureC: 9, precipitationProbabilityPct: 5, precipitationMm: 0, windKmh: 4, cloudCoverPct: 85, weatherCode: 45, conditionLabel: 'Fog or mist', isDay: false },
      { time: '03:00', hourLabel: '03:00', temperatureC: 8, precipitationProbabilityPct: 10, precipitationMm: 0, windKmh: 4, cloudCoverPct: 88, weatherCode: 45, conditionLabel: 'Fog or mist', isDay: false },
      { time: '06:00', hourLabel: '06:00', temperatureC: 8, precipitationProbabilityPct: 10, precipitationMm: 0, windKmh: 5, cloudCoverPct: 80, weatherCode: 45, conditionLabel: 'Fog or mist', isDay: true },
      { time: '09:00', hourLabel: '09:00', temperatureC: 13, precipitationProbabilityPct: 5, precipitationMm: 0, windKmh: 7, cloudCoverPct: 55, weatherCode: 2, conditionLabel: 'Partly cloudy', isDay: true },
      { time: '12:00', hourLabel: '12:00', temperatureC: 18, precipitationProbabilityPct: 5, precipitationMm: 0, windKmh: 9, cloudCoverPct: 35, weatherCode: 2, conditionLabel: 'Partly cloudy', isDay: true },
    ],
    dailyWeather: [
      { date: '2026-11-26', dayLabel: 'Today', tempMaxC: 19, tempMinC: 8, precipitationProbabilityPct: 10, precipitationSumMm: 0, windMaxKmh: 9, weatherCode: 45, conditionLabel: 'Fog or mist' },
      { date: '2026-11-27', dayLabel: 'Fri', tempMaxC: 20, tempMinC: 9, precipitationProbabilityPct: 5, precipitationSumMm: 0, windMaxKmh: 11, weatherCode: 2, conditionLabel: 'Partly cloudy' },
      { date: '2026-11-28', dayLabel: 'Sat', tempMaxC: 21, tempMinC: 9, precipitationProbabilityPct: 10, precipitationSumMm: 0, windMaxKmh: 14, weatherCode: 1, conditionLabel: 'Mainly clear' },
      { date: '2026-11-29', dayLabel: 'Sun', tempMaxC: 18, tempMinC: 10, precipitationProbabilityPct: 45, precipitationSumMm: 2.4, windMaxKmh: 18, weatherCode: 61, conditionLabel: 'Light rain' },
      { date: '2026-11-30', dayLabel: 'Mon', tempMaxC: 19, tempMinC: 8, precipitationProbabilityPct: 15, precipitationSumMm: 0, windMaxKmh: 15, weatherCode: 2, conditionLabel: 'Partly cloudy' },
      { date: '2026-12-01', dayLabel: 'Tue', tempMaxC: 20, tempMinC: 8, precipitationProbabilityPct: 5, precipitationSumMm: 0, windMaxKmh: 12, weatherCode: 0, conditionLabel: 'Clear sky' },
    ],
    source: 'demo',
    sourceLabel: 'Demo Mode · Sample Severe Winter Smog Scenario (not live data)',
    updatedAt: new Date().toISOString(),
  },
  moderate_urban: {
    city: 'London',
    region: 'Greater London',
    country: 'United Kingdom',
    aqi: 68,
    pm25: 20,
    pm10: 34,
    weather: {
      temperatureC: 14,
      feelsLikeC: 13,
      humidityPct: 62,
      windKmh: 16,
      windGustsKmh: 24,
      windDirectionDeg: 240,
      rainMm: 0,
      precipitationProbabilityPct: 20,
      cloudCoverPct: 38,
      cloudCoverLowPct: 24,
      cloudCoverMidPct: 30,
      cloudCoverHighPct: 18,
      weatherCode: 2,
      isDay: true,
      localTimeIso: '2026-11-26T08:30',
      sunriseIso: '2026-11-26T07:36',
      sunsetIso: '2026-11-26T15:58',
      conditionLabel: 'Crisp morning partly cloudy',
    },
    hourly: [
      { time: '06:00', hourLabel: '06:00', aqi: 54, pm25: 14 },
      { time: '08:00', hourLabel: '08:00', aqi: 84, pm25: 28 },
      { time: '10:00', hourLabel: '10:00', aqi: 72, pm25: 22 },
      { time: '12:00', hourLabel: '12:00', aqi: 46, pm25: 11 },
      { time: '14:00', hourLabel: '14:00', aqi: 42, pm25: 10 },
      { time: '16:00', hourLabel: '16:00', aqi: 58, pm25: 15 },
      { time: '18:00', hourLabel: '18:00', aqi: 88, pm25: 30 },
      { time: '20:00', hourLabel: '20:00', aqi: 74, pm25: 23 },
      { time: '22:00', hourLabel: '22:00', aqi: 61, pm25: 17 },
    ],
    hourlyAqiHistory: [
      { time: '06:00', hourLabel: '06:00', aqi: 54, pm25: 14 },
      { time: '08:00', hourLabel: '08:00', aqi: 84, pm25: 28 },
      { time: '10:00', hourLabel: '10:00', aqi: 72, pm25: 22 },
      { time: '12:00', hourLabel: '12:00', aqi: 46, pm25: 11 },
      { time: '14:00', hourLabel: '14:00', aqi: 42, pm25: 10 },
      { time: '16:00', hourLabel: '16:00', aqi: 58, pm25: 15 },
      { time: '18:00', hourLabel: '18:00', aqi: 88, pm25: 30 },
      { time: '20:00', hourLabel: '20:00', aqi: 74, pm25: 23 },
      { time: '22:00', hourLabel: '22:00', aqi: 61, pm25: 17 },
    ],
    dailyAqiHistory: [
      { date: '2026-11-20', dayLabel: 'Fri', peakAqi: 96, avgAqi: 74, minAqi: 52, peakPm25: 31, isToday: false },
      { date: '2026-11-21', dayLabel: 'Sat', peakAqi: 102, avgAqi: 78, minAqi: 58, peakPm25: 35, isToday: false },
      { date: '2026-11-22', dayLabel: 'Sun', peakAqi: 91, avgAqi: 72, minAqi: 50, peakPm25: 29, isToday: false },
      { date: '2026-11-23', dayLabel: 'Mon', peakAqi: 108, avgAqi: 82, minAqi: 60, peakPm25: 38, isToday: false },
      { date: '2026-11-24', dayLabel: 'Tue', peakAqi: 94, avgAqi: 75, minAqi: 54, peakPm25: 30, isToday: false },
      { date: '2026-11-25', dayLabel: 'Wed', peakAqi: 89, avgAqi: 71, minAqi: 49, peakPm25: 27, isToday: false },
      { date: '2026-11-26', dayLabel: 'Today', peakAqi: 88, avgAqi: 64, minAqi: 42, peakPm25: 30, isToday: true },
    ],
    aqiRecords: [
      {
        id: 'demo-cleanest-7d',
        kind: 'cleanest_record_broken',
        severity: 'positive',
        title: '7-Day Cleanest Air Record',
        detail: 'Today’s average AQI (64) is the cleanest day of the past week (previous best: 71 on Wed, −7 points).',
        metricLabel: '−7 vs 7d best',
      },
    ],
    hourlyWeather: [
      { time: '08:00', hourLabel: 'Now', temperatureC: 14, precipitationProbabilityPct: 20, precipitationMm: 0, windKmh: 16, cloudCoverPct: 38, weatherCode: 2, conditionLabel: 'Partly cloudy', isDay: true },
      { time: '11:00', hourLabel: '11:00', temperatureC: 16, precipitationProbabilityPct: 15, precipitationMm: 0, windKmh: 18, cloudCoverPct: 32, weatherCode: 2, conditionLabel: 'Partly cloudy', isDay: true },
      { time: '14:00', hourLabel: '14:00', temperatureC: 17, precipitationProbabilityPct: 25, precipitationMm: 0, windKmh: 20, cloudCoverPct: 45, weatherCode: 2, conditionLabel: 'Partly cloudy', isDay: true },
      { time: '17:00', hourLabel: '17:00', temperatureC: 14, precipitationProbabilityPct: 40, precipitationMm: 0.4, windKmh: 22, cloudCoverPct: 68, weatherCode: 61, conditionLabel: 'Light rain', isDay: false },
      { time: '20:00', hourLabel: '20:00', temperatureC: 12, precipitationProbabilityPct: 55, precipitationMm: 1.2, windKmh: 24, cloudCoverPct: 80, weatherCode: 61, conditionLabel: 'Light rain', isDay: false },
      { time: '23:00', hourLabel: '23:00', temperatureC: 11, precipitationProbabilityPct: 30, precipitationMm: 0, windKmh: 18, cloudCoverPct: 62, weatherCode: 3, conditionLabel: 'Overcast clouds', isDay: false },
    ],
    dailyWeather: [
      { date: '2026-11-26', dayLabel: 'Today', tempMaxC: 17, tempMinC: 10, precipitationProbabilityPct: 40, precipitationSumMm: 1.6, windMaxKmh: 24, weatherCode: 2, conditionLabel: 'Partly cloudy' },
      { date: '2026-11-27', dayLabel: 'Fri', tempMaxC: 15, tempMinC: 9, precipitationProbabilityPct: 35, precipitationSumMm: 1.1, windMaxKmh: 22, weatherCode: 2, conditionLabel: 'Partly cloudy' },
      { date: '2026-11-28', dayLabel: 'Sat', tempMaxC: 16, tempMinC: 8, precipitationProbabilityPct: 15, precipitationSumMm: 0, windMaxKmh: 14, weatherCode: 1, conditionLabel: 'Mainly clear' },
      { date: '2026-11-29', dayLabel: 'Sun', tempMaxC: 13, tempMinC: 7, precipitationProbabilityPct: 60, precipitationSumMm: 4.5, windMaxKmh: 28, weatherCode: 80, conditionLabel: 'Rain showers' },
      { date: '2026-11-30', dayLabel: 'Mon', tempMaxC: 12, tempMinC: 6, precipitationProbabilityPct: 70, precipitationSumMm: 6.8, windMaxKmh: 32, weatherCode: 63, conditionLabel: 'Moderate rain' },
      { date: '2026-12-01', dayLabel: 'Tue', tempMaxC: 14, tempMinC: 8, precipitationProbabilityPct: 20, precipitationSumMm: 0, windMaxKmh: 16, weatherCode: 2, conditionLabel: 'Partly cloudy' },
    ],
    source: 'demo',
    sourceLabel: 'Demo Mode · Sample Moderate Urban Morning (not live data)',
    updatedAt: new Date().toISOString(),
  },
};

export const EXAMPLE_ASSISTANT_QUESTIONS: string[] = [
  'Is it safe for my child to play outside today?',
  'What should my family do during severe winter smog?',
  'How can I reduce pollution inside my home?',
  'Should I open my windows today?',
  'What is the safest way to travel to work?',
  'How can I reduce my daily pollution exposure?',
  'What can I do if I cannot afford an air purifier?',
];
