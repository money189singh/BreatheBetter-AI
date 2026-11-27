import type {
  DailyAqiHistoryPoint,
  DietHabitLevel,
  HealthCheckInEntry,
  HealthSymptom,
  HourlyAqiPoint,
  MoodFeeling,
} from './types';
import { formatDateKey, getLastSevenDateKeys, resolveHourlyAqiForWindow } from './exposure-tracker';

export const FEELING_LABELS: Record<MoodFeeling, string> = {
  energized: 'Energized & clear',
  calm: 'Calm & steady',
  tired: 'Tired / sluggish',
  stressed: 'Stressed or tense',
  under_weather: 'Under the weather',
};

export const SYMPTOM_LABELS: Record<HealthSymptom, string> = {
  none: 'Breathing clear',
  cough_throat: 'Dry cough / scratchy throat',
  headache: 'Headache / brain fog',
  fatigue: 'Low energy / fatigue',
  congestion: 'Nasal congestion / sinus',
  eye_irritation: 'Dry or itchy eyes',
  shortness_of_breath: 'Chest tightness / winded',
};

export const DIET_LABELS: Record<DietHabitLevel, string> = {
  balanced_fresh: 'Fresh greens, fruit & balanced meals',
  mostly_home: 'Mostly home-cooked meals',
  irregular_fast: 'Irregular meals / convenience food',
  low_hydration: 'Skipped meals or low water intake',
};

export interface HealthScoreBand {
  label: 'Thriving' | 'Steady' | 'Strained' | 'Needs Care' | 'Unlogged';
  colorHex: string;
  pillClass: string;
}

export interface DailyHealthDaySummary {
  date: string;
  dayLabel: string;
  isToday: boolean;
  score: number | null;
  entry: HealthCheckInEntry | null;
  matchedAqi: number | null;
  band: HealthScoreBand;
}

export interface PollutionLifestyleImpact {
  level: 'Minimal' | 'Noticeable' | 'Significant' | 'High Strain';
  colorHex: string;
  pillClass: string;
  estimatedPointDrag: number; // Approximate weekly score drag linked to elevated AQI
  headline: string;
  sleepEffect: string;
  breathingEffect: string;
  stressEnergyEffect: string;
}

export interface DailyCyclePhase {
  id: string;
  hour: number;
  label: string;
  shortLabel: string;
  vitalityScore: number; // 0..100 (energy + breathing comfort)
  stressLoad: number; // 0..100
  aqi: number | null;
  phaseAdvice: string;
}

export interface DoctorRecommendationItem {
  title: string;
  detail: string;
  whyItHelps: string;
}

export interface DoctorLifestyleGuidance {
  summary: string;
  dietChanges: DoctorRecommendationItem[];
  stressGuidance: DoctorRecommendationItem[];
  sleepRecovery: DoctorRecommendationItem;
  disclaimer: string;
}

export interface WeeklyHealthSummary {
  days: DailyHealthDaySummary[];
  weeklyHealthScore: number | null;
  todayDay: DailyHealthDaySummary;
  latestEntry: HealthCheckInEntry | null;
  sleepAverageHours: number | null;
  stressAverage: number | null;
  loggedDaysCount: number;
  trendDirection: 'improving' | 'dipping' | 'steady' | 'insufficient';
  pollutionImpact: PollutionLifestyleImpact;
  dailyCycle: DailyCyclePhase[];
  doctorGuidance: DoctorLifestyleGuidance;
  hasSampleEntries: boolean;
}

export function sanitizeUserName(raw: string): string {
  return raw
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 36);
}

