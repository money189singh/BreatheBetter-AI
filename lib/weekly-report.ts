import type {
  AirQualityData,
  ExposureLogEntry,
  FamilyMemberProfile,
  HealthCheckInEntry,
  UserProfile,
} from './types';
import { buildWeeklyExposureSummary } from './exposure-tracker';
import { buildWeeklyHealthSummary } from './health-wellness';

export interface DoctorWeeklyReport {
  generatedDate: string;
  city: string;
  dataSourceLabel: string;
  currentAqi: number | null;
  weeklyAvgAqi: number | null;
  weeklyPeakAqi: number | null;
  weeklyHealthScore: number;
  pollutionImpactLevel: string;
  pollutionImpactSummary: string;
  avgSleepHours: number;
  avgStress: number;
  topSymptoms: string[];
  totalOutdoorMinutes: number;
  avgExposureScore: number;
  maskedTripRatioPct: number;
  familyMembers: FamilyMemberProfile[];
  sensitivityNotes: string[];
  recommendedDiscussionPoints: string[];
}

export function buildDoctorWeeklyReport(params: {
  profile: UserProfile;
  airQuality: AirQualityData;
  exposureLogs: ExposureLogEntry[];
  healthCheckIns: HealthCheckInEntry[];
  familyMembers: FamilyMemberProfile[];
}): DoctorWeeklyReport {
  const { profile, airQuality, exposureLogs, healthCheckIns, familyMembers } = params;
  const now = new Date();
  const hourlySrc =
    airQuality.hourly && airQuality.hourly.length > 0
      ? airQuality.hourly
      : airQuality.hourlyAqiHistory ?? [];
  const exposureSummary = buildWeeklyExposureSummary(
    exposureLogs,
    now,
    hourlySrc,
    airQuality.dailyAqiHistory,
    airQuality.aqi
  );
  const healthSummary = buildWeeklyHealthSummary(
    healthCheckIns,
    now,
    hourlySrc,
    airQuality.dailyAqiHistory,
    airQuality.aqi,
    airQuality.city || profile.city
  );

  const dailyHistory = airQuality.dailyAqiHistory ?? [];
  const weeklyAvgAqi =
    dailyHistory.length > 0
      ? Math.round(dailyHistory.reduce((acc, d) => acc + d.avgAqi, 0) / dailyHistory.length)
      : airQuality.aqi;
  const weeklyPeakAqi =
    dailyHistory.length > 0
      ? Math.max(...dailyHistory.map((d) => d.peakAqi))
      : airQuality.aqi;

  const nonSampleLogs = exposureLogs.filter((l) => !l.isSample);
  const activeLogs = nonSampleLogs.length > 0 ? nonSampleLogs : exposureLogs;
  const totalOutdoorMinutes = activeLogs.reduce((acc, item) => acc + item.durationMinutes, 0);
  const maskedCount = activeLogs.filter((item) => item.masked).length;
  const maskedTripRatioPct =
    activeLogs.length > 0 ? Math.round((maskedCount / activeLogs.length) * 100) : 0;

  const symptomCounts: Record<string, number> = {};
  healthCheckIns.forEach((entry) => {
    entry.symptoms
      .filter((s) => s !== 'none')
      .forEach((sym) => {
        symptomCounts[sym] = (symptomCounts[sym] ?? 0) + 1;
      });
  });

  const topSymptoms = Object.entries(symptomCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([sym, count]) => `${sym.replace(/_/g, ' ')} (${count}d)`);

  const sensitivityNotes: string[] = [];
  if (profile.concerns.includes('allergies') || profile.householdMembers?.includes('sensitive_lungs')) {
    sensitivityNotes.push('Asthma, seasonal allergies, or sensitive airways flagged in household profile.');
  }
  if (profile.concerns.includes('children') || profile.householdMembers?.includes('young_children')) {
    sensitivityNotes.push('Infants or children present in household — stricter AQI thresholds applied.');
  }
  if (profile.concerns.includes('elderly_members') || profile.householdMembers?.includes('elderly')) {
    sensitivityNotes.push('Older adults (65+) present in household.');
  }
  if (sensitivityNotes.length === 0) {
    sensitivityNotes.push('Standard adult urban air-quality sensitivity profile.');
  }

  const recommendedDiscussionPoints: string[] = [];
  if ((weeklyPeakAqi ?? 0) >= 150) {
    recommendedDiscussionPoints.push(
      `City reached peak AQI ${weeklyPeakAqi} this week; review respiratory action plan or preventive inhaler timing if symptoms persist.`
    );
  }
  if (topSymptoms.length > 0) {
    recommendedDiscussionPoints.push(
      `Recurring symptoms logged during monitored days: ${topSymptoms.join(', ')}.`
    );
  }
  if (maskedTripRatioPct < 50 && (weeklyAvgAqi ?? 0) >= 120) {
    recommendedDiscussionPoints.push(
      `Mask protection used on ${maskedTripRatioPct}% of logged trips despite elevated average AQI (${weeklyAvgAqi}).`
    );
  }
  if (recommendedDiscussionPoints.length === 0) {
    recommendedDiscussionPoints.push(
      'Air exposure and symptom logs remained stable this week; maintain baseline hydration, sleep, and clean-window routines.'
    );
  }

  return {
    generatedDate: now.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }),
    city: airQuality.city || profile.city,
    dataSourceLabel: airQuality.sourceLabel,
    currentAqi: airQuality.aqi,
    weeklyAvgAqi,
    weeklyPeakAqi,
    weeklyHealthScore: healthSummary.weeklyHealthScore ?? 0,
    pollutionImpactLevel: healthSummary.pollutionImpact.level,
    pollutionImpactSummary: healthSummary.pollutionImpact.headline,
    avgSleepHours: healthSummary.sleepAverageHours ?? 0,
    avgStress: healthSummary.stressAverage ?? 0,
    topSymptoms,
    totalOutdoorMinutes,
    avgExposureScore: exposureSummary.weeklyAverageScore ?? 0,
    maskedTripRatioPct,
    familyMembers,
    sensitivityNotes,
    recommendedDiscussionPoints,
  };
}

