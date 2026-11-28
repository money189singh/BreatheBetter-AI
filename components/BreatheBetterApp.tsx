'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import type { User } from 'firebase/auth';
import type {
  ActiveTab,
  AirQualityData,
  AlertSettings,
  AtmospherePresetId,
  ChatMessage,
  CommunityTip,
  DailyRoutinePlan,
  ExposureLogEntry,
  FamilyMemberProfile,
  HealthCheckInEntry,
  HealthCoachMessage,
  UserProfile,
  WatchlistPlace,
  WellnessProfile,
} from '@/lib/types';
import {
  buildBaselineRoutinePlan,
  buildPersonalizedBaselineActions,
  DEFAULT_PROFILE,
  INITIAL_COMMUNITY_TIPS,
} from '@/lib/aqi-engine';
import { buildStarterSampleLogs } from '@/lib/exposure-tracker';
import {
  buildStarterHealthLogs,
  buildWeeklyHealthSummary,
} from '@/lib/health-wellness';
import {
  getDefaultAlertSettings,
  type CalendarEventDraft,
} from '@/lib/alerts-scheduler';
import {
  deleteFamilyMemberCloud,
  publishSharedCommunityTip,
  saveFamilyMemberCloud,
  signInWithGoogleWorkspace,
  signOutAccount,
  subscribeAuth,
  subscribeFamilyMembers,
  subscribeSharedCommunityTips,
  syncUserAccountToCloud,
} from '@/lib/firebase';
import {
  type ChallengeProgressMap,
  loadAlertSettings,
  loadChallengeProgress,
  loadExposureLogs,
  loadFamilyMembers,
  loadHealthCheckIns,
  loadProfile,
  loadStringArray,
  loadTheme,
  loadUserCommunityTips,
  loadWatchlist,
  loadWellnessProfile,
  saveAlertSettings,
  saveChallengeProgress,
  saveExposureLogs,
  saveFamilyMembers,
  saveHealthCheckIns,
  saveProfile,
  saveStringArray,
  saveTheme,
  saveUserCommunityTips,
  saveWatchlist,
  saveWellnessProfile,
} from '@/lib/storage';
import OnboardingFlow from './OnboardingFlow';
import InteractiveHealthGreeting from './InteractiveHealthGreeting';
import HealthCompanionView from './HealthCompanionView';
import AppShell from './AppShell';
import DashboardView from './DashboardView';
import WatchlistMapView from './WatchlistMapView';
import AssistantView from './AssistantView';
import RoutinePlannerView from './RoutinePlannerView';
import IndoorAirView from './IndoorAirView';
import SustainableView from './SustainableView';
import CommunityView from './CommunityView';
import LocationAqiModal from './LocationAqiModal';
import ProfileModal from './ProfileModal';
import CalendarScheduleModal from './CalendarScheduleModal';
import WeeklyReportModal from './WeeklyReportModal';