export function classifyHealthScore(score: number | null): HealthScoreBand {
  if (score === null) {
    return {
      label: 'Unlogged',
      colorHex: '#94a3b8',
      pillClass: 'bg-white/12 border-white/22 text-white/80',
    };
  }
  if (score >= 80) {
    return {
      label: 'Thriving',
      colorHex: '#34d399',
      pillClass: 'bg-emerald-500/22 border-emerald-300/45 text-emerald-100',
    };
  }
  if (score >= 62) {
    return {
      label: 'Steady',
      colorHex: '#38bdf8',
      pillClass: 'bg-sky-500/22 border-sky-300/45 text-sky-100',
    };
  }
  if (score >= 44) {
    return {
      label: 'Strained',
      colorHex: '#fbbf24',
      pillClass: 'bg-amber-500/22 border-amber-300/45 text-amber-100',
    };
  }
  return {
    label: 'Needs Care',
    colorHex: '#fb7185',
    pillClass: 'bg-rose-500/24 border-rose-300/45 text-rose-100',
  };
}

export function calculateDailyHealthScore(entry: HealthCheckInEntry): number {
  // 1. Sleep (max 30 pts)
  const hrs = Math.max(3, Math.min(12, entry.sleepHours));
  let sleepHrsPts = 15;
  if (hrs >= 7 && hrs <= 9) {
    sleepHrsPts = 15;
  } else if (hrs >= 6 && hrs < 7) {
    sleepHrsPts = 11;
  } else if (hrs > 9 && hrs <= 10) {
    sleepHrsPts = 12;
  } else if (hrs >= 5) {
    sleepHrsPts = 7;
  } else {
    sleepHrsPts = 4;
  }
  const sleepQualPts = Math.round(((entry.sleepQuality - 1) / 4) * 15);
  const sleepTotal = sleepHrsPts + sleepQualPts;

  // 2. Mood & Stress resilience (max 25 pts)
  const feelingMap: Record<MoodFeeling, number> = {
    energized: 12,
    calm: 11,
    tired: 6,
    stressed: 5,
    under_weather: 4,
  };
  const stressPts = Math.round(((5 - entry.stressLevel) / 4) * 13);
  const mindTotal = (feelingMap[entry.feeling] ?? 8) + stressPts;

  // 3. Physical & Respiratory comfort (max 25 pts)
  const activeSymptoms = entry.symptoms.filter((s) => s !== 'none');
  let symptomPenalty = 0;
  for (const s of activeSymptoms) {
    if (s === 'shortness_of_breath') symptomPenalty += 10;
    else if (s === 'cough_throat' || s === 'headache') symptomPenalty += 6;
    else symptomPenalty += 4;
  }
  const physicalTotal = Math.max(3, 25 - symptomPenalty);

  // 4. Diet & Hydration vitality (max 20 pts)
  const dietMap: Record<DietHabitLevel, number> = {
    balanced_fresh: 12,
    mostly_home: 10,
    irregular_fast: 6,
    low_hydration: 4,
  };
  const waterPts = Math.min(8, Math.round((Math.max(1, entry.hydrationCups) / 8) * 8));
  const dietTotal = (dietMap[entry.dietHabit] ?? 8) + waterPts;

  return Math.max(10, Math.min(100, Math.round(sleepTotal + mindTotal + physicalTotal + dietTotal)));
}

