export type HouseholdType = 'family' | 'individual' | 'students' | 'elderly';

export type DailyRoutineType = 'office' | 'school' | 'wfh' | 'outdoor';

export type TravelMethod = 'walking' | 'bicycle' | 'public_transport' | 'car' | 'two_wheeler';

export type ConcernType =
  | 'outdoor_pollution'
  | 'indoor_air'
  | 'children'
  | 'elderly_members'
  | 'allergies';

export type IndoorFacility =
  | 'air_purifier'
  | 'exhaust_fan'
  | 'balcony'
  | 'plants'
  | 'ventilation';

export type HouseholdMemberGroup =
  | 'adults'
  | 'young_children'
  | 'school_kids'
  | 'elderly'
  | 'sensitive_lungs';

export type OutdoorActivityFrequency =
  | 'rarely'
  | 'few_times_week'
  | 'daily_walks'
  | 'daily_exercise';

export type AirQualityBudget = 'zero_low_cost' | 'under_25' | '25_to_75' | 'over_75';

export interface UserProfile {
  city: string;
  householdType?: HouseholdType;
  householdMembers?: HouseholdMemberGroup[];
  dailyRoutine?: DailyRoutineType;
  travelMethod?: TravelMethod;
  outdoorActivity?: OutdoorActivityFrequency;
  concerns: ConcernType[];
  facilities: IndoorFacility[];
  monthlyBudget?: AirQualityBudget;
  onboardingCompleted: boolean;
}

export type DataSourceType = 'live' | 'manual' | 'demo' | 'unavailable';

export interface HourlyAqiPoint {
  time: string; // ISO string or "HH:00"
  hourLabel: string; // e.g., "09:00"
  aqi: number;
  pm25: number | null;
}

export interface HourlyWeatherPoint {
  time: string;
  hourLabel: string;
  temperatureC: number | null;
  precipitationProbabilityPct: number | null;
  precipitationMm: number | null;
  windKmh: number | null;
  cloudCoverPct: number | null;
  weatherCode: number | null;
  conditionLabel: string | null;
  isDay: boolean;
}

export interface DailyWeatherPoint {
  date: string;
  dayLabel: string;
  tempMaxC: number | null;
  tempMinC: number | null;
  precipitationProbabilityPct: number | null;
  precipitationSumMm: number | null;
  windMaxKmh: number | null;
  weatherCode: number | null;
  conditionLabel: string | null;
}

export interface DailyAqiHistoryPoint {
  date: string;
  dayLabel: string;
  peakAqi: number;
  avgAqi: number;
  minAqi: number;
  peakPm25: number | null;
  isToday: boolean;
}

export interface AqiRecordAlert {
  id: string;
  kind:
    | 'peak_record_broken'
    | 'cleanest_record_broken'
    | 'pm25_record_broken'
    | 'rapid_surge'
    | 'threshold_breach'
    | 'within_range';
  severity: 'critical' | 'warning' | 'positive' | 'info';
  title: string;
  detail: string;
  metricLabel: string;
}

export interface WeatherSnapshot {
  temperatureC: number | null;
  feelsLikeC?: number | null;
  humidityPct: number | null;
  windKmh: number | null;
  windGustsKmh?: number | null;
  windDirectionDeg?: number | null;
  rainMm?: number | null;
  precipitationProbabilityPct?: number | null;
  cloudCoverPct?: number | null;
  cloudCoverLowPct?: number | null;
  cloudCoverMidPct?: number | null;
  cloudCoverHighPct?: number | null;
  weatherCode?: number | null;
  isDay?: boolean | null;
  localTimeIso?: string | null;
  sunriseIso?: string | null;
  sunsetIso?: string | null;
  conditionLabel: string | null;
}

export type AtmospherePresetId =
  | 'live'
  | 'morning_sunrise'
  | 'sunny_day'
  | 'cloudy_dusk'
  | 'night_heavy_rain_wind'
  | 'storm_lightning'
  | 'starry_night'
  | 'windy_snow';

