'use client';

import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '@/firebase-applet-config.json';
import type {
  AlertSettings,
  CommunityTip,
  FamilyMemberProfile,
  UserProfile,
} from './types';

export const WORKSPACE_SCOPES = ['https://www.googleapis.com/auth/calendar.events'] as const;

const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
const databaseId =
  (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId ||
  'ai-studio-breathebetterai-300cc738-96d9-49c0-8e73-1ad1f8bcdf73';

export const db = getFirestore(app, databaseId);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
WORKSPACE_SCOPES.forEach((scope) => googleProvider.addScope(scope));

// In-memory-only OAuth access token cache (never written to localStorage/sessionStorage)
let cachedCalendarAccessToken: string | null = null;
let connectionChecked = false;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: Array<{
      providerId?: string | null;
      email?: string | null;
    }>;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/**
 * Startup connectivity verification required by Firebase integration best practices.
 */
export async function testFirestoreConnection(): Promise<void> {
  if (connectionChecked) return;
  connectionChecked = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration (client is offline).');
    }
  }
}

export function getCalendarAccessToken(): string | null {
  return cachedCalendarAccessToken;
}

export function subscribeAuth(callback: (user: User | null) => void): Unsubscribe {
  void testFirestoreConnection();
  return onAuthStateChanged(auth, (user) => {
    if (!user) {
      cachedCalendarAccessToken = null;
    }
    callback(user);
  });
}

export async function signInWithGoogleWorkspace(): Promise<{
  user: User;
  calendarToken: string | null;
}> {
  const result = await signInWithPopup(auth, googleProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  cachedCalendarAccessToken = credential?.accessToken ?? null;
  return {
    user: result.user,
    calendarToken: cachedCalendarAccessToken,
  };
}

export async function signOutAccount(): Promise<void> {
  cachedCalendarAccessToken = null;
  await signOut(auth);
}

function sanitizeId(raw: string): string {
  const clean = raw.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 100);
  return clean || `id_${Date.now()}`;
}

