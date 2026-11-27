import type {
  AirQualityBudget,
  ConcernType,
  DailyRoutineType,
  HouseholdMemberGroup,
  HouseholdType,
  IndoorFacility,
  OutdoorActivityFrequency,
  TravelMethod,
  UserProfile,
} from './types';

export interface OnboardingDraft {
  city: string;
  householdType?: HouseholdType;
  householdMembers: HouseholdMemberGroup[];
  dailyRoutine?: DailyRoutineType;
  travelMethod?: TravelMethod;
  outdoorActivity?: OutdoorActivityFrequency;
  facilities: IndoorFacility[];
  monthlyBudget?: AirQualityBudget;
  existingConcerns?: ConcernType[];
}

export interface OnboardingSummaryRow {
  stepIndex: number;
  label: string;
  value: string;
  skipped: boolean;
}

export interface OnboardingSummary {
  city: string;
  rows: OnboardingSummaryRow[];
  highlights: string[];
  answeredCount: number;
  totalQuestions: number;
}

const VALID_HOUSEHOLD_TYPES: HouseholdType[] = ['family', 'individual', 'students', 'elderly'];
const VALID_MEMBER_GROUPS: HouseholdMemberGroup[] = [
  'adults',
  'young_children',
  'school_kids',
  'elderly',
  'sensitive_lungs',
];
const VALID_ROUTINES: DailyRoutineType[] = ['office', 'school', 'wfh', 'outdoor'];
const VALID_TRAVEL: TravelMethod[] = [
  'walking',
  'bicycle',
  'public_transport',
  'car',
  'two_wheeler',
];
const VALID_OUTDOOR: OutdoorActivityFrequency[] = [
  'rarely',
  'few_times_week',
  'daily_walks',
  'daily_exercise',
];
const VALID_FACILITIES: IndoorFacility[] = [
  'air_purifier',
  'exhaust_fan',
  'balcony',
  'plants',
  'ventilation',
];
const VALID_BUDGETS: AirQualityBudget[] = ['zero_low_cost', 'under_25', '25_to_75', 'over_75'];

