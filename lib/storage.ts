import type {
  AlertSettings,
  CommunityTip,
  ExposureLogEntry,
  FamilyMemberProfile,
  HealthCheckInEntry,
  UserProfile,
  WatchlistPlace,
  WellnessProfile,
} from './types';

const KEYS = {
  PROFILE: 'breathebetter_profile_v1',
  THEME: 'breathebetter_theme_v1',
  COMPLETED_ACTIONS: 'breathebetter_completed_actions_v1',
  COMPLETED_MISSIONS: 'breathebetter_completed_missions_v1',
  SUSTAINABLE_COMMITMENTS: 'breathebetter_sustainable_v1',
  CHALLENGE_PROGRESS: 'breathebetter_challenges_v1',
  COMMUNITY_TIPS: 'breathebetter_community_tips_v1',
  EXPOSURE_LOGS: 'breathebetter_exposure_logs_v1',
  WELLNESS_PROFILE: 'breathebetter_wellness_profile_v1',
  HEALTH_CHECKINS: 'breathebetter_health_checkins_v1',
  WATCHLIST: 'breathebetter_watchlist_v2',
  FAMILY_MEMBERS: 'breathebetter_family_members_v2',
  ALERT_SETTINGS: 'breathebetter_alert_settings_v2',
};

function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export function loadProfile(): UserProfile | null {
  if (!isBrowser()) return null;
  try {
    const raw = window.localStorage.getItem(KEYS.PROFILE);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserProfile;
    if (!parsed || typeof parsed.city !== 'string') return null;
    return {
      city: parsed.city,
      householdType: parsed.householdType,
      householdMembers: Array.isArray(parsed.householdMembers) ? parsed.householdMembers : [],
      dailyRoutine: parsed.dailyRoutine,
      travelMethod: parsed.travelMethod,
      outdoorActivity: parsed.outdoorActivity,
      concerns: Array.isArray(parsed.concerns) ? parsed.concerns : [],
      facilities: Array.isArray(parsed.facilities) ? parsed.facilities : [],
      monthlyBudget: parsed.monthlyBudget,
      onboardingCompleted: Boolean(parsed.onboardingCompleted),
    };
  } catch {
    return null;
  }
}

export function saveProfile(profile: UserProfile): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(KEYS.PROFILE, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadTheme(): 'light' | 'dark' | null {
  if (!isBrowser()) return null;
  try {
    const val = window.localStorage.getItem(KEYS.THEME);
    if (val === 'light' || val === 'dark') return val;
    return null;
  } catch {
    return null;
  }
}

export function saveTheme(theme: 'light' | 'dark'): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(KEYS.THEME, theme);
  } catch {
    // Ignore
  }
}

export function loadStringArray(key: keyof typeof KEYS): string[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(KEYS[key]);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function saveStringArray(key: keyof typeof KEYS, items: string[]): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(KEYS[key], JSON.stringify(items));
  } catch {
    // Ignore
  }
}

export interface ChallengeProgressMap {
  [challengeId: string]: {
    joined: boolean;
    completedDays: number;
  };
}

export function loadChallengeProgress(): ChallengeProgressMap {
  if (!isBrowser()) return {};
  try {
    const raw = window.localStorage.getItem(KEYS.CHALLENGE_PROGRESS);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as ChallengeProgressMap) : {};
  } catch {
    return {};
  }
}

export function saveChallengeProgress(progress: ChallengeProgressMap): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(KEYS.CHALLENGE_PROGRESS, JSON.stringify(progress));
  } catch {
    // Ignore
  }
}

export function loadUserCommunityTips(): CommunityTip[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(KEYS.COMMUNITY_TIPS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CommunityTip[]) : [];
  } catch {
    return [];
  }
}

export function saveUserCommunityTips(tips: CommunityTip[]): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(KEYS.COMMUNITY_TIPS, JSON.stringify(tips));
  } catch {
    // Ignore
  }
}

const VALID_EXPOSURE_MODES = new Set([
  'walking',
  'bicycle',
  'public_transport',
  'car',
  'two_wheeler',
  'outdoor_activity',
]);

export function loadExposureLogs(): ExposureLogEntry[] | null {
  if (!isBrowser()) return null;
  try {
    const raw = window.localStorage.getItem(KEYS.EXPOSURE_LOGS);
    if (raw === null) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed.filter((item): item is ExposureLogEntry => {
      if (!item || typeof item !== 'object') return false;
      const e = item as Record<string, unknown>;
      return (
        typeof e.id === 'string' &&
        typeof e.date === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(e.date) &&
        typeof e.routeName === 'string' &&
        typeof e.mode === 'string' &&
        VALID_EXPOSURE_MODES.has(e.mode) &&
        typeof e.startHour === 'number' &&
        Number.isFinite(e.startHour) &&
        e.startHour >= 0 &&
        e.startHour <= 23 &&
        typeof e.durationMinutes === 'number' &&
        Number.isFinite(e.durationMinutes) &&
        e.durationMinutes >= 1 &&
        e.durationMinutes <= 600 &&
        typeof e.masked === 'boolean' &&
        (e.matchedAqi === null || (typeof e.matchedAqi === 'number' && Number.isFinite(e.matchedAqi)))
      );
    });
  } catch {
    return null;
  }
}

export function saveExposureLogs(entries: ExposureLogEntry[]): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(KEYS.EXPOSURE_LOGS, JSON.stringify(entries));
  } catch {
    // Ignore
  }
}