export function estimatePollutionImpactOnLifestyle(
  entries: HealthCheckInEntry[],
  currentAqi: number | null
): PollutionLifestyleImpact {
  const validEntries = entries.filter((e) => e.matchedAqi !== null);
  const highAqiDays = validEntries.filter((e) => (e.matchedAqi ?? 0) >= 101);
  const cleanerDays = validEntries.filter((e) => (e.matchedAqi ?? 0) < 101);

  const avgAqi =
    validEntries.length > 0
      ? Math.round(
          validEntries.reduce((s, e) => s + (e.matchedAqi ?? 0), 0) / validEntries.length
        )
      : currentAqi;

  let estimatedPointDrag = 0;
  if (highAqiDays.length > 0 && cleanerDays.length > 0) {
    const highAvg =
      highAqiDays.reduce((s, e) => s + calculateDailyHealthScore(e), 0) / highAqiDays.length;
    const cleanAvg =
      cleanerDays.reduce((s, e) => s + calculateDailyHealthScore(e), 0) / cleanerDays.length;
    estimatedPointDrag = Math.max(0, Math.min(28, Math.round(cleanAvg - highAvg)));
  }

  // Incorporate current AQI pressure if comparison gap wasn't sufficient
  if (avgAqi !== null) {
    const baselineDrag =
      avgAqi > 200 ? 18 : avgAqi > 150 ? 13 : avgAqi > 100 ? 8 : avgAqi > 50 ? 3 : 0;
    estimatedPointDrag = Math.max(estimatedPointDrag, baselineDrag);
  }

  const latest = entries[entries.length - 1] ?? null;
  const hasRespSymptom = Boolean(
    latest?.symptoms.some(
      (s) => s === 'cough_throat' || s === 'congestion' || s === 'shortness_of_breath'
    )
  );
  const poorSleep = Boolean(latest && (latest.sleepHours < 6.5 || latest.sleepQuality <= 2));
  const highStress = Boolean(latest && latest.stressLevel >= 4);

  if (estimatedPointDrag >= 16 || (avgAqi !== null && avgAqi > 200)) {
    return {
      level: 'High Strain',
      colorHex: '#fb7185',
      pillClass: 'bg-rose-500/24 border-rose-300/45 text-rose-100',
      estimatedPointDrag,
      headline: `Heavy air pollution (avg AQI ${avgAqi ?? 'elevated'}) is pulling your weekly wellness down by ~${estimatedPointDrag} pts.`,
      sleepEffect: poorSleep
        ? 'Fine PM2.5 particles irritate overnight airways and fragment deep sleep stages.'
        : 'Elevated overnight haze can subtly reduce deep sleep recovery even when you sleep enough hours.',
      breathingEffect: hasRespSymptom
        ? 'Your logged airway/headache symptoms align closely with fine-particle irritation.'
        : 'Keep outdoor exertion brief and seal bedrooms overnight to prevent airway inflammation.',
      stressEnergyEffect: highStress
        ? 'High stress paired with heavy smog compounds cortisol fatigue and afternoon brain fog.'
        : 'Oxidative stress from PM2.5 drains midday focus — antioxidant meals and hydration help buffer it.',
    };
  }

  if (estimatedPointDrag >= 10 || (avgAqi !== null && avgAqi > 150)) {
    return {
      level: 'Significant',
      colorHex: '#fb923c',
      pillClass: 'bg-orange-500/24 border-orange-300/45 text-orange-100',
      estimatedPointDrag,
      headline: `Unhealthy urban air (avg AQI ${avgAqi ?? 'high'}) is creating ~${estimatedPointDrag} pts of lifestyle drag this week.`,
      sleepEffect: poorSleep
        ? 'Poor sleep plus smoky air amplifies morning grogginess — prioritize cleaner bedroom air before bed.'
        : 'Keeping windows closed during evening traffic peaks protects your nighttime recovery.',
      breathingEffect: hasRespSymptom
        ? 'Your logged throat, sinus, or fatigue cues suggest extra airway sensitivity today.'
        : 'Wearing an N95 during peak commute hours keeps lungs calm and prevents next-day fatigue.',
      stressEnergyEffect: highStress
        ? 'Elevated stress raises breathing rate, increasing particle intake outdoors — take calm indoor breaks.'
        : 'Midday hydration and anti-inflammatory snacks help sustain steady energy through hazy hours.',
    };
  }

  if (estimatedPointDrag >= 5 || (avgAqi !== null && avgAqi > 100)) {
    return {
      level: 'Noticeable',
      colorHex: '#fbbf24',
      pillClass: 'bg-amber-500/22 border-amber-300/45 text-amber-100',
      estimatedPointDrag,
      headline: `Moderate-to-sensitive air (avg AQI ${avgAqi ?? 'moderate'}) adds ~${estimatedPointDrag} pts of mild lifestyle friction.`,
      sleepEffect: 'Air out your bedroom during cleaner midday hours so overnight air stays fresh.',
      breathingEffect: hasRespSymptom
        ? 'Mild symptoms can linger on sensitive AQI days — rinse nasal passages after commutes.'
        : 'Most daily routines stay comfortable; just avoid heavy workouts beside rush-hour roads.',
      stressEnergyEffect: highStress
        ? 'Your stress load is a bigger driver of fatigue than AQI today — schedule deliberate decompression.'
        : 'Steady hydration and light movement keep afternoon energy smooth.',
    };
  }

  return {
    level: 'Minimal',
    colorHex: '#34d399',
    pillClass: 'bg-emerald-500/22 border-emerald-300/45 text-emerald-100',
    estimatedPointDrag,
    headline:
      avgAqi !== null
        ? `Cleaner air (avg AQI ${avgAqi}) is supporting your health cycle with minimal pollution drag.`
        : 'Log daily check-ins alongside local AQI to track how air quality affects your energy and sleep.',
    sleepEffect: 'Favorable air conditions support restorative sleep — focus on a consistent bedtime.',
    breathingEffect: 'Fresh outdoor air is gentle on airways; great window for restorative walks.',
    stressEnergyEffect: highStress
      ? 'Air quality is on your side today — use a 15-minute outdoor walk to gently lower stress.'
      : 'Use this clean-air window to recharge energy and stock up on fresh produce.',
  };
}