function formatShortTime(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function BreatheBetterApp() {
  const searchParams = useSearchParams();
  const autostart = searchParams.get('autostart') === '1';

  const [hydrated, setHydrated] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');

  const [airQuality, setAirQuality] = useState<AirQualityData>({
    city: DEFAULT_PROFILE.city,
    aqi: null,
    pm25: null,
    pm10: null,
    weather: {
      temperatureC: null,
      humidityPct: null,
      windKmh: null,
      conditionLabel: null,
    },
    hourly: [],
    source: 'unavailable',
    sourceLabel: 'Checking live air quality...',
    updatedAt: new Date().toISOString(),
  });
  const [loadingAqi, setLoadingAqi] = useState(false);
  const [liveAqiError, setLiveAqiError] = useState<string | null>(null);

  const [completedActionIds, setCompletedActionIds] = useState<string[]>([]);
  const [completedMissionIds, setCompletedMissionIds] = useState<string[]>([]);
  const [adoptedSustainableIds, setAdoptedSustainableIds] = useState<string[]>([]);
  const [challengeProgress, setChallengeProgress] = useState<ChallengeProgressMap>({});
  const [userTips, setUserTips] = useState<CommunityTip[]>([]);
  const [exposureLogs, setExposureLogs] = useState<ExposureLogEntry[]>([]);
  const [hasStoredExposureLogs, setHasStoredExposureLogs] = useState(false);

  const [wellnessProfile, setWellnessProfile] = useState<WellnessProfile>({
    userName: '',
    completedFirstGreeting: false,
  });
  const [healthCheckIns, setHealthCheckIns] = useState<HealthCheckInEntry[]>([]);
  const [hasStoredHealthCheckIns, setHasStoredHealthCheckIns] = useState(false);
  const [showFullOnboarding, setShowFullOnboarding] = useState(false);
  const [coachMessages, setCoachMessages] = useState<HealthCoachMessage[]>([]);
  const [coachLoading, setCoachLoading] = useState(false);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [assistantLoading, setAssistantLoading] = useState(false);

  const [aiRoutinePlan, setAiRoutinePlan] = useState<DailyRoutinePlan | null>(null);
  const [routineRegenerating, setRoutineRegenerating] = useState(false);
  const [routineError, setRoutineError] = useState<string | null>(null);

  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [atmospherePreset, setAtmospherePreset] = useState<AtmospherePresetId>('live');

  // BreatheBetter AI 2.0 state: Cloud Auth, Family Profiles, Watchlist, Smart Alerts, Modals
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [cloudSynced, setCloudSynced] = useState(false);
  const [familyMembers, setFamilyMembers] = useState<FamilyMemberProfile[]>([]);
  const [cloudTips, setCloudTips] = useState<CommunityTip[]>([]);
  const [watchlist, setWatchlist] = useState<WatchlistPlace[]>([]);
  const [alertSettings, setAlertSettings] = useState<AlertSettings>(() =>
    getDefaultAlertSettings(DEFAULT_PROFILE)
  );
  const [calendarDraft, setCalendarDraft] = useState<CalendarEventDraft | null>(null);
  const [weeklyReportOpen, setWeeklyReportOpen] = useState(false);

  // Sync theme to <html> class
  const applyTheme = useCallback((next: 'light' | 'dark') => {
    setTheme(next);
    saveTheme(next);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', next === 'dark');
    }
  }, []);

  const fetchLiveAqi = useCallback(async (cityName: string) => {
    const clean = cityName.trim();
    if (!clean) return;
    setAtmospherePreset('live');
    setLoadingAqi(true);
    setLiveAqiError(null);
    try {
      const res = await fetch(`/api/aqi?city=${encodeURIComponent(clean)}`);
      const data = await res.json();
      if (!res.ok) {
        const msg =
          typeof data?.error === 'string'
            ? data.error
            : 'Live AQI data is currently unavailable.';
        setLiveAqiError(msg);
        setAirQuality({
          city: clean,
          aqi: null,
          pm25: null,
          pm10: null,
          weather: {
            temperatureC: null,
            humidityPct: null,
            windKmh: null,
            conditionLabel: null,
          },
          hourly: [],
          source: 'unavailable',
          sourceLabel: 'Live AQI feed unavailable — enter manual AQI or load a Demo Scenario',
          updatedAt: new Date().toISOString(),
          errorMessage: msg,
        });
        return;
      }
      setAirQuality(data as AirQualityData);
    } catch {
      const msg =
        'Unable to reach live AQI data right now. You can enter a manual AQI reading or open a clearly labeled Demo Scenario.';
      setLiveAqiError(msg);
      setAirQuality({
        city: clean,
        aqi: null,
        pm25: null,
        pm10: null,
        weather: {
          temperatureC: null,
          humidityPct: null,
          windKmh: null,
          conditionLabel: null,
        },
        hourly: [],
        source: 'unavailable',
        sourceLabel: 'Offline / unavailable — enter manual AQI or load Demo Mode',
        updatedAt: new Date().toISOString(),
        errorMessage: msg,
      });
    } finally {
      setLoadingAqi(false);
    }
  }, []);

  // Hydrate persisted state on mount without synchronous setState in effect
  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      const savedTheme = loadTheme();
      const initialTheme = savedTheme ?? 'light';
      setTheme(initialTheme);
      if (typeof document !== 'undefined') {
        document.documentElement.classList.toggle('dark', initialTheme === 'dark');
      }

      const savedProfile = loadProfile();
      let effectiveProfile = savedProfile ?? DEFAULT_PROFILE;
      const savedWellness = loadWellnessProfile();
      let effectiveWellness: WellnessProfile = savedWellness ?? {
        userName: '',
        completedFirstGreeting: Boolean(savedProfile?.onboardingCompleted),
      };

      if (autostart) {
        if (!effectiveProfile.onboardingCompleted) {
          effectiveProfile = { ...effectiveProfile, onboardingCompleted: true };
          saveProfile(effectiveProfile);
        }
        if (!effectiveWellness.completedFirstGreeting) {
          effectiveWellness = { ...effectiveWellness, completedFirstGreeting: true };
          saveWellnessProfile(effectiveWellness);
        }
      }

      setProfile(effectiveProfile);
      setWellnessProfile(effectiveWellness);
      setCompletedActionIds(loadStringArray('COMPLETED_ACTIONS'));
      setCompletedMissionIds(loadStringArray('COMPLETED_MISSIONS'));
      setAdoptedSustainableIds(loadStringArray('SUSTAINABLE_COMMITMENTS'));
      setChallengeProgress(loadChallengeProgress());
      setUserTips(loadUserCommunityTips());
      const savedLogs = loadExposureLogs();
      if (savedLogs !== null) {
        setExposureLogs(savedLogs);
        setHasStoredExposureLogs(true);
      }
      const savedHealth = loadHealthCheckIns();
      if (savedHealth !== null) {
        setHealthCheckIns(savedHealth);
        setHasStoredHealthCheckIns(true);
      }
      const savedWatchlist = loadWatchlist();
      if (savedWatchlist && savedWatchlist.length > 0) {
        setWatchlist(savedWatchlist);
      }
      const savedMembers = loadFamilyMembers();
      if (savedMembers.length > 0) {
        setFamilyMembers(savedMembers);
      }
      const savedAlerts = loadAlertSettings();
      setAlertSettings(savedAlerts ?? getDefaultAlertSettings(effectiveProfile));
      setHydrated(true);

      if (effectiveProfile.onboardingCompleted && effectiveWellness.completedFirstGreeting) {
        void fetchLiveAqi(effectiveProfile.city);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [autostart, fetchLiveAqi]);

  // Derive effective watchlist combining live Home pin with saved additional pins (no effect setState)
  const effectiveWatchlist = useMemo<WatchlistPlace[]>(() => {
    const otherPins = watchlist.filter((p) => p.role !== 'home');
    const savedHome = watchlist.find((p) => p.role === 'home');
    if (!airQuality.city) return watchlist;
    const homeEntry: WatchlistPlace = {
      id: savedHome?.id ?? 'wl_home_primary',
      label: `Home · ${airQuality.city}`,
      role: 'home',
      city: airQuality.city,
      latitude: airQuality.latitude ?? savedHome?.latitude ?? null,
      longitude: airQuality.longitude ?? savedHome?.longitude ?? null,
      aqi: airQuality.aqi,
      pm25: airQuality.pm25,
      ozoneUgM3: airQuality.pollutants?.ozoneUgM3 ?? null,
      uvIndex: airQuality.pollutants?.uvIndex ?? null,
      conditionLabel: airQuality.weather.conditionLabel,
      source: airQuality.source,
      updatedAt: airQuality.updatedAt,
    };
    return [homeEntry, ...otherPins];
  }, [watchlist, airQuality]);

  const cloudSyncRef = useRef({
    profile,
    alertSettings,
    watchlistCities: effectiveWatchlist.map((w) => w.city),
    userName: wellnessProfile.userName,
  });

  useEffect(() => {
    cloudSyncRef.current = {
      profile,
      alertSettings,
      watchlistCities: effectiveWatchlist.map((w) => w.city),
      userName: wellnessProfile.userName,
    };
  }, [profile, alertSettings, effectiveWatchlist, wellnessProfile.userName]);

  // Subscribe to Firebase Auth + Cloud Firestore family members & shared community tips
  useEffect(() => {
    const unsubAuth = subscribeAuth((user) => {
      setAuthUser(user);
      if (!user) {
        setCloudSynced(false);
        setCloudTips([]);
      }
    });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    if (!authUser) return;
    const unsubMembers = subscribeFamilyMembers(
      authUser.uid,
      (cloudMembers) => {
        setCloudSynced(true);
        if (cloudMembers.length > 0) {
          setFamilyMembers(cloudMembers);
          saveFamilyMembers(cloudMembers);
        }
      },
      () => {
        // Fallback smoothly to local storage if rules/network block
      }
    );
    const unsubTips = subscribeSharedCommunityTips(
      (tips) => {
        setCloudTips(tips);
      },
      () => {
        // Ignore transient offline errors
      }
    );

    const latest = cloudSyncRef.current;
    void syncUserAccountToCloud({
      userId: authUser.uid,
      displayName: authUser.displayName || latest.userName || 'Household',
      profile: latest.profile,
      alertSettings: latest.alertSettings,
      watchlistCities: latest.watchlistCities,
    })
      .then(() => setCloudSynced(true))
      .catch(() => {
        // Keep local mode working seamlessly
      });

    return () => {
      unsubMembers();
      unsubTips();
    };
  }, [authUser, profile.city, alertSettings.aqiSpikeThreshold]);

  // Optional browser notification when live AQI breaches user's threshold
  useEffect(() => {
    if (
      !alertSettings.browserNotificationsEnabled ||
      airQuality.source !== 'live' ||
      airQuality.aqi === null ||
      airQuality.aqi < alertSettings.aqiSpikeThreshold
    ) {
      return;
    }
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(`BreatheBetter Alert: ${airQuality.city} AQI ${airQuality.aqi}`, {
          body: `Air quality exceeded your ${alertSettings.aqiSpikeThreshold} threshold. Close windows and use HEPA filtration.`,
          icon: '/pwa-192x192.png',
        });
      } catch {
        // Ignore restricted notification environments
      }
    }
  }, [
    alertSettings.browserNotificationsEnabled,
    alertSettings.aqiSpikeThreshold,
    airQuality.aqi,
    airQuality.city,
    airQuality.source,
  ]);

  const actions = useMemo(
    () => buildPersonalizedBaselineActions(airQuality.aqi, profile),
    [airQuality.aqi, profile]
  );

  const baselineRoutine = useMemo(
    () => buildBaselineRoutinePlan(airQuality.aqi, profile),
    [airQuality.aqi, profile]
  );

  const activeRoutinePlan = aiRoutinePlan ?? baselineRoutine;

  const allCommunityTips = useMemo(
    () => [...cloudTips, ...userTips, ...INITIAL_COMMUNITY_TIPS],
    [cloudTips, userTips]
  );

  // Derive starter sample week dynamically when user hasn't saved custom exposure logs yet
  const effectiveExposureLogs = useMemo(() => {
    if (hasStoredExposureLogs) return exposureLogs;
    const hourlySrc =
      airQuality.hourly && airQuality.hourly.length > 0
        ? airQuality.hourly
        : airQuality.hourlyAqiHistory ?? [];
    return buildStarterSampleLogs(
      new Date(),
      hourlySrc,
      airQuality.dailyAqiHistory,
      airQuality.aqi,
      profile.travelMethod
    );
  }, [
    hasStoredExposureLogs,
    exposureLogs,
    airQuality.hourly,
    airQuality.hourlyAqiHistory,
    airQuality.dailyAqiHistory,
    airQuality.aqi,
    profile.travelMethod,
  ]);

  // Derive starter sample health check-ins when none are stored yet
  const effectiveHealthCheckIns = useMemo(() => {
    if (hasStoredHealthCheckIns) return healthCheckIns;
    return buildStarterHealthLogs(new Date(), airQuality.dailyAqiHistory, airQuality.aqi, true);
  }, [hasStoredHealthCheckIns, healthCheckIns, airQuality.dailyAqiHistory, airQuality.aqi]);

  const weeklyHealthSummary = useMemo(() => {
    const hourlySrc =
      airQuality.hourly && airQuality.hourly.length > 0
        ? airQuality.hourly
        : airQuality.hourlyAqiHistory ?? [];
    return buildWeeklyHealthSummary(
      effectiveHealthCheckIns,
      new Date(),
      hourlySrc,
      airQuality.dailyAqiHistory,
      airQuality.aqi,
      airQuality.city || profile.city
    );
  }, [
    effectiveHealthCheckIns,
    airQuality.hourly,
    airQuality.hourlyAqiHistory,
    airQuality.dailyAqiHistory,
    airQuality.aqi,
    airQuality.city,
    profile.city,
  ]);

  const handleCompleteOnboarding = (nextProfile: UserProfile) => {
    setProfile(nextProfile);
    saveProfile(nextProfile);
    setShowFullOnboarding(false);
    setAiRoutinePlan(null);
    void fetchLiveAqi(nextProfile.city);
  };

  const handleCompleteHealthGreeting = (payload: {
    city: string;
    wellnessProfile: WellnessProfile;
    checkIn: HealthCheckInEntry;
    destination: 'health' | 'dashboard';
  }) => {
    const updatedProfile: UserProfile = {
      ...profile,
      city: payload.city,
      onboardingCompleted: true,
    };
    setProfile(updatedProfile);
    saveProfile(updatedProfile);

    setWellnessProfile(payload.wellnessProfile);
    saveWellnessProfile(payload.wellnessProfile);

    // Combine prior 6-day illustrative samples with today's real user check-in
    const priorSamples = buildStarterHealthLogs(
      new Date(),
      airQuality.dailyAqiHistory,
      airQuality.aqi,
      false
    );
    const existingNonSample = (hasStoredHealthCheckIns ? healthCheckIns : []).filter(
      (item) => !item.isSample && item.date !== payload.checkIn.date
    );
    const merged = [...priorSamples, ...existingNonSample, payload.checkIn];
    setHealthCheckIns(merged);
    setHasStoredHealthCheckIns(true);
    saveHealthCheckIns(merged);

    setActiveTab(payload.destination);
    setAiRoutinePlan(null);
    void fetchLiveAqi(payload.city);
  };

  const handleSaveHealthCheckIn = (entry: HealthCheckInEntry) => {
    const base = hasStoredHealthCheckIns ? healthCheckIns : effectiveHealthCheckIns;
    const withoutSameDate = base.filter((item) => item.date !== entry.date);
    const next = [...withoutSameDate, entry];
    setHealthCheckIns(next);
    setHasStoredHealthCheckIns(true);
    saveHealthCheckIns(next);
  };

  const handleClearSampleHealthCheckIns = () => {
    const base = hasStoredHealthCheckIns ? healthCheckIns : effectiveHealthCheckIns;
    const next = base.filter((item) => !item.isSample);
    setHealthCheckIns(next);
    setHasStoredHealthCheckIns(true);
    saveHealthCheckIns(next);
  };

  const handleLoadSampleHealthCheckIns = () => {
    const samples = buildStarterHealthLogs(
      new Date(),
      airQuality.dailyAqiHistory,
      airQuality.aqi,
      false
    );
    const existingNonSample = (hasStoredHealthCheckIns ? healthCheckIns : []).filter(
      (item) => !item.isSample
    );
    const next = [...samples, ...existingNonSample];
    setHealthCheckIns(next);
    setHasStoredHealthCheckIns(true);
    saveHealthCheckIns(next);
  };

  const handleSendHealthCoachMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    const userMsg: HealthCoachMessage = {
      id: `hc-u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      createdAt: formatShortTime(),
    };
    setCoachMessages((prev) => [...prev, userMsg]);
    setCoachLoading(true);

    try {
      const res = await fetch('/api/health-coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          userName: wellnessProfile.userName,
          history: coachMessages.slice(-6).map((m) => ({ role: m.role, content: m.content })),
          latestCheckIn: weeklyHealthSummary.latestEntry,
          weeklyHealthScore: weeklyHealthSummary.weeklyHealthScore,
          pollutionImpactSummary: weeklyHealthSummary.pollutionImpact.headline,
          profile,
          airQuality,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCoachMessages((prev) => [
          ...prev,
          {
            id: `hc-e-${Date.now()}`,
            role: 'assistant',
            content:
              typeof data?.error === 'string'
                ? data.error
                : 'I couldn’t reach the live AI companion right now. Please try again in a moment.',
            createdAt: formatShortTime(),
            isError: true,
          },
        ]);
        return;
      }

      setCoachMessages((prev) => [
        ...prev,
        {
          id: `hc-a-${Date.now()}`,
          role: 'assistant',
          content: data.reply || 'Here are a few gentle ideas tailored for you today.',
          dietChanges: Array.isArray(data.dietChanges) ? data.dietChanges : [],
          stressTips: Array.isArray(data.stressTips) ? data.stressTips : [],
          followUpPrompt: typeof data.followUpPrompt === 'string' ? data.followUpPrompt : undefined,
          createdAt: formatShortTime(),
        },
      ]);
    } catch {
      setCoachMessages((prev) => [
        ...prev,
        {
          id: `hc-e-${Date.now()}`,
          role: 'assistant',
          content: 'Network issue while chatting with your health companion. Please try again.',
          createdAt: formatShortTime(),
          isError: true,
        },
      ]);
    } finally {
      setCoachLoading(false);
    }
  };

  const handleSaveProfile = (nextProfile: UserProfile) => {
    const cityChanged = nextProfile.city.trim().toLowerCase() !== profile.city.trim().toLowerCase();
    setProfile(nextProfile);
    saveProfile(nextProfile);
    setAiRoutinePlan(null);
    if (cityChanged) {
      void fetchLiveAqi(nextProfile.city);
    }
  };

  const handleRestartOnboarding = () => {
    setShowFullOnboarding(true);
  };

  const handleReopenHealthGreeting = () => {
    const nextWellness: WellnessProfile = {
      ...wellnessProfile,
      completedFirstGreeting: false,
    };
    setWellnessProfile(nextWellness);
    saveWellnessProfile(nextWellness);
  };

  const handleApplyManualAqi = (data: {
    city: string;
    aqi: number;
    pm25: number | null;
    pm10: number | null;
  }) => {
    setLiveAqiError(null);
    setAiRoutinePlan(null);
    setAirQuality({
      city: data.city,
      aqi: data.aqi,
      pm25: data.pm25,
      pm10: data.pm10,
      weather: {
        temperatureC: null,
        humidityPct: null,
        windKmh: null,
        conditionLabel: null,
      },
      hourly: [],
      source: 'manual',
      sourceLabel: 'Manual Entry · User-provided AQI reading (not live sensor feed)',
      updatedAt: new Date().toISOString(),
    });
    if (data.city !== profile.city) {
      const updated = { ...profile, city: data.city };
      setProfile(updated);
      saveProfile(updated);
    }
  };

  const handleApplyDemoScenario = (scenario: AirQualityData) => {
    setAtmospherePreset('live');
    setLiveAqiError(null);
    setAiRoutinePlan(null);
    setAirQuality(scenario);
  };

  const handleToggleAction = (id: string) => {
    setCompletedActionIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      saveStringArray('COMPLETED_ACTIONS', next);
      return next;
    });
  };

  const handleToggleMission = (id: string) => {
    setCompletedMissionIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      saveStringArray('COMPLETED_MISSIONS', next);
      return next;
    });
  };

  const handleAddExposureLog = (entry: ExposureLogEntry) => {
    const base = hasStoredExposureLogs ? exposureLogs : effectiveExposureLogs;
    const next = [...base, entry];
    setExposureLogs(next);
    setHasStoredExposureLogs(true);
    saveExposureLogs(next);
  };

  const handleRemoveExposureLog = (id: string) => {
    const base = hasStoredExposureLogs ? exposureLogs : effectiveExposureLogs;
    const next = base.filter((item) => item.id !== id);
    setExposureLogs(next);
    setHasStoredExposureLogs(true);
    saveExposureLogs(next);
  };

  const handleClearSampleExposureLogs = () => {
    const base = hasStoredExposureLogs ? exposureLogs : effectiveExposureLogs;
    const next = base.filter((item) => !item.isSample);
    setExposureLogs(next);
    setHasStoredExposureLogs(true);
    saveExposureLogs(next);
  };

  const handleLoadSampleExposureLogs = () => {
    const hourlySrc =
      airQuality.hourly && airQuality.hourly.length > 0
        ? airQuality.hourly
        : airQuality.hourlyAqiHistory ?? [];
    const samples = buildStarterSampleLogs(
      new Date(),
      hourlySrc,
      airQuality.dailyAqiHistory,
      airQuality.aqi,
      profile.travelMethod
    );
    const existingNonSample = (hasStoredExposureLogs ? exposureLogs : []).filter(
      (item) => !item.isSample
    );
    const next = [...samples, ...existingNonSample];
    setExposureLogs(next);
    setHasStoredExposureLogs(true);
    saveExposureLogs(next);
  };

  const handleToggleSustainable = (id: string) => {
    setAdoptedSustainableIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      saveStringArray('SUSTAINABLE_COMMITMENTS', next);
      return next;
    });
  };

  const handleToggleJoinChallenge = (id: string) => {
    setChallengeProgress((prev) => {
      const curr = prev[id] ?? { joined: false, completedDays: 0 };
      const next: ChallengeProgressMap = {
        ...prev,
        [id]: {
          joined: !curr.joined,
          completedDays: curr.joined ? 0 : curr.completedDays,
        },
      };
      saveChallengeProgress(next);
      return next;
    });
  };

  const handleLogChallengeDay = (id: string, targetDays: number) => {
    setChallengeProgress((prev) => {
      const curr = prev[id] ?? { joined: true, completedDays: 0 };
      const nextDays = Math.min(targetDays, curr.completedDays + 1);
      const next: ChallengeProgressMap = {
        ...prev,
        [id]: {
          joined: true,
          completedDays: nextDays,
        },
      };
      saveChallengeProgress(next);
      return next;
    });
  };

  const handleAddCommunityTip = (tipInput: {
    author: string;
    neighborhood: string;
    category: string;
    tip: string;
    impact: string;
  }) => {
    if (authUser) {
      void publishSharedCommunityTip({
        authorId: authUser.uid,
        author: tipInput.author || authUser.displayName || 'Neighbor',
        neighborhood: tipInput.neighborhood,
        category: tipInput.category,
        tip: tipInput.tip,
        impact: tipInput.impact,
      }).catch(() => {
        // Fallback locally if offline
        const fallbackTip: CommunityTip = {
          id: `user-tip-${Date.now()}`,
          author: tipInput.author,
          neighborhood: tipInput.neighborhood,
          category: tipInput.category,
          tip: tipInput.tip,
          impact: tipInput.impact,
          createdAt: 'Saved locally today',
          isReference: false,
        };
        setUserTips((prev) => {
          const next = [fallbackTip, ...prev];
          saveUserCommunityTips(next);
          return next;
        });
      });
      return;
    }

    const newTip: CommunityTip = {
      id: `user-tip-${Date.now()}`,
      author: tipInput.author,
      neighborhood: tipInput.neighborhood,
      category: tipInput.category,
      tip: tipInput.tip,
      impact: tipInput.impact,
      createdAt: 'Saved locally today',
      isReference: false,
    };
    setUserTips((prev) => {
      const next = [newTip, ...prev];
      saveUserCommunityTips(next);
      return next;
    });
  };

  // v2 Handlers: Cloud Auth, Family Member Profiles, Watchlist, Alerts, Voice Turn
  const handleSignInGoogle = async () => {
    setAuthBusy(true);
    try {
      await signInWithGoogleWorkspace();
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    try {
      await signOutAccount();
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAddFamilyMember = (member: FamilyMemberProfile) => {
    setFamilyMembers((prev) => {
      const next = [...prev, member];
      saveFamilyMembers(next);
      return next;
    });
    if (authUser) {
      void saveFamilyMemberCloud(authUser.uid, member).catch(() => {});
    }
  };

  const handleRemoveFamilyMember = (id: string) => {
    setFamilyMembers((prev) => {
      const next = prev.filter((m) => m.id !== id);
      saveFamilyMembers(next);
      return next;
    });
    if (authUser) {
      void deleteFamilyMemberCloud(authUser.uid, id).catch(() => {});
    }
  };

  const handleAddWatchlistPlace = (place: WatchlistPlace) => {
    setWatchlist((prev) => {
      const next = [...prev, place];
      saveWatchlist(next);
      return next;
    });
  };

  const handleUpdateWatchlistPlace = (place: WatchlistPlace) => {
    setWatchlist((prev) => {
      const next = prev.map((p) => (p.id === place.id ? place : p));
      saveWatchlist(next);
      return next;
    });
  };

  const handleRemoveWatchlistPlace = (id: string) => {
    setWatchlist((prev) => {
      const next = prev.filter((p) => p.id !== id);
      saveWatchlist(next);
      return next;
    });
  };

  const handleUpdateAlertSettings = (next: AlertSettings) => {
    setAlertSettings(next);
    saveAlertSettings(next);
  };

  const handleAppendVoiceTurn = (transcript: string, answer: string) => {
    const now = formatShortTime();
    setMessages((prev) => [
      ...prev,
      {
        id: `u-voice-${Date.now()}`,
        role: 'user',
        content: `🎤 ${transcript}`,
        createdAt: now,
      },
      {
        id: `a-voice-${Date.now() + 1}`,
        role: 'assistant',
        content: answer,
        createdAt: now,
      },
    ]);
  };

  const handleSendAssistantQuestion = async (question: string) => {
    const trimmed = question.trim();
    if (!trimmed) return;
    setActiveTab('assistant');

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      createdAt: formatShortTime(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setAssistantLoading(true);

    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: trimmed,
          history: messages.slice(-6).map((m) => ({ role: m.role, content: m.content })),
          profile,
          airQuality,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        const errMsg: ChatMessage = {
          id: `e-${Date.now()}`,
          role: 'assistant',
          content:
            typeof data?.error === 'string'
              ? data.error
              : 'Could not reach the AI assistant right now. Please try again.',
          createdAt: formatShortTime(),
          isError: true,
        };
        setMessages((prev) => [...prev, errMsg]);
        return;
      }

      const aiMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: data.answer || 'Here is your personalized guidance.',
        actions: Array.isArray(data.actions) ? data.actions : [],
        evidenceNote: typeof data.evidenceNote === 'string' ? data.evidenceNote : undefined,
        createdAt: formatShortTime(),
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          content: 'Network error while contacting BreatheBetter AI. Please try again.',
          createdAt: formatShortTime(),
          isError: true,
        },
      ]);
    } finally {
      setAssistantLoading(false);
    }
  };

  const handleRegenerateRoutine = async (focusNote: string) => {
    setRoutineRegenerating(true);
    setRoutineError(null);
    try {
      const res = await fetch('/api/plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile,
          airQuality,
          focusNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRoutineError(
          typeof data?.error === 'string'
            ? data.error
            : 'Unable to regenerate the routine right now. Showing your baseline adaptive plan.'
        );
        return;
      }
      setAiRoutinePlan(data as DailyRoutinePlan);
    } catch {
      setRoutineError('Network issue while regenerating routine. Please try again.');
    } finally {
      setRoutineRegenerating(false);
    }
  };

  if (!hydrated) {
    return (
      <div className="min-h-screen bg-[#04121b] flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-4 animate-pulse" aria-busy="true">
          <div className="h-6 w-40 rounded-full bg-white/15 mx-auto" />
          <div className="h-32 rounded-3xl bg-white/10 border border-white/15" />
        </div>
      </div>
    );
  }

  if (showFullOnboarding) {
    return (
      <OnboardingFlow
        initialProfile={profile}
        theme={theme}
        onToggleTheme={() => applyTheme(theme === 'dark' ? 'light' : 'dark')}
        onComplete={handleCompleteOnboarding}
      />
    );
  }

  if (!wellnessProfile.completedFirstGreeting) {
    return (
      <InteractiveHealthGreeting
        initialProfile={profile}
        initialWellnessProfile={wellnessProfile}
        onComplete={handleCompleteHealthGreeting}
      />
    );
  }

  return (
    <>
      <AppShell
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        profile={profile}
        airQuality={airQuality}
        atmospherePreset={atmospherePreset}
        theme={theme}
        onToggleTheme={() => applyTheme(theme === 'dark' ? 'light' : 'dark')}
        onOpenLocationModal={() => setLocationModalOpen(true)}
        onOpenProfileModal={() => setProfileModalOpen(true)}
        isCloudSignedIn={Boolean(authUser)}
      >
        {activeTab === 'dashboard' && (
          <DashboardView
            profile={profile}
            airQuality={airQuality}
            atmospherePreset={atmospherePreset}
            onSelectAtmospherePreset={setAtmospherePreset}
            loadingAqi={loadingAqi}
            actions={actions}
            completedActionIds={completedActionIds}
            onToggleAction={handleToggleAction}
            completedMissionIds={completedMissionIds}
            onToggleMission={handleToggleMission}
            exposureLogs={effectiveExposureLogs}
            onAddExposureLog={handleAddExposureLog}
            onRemoveExposureLog={handleRemoveExposureLog}
            onClearSampleExposureLogs={handleClearSampleExposureLogs}
            onLoadSampleExposureLogs={handleLoadSampleExposureLogs}
            weeklyHealthScore={weeklyHealthSummary.weeklyHealthScore}
            pollutionImpactLevel={weeklyHealthSummary.pollutionImpact.level}
            wellnessUserName={wellnessProfile.userName}
            alertSettings={alertSettings}
            onUpdateAlertSettings={handleUpdateAlertSettings}
            familyMembers={familyMembers}
            onOpenCalendarSchedule={(draft) => setCalendarDraft(draft)}
            onOpenWeeklyReport={() => setWeeklyReportOpen(true)}
            onRefreshLive={() => void fetchLiveAqi(airQuality.city)}
            onOpenLocationModal={() => setLocationModalOpen(true)}
            onAskAssistant={(q) => void handleSendAssistantQuestion(q)}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === 'map' && (
          <div className="lg-workspace">
            <WatchlistMapView
              airQuality={airQuality}
              watchlist={effectiveWatchlist}
              onAddPlace={handleAddWatchlistPlace}
              onUpdatePlace={handleUpdateWatchlistPlace}
              onRemovePlace={handleRemoveWatchlistPlace}
              onSelectActiveCity={(city) => {
                const updated = { ...profile, city };
                setProfile(updated);
                saveProfile(updated);
                setAiRoutinePlan(null);
                void fetchLiveAqi(city);
                setActiveTab('dashboard');
              }}
            />
          </div>
        )}

        {activeTab === 'health' && (
          <HealthCompanionView
            profile={profile}
            wellnessProfile={wellnessProfile}
            airQuality={airQuality}
            checkIns={effectiveHealthCheckIns}
            messages={coachMessages}
            coachLoading={coachLoading}
            onSaveCheckIn={handleSaveHealthCheckIn}
            onClearSampleCheckIns={handleClearSampleHealthCheckIns}
            onLoadSampleCheckIns={handleLoadSampleHealthCheckIns}
            onSendCoachMessage={(msg) => void handleSendHealthCoachMessage(msg)}
            onReopenGreeting={handleReopenHealthGreeting}
          />
        )}

        {activeTab === 'assistant' && (
          <AssistantView
            profile={profile}
            airQuality={airQuality}
            messages={messages}
            isLoading={assistantLoading}
            onSendQuestion={(q) => void handleSendAssistantQuestion(q)}
            onAppendVoiceTurn={handleAppendVoiceTurn}
            onClearChat={() => setMessages([])}
          />
        )}

        {activeTab === 'routine' && (
          <RoutinePlannerView
            profile={profile}
            airQuality={airQuality}
            plan={activeRoutinePlan}
            isRegenerating={routineRegenerating}
            error={routineError}
            onRegenerate={(note) => void handleRegenerateRoutine(note)}
          />
        )}

        {activeTab === 'indoor' && (
          <IndoorAirView
            profile={profile}
            airQuality={airQuality}
            onAskAssistant={(q) => void handleSendAssistantQuestion(q)}
          />
        )}

        {activeTab === 'sustainable' && (
          <SustainableView
            profile={profile}
            airQuality={airQuality}
            adoptedIds={adoptedSustainableIds}
            onToggleAdopted={handleToggleSustainable}
          />
        )}

        {activeTab === 'community' && (
          <CommunityView
            city={airQuality.city || profile.city}
            challengeProgress={challengeProgress}
            tips={allCommunityTips}
            isCloudSignedIn={Boolean(authUser)}
            onToggleJoinChallenge={handleToggleJoinChallenge}
            onLogChallengeDay={handleLogChallengeDay}
            onAddTip={handleAddCommunityTip}
          />
        )}
      </AppShell>

      <LocationAqiModal
        open={locationModalOpen}
        currentCity={airQuality.city || profile.city}
        currentAqi={airQuality.aqi}
        loadingLive={loadingAqi}
        liveError={liveAqiError}
        onClose={() => setLocationModalOpen(false)}
        onFetchLiveCity={async (city) => {
          const updated = { ...profile, city };
          setProfile(updated);
          saveProfile(updated);
          setAiRoutinePlan(null);
          await fetchLiveAqi(city);
        }}
        onApplyManualAqi={handleApplyManualAqi}
        onApplyDemoScenario={handleApplyDemoScenario}
      />

      <ProfileModal
        open={profileModalOpen}
        profile={profile}
        currentAqi={airQuality.aqi}
        authUser={authUser}
        authBusy={authBusy}
        cloudSynced={cloudSynced}
        familyMembers={familyMembers}
        onSignInGoogle={handleSignInGoogle}
        onSignOut={handleSignOut}
        onAddFamilyMember={handleAddFamilyMember}
        onRemoveFamilyMember={handleRemoveFamilyMember}
        onClose={() => setProfileModalOpen(false)}
        onSave={handleSaveProfile}
        onRestartOnboarding={handleRestartOnboarding}
      />

      <CalendarScheduleModal
        key={calendarDraft?.id ?? 'cal-closed'}
        open={Boolean(calendarDraft)}
        draft={calendarDraft}
        onClose={() => setCalendarDraft(null)}
      />

      <WeeklyReportModal
        open={weeklyReportOpen}
        onClose={() => setWeeklyReportOpen(false)}
        profile={profile}
        airQuality={airQuality}
        exposureLogs={effectiveExposureLogs}
        healthCheckIns={effectiveHealthCheckIns}
        familyMembers={familyMembers}
      />
    </>
  );
}
