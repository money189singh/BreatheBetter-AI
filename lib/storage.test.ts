import test from 'node:test';
import assert from 'node:assert/strict';
import {
  loadProfile,
  saveProfile,
  loadTheme,
  saveTheme,
  loadStringArray,
  saveStringArray,
  loadExposureLogs,
  saveExposureLogs,
  loadHealthCheckIns,
  saveHealthCheckIns,
  loadWatchlist,
  saveWatchlist,
  loadFamilyMembers,
  saveFamilyMembers,
  loadAlertSettings,
  saveAlertSettings,
} from './storage';
import type {
  ExposureLogEntry,
  FamilyMemberProfile,
  HealthCheckInEntry,
  UserProfile,
  WatchlistPlace,
} from './types';

function withMockBrowserStorage(
  fn: (store: Map<string, string>, mockStorage: Storage) => void,
  options?: { throwOnSet?: boolean }
) {
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? (store.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      if (options?.throwOnSet) {
        throw new Error('QuotaExceededError');
      }
      store.set(key, String(value));
    },
  };

  const prevWindow = (globalThis as Record<string, unknown>).window;
  (globalThis as Record<string, unknown>).window = { localStorage: mockStorage };
  try {
    fn(store, mockStorage);
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      (globalThis as Record<string, unknown>).window = prevWindow;
    }
  }
}

test('storage helpers return safe SSR defaults when window is undefined', () => {
  assert.equal(loadProfile(), null);
  assert.equal(loadTheme(), null);
  assert.deepEqual(loadStringArray('COMPLETED_ACTIONS'), []);
  assert.equal(loadExposureLogs(), null);
  assert.equal(loadHealthCheckIns(), null);
  assert.equal(loadWatchlist(), null);
  assert.deepEqual(loadFamilyMembers(), []);
  assert.equal(loadAlertSettings(), null);
});

test('storage round-trips profile, theme, and string arrays and handles corrupt JSON gracefully', () => {
  withMockBrowserStorage((store) => {
    const profile: UserProfile = {
      city: 'Jakarta',
      householdType: 'family',
      householdMembers: ['adults', 'young_children'],
      dailyRoutine: 'office',
      travelMethod: 'public_transport',
      outdoorActivity: 'daily_walks',
      concerns: ['outdoor_pollution', 'children'],
      facilities: ['air_purifier'],
      monthlyBudget: '25_to_75',
      onboardingCompleted: true,
    };

    saveProfile(profile);
    const loaded = loadProfile();
    assert.deepEqual(loaded, profile);

    saveTheme('dark');
    assert.equal(loadTheme(), 'dark');
    store.set('breathebetter_theme_v1', 'invalid-theme');
    assert.equal(loadTheme(), null);

    saveStringArray('COMPLETED_ACTIONS', ['a1', 'a2']);
    assert.deepEqual(loadStringArray('COMPLETED_ACTIONS'), ['a1', 'a2']);

    store.set('breathebetter_profile_v1', '{not valid json');
    assert.equal(loadProfile(), null);
  });
});

test('storage validates exposure logs, health check-ins, watchlist caps, family caps, and alert clamping', () => {
  withMockBrowserStorage((store) => {
    const validLog: ExposureLogEntry = {
      id: 'exp-1',
      date: '2026-11-29',
      routeName: 'Morning commute',
      mode: 'walking',
      startHour: 8,
      durationMinutes: 25,
      masked: true,
      matchedAqi: 165,
    };
    saveExposureLogs([validLog]);
    // Inject corrupt record alongside valid record
    store.set(
      'breathebetter_exposure_logs_v1',
      JSON.stringify([
        validLog,
        { id: 'bad-1', date: 'bad-date', mode: 'walking', startHour: 8, durationMinutes: 20, masked: false, matchedAqi: 100 },
        { id: 'bad-2', date: '2026-11-29', routeName: 'x', mode: 'rocketship', startHour: 8, durationMinutes: 20, masked: false, matchedAqi: 100 },
      ])
    );
    const logs = loadExposureLogs();
    assert.equal(logs?.length, 1);
    assert.equal(logs?.[0].id, 'exp-1');

    const validCheckIn: HealthCheckInEntry = {
      id: 'hc-1',
      date: '2026-11-29',
      sleepHours: 7.5,
      sleepQuality: 4,
      feeling: 'calm',
      stressLevel: 2,
      symptoms: ['none'],
      dietHabit: 'balanced_fresh',
      hydrationCups: 8,
    };
    saveHealthCheckIns([validCheckIn]);
    const checkIns = loadHealthCheckIns();
    assert.equal(checkIns?.length, 1);

    // Watchlist capped at 10 items
    const manyPlaces: WatchlistPlace[] = Array.from({ length: 14 }, (_, i) => ({
      id: `p-${i}`,
      label: `Place ${i}`,
      city: `City ${i}`,
      role: 'custom',
    }));
    saveWatchlist(manyPlaces);
    assert.equal(loadWatchlist()?.length, 10);

    // Family members capped at 20 items
    const manyFamily: FamilyMemberProfile[] = Array.from({ length: 24 }, (_, i) => ({
      id: `f-${i}`,
      name: `Member ${i}`,
      ageGroup: 'adult',
      sensitivityLevel: 'standard',
      safeAqiLimit: 100,
    }));
    saveFamilyMembers(manyFamily);
    assert.equal(loadFamilyMembers().length, 20);

    // Alert settings clamped to safe ranges
    saveAlertSettings({
      aqiSpikeThreshold: 999,
      cleanWindowThreshold: 5,
      browserNotificationsEnabled: true,
    });
    const alerts = loadAlertSettings();
    assert.equal(alerts?.aqiSpikeThreshold, 400);
    assert.equal(alerts?.cleanWindowThreshold, 20);
    assert.equal(alerts?.browserNotificationsEnabled, true);
  });
});

test('storage setters fail silently when localStorage throws QuotaExceededError', () => {
  withMockBrowserStorage(
    () => {
      assert.doesNotThrow(() => saveTheme('dark'));
      assert.doesNotThrow(() => saveStringArray('COMPLETED_MISSIONS', ['m1']));
      assert.doesNotThrow(() =>
        saveAlertSettings({
          aqiSpikeThreshold: 150,
          cleanWindowThreshold: 75,
          browserNotificationsEnabled: false,
        })
      );
    },
    { throwOnSet: true }
  );
});