export function buildDailyHealthCycle(
  latestEntry: HealthCheckInEntry | null,
  hourlyAqi: HourlyAqiPoint[],
  fallbackAqi: number | null
): DailyCyclePhase[] {
  const sleepBase = latestEntry
    ? Math.min(100, Math.round((latestEntry.sleepHours / 8) * 55 + (latestEntry.sleepQuality / 5) * 45))
    : 72;
  const stressBase = latestEntry ? Math.round(((latestEntry.stressLevel - 1) / 4) * 65 + 15) : 38;
  const symptomCount = latestEntry
    ? latestEntry.symptoms.filter((s) => s !== 'none').length
    : 0;
  const hydrationBoost = latestEntry ? Math.min(8, Math.round((latestEntry.hydrationCups / 8) * 8)) : 4;

  const phases: Array<{
    id: string;
    hour: number;
    label: string;
    shortLabel: string;
    circadianVitalityOffset: number;
    circadianStressOffset: number;
  }> = [
    {
      id: 'wake',
      hour: 6,
      label: '06:00 Wake & Reset',
      shortLabel: '6 AM',
      circadianVitalityOffset: -4,
      circadianStressOffset: -10,
    },
    {
      id: 'morning',
      hour: 9,
      label: '09:00 Morning Peak',
      shortLabel: '9 AM',
      circadianVitalityOffset: 8,
      circadianStressOffset: 10,
    },
    {
      id: 'midday',
      hour: 13,
      label: '13:00 Midday Flow',
      shortLabel: '1 PM',
      circadianVitalityOffset: 5,
      circadianStressOffset: 6,
    },
    {
      id: 'afternoon',
      hour: 17,
      label: '17:00 Late-Day Dip',
      shortLabel: '5 PM',
      circadianVitalityOffset: -7,
      circadianStressOffset: 14,
    },
    {
      id: 'evening',
      hour: 21,
      label: '21:00 Wind-Down',
      shortLabel: '9 PM',
      circadianVitalityOffset: -10,
      circadianStressOffset: -4,
    },
    {
      id: 'sleep',
      hour: 0,
      label: '00:00 Deep Sleep',
      shortLabel: '12 AM',
      circadianVitalityOffset: 2,
      circadianStressOffset: -18,
    },
  ];

  return phases.map((p) => {
    const aqi = resolveHourlyAqiForWindow(p.hour, 60, hourlyAqi, fallbackAqi);
    const aqiPenalty =
      aqi === null ? 0 : aqi > 200 ? 22 : aqi > 150 ? 15 : aqi > 100 ? 9 : aqi > 50 ? 3 : 0;
    const symptomPenalty = Math.min(18, symptomCount * 5);

    const vitalityScore = Math.max(
      18,
      Math.min(
        98,
        Math.round(sleepBase + p.circadianVitalityOffset + hydrationBoost - aqiPenalty - symptomPenalty)
      )
    );

    const stressLoad = Math.max(
      10,
      Math.min(
        96,
        Math.round(stressBase + p.circadianStressOffset + Math.round(aqiPenalty * 0.45))
      )
    );

    let phaseAdvice = 'Keep a steady water glass nearby and pace your breathing.';
    if (p.id === 'wake') {
      phaseAdvice =
        aqi !== null && aqi > 150
          ? `Morning inversion traps smog (AQI ${aqi}) — hydrate with warm lemon-ginger water and stretch indoors.`
          : 'Start with a tall glass of water, natural morning light, and 5 slow diaphragmatic breaths.';
    } else if (p.id === 'morning') {
      phaseAdvice =
        aqi !== null && aqi > 150
          ? `Rush-hour haze (AQI ${aqi}) peaks here — mask up on commutes and eat a vitamin-C rich breakfast.`
          : 'Great window for focused work and antioxidant-rich fuel (berries, oats, or leafy greens).';
    } else if (p.id === 'midday') {
      phaseAdvice =
        aqi !== null && aqi <= 120
          ? `Often the cleanest daily dispersion window (AQI ${aqi}) — ideal for a short sunlight walk or quick home airing.`
          : `Haze remains elevated (AQI ${aqi ?? '—'}) — choose a colorful, anti-inflammatory lunch indoors.`;
    } else if (p.id === 'afternoon') {
      phaseAdvice =
        stressLoad >= 60
          ? 'Stress and afternoon energy dip intersect here — take a 4-minute box-breathing break instead of extra caffeine.'
          : 'Refill water and grab walnuts or citrus fruit to beat the 5 PM slump without sugar crashes.';
    } else if (p.id === 'evening') {
      phaseAdvice =
        aqi !== null && aqi > 120
          ? `Evening traffic raises AQI (${aqi}) — close bedroom windows, run filtration if available, and eat a lighter dinner.`
          : 'Dim bright screens 45 minutes before bed and sip herbal tea (chamomile or tulsi-ginger) to unwind.';
    } else {
      phaseAdvice =
        latestEntry && latestEntry.sleepHours < 7
          ? 'Aim for an earlier lights-out tonight to recover sleep debt and strengthen airway immunity.'
          : 'Cool, sealed bedroom air helps overnight lung repair and deeper restorative sleep.';
    }

    return {
      id: p.id,
      hour: p.hour,
      label: p.label,
      shortLabel: p.shortLabel,
      vitalityScore,
      stressLoad,
      aqi,
      phaseAdvice,
    };
  });
}