export interface PollenSnapshot {
  available: boolean;
  grass: number | null;
  birch: number | null;
  alder: number | null;
  mugwort: number | null;
  olive: number | null;
  ragweed: number | null;
}

export interface PollutantsAndPollen {
  ozoneUgM3: number | null;
  no2UgM3: number | null;
  so2UgM3: number | null;
  uvIndex: number | null;
  uvIndexMax: number | null;
  pollen: PollenSnapshot;
}

export type WatchlistRole = 'home' | 'office' | 'school' | 'custom';

export interface WatchlistPlace {
  id: string;
  label: string;
  role: WatchlistRole;
  city: string;
  latitude: number | null;
  longitude: number | null;
  aqi: number | null;
  pm25: number | null;
  ozoneUgM3: number | null;
  uvIndex: number | null;
  conditionLabel: string | null;
  source: DataSourceType;
  updatedAt: string | null;
}

export type FamilyMemberAgeGroup = 'infant' | 'child' | 'adult' | 'older_adult';
export type FamilySensitivityLevel = 'standard' | 'sensitive' | 'high_risk';

export interface FamilyMemberProfile {
  id: string;
  name: string;
  ageGroup: FamilyMemberAgeGroup;
  sensitivityLevel: FamilySensitivityLevel;
  safeAqiLimit: number;
  primaryLocation?: string;
  notes?: string;
}

export interface AlertSettings {
  aqiSpikeThreshold: number;
  cleanWindowThreshold: number;
  browserNotificationsEnabled: boolean;
}

export type PhotoInspectionMode = 'room_placement' | 'filter_check' | 'sky_haze';

export interface PhotoInspectionResult {
  mode: PhotoInspectionMode;
  summary: string;
  conditionRating: 'good' | 'attention' | 'replace_soon' | 'high_haze';
  findings: Array<{ title: string; detail: string; impact: string }>;
  zeroCostTips: string[];
  caveat: string;
}

export interface AirQualityData {
  city: string;
  region?: string;
  country?: string;
  latitude?: number;
  longitude?: number;
  aqi: number | null;
  pm25: number | null;
  pm10: number | null;
  pollutants?: PollutantsAndPollen;
  weather: WeatherSnapshot;
  hourly: HourlyAqiPoint[];
  hourlyAqiHistory?: HourlyAqiPoint[];
  dailyAqiHistory?: DailyAqiHistoryPoint[];
  aqiRecords?: AqiRecordAlert[];
  hourlyWeather?: HourlyWeatherPoint[];
  dailyWeather?: DailyWeatherPoint[];
  source: DataSourceType;
  sourceLabel: string;
  updatedAt: string;
  errorMessage?: string;
}

export type AqiBandKey =
  | 'good'
  | 'moderate'
  | 'sensitive'
  | 'unhealthy'
  | 'very_unhealthy'
  | 'hazardous'
  | 'unknown';

export interface AqiClassification {
  key: AqiBandKey;
  label: string;
  shortLabel: string;
  summary: string;
  healthGuidance: string;
  maskAdvice: string;
  accentText: string;
  surfaceTint: string;
  barColor: string;
  borderTint: string;
}

export interface OutdoorWindowResult {
  hasSafeWindow: boolean;
  windows: Array<{
    startLabel: string;
    endLabel: string;
    averageAqi: number;
    advisory: string;
  }>;
  summary: string;
}

export interface VentilationDecision {
  status: 'open' | 'brief' | 'closed' | 'unknown';
  headline: string;
  guidance: string;
  purifierTip: string;
  impact: string;
}

export type EvidenceType = 'evidence_based' | 'general_guidance';