export function formatDoctorReportMarkdown(report: DoctorWeeklyReport): string {
  const lines = [
    `# BreatheBetter AI — Weekly Air Exposure & Health Summary`,
    `Generated: ${report.generatedDate}`,
    `Location: ${report.city} (${report.dataSourceLabel})`,
    ``,
    `## 1. Air Quality Overview (7-Day Window)`,
    `- Current AQI: ${report.currentAqi ?? 'Unavailable'}`,
    `- 7-Day Average AQI: ${report.weeklyAvgAqi ?? 'Unavailable'}`,
    `- 7-Day Peak AQI: ${report.weeklyPeakAqi ?? 'Unavailable'}`,
    ``,
    `## 2. Personal Exposure & Protection`,
    `- Weekly Average Exposure Score: ${report.avgExposureScore}/100`,
    `- Total Logged Outdoor / Commute Time: ${report.totalOutdoorMinutes} minutes`,
    `- N95/Mask Usage on Logged Trips: ${report.maskedTripRatioPct}%`,
    ``,
    `## 3. Wellness & Symptom Correlation`,
    `- Weekly Health Score: ${report.weeklyHealthScore}/100`,
    `- Estimated Pollution Impact: ${report.pollutionImpactLevel}`,
    `- Summary: ${report.pollutionImpactSummary}`,
    `- Average Sleep: ${report.avgSleepHours} hrs/night · Average Stress: ${report.avgStress}/5`,
    `- Logged Symptoms: ${report.topSymptoms.length > 0 ? report.topSymptoms.join(', ') : 'None reported'}`,
    ``,
    `## 4. Household Sensitivity & Family Profiles`,
    ...report.sensitivityNotes.map((n) => `- ${n}`),
    ...(report.familyMembers.length > 0
      ? report.familyMembers.map(
          (m) => `- ${m.name} (${m.ageGroup}, ${m.sensitivityLevel}, Safe AQI limit ≤ ${m.safeAqiLimit})`
        )
      : []),
    ``,
    `## 5. Discussion Notes for Healthcare Visit`,
    ...report.recommendedDiscussionPoints.map((p) => `- ${p}`),
    ``,
    `---`,
    `Disclaimer: Generated from self-logged wellness entries and public air quality feeds for informational reference only; not a clinical diagnosis.`,
  ];

  return lines.join('\n');
}