export function buildDoctorLifestyleGuidance(
  latestEntry: HealthCheckInEntry | null,
  aqi: number | null,
  city: string
): DoctorLifestyleGuidance {
  const highSmog = aqi !== null && aqi > 130;
  const dietChanges: DoctorRecommendationItem[] = [];
  const stressGuidance: DoctorRecommendationItem[] = [];

  // 1. Diet & Nutrition Changes
  if (highSmog) {
    dietChanges.push({
      title: 'Add Vitamin C & Antioxidant Buffer Foods',
      detail:
        'Include citrus, amla/kiwi, bell peppers, berries, or leafy greens with breakfast and lunch.',
      whyItHelps: `PM2.5 in ${city} triggers airway oxidative stress; vitamin C and polyphenols help neutralize free radicals.`,
    });
    dietChanges.push({
      title: 'Omega-3 Healthy Fats for Airway Calm',
      detail: 'Add walnuts, flaxseed, chia seeds, or fatty fish 3–4 times this week.',
      whyItHelps: 'Omega-3 fatty acids help temper systemic inflammation linked to urban air particles.',
    });
  } else {
    dietChanges.push({
      title: 'Colorful Whole-Food Plate Each Day',
      detail: 'Pair leafy greens, seasonal fruit, and lean protein across your main meals.',
      whyItHelps: 'Steady micronutrients strengthen mucosal lung immunity ahead of future haze days.',
    });
  }

  if (!latestEntry || latestEntry.dietHabit === 'irregular_fast' || latestEntry.dietHabit === 'low_hydration') {
    dietChanges.push({
      title: 'Stabilize Meal Timing & Cut Ultra-Processed Snacks',
      detail:
        'Swap late sugary or fried snacks for roasted nuts, yogurt, fruit, or warm lentil soup.',
      whyItHelps:
        'Blood-sugar swings amplify stress hormones and afternoon fatigue, especially when air quality is strained.',
    });
  }

  const waterTarget = highSmog ? 9 : 8;
  const currentCups = latestEntry?.hydrationCups ?? 5;
  dietChanges.push({
    title:
      currentCups < waterTarget
        ? `Step Up Hydration to ${waterTarget} Cups/Day (+${waterTarget - currentCups} from today)`
        : `Keep Strong Hydration (${currentCups} Cups/Day) + Warm Herbal Infusions`,
    detail:
      'Sip water steadily from morning through 7 PM; add warm ginger, turmeric, or honey-lemon tea if your throat feels dry.',
    whyItHelps: 'Well-hydrated nasal and bronchial linings clear trapped dust and PM2.5 particles much more effectively.',
  });

  // 2. Stress & Nervous System Guidance
  if (latestEntry && latestEntry.stressLevel >= 4) {
    stressGuidance.push({
      title: '4-Minute Indoor Box Breathing Reset (2× Daily)',
      detail:
        'Inhale 4s, hold 4s, exhale 4s, hold 4s in your cleanest indoor room right before peak work stress.',
      whyItHelps:
        'Activates the vagus nerve to drop elevated cortisol and slows rapid shallow breathing that pulls in more pollutants.',
    });
    stressGuidance.push({
      title: 'Protect One 20-Minute Unplugged Decompression Window',
      detail:
        'Step away from work screens and news feeds in the early evening; try gentle stretching or music.',
      whyItHelps:
        'Unwinding nervous-system tension early prevents late-night rumination that fragments deep sleep.',
    });
  } else if (latestEntry && latestEntry.stressLevel === 3) {
    stressGuidance.push({
      title: 'Micro-Pauses Between Tasks',
      detail: 'Take 3 slow shoulder-drop exhales every 90 minutes and step away from your desk for lunch.',
      whyItHelps: 'Prevents moderate daytime tension from compounding into evening exhaustion.',
    });
  } else {
    stressGuidance.push({
      title: 'Protect Your Calm Baseline Rhythm',
      detail: 'Keep light daily movement (indoors on high-AQI days, outdoors on cleaner hours).',
      whyItHelps: 'Regular gentle movement regulates mood neurotransmitters and keeps respiratory capacity resilient.',
    });
  }

  if (latestEntry?.feeling === 'tired' || latestEntry?.symptoms.includes('fatigue')) {
    stressGuidance.push({
      title: 'Respect Caffeine Cut-Off After 2:00 PM',
      detail: 'Switch afternoon coffee to water or decaf ginger tea so adenosine can clear naturally tonight.',
      whyItHelps: 'Breaks the tired-day → poor-sleep cycle without masking underlying air-quality fatigue.',
    });
  }

  // 3. Sleep Recovery
  const sleepRecovery: DoctorRecommendationItem =
    latestEntry && (latestEntry.sleepHours < 6.5 || latestEntry.sleepQuality <= 2)
      ? {
          title: 'Prioritize a 7.5-Hour Clean-Air Sleep Sanctuary Tonight',
          detail:
            'Close windows before evening traffic, run a HEPA filter if available, rinse your nose with saline after commuting, and dim lights 45 min before bed.',
          whyItHelps:
            'Sleep debt impairs immune repair in airway tissue; cleaner bedroom air reduces micro-awakenings.',
        }
      : {
          title: 'Lock In Your Restorative Sleep Routine',
          detail:
            'Keep bedtime within a 30-minute window and keep bedroom air cool, dust-free, and sealed on hazy nights.',
          whyItHelps: 'Consistent sleep cycles strengthen overnight cellular recovery against daily environmental exposure.',
        };

  const summary =
    latestEntry && latestEntry.stressLevel >= 4
      ? `Your check-in highlights elevated stress (${latestEntry.stressLevel}/5) alongside ${
          aqi !== null ? `AQI ${aqi} in ${city}` : city
        }. Focus today on nervous-system calming, steady hydration, and anti-inflammatory meals.`
      : highSmog
        ? `With elevated air pollution in ${city} (AQI ${aqi}), your body benefits most from antioxidant-rich foods, extra hydration, and clean overnight sleep air.`
        : `Your baseline looks steady — small upgrades in hydration, colorful produce, and consistent sleep timing will keep your weekly health score climbing.`;

  return {
    summary,
    dietChanges: dietChanges.slice(0, 3),
    stressGuidance: stressGuidance.slice(0, 3),
    sleepRecovery,
    disclaimer:
      'Educational wellness & lifestyle guidance informed by environmental health principles — not a medical diagnosis. Consult a licensed doctor for persistent, severe, or emergency symptoms.',
  };
}

