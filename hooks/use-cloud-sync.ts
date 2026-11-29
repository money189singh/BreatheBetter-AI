'use client';

import { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import type {
  AirQualityData,
  AlertSettings,
  CommunityTip,
  FamilyMemberProfile,
  UserProfile,
} from '@/lib/types';
import {
  deleteFamilyMemberCloud,
  saveFamilyMemberCloud,
  signInWithGoogleWorkspace,
  signOutAccount,
  subscribeAuth,
  subscribeFamilyMembers,
  subscribeSharedCommunityTips,
  syncUserAccountToCloud,
} from '@/lib/firebase';
import { saveFamilyMembers } from '@/lib/storage';

interface UseCloudSyncParams {
  profile: UserProfile;
  alertSettings: AlertSettings;
  watchlistCities: string[];
  userName: string;
  airQuality: AirQualityData;
  onSyncFamilyMembers: (members: FamilyMemberProfile[]) => void;
}

export function useCloudSync({
  profile,
  alertSettings,
  watchlistCities,
  userName,
  airQuality,
  onSyncFamilyMembers,
}: UseCloudSyncParams) {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [cloudSynced, setCloudSynced] = useState(false);
  const [cloudTips, setCloudTips] = useState<CommunityTip[]>([]);

  const syncContextRef = useRef({
    profile,
    alertSettings,
    watchlistCities,
    userName,
    onSyncFamilyMembers,
  });

  useEffect(() => {
    syncContextRef.current = {
      profile,
      alertSettings,
      watchlistCities,
      userName,
      onSyncFamilyMembers,
    };
  }, [profile, alertSettings, watchlistCities, userName, onSyncFamilyMembers]);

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
          syncContextRef.current.onSyncFamilyMembers(cloudMembers);
          saveFamilyMembers(cloudMembers);
        }
      },
      () => {
        // Fallback smoothly to local storage if rules or network block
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

    const latest = syncContextRef.current;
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
    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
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

  const persistFamilyMemberCloud = (member: FamilyMemberProfile) => {
    if (authUser) {
      void saveFamilyMemberCloud(authUser.uid, member).catch(() => {});
    }
  };

  const removeFamilyMemberCloud = (id: string) => {
    if (authUser) {
      void deleteFamilyMemberCloud(authUser.uid, id).catch(() => {});
    }
  };

  return {
    authUser,
    authBusy,
    cloudSynced,
    cloudTips,
    handleSignInGoogle,
    handleSignOut,
    persistFamilyMemberCloud,
    removeFamilyMemberCloud,
  };
}