const VALID_FEELINGS = new Set(['energized', 'calm', 'tired', 'stressed', 'under_weather']);
const VALID_DIETS = new Set(['balanced_fresh', 'mostly_home', 'irregular_fast', 'low_hydration']);
const VALID_SYMPTOMS = new Set([
  'none',
  'cough_throat',
  'headache',
  'fatigue',
  'congestion',
  'eye_irritation',
  'shortness_of_breath',
]);

export function loadWellnessProfile(): WellnessProfile | null {
  if (!isBrowser()) return null;
  try {
    const raw = window.localStorage.getItem(KEYS.WELLNESS_PROFILE);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      userName: typeof parsed.userName === 'string' ? parsed.userName.slice(0, 40) : '',
      completedFirstGreeting: Boolean(parsed.completedFirstGreeting),
      lastCheckInDate:
        typeof parsed.lastCheckInDate === 'string' ? parsed.lastCheckInDate : undefined,
    };
  } catch {
    return null;
  }
}

export function saveWellnessProfile(profile: WellnessProfile): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(KEYS.WELLNESS_PROFILE, JSON.stringify(profile));
  } catch {
    // Ignore
  }
}

export function loadHealthCheckIns(): HealthCheckInEntry[] | null {
  if (!isBrowser()) return null;
  try {
    const raw = window.localStorage.getItem(KEYS.HEALTH_CHECKINS);
    if (raw === null) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed.filter((item): item is HealthCheckInEntry => {
      if (!item || typeof item !== 'object') return false;
      const e = item as Record<string, unknown>;
      return (
        typeof e.id === 'string' &&
        typeof e.date === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(e.date) &&
        typeof e.sleepHours === 'number' &&
        Number.isFinite(e.sleepHours) &&
        typeof e.sleepQuality === 'number' &&
        e.sleepQuality >= 1 &&
        e.sleepQuality <= 5 &&
        typeof e.feeling === 'string' &&
        VALID_FEELINGS.has(e.feeling) &&
        typeof e.stressLevel === 'number' &&
        e.stressLevel >= 1 &&
        e.stressLevel <= 5 &&
        Array.isArray(e.symptoms) &&
        e.symptoms.every((s) => typeof s === 'string' && VALID_SYMPTOMS.has(s)) &&
        typeof e.dietHabit === 'string' &&
        VALID_DIETS.has(e.dietHabit) &&
        typeof e.hydrationCups === 'number' &&
        Number.isFinite(e.hydrationCups)
      );
    });
  } catch {
    return null;
  }
}

export function saveHealthCheckIns(entries: HealthCheckInEntry[]): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(KEYS.HEALTH_CHECKINS, JSON.stringify(entries));
  } catch {
    // Ignore
  }
}

const VALID_WATCHLIST_ROLES = new Set(['home', 'office', 'school', 'custom']);
const VALID_AGE_GROUPS = new Set(['infant', 'child', 'adult', 'older_adult']);
const VALID_SENSITIVITIES = new Set(['standard', 'sensitive', 'high_risk']);

export function loadWatchlist(): WatchlistPlace[] | null {
  if (!isBrowser()) return null;
  try {
    const raw = window.localStorage.getItem(KEYS.WATCHLIST);
    if (raw === null) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed.filter((item): item is WatchlistPlace => {
      if (!item || typeof item !== 'object') return false;
      const w = item as Record<string, unknown>;
      return (
        typeof w.id === 'string' &&
        typeof w.label === 'string' &&
        typeof w.city === 'string' &&
        typeof w.role === 'string' &&
        VALID_WATCHLIST_ROLES.has(w.role)
      );
    });
  } catch {
    return null;
  }
}

export function saveWatchlist(items: WatchlistPlace[]): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(KEYS.WATCHLIST, JSON.stringify(items.slice(0, 10)));
  } catch {
    // Ignore
  }
}

export function loadFamilyMembers(): FamilyMemberProfile[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(KEYS.FAMILY_MEMBERS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is FamilyMemberProfile => {
      if (!item || typeof item !== 'object') return false;
      const m = item as Record<string, unknown>;
      return (
        typeof m.id === 'string' &&
        typeof m.name === 'string' &&
        typeof m.ageGroup === 'string' &&
        VALID_AGE_GROUPS.has(m.ageGroup) &&
        typeof m.sensitivityLevel === 'string' &&
        VALID_SENSITIVITIES.has(m.sensitivityLevel) &&
        typeof m.safeAqiLimit === 'number' &&
        Number.isFinite(m.safeAqiLimit)
      );
    });
  } catch {
    return [];
  }
}

export function saveFamilyMembers(members: FamilyMemberProfile[]): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(KEYS.FAMILY_MEMBERS, JSON.stringify(members.slice(0, 20)));
  } catch {
    // Ignore
  }
}

export function loadAlertSettings(): AlertSettings | null {
  if (!isBrowser()) return null;
  try {
    const raw = window.localStorage.getItem(KEYS.ALERT_SETTINGS);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (
      typeof parsed.aqiSpikeThreshold !== 'number' ||
      typeof parsed.cleanWindowThreshold !== 'number'
    ) {
      return null;
    }
    return {
      aqiSpikeThreshold: Math.max(25, Math.min(400, Math.round(parsed.aqiSpikeThreshold))),
      cleanWindowThreshold: Math.max(20, Math.min(200, Math.round(parsed.cleanWindowThreshold))),
      browserNotificationsEnabled: Boolean(parsed.browserNotificationsEnabled),
    };
  } catch {
    return null;
  }
}

export function saveAlertSettings(settings: AlertSettings): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(KEYS.ALERT_SETTINGS, JSON.stringify(settings));
  } catch {
    // Ignore
  }
}