export function buildStarterHealthLogs(
  referenceDate: Date,
  dailyAqiHistory: DailyAqiHistoryPoint[] | undefined,
  fallbackAqi: number | null,
  includeToday = false
): HealthCheckInEntry[] {
  const slots = getLastSevenDateKeys(referenceDate);
  const historyByDate = new Map<string, DailyAqiHistoryPoint>();
  for (const h of dailyAqiHistory ?? []) {
    historyByDate.set(h.date, h);
  }

  const templates: Array<{
    sleepHours: number;
    sleepQuality: 1 | 2 | 3 | 4 | 5;
    feeling: MoodFeeling;
    stressLevel: 1 | 2 | 3 | 4 | 5;
    symptoms: HealthSymptom[];
    dietHabit: DietHabitLevel;
    hydrationCups: number;
  }> = [
    {
      sleepHours: 7.5,
      sleepQuality: 4,
      feeling: 'calm',
      stressLevel: 2,
      symptoms: ['none'],
      dietHabit: 'mostly_home',
      hydrationCups: 7,
    },
    {
      sleepHours: 6.5,
      sleepQuality: 3,
      feeling: 'tired',
      stressLevel: 3,
      symptoms: ['fatigue'],
      dietHabit: 'mostly_home',
      hydrationCups: 6,
    },
    {
      sleepHours: 6,
      sleepQuality: 2,
      feeling: 'stressed',
      stressLevel: 4,
      symptoms: ['headache', 'cough_throat'],
      dietHabit: 'irregular_fast',
      hydrationCups: 5,
    },
    {
      sleepHours: 7,
      sleepQuality: 4,
      feeling: 'calm',
      stressLevel: 3,
      symptoms: ['none'],
      dietHabit: 'balanced_fresh',
      hydrationCups: 8,
    },
    {
      sleepHours: 8,
      sleepQuality: 4,
      feeling: 'energized',
      stressLevel: 2,
      symptoms: ['none'],
      dietHabit: 'balanced_fresh',
      hydrationCups: 8,
    },
    {
      sleepHours: 6.5,
      sleepQuality: 3,
      feeling: 'tired',
      stressLevel: 3,
      symptoms: ['congestion'],
      dietHabit: 'mostly_home',
      hydrationCups: 6,
    },
    {
      sleepHours: 7,
      sleepQuality: 3,
      feeling: 'calm',
      stressLevel: 3,
      symptoms: ['none'],
      dietHabit: 'mostly_home',
      hydrationCups: 7,
    },
  ];

  const endIdx = includeToday ? 7 : 6;
  return slots.slice(0, endIdx).map((slot, idx) => {
    const tpl = templates[idx];
    const hist = historyByDate.get(slot.date);
    const matchedAqi = hist ? Math.round(hist.avgAqi) : fallbackAqi;
    return {
      id: `sample-health-${slot.date}`,
      date: slot.date,
      ...tpl,
      matchedAqi,
      isSample: true,
    };
  });
}

