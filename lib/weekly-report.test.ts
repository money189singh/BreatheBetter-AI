import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDoctorWeeklyReport, formatDoctorReportMarkdown } from './weekly-report';
import type { AirQualityData, ExposureLogEntry, HealthCheckInEntry, UserProfile } from './types';

test('buildDoctorWeeklyReport summarizes exposure, symptoms, and family members cleanly', () => {
  const profile: UserProfile = {
    city: 'Mumbai',
    householdType: 'family',
    householdMembers: ['adults', 'elderly'],
    concerns: ['elderly_members', 'allergies'],
    facilities: ['air_purifier'],
    onboardingCompleted: true,
  };

  const airQuality: AirQualityData = {
    city: 'Mumbai',
    aqi: 158,
    pm25: 68,
    pm10: 112,
    weather: { temperatureC: 31, humidityPct: 62, windKmh: 12, conditionLabel: 'Hazy' },
    hourly: [{ time: '2026-11-28T08:00', hourLabel: '08:00', aqi: 158, pm25: 68 }],
    dailyAqiHistory: [
      { date: '2026-11-26', dayLabel: 'Thu', peakAqi: 142, avgAqi: 118, minAqi: 90, peakPm25: 55, isToday: false },
      { date: '2026-11-27', dayLabel: 'Fri', peakAqi: 168, avgAqi: 136, minAqi: 102, peakPm25: 74, isToday: true },
    ],
    source: 'live',
    sourceLabel: 'Live Model Data · Open-Meteo',
    updatedAt: new Date().toISOString(),
  };

  const today = new Date().toISOString().slice(0, 10);
  const exposureLogs: ExposureLogEntry[] = [
    {
      id: 'exp-1',
      date: today,
      routeName: 'Morning Commute',
      mode: 'public_transport',
      startHour: 8,
      durationMinutes: 40,
      masked: true,
      matchedAqi: 158,
    },
  ];

  const checkIns: HealthCheckInEntry[] = [
    {
      id: 'chk-1',
      date: today,
      sleepHours: 7,
      sleepQuality: 4,
      feeling: 'tired',
      stressLevel: 3,
      symptoms: ['cough_throat', 'eye_irritation'],
      dietHabit: 'mostly_home',
      hydrationCups: 7,
      matchedAqi: 158,
    },
  ];

  const report = buildDoctorWeeklyReport({
    profile,
    airQuality,
    exposureLogs,
    healthCheckIns: checkIns,
    familyMembers: [
      {
        id: 'fm-1',
        name: 'Asha',
        ageGroup: 'older_adult',
        sensitivityLevel: 'high_risk',
        safeAqiLimit: 85,
      },
    ],
  });

  assert.equal(report.city, 'Mumbai');
  assert.equal(report.weeklyPeakAqi, 168);
  assert.equal(report.totalOutdoorMinutes, 40);
  assert.equal(report.maskedTripRatioPct, 100);
  assert.equal(report.familyMembers.length, 1);
  assert.ok(report.topSymptoms.some((s) => s.includes('cough throat')));

  const md = formatDoctorReportMarkdown(report);
  assert.match(md, /BreatheBetter AI — Weekly Air Exposure & Health Summary/);
  assert.match(md, /Asha \(older_adult, high_risk, Safe AQI limit ≤ 85\)/);
});
