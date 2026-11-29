'use client';

import React, { useState } from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  AirQualityBudget,
  ConcernType,
  DailyRoutineType,
  FamilyMemberProfile,
  HouseholdType,
  IndoorFacility,
  OutdoorActivityFrequency,
  TravelMethod,
  UserProfile,
} from '@/lib/types';
import { useEscapeKey } from '@/hooks/use-escape-key';
import FamilyCloudPanel from './FamilyCloudPanel';

interface ProfileModalProps {
  open: boolean;
  profile: UserProfile;
  currentAqi: number | null;
  authUser: User | null;
  authBusy: boolean;
  cloudSynced: boolean;
  familyMembers: FamilyMemberProfile[];
  onSignInGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onAddFamilyMember: (member: FamilyMemberProfile) => void;
  onRemoveFamilyMember: (id: string) => void;
  onClose: () => void;
  onSave: (profile: UserProfile) => void;
  onRestartOnboarding: () => void;
}

const HOUSEHOLD_LABELS: Array<{ value: HouseholdType; label: string }> = [
  { value: 'family', label: 'Family' },
  { value: 'individual', label: 'Individual' },
  { value: 'students', label: 'Students' },
  { value: 'elderly', label: 'Elderly household' },
];

const ROUTINE_LABELS: Array<{ value: DailyRoutineType; label: string }> = [
  { value: 'office', label: 'Office' },
  { value: 'school', label: 'School' },
  { value: 'wfh', label: 'Work from home' },
  { value: 'outdoor', label: 'Outdoor work' },
];

const TRAVEL_LABELS: Array<{ value: TravelMethod; label: string }> = [
  { value: 'public_transport', label: 'Public transport' },
  { value: 'car', label: 'Car' },
  { value: 'two_wheeler', label: 'Two-wheeler' },
  { value: 'walking', label: 'Walking' },
  { value: 'bicycle', label: 'Bicycle' },
];

const CONCERN_LABELS: Array<{ value: ConcernType; label: string }> = [
  { value: 'outdoor_pollution', label: 'Outdoor pollution' },
  { value: 'indoor_air', label: 'Indoor air' },
  { value: 'children', label: 'Children' },
  { value: 'elderly_members', label: 'Elderly family' },
  { value: 'allergies', label: 'Allergies' },
];

const FACILITY_LABELS: Array<{ value: IndoorFacility; label: string }> = [
  { value: 'air_purifier', label: 'Air purifier' },
  { value: 'exhaust_fan', label: 'Exhaust fan' },
  { value: 'ventilation', label: 'Ventilation' },
  { value: 'balcony', label: 'Balcony' },
  { value: 'plants', label: 'Plants' },
];

const OUTDOOR_LABELS: Array<{ value: OutdoorActivityFrequency; label: string }> = [
  { value: 'rarely', label: 'Mostly indoors' },
  { value: 'few_times_week', label: '2–3× / week' },
  { value: 'daily_walks', label: 'Daily walks' },
  { value: 'daily_exercise', label: 'Daily exercise' },
];

const BUDGET_LABELS: Array<{ value: AirQualityBudget; label: string }> = [
  { value: 'zero_low_cost', label: 'Free habits only' },
  { value: 'under_25', label: 'Under $25/mo' },
  { value: '25_to_75', label: '$25–$75/mo' },
  { value: 'over_75', label: '$75+/mo' },
];