export function sanitizeCityInput(raw: string): string {
  return raw
    .replace(/[\u0000-\u001f\u007f<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

export function sanitizeAndBuildProfile(draft: OnboardingDraft): UserProfile {
  const cleanCity = sanitizeCityInput(draft.city) || 'New Delhi';
  const householdType =
    draft.householdType && VALID_HOUSEHOLD_TYPES.includes(draft.householdType)
      ? draft.householdType
      : undefined;

  const householdMembers = Array.from(
    new Set(draft.householdMembers.filter((m) => VALID_MEMBER_GROUPS.includes(m)))
  );

  const dailyRoutine =
    draft.dailyRoutine && VALID_ROUTINES.includes(draft.dailyRoutine)
      ? draft.dailyRoutine
      : undefined;

  const travelMethod =
    draft.travelMethod && VALID_TRAVEL.includes(draft.travelMethod)
      ? draft.travelMethod
      : undefined;

  const outdoorActivity =
    draft.outdoorActivity && VALID_OUTDOOR.includes(draft.outdoorActivity)
      ? draft.outdoorActivity
      : undefined;

  const facilities = Array.from(
    new Set(draft.facilities.filter((f) => VALID_FACILITIES.includes(f)))
  );

  const monthlyBudget =
    draft.monthlyBudget && VALID_BUDGETS.includes(draft.monthlyBudget)
      ? draft.monthlyBudget
      : undefined;

  // Derive synced concerns from household members & lifestyle so downstream engines immediately personalize
  const concernSet = new Set<ConcernType>(draft.existingConcerns ?? []);
  concernSet.add('outdoor_pollution');
  concernSet.add('indoor_air');

  if (householdMembers.includes('young_children') || householdMembers.includes('school_kids')) {
    concernSet.add('children');
  }
  if (householdMembers.includes('elderly') || householdType === 'elderly') {
    concernSet.add('elderly_members');
  }
  if (householdMembers.includes('sensitive_lungs')) {
    concernSet.add('allergies');
  }

  return {
    city: cleanCity,
    householdType,
    householdMembers,
    dailyRoutine,
    travelMethod,
    outdoorActivity,
    concerns: Array.from(concernSet),
    facilities,
    monthlyBudget,
    onboardingCompleted: true,
  };
}

const HOUSEHOLD_LABELS: Record<HouseholdType, string> = {
  family: 'Family household',
  individual: 'Individual',
  students: 'Student / shared living',
  elderly: 'Elderly household',
};

const MEMBER_LABELS: Record<HouseholdMemberGroup, string> = {
  adults: 'Adults',
  young_children: 'Infants & toddlers',
  school_kids: 'School-age children',
  elderly: 'Older adults (65+)',
  sensitive_lungs: 'Asthma / allergy care',
};

const ROUTINE_LABELS: Record<DailyRoutineType, string> = {
  office: 'Office commuter',
  school: 'School schedule',
  wfh: 'Work from home',
  outdoor: 'Outdoor work',
};

const TRAVEL_LABELS: Record<TravelMethod, string> = {
  public_transport: 'Public transit',
  car: 'Car / rideshare',
  two_wheeler: 'Two-wheeler',
  walking: 'Walking',
  bicycle: 'Bicycle',
};

const OUTDOOR_LABELS: Record<OutdoorActivityFrequency, string> = {
  rarely: 'Mostly indoors',
  few_times_week: '2–3 times per week',
  daily_walks: 'Daily walks & errands',
  daily_exercise: 'Daily outdoor workouts',
};

const FACILITY_LABELS: Record<IndoorFacility, string> = {
  air_purifier: 'HEPA purifier',
  exhaust_fan: 'Kitchen exhaust',
  ventilation: 'Cross-ventilation',
  balcony: 'Balcony / terrace',
  plants: 'Indoor plants',
};

const BUDGET_LABELS: Record<AirQualityBudget, string> = {
  zero_low_cost: 'Free habits & no-cost steps',
  under_25: 'Under $25 / month',
  '25_to_75': '$25 – $75 / month',
  over_75: '$75+ / month',
};

export function formatBudgetLabel(budget?: AirQualityBudget): string {
  return budget ? BUDGET_LABELS[budget] : 'Not specified';
}

export function formatOutdoorLabel(freq?: OutdoorActivityFrequency): string {
  return freq ? OUTDOOR_LABELS[freq] : 'Not specified';
}

export function buildOnboardingSummary(profile: UserProfile): OnboardingSummary {
  const members = profile.householdMembers ?? [];
  const rows: OnboardingSummaryRow[] = [
    {
      stepIndex: 0,
      label: 'City & Location',
      value: profile.city,
      skipped: false,
    },
    {
      stepIndex: 1,
      label: 'Household Type',
      value: profile.householdType ? HOUSEHOLD_LABELS[profile.householdType] : 'Skipped',
      skipped: !profile.householdType,
    },
    {
      stepIndex: 2,
      label: 'Household Members',
      value:
        members.length > 0 ? members.map((m) => MEMBER_LABELS[m]).join(', ') : 'Skipped',
      skipped: members.length === 0,
    },
    {
      stepIndex: 3,
      label: 'Daily Routine',
      value: profile.dailyRoutine ? ROUTINE_LABELS[profile.dailyRoutine] : 'Skipped',
      skipped: !profile.dailyRoutine,
    },
    {
      stepIndex: 4,
      label: 'Main Commute',
      value: profile.travelMethod ? TRAVEL_LABELS[profile.travelMethod] : 'Skipped',
      skipped: !profile.travelMethod,
    },
    {
      stepIndex: 5,
      label: 'Outdoor Activity',
      value: profile.outdoorActivity ? OUTDOOR_LABELS[profile.outdoorActivity] : 'Skipped',
      skipped: !profile.outdoorActivity,
    },
    {
      stepIndex: 6,
      label: 'Indoor Setup',
      value:
        profile.facilities.length > 0
          ? profile.facilities.map((f) => FACILITY_LABELS[f]).join(', ')
          : 'Skipped',
      skipped: profile.facilities.length === 0,
    },
    {
      stepIndex: 7,
      label: 'Monthly Clean-Air Budget',
      value: profile.monthlyBudget ? BUDGET_LABELS[profile.monthlyBudget] : 'Skipped',
      skipped: !profile.monthlyBudget,
    },
  ];

  const highlights: string[] = [];

  highlights.push(`Live air quality, 7-day history, and sky conditions synced to ${profile.city}.`);

  if (
    members.includes('young_children') ||
    members.includes('school_kids') ||
    members.includes('elderly') ||
    members.includes('sensitive_lungs')
  ) {
    highlights.push(
      'Stricter Family Shield thresholds calibrated for sensitive lungs, children, or older adults.'
    );
  } else {
    highlights.push('Personalized daily exposure index and clear ventilation alerts.');
  }

  if (profile.outdoorActivity === 'daily_exercise' || profile.outdoorActivity === 'daily_walks') {
    highlights.push('Hourly best-time windows timed to protect your daily outdoor movement.');
  }

  if (profile.monthlyBudget === 'zero_low_cost' || profile.monthlyBudget === 'under_25') {
    highlights.push(
      'Budget-conscious indoor guidance prioritizing zero-cost habits, damp dust control, and affordable filtration.'
    );
  } else if (profile.facilities.includes('air_purifier')) {
    highlights.push('Room-by-room HEPA purifier scheduling paired with window seal guidance.');
  } else {
    highlights.push('Practical commute swaps and indoor air steps matched to your home setup.');
  }

  const answeredCount = rows.filter((r) => !r.skipped).length;

  return {
    city: profile.city,
    rows,
    highlights: highlights.slice(0, 3),
    answeredCount,
    totalQuestions: rows.length,
  };
}
