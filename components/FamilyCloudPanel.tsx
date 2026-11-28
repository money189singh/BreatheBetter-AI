'use client';

import { useState } from 'react';
import {
  Cloud,
  CloudOff,
  Loader2,
  LogOut,
  Plus,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  FamilyMemberAgeGroup,
  FamilyMemberProfile,
  FamilySensitivityLevel,
} from '@/lib/types';

interface FamilyCloudPanelProps {
  authUser: User | null;
  authBusy: boolean;
  cloudSynced: boolean;
  currentAqi: number | null;
  familyMembers: FamilyMemberProfile[];
  onSignInGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onAddFamilyMember: (member: FamilyMemberProfile) => void;
  onRemoveFamilyMember: (id: string) => void;
}

const AGE_GROUPS: Array<{ id: FamilyMemberAgeGroup; label: string; defaultLimit: number }> = [
  { id: 'infant', label: 'Infant (0–3)', defaultLimit: 75 },
  { id: 'child', label: 'Child (4–14)', defaultLimit: 90 },
  { id: 'adult', label: 'Adult', defaultLimit: 130 },
  { id: 'older_adult', label: 'Older Adult (65+)', defaultLimit: 85 },
];

const SENSITIVITIES: Array<{ id: FamilySensitivityLevel; label: string; modifier: number }> = [
  { id: 'standard', label: 'Standard', modifier: 0 },
  { id: 'sensitive', label: 'Asthma / Allergies', modifier: -25 },
  { id: 'high_risk', label: 'High Respiratory Risk', modifier: -40 },
];