export async function syncUserAccountToCloud(params: {
  userId: string;
  displayName: string;
  profile: UserProfile;
  alertSettings: AlertSettings;
  watchlistCities: string[];
}): Promise<void> {
  const path = `users/${params.userId}`;
  const ref = doc(db, 'users', params.userId);
  try {
    const existingSnap = await getDoc(ref);
    const boundedCities = params.watchlistCities
      .map((c) => c.trim().slice(0, 80))
      .filter(Boolean)
      .slice(0, 8);

    const payload: Record<string, unknown> = {
      ownerId: params.userId,
      displayName: params.displayName.trim().slice(0, 80),
      city: (params.profile.city || 'New Delhi').trim().slice(0, 80),
      alertAqiThreshold: Math.max(25, Math.min(400, Math.round(params.alertSettings.aqiSpikeThreshold))),
      cleanWindowThreshold: Math.max(20, Math.min(200, Math.round(params.alertSettings.cleanWindowThreshold))),
      watchlistCities: boundedCities,
      updatedAt: serverTimestamp(),
    };
    if (params.profile.householdType) payload.householdType = params.profile.householdType;
    if (params.profile.dailyRoutine) payload.dailyRoutine = params.profile.dailyRoutine;
    if (params.profile.travelMethod) payload.travelMethod = params.profile.travelMethod;
    if (params.profile.outdoorActivity) payload.outdoorActivity = params.profile.outdoorActivity;
    if (params.profile.monthlyBudget) payload.monthlyBudget = params.profile.monthlyBudget;

    if (!existingSnap.exists()) {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      const updatePayload = { ...payload };
      delete updatePayload.ownerId;
      await updateDoc(ref, updatePayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeFamilyMembers(
  userId: string,
  onData: (members: FamilyMemberProfile[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = `users/${userId}/familyMembers`;
  const q = query(
    collection(db, 'users', userId, 'familyMembers'),
    where('ownerId', '==', userId),
    limit(20)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: FamilyMemberProfile[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: typeof data.name === 'string' ? data.name : 'Family Member',
          ageGroup: data.ageGroup ?? 'adult',
          sensitivityLevel: data.sensitivityLevel ?? 'standard',
          safeAqiLimit: typeof data.safeAqiLimit === 'number' ? data.safeAqiLimit : 100,
          primaryLocation: typeof data.primaryLocation === 'string' ? data.primaryLocation : undefined,
          notes: typeof data.notes === 'string' ? data.notes : undefined,
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped);
      }
    }
  );
}

export async function saveFamilyMemberCloud(
  userId: string,
  member: FamilyMemberProfile
): Promise<void> {
  const memberId = sanitizeId(member.id);
  const path = `users/${userId}/familyMembers/${memberId}`;
  const ref = doc(db, 'users', userId, 'familyMembers', memberId);
  try {
    const existingSnap = await getDoc(ref);
    const payload: Record<string, unknown> = {
      ownerId: userId,
      name: member.name.trim().slice(0, 60) || 'Member',
      ageGroup: member.ageGroup,
      sensitivityLevel: member.sensitivityLevel,
      safeAqiLimit: Math.max(25, Math.min(300, Math.round(member.safeAqiLimit))),
      updatedAt: serverTimestamp(),
    };
    if (member.primaryLocation?.trim()) {
      payload.primaryLocation = member.primaryLocation.trim().slice(0, 80);
    }
    if (member.notes?.trim()) {
      payload.notes = member.notes.trim().slice(0, 240);
    }

    if (!existingSnap.exists()) {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      const updatePayload = { ...payload };
      delete updatePayload.ownerId;
      await updateDoc(ref, updatePayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteFamilyMemberCloud(userId: string, memberId: string): Promise<void> {
  const cleanId = sanitizeId(memberId);
  const path = `users/${userId}/familyMembers/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'familyMembers', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeSharedCommunityTips(
  onData: (tips: CommunityTip[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'communityTips';
  const q = query(
    collection(db, 'communityTips'),
    where('visibility', '==', 'public'),
    limit(25)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const itemsWithTime = snapshot.docs.map((d) => {
        const data = d.data();
        const ts =
          data.createdAt && typeof data.createdAt.toMillis === 'function'
            ? (data.createdAt.toMillis() as number)
            : 0;
        const tip: CommunityTip = {
          id: d.id,
          authorId: typeof data.authorId === 'string' ? data.authorId : undefined,
          author: typeof data.author === 'string' ? data.author : 'Neighbor',
          neighborhood: typeof data.neighborhood === 'string' ? data.neighborhood : 'Local Area',
          category: typeof data.category === 'string' ? data.category : 'Indoor Air',
          tip: typeof data.tip === 'string' ? data.tip : '',
          impact: typeof data.impact === 'string' ? data.impact : '',
          createdAt: ts > 0 ? new Date(ts).toLocaleDateString() : 'Shared in cloud',
          isReference: false,
          isCloudSynced: true,
        };
        return { tip, ts };
      });
      itemsWithTime.sort((a, b) => b.ts - a.ts);
      onData(itemsWithTime.map((x) => x.tip));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped);
      }
    }
  );
}

export async function publishSharedCommunityTip(params: {
  authorId: string;
  author: string;
  neighborhood: string;
  category: string;
  tip: string;
  impact: string;
}): Promise<void> {
  const tipId = sanitizeId(`tip_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const path = `communityTips/${tipId}`;
  try {
    await setDoc(doc(db, 'communityTips', tipId), {
      authorId: params.authorId,
      author: params.author.trim().slice(0, 60) || 'Neighbor',
      neighborhood: params.neighborhood.trim().slice(0, 80) || 'City Area',
      category: params.category.trim().slice(0, 40) || 'Indoor Air',
      tip: params.tip.trim().slice(0, 400),
      impact: params.impact.trim().slice(0, 200),
      visibility: 'public',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