export default function ProfileModal({
  open,
  profile,
  currentAqi,
  authUser,
  authBusy,
  cloudSynced,
  familyMembers,
  onSignInGoogle,
  onSignOut,
  onAddFamilyMember,
  onRemoveFamilyMember,
  onClose,
  onSave,
  onRestartOnboarding,
}: ProfileModalProps) {
  const [draft, setDraft] = useState<UserProfile>(profile);
  useEscapeKey(open, onClose);

  if (!open) return null;

  const toggleItem = <T extends string>(list: T[], val: T): T[] =>
    list.includes(val) ? list.filter((i) => i !== val) : [...list, val];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...draft,
      city: draft.city.trim() || profile.city || 'Central Jakarta',
      onboardingCompleted: true,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#04121b]/65 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="lg-panel w-full max-w-xl max-h-[88vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-white/15 flex items-center justify-between gap-4 sticky top-0 bg-[#0b202d]/90 backdrop-blur-md z-10">
          <h2 id="profile-modal-title" className="text-base font-semibold text-white">
            Household Preferences
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preferences modal"
            className="p-1.5 rounded-full text-white/75 hover:bg-white/15 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-6 pt-5">
          <FamilyCloudPanel
            authUser={authUser}
            authBusy={authBusy}
            cloudSynced={cloudSynced}
            currentAqi={currentAqi}
            familyMembers={familyMembers}
            onSignInGoogle={onSignInGoogle}
            onSignOut={onSignOut}
            onAddFamilyMember={onAddFamilyMember}
            onRemoveFamilyMember={onRemoveFamilyMember}
          />
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div>
            <label htmlFor="profile-city" className="block text-xs font-semibold text-white/85 mb-1.5">
              City
            </label>
            <input
              id="profile-city"
              type="text"
              value={draft.city}
              onChange={(e) => setDraft({ ...draft, city: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-white/25 bg-white/10 text-sm text-white"
            />
          </div>

          <div>
            <p className="text-xs font-semibold text-white/85 mb-2">Household type</p>
            <div className="grid grid-cols-2 gap-2">
              {HOUSEHOLD_LABELS.map((item) => {
                const active = draft.householdType === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setDraft({ ...draft, householdType: item.value })}
                    className={`px-3.5 py-2 rounded-xl text-xs font-medium border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-white text-[#04121b] border-white'
                        : 'bg-white/10 text-white border-white/20 hover:bg-white/15'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-white/85 mb-2">Daily routine</p>
            <div className="grid grid-cols-2 gap-2">
              {ROUTINE_LABELS.map((item) => {
                const active = draft.dailyRoutine === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setDraft({ ...draft, dailyRoutine: item.value })}
                    className={`px-3.5 py-2 rounded-xl text-xs font-medium border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-white text-[#04121b] border-white'
                        : 'bg-white/10 text-white border-white/20 hover:bg-white/15'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-white/85 mb-2">Main travel method</p>
            <div className="flex flex-wrap gap-2">
              {TRAVEL_LABELS.map((item) => {
                const active = draft.travelMethod === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setDraft({ ...draft, travelMethod: item.value })}
                    className={`px-3.5 py-2 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                      active
                        ? 'bg-white text-[#04121b] border-white'
                        : 'bg-white/10 text-white border-white/20 hover:bg-white/15'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-white/85 mb-2">Main concerns</p>
            <div className="flex flex-wrap gap-2">
              {CONCERN_LABELS.map((item) => {
                const active = draft.concerns.includes(item.value);
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() =>
                      setDraft({ ...draft, concerns: toggleItem(draft.concerns, item.value) })
                    }
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                      active
                        ? 'bg-white text-[#04121b] border-white'
                        : 'bg-white/10 text-white border-white/20 hover:bg-white/15'
                    }`}
                  >
                    {active && <Check className="w-3 h-3" aria-hidden="true" />}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-white/85 mb-2">Available indoor facilities</p>
            <div className="flex flex-wrap gap-2">
              {FACILITY_LABELS.map((item) => {
                const active = draft.facilities.includes(item.value);
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() =>
                      setDraft({ ...draft, facilities: toggleItem(draft.facilities, item.value) })
                    }
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                      active
                        ? 'bg-white text-[#04121b] border-white'
                        : 'bg-white/10 text-white border-white/20 hover:bg-white/15'
                    }`}
                  >
                    {active && <Check className="w-3 h-3" aria-hidden="true" />}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-white/85 mb-2">Outdoor activity frequency</p>
            <div className="grid grid-cols-2 gap-2">
              {OUTDOOR_LABELS.map((item) => {
                const active = draft.outdoorActivity === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setDraft({ ...draft, outdoorActivity: item.value })}
                    className={`px-3.5 py-2 rounded-xl text-xs font-medium border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-white text-[#04121b] border-white'
                        : 'bg-white/10 text-white border-white/20 hover:bg-white/15'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-white/85 mb-2">Monthly clean-air budget</p>
            <div className="grid grid-cols-2 gap-2">
              {BUDGET_LABELS.map((item) => {
                const active = draft.monthlyBudget === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setDraft({ ...draft, monthlyBudget: item.value })}
                    className={`px-3.5 py-2 rounded-xl text-xs font-medium border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-white text-[#04121b] border-white'
                        : 'bg-white/10 text-white border-white/20 hover:bg-white/15'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-white/15 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                onClose();
                onRestartOnboarding();
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-white/75 hover:text-white cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Re-run Onboarding</span>
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs text-white/80 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-full text-xs font-semibold text-[#04121b] bg-white hover:bg-white/90 cursor-pointer"
              >
                Save Preferences
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