export default function FamilyCloudPanel({
  authUser,
  authBusy,
  cloudSynced,
  currentAqi,
  familyMembers,
  onSignInGoogle,
  onSignOut,
  onAddFamilyMember,
  onRemoveFamilyMember,
}: FamilyCloudPanelProps) {
  const [name, setName] = useState('');
  const [ageGroup, setAgeGroup] = useState<FamilyMemberAgeGroup>('child');
  const [sensitivity, setSensitivity] = useState<FamilySensitivityLevel>('sensitive');
  const [safeLimit, setSafeLimit] = useState(85);
  const [primaryLocation, setPrimaryLocation] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  const recalculateSuggestedLimit = (
    nextAge: FamilyMemberAgeGroup,
    nextSens: FamilySensitivityLevel
  ) => {
    const base = AGE_GROUPS.find((a) => a.id === nextAge)?.defaultLimit ?? 100;
    const mod = SENSITIVITIES.find((s) => s.id === nextSens)?.modifier ?? 0;
    setSafeLimit(Math.max(40, Math.min(200, base + mod)));
  };

  const handleGoogleSignInClick = async () => {
    setAuthError(null);
    try {
      await onSignInGoogle();
    } catch {
      setAuthError('Sign-in popup was cancelled or blocked. You can still use local mode anytime.');
    }
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onAddFamilyMember({
      id: `fm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed.slice(0, 60),
      ageGroup,
      sensitivityLevel: sensitivity,
      safeAqiLimit: Math.max(25, Math.min(300, Math.round(safeLimit))),
      primaryLocation: primaryLocation.trim().slice(0, 80) || undefined,
    });
    setName('');
    setPrimaryLocation('');
  };

  return (
    <div className="space-y-4">
      {/* Cloud Sync & Google Account Card */}
      <div className="rounded-2xl border border-white/15 bg-white/8 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {authUser ? (
              <Cloud className="h-4 w-4 text-emerald-300" />
            ) : (
              <CloudOff className="h-4 w-4 text-white/60" />
            )}
            <div>
              <p className="text-sm font-semibold text-white">
                {authUser ? 'Cloud Sync Active' : 'Sync Across Devices & Google Calendar'}
              </p>
              <p className="text-xs text-white/70">
                {authUser
                  ? `Signed in as ${authUser.displayName || authUser.email} · ${
                      cloudSynced ? 'Firestore synced' : 'Syncing...'
                    }`
                  : 'Sign in with Google to back up family profiles, watchlist, and enable Calendar scheduling.'}
              </p>
            </div>
          </div>

          {authUser ? (
            <button
              type="button"
              onClick={() => void onSignOut()}
              disabled={authBusy}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-medium text-white hover:bg-white/20 disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign out</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleGoogleSignInClick}
              disabled={authBusy}
              className="inline-flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-900 shadow-sm transition hover:bg-slate-100 disabled:opacity-60"
            >
              {authBusy ? (
                <Loader2 className="h-4 w-4 animate-spin text-slate-700" />
              ) : (
                <UserCheck className="h-4 w-4 text-sky-600" />
              )}
              <span>Sign in with Google</span>
            </button>
          )}
        </div>
        {authError && <p className="mt-2 text-xs text-amber-200">{authError}</p>}
      </div>

      {/* Individual Family Member Profiles */}
      <div className="rounded-2xl border border-white/15 bg-white/8 p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-sky-200" />
            <h3 className="text-sm font-semibold text-white">
              Individual Family Member Profiles ({familyMembers.length})
            </h3>
          </div>
          <span className="text-[11px] text-white/65">Per-person safe AQI thresholds</span>
        </div>

        <form onSubmit={handleAddMember} className="mt-3 space-y-2.5">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Name (e.g. Aarav, Grandma)"
              className="rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs text-white placeholder:text-white/50 focus:border-sky-300 focus:outline-none"
            />
            <input
              type="text"
              value={primaryLocation}
              onChange={(e) => setPrimaryLocation(e.target.value)}
              placeholder="School / Office area (optional)"
              className="rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs text-white placeholder:text-white/50 focus:border-sky-300 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <select
              aria-label="Member age group"
              value={ageGroup}
              onChange={(e) => {
                const next = e.target.value as FamilyMemberAgeGroup;
                setAgeGroup(next);
                recalculateSuggestedLimit(next, sensitivity);
              }}
              className="rounded-xl border border-white/20 bg-slate-950/70 px-3 py-2 text-xs text-white focus:border-sky-300 focus:outline-none"
            >
              {AGE_GROUPS.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Member sensitivity level"
              value={sensitivity}
              onChange={(e) => {
                const next = e.target.value as FamilySensitivityLevel;
                setSensitivity(next);
                recalculateSuggestedLimit(ageGroup, next);
              }}
              className="rounded-xl border border-white/20 bg-slate-950/70 px-3 py-2 text-xs text-white focus:border-sky-300 focus:outline-none"
            >
              {SENSITIVITIES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs">
              <span className="text-white/70">Limit:</span>
              <input
                type="number"
                min={25}
                max={300}
                value={safeLimit}
                onChange={(e) => setSafeLimit(Number(e.target.value) || 100)}
                className="w-16 bg-transparent font-semibold text-white focus:outline-none"
              />
              <span className="text-[10px] text-white/60">AQI</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={!name.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-300/40 bg-sky-500/25 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-sky-500/35 disabled:opacity-45"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Family Member</span>
          </button>
        </form>

        {familyMembers.length > 0 && (
          <div className="mt-3 space-y-2">
            {familyMembers.map((member) => {
              const exceeded = currentAqi !== null && currentAqi > member.safeAqiLimit;
              return (
                <div
                  key={member.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-white/12 bg-white/6 px-3 py-2.5 text-xs"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-white">{member.name}</span>
                      <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] capitalize text-white/80">
                        {member.ageGroup.replace('_', ' ')}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium ${
                          exceeded
                            ? 'bg-amber-500/25 text-amber-100'
                            : 'bg-emerald-500/20 text-emerald-100'
                        }`}
                      >
                        <ShieldCheck className="h-3 w-3" />
                        {currentAqi === null
                          ? `Safe ≤ ${member.safeAqiLimit}`
                          : exceeded
                            ? `Over limit (${member.safeAqiLimit})`
                            : `Safe today (≤ ${member.safeAqiLimit})`}
                      </span>
                    </div>
                    {member.primaryLocation && (
                      <p className="mt-0.5 text-[11px] text-white/65">
                        Primary spot: {member.primaryLocation}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onRemoveFamilyMember(member.id)}
                    aria-label={`Remove ${member.name}`}
                    className="rounded-lg p-1.5 text-white/55 hover:bg-white/10 hover:text-rose-200"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