export interface ActionPlanItem {
  id: string;
  title: string;
  detail: string;
  impact: string;
  category: 'health' | 'indoor' | 'commute' | 'routine';
  evidenceType: EvidenceType;
  estimatedExposureFactor: number; // Conservative relative reduction contribution (0 to 0.35)
  assumptionNote: string;
}

export interface ExposureEstimate {
  estimatedReductionPct: number;
  maxPotentialPct: number;
  completedCount: number;
  totalCount: number;
  label: string;
  assumptions: string[];
}

export type ExposureActivityMode = TravelMethod | 'outdoor_activity';

export interface ExposureLogEntry {
  id: string;
  date: string; // YYYY-MM-DD local calendar date
  routeName: string;
  mode: ExposureActivityMode;
  startHour: number; // 0..23
  durationMinutes: number; // 5..360
  masked: boolean;
  matchedAqi: number | null; // Hourly AQI captured or resolved for the trip window
  isSample?: boolean;
}

export type MoodFeeling = 'energized' | 'calm' | 'tired' | 'stressed' | 'under_weather';

export type HealthSymptom =
  | 'none'
  | 'cough_throat'
  | 'headache'
  | 'fatigue'
  | 'congestion'
  | 'eye_irritation'
  | 'shortness_of_breath';

export type DietHabitLevel =
  | 'balanced_fresh'
  | 'mostly_home'
  | 'irregular_fast'
  | 'low_hydration';

export interface HealthCheckInEntry {
  id: string;
  date: string; // YYYY-MM-DD local calendar date
  sleepHours: number; // 3..12
  sleepQuality: 1 | 2 | 3 | 4 | 5;
  feeling: MoodFeeling;
  stressLevel: 1 | 2 | 3 | 4 | 5; // 1 = calm, 5 = overwhelmed
  symptoms: HealthSymptom[];
  dietHabit: DietHabitLevel;
  hydrationCups: number; // 1..14
  note?: string;
  matchedAqi: number | null;
  isSample?: boolean;
}

export interface WellnessProfile {
  userName: string;
  completedFirstGreeting: boolean;
  lastCheckInDate?: string;
}

export interface HealthCoachMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  dietChanges?: Array<{ title: string; reason: string }>;
  stressTips?: Array<{ title: string; reason: string }>;
  followUpPrompt?: string;
  createdAt: string;
  isError?: boolean;
}

export interface RoutineStep {
  id: string;
  timeWindow: string;
  title: string;
  detail: string;
  impact: string;
  evidenceType: EvidenceType;
}

export interface DailyRoutinePlan {
  generatedAt: string;
  source: 'ai' | 'baseline';
  summary: string;
  morning: RoutineStep[];
  afternoon: RoutineStep[];
  evening: RoutineStep[];
}

export interface IndoorGuidanceItem {
  id: string;
  topic: string;
  title: string;
  detail: string;
  impact: string;
  evidenceType: EvidenceType;
  lowCost: boolean;
  highlightNote?: string;
}

export interface SustainableOption {
  id: string;
  category: 'commute' | 'errands' | 'home_energy' | 'cooking';
  title: string;
  swapDescription: string;
  impact: string;
  assumptionNote: string;
  aqiSafetyNote?: string;
  recommendedNow: boolean;
}

export interface AssistantActionCard {
  action: string;
  impact: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  actions?: AssistantActionCard[];
  evidenceNote?: string;
  createdAt: string;
  isError?: boolean;
}

export interface CommunityChallenge {
  id: string;
  title: string;
  category: string;
  description: string;
  impact: string;
  weeklyTargetDays: number;
}

export interface CommunityTip {
  id: string;
  author: string;
  authorId?: string;
  neighborhood: string;
  category: string;
  tip: string;
  impact: string;
  createdAt: string;
  isReference: boolean;
  isCloudSynced?: boolean;
}

export type ActiveTab =
  | 'dashboard'
  | 'map'
  | 'health'
  | 'assistant'
  | 'routine'
  | 'indoor'
  | 'sustainable'
  | 'community';