export function buildWeeklyHealthSummary(
  entries: HealthCheckInEntry[],
  referenceDate: Date,
  hourlyAqi: HourlyAqiPoint[],
  dailyAqiHistory: DailyAqiHistoryPoint[] | undefined,
  fallbackAqi: number | null,
  city: string
): WeeklyHealthSummary {
  const slots = getLastSevenDateKeys(referenceDate);
  const historyByDate = new Map<string, DailyAqiHistoryPoint>();
  for (const h of dailyAqiHistory ?? []) {
    historyByDate.set(h.date, h);
  }

  // Keep the most recent check-in per date (prefer non-sample if both exist for the same day)
  const entryByDate = new Map<string, HealthCheckInEntry>();
  for (const entry of entries) {
    const prev = entryByDate.get(entry.date);
    if (!prev || (prev.isSample && !entry.isSample) || (!entry.isSample && !prev.isSample)) {
      entryByDate.set(entry.date, entry);
    }
  }

  const days: DailyHealthDaySummary[] = slots.map((slot) => {
    const entry = entryByDate.get(slot.date) ?? null;
    const hist = historyByDate.get(slot.date);
    const matchedAqi =
      entry?.matchedAqi ?? (slot.isToday ? fallbackAqi : hist ? Math.round(hist.avgAqi) : null);
    const score = entry ? calculateDailyHealthScore(entry) : null;
    return {
      date: slot.date,
      dayLabel: slot.dayLabel,
      isToday: slot.isToday,
      score,
      entry,
      matchedAqi,
      band: classifyHealthScore(score),
    };
  });

  const loggedDays = days.filter((d): d is DailyHealthDaySummary & { score: number; entry: HealthCheckInEntry } =>
    d.score !== null && d.entry !== null
  );

  const weeklyHealthScore =
    loggedDays.length > 0
      ? Math.round(loggedDays.reduce((s, d) => s + d.score, 0) / loggedDays.length)
      : null;

  const sleepAverageHours =
    loggedDays.length > 0
      ? Number(
          (
            loggedDays.reduce((s, d) => s + d.entry.sleepHours, 0) / loggedDays.length
          ).toFixed(1)
        )
      : null;

  const stressAverage =
    loggedDays.length > 0
      ? Number(
          (
            loggedDays.reduce((s, d) => s + d.entry.stressLevel, 0) / loggedDays.length
          ).toFixed(1)
        )
      : null;

  const todayDay = days[days.length - 1];
  const latestEntry =
    todayDay.entry ?? (loggedDays.length > 0 ? loggedDays[loggedDays.length - 1].entry : null);

  let trendDirection: WeeklyHealthSummary['trendDirection'] = 'insufficient';
  if (loggedDays.length >= 3) {
    const half = Math.floor(loggedDays.length / 2);
    const earlyAvg =
      loggedDays.slice(0, half).reduce((s, d) => s + d.score, 0) / Math.max(1, half);
    const recentSlice = loggedDays.slice(half);
    const recentAvg =
      recentSlice.reduce((s, d) => s + d.score, 0) / Math.max(1, recentSlice.length);
    if (recentAvg - earlyAvg >= 4) trendDirection = 'improving';
    else if (earlyAvg - recentAvg >= 4) trendDirection = 'dipping';
    else trendDirection = 'steady';
  }

  const orderedEntries = loggedDays.map((d) => d.entry);
  const pollutionImpact = estimatePollutionImpactOnLifestyle(orderedEntries, fallbackAqi);
  const dailyCycle = buildDailyHealthCycle(latestEntry, hourlyAqi, fallbackAqi);
  const doctorGuidance = buildDoctorLifestyleGuidance(latestEntry, fallbackAqi, city);
  const hasSampleEntries = entries.some((e) => Boolean(e.isSample));

  return {
    days,
    weeklyHealthScore,
    todayDay,
    latestEntry,
    sleepAverageHours,
    stressAverage,
    loggedDaysCount: loggedDays.length,
    trendDirection,
    pollutionImpact,
    dailyCycle,
    doctorGuidance,
    hasSampleEntries,
  };
}

export function getTodayDateKey(referenceDate: Date = new Date()): string {
  return formatDateKey(referenceDate);
}
