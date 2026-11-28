'use client';

import React, { useState } from 'react';
import { Check, Cloud, Plus, Send, Users } from 'lucide-react';
import type { CommunityTip } from '@/lib/types';
import { WEEKLY_COMMUNITY_CHALLENGES } from '@/lib/aqi-engine';
import type { ChallengeProgressMap } from '@/lib/storage';

interface CommunityViewProps {
  city: string;
  challengeProgress: ChallengeProgressMap;
  tips: CommunityTip[];
  isCloudSignedIn?: boolean;
  onToggleJoinChallenge: (id: string) => void;
  onLogChallengeDay: (id: string, targetDays: number) => void;
  onAddTip: (tip: {
    author: string;
    neighborhood: string;
    category: string;
    tip: string;
    impact: string;
  }) => void;
}

export default function CommunityView({
  city,
  challengeProgress,
  tips,
  isCloudSignedIn = false,
  onToggleJoinChallenge,
  onLogChallengeDay,
  onAddTip,
}: CommunityViewProps) {
  const [author, setAuthor] = useState('');
  const [neighborhood, setNeighborhood] = useState(city);
  const [category, setCategory] = useState('Commute');
  const [tipText, setTipText] = useState('');
  const [impactText, setImpactText] = useState('');
  const [formError, setFormError] = useState('');

  const joinedCount = WEEKLY_COMMUNITY_CHALLENGES.filter(
    (c) => challengeProgress[c.id]?.joined
  ).length;
  const totalCheckIns = WEEKLY_COMMUNITY_CHALLENGES.reduce(
    (sum, c) => sum + (challengeProgress[c.id]?.completedDays ?? 0),
    0
  );

  const handleSubmitTip = (e: React.FormEvent) => {
    e.preventDefault();
    if (tipText.trim().length < 10) {
      setFormError('Please describe a practical clean-air idea (at least 10 characters).');
      return;
    }
    if (impactText.trim().length < 8) {
      setFormError('Please briefly explain how this action helps reduce pollution or exposure.');
      return;
    }
    setFormError('');
    onAddTip({
      author: author.trim() || 'Local Resident',
      neighborhood: neighborhood.trim() || city,
      category,
      tip: tipText.trim(),
      impact: impactText.trim(),
    });
    setTipText('');
    setImpactText('');
  };

  return (
    <div className="lg-workspace space-y-6 pb-6">
      <section className="lg-panel-light p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-5">
        <div className="space-y-2 max-w-2xl">
          <div className="flex items-center gap-2 text-xs text-white/80">
            <Users className="w-4 h-4 text-sky-200" aria-hidden="true" />
            <span>Community Clean-Air Hub · {city}</span>
          </div>
          <h1 className="font-tight text-2xl sm:text-3xl font-medium text-white">
            Weekly Clean-Air Challenges & Local Ideas
          </h1>
          <p className="text-sm text-white/85 leading-relaxed">
            Small repeatable habits—like avoiding idling near schools and sharing commutes—protect
            everyone when neighbors join in. Counts below reflect your own recorded household
            progress on this device (zero fabricated global stats).
          </p>
        </div>

        <div className="shrink-0 grid grid-cols-2 gap-3">
          <div className="p-4 rounded-2xl bg-white/12 border border-white/20">
            <p className="text-xs text-white/75">Joined</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-white">
              {joinedCount}/{WEEKLY_COMMUNITY_CHALLENGES.length}
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-white/12 border border-white/20">
            <p className="text-xs text-white/75">Check-ins</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-white">{totalCheckIns}</p>
          </div>
        </div>
      </section>

      <section aria-label="Weekly clean-air challenges" className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {WEEKLY_COMMUNITY_CHALLENGES.map((challenge) => {
          const state = challengeProgress[challenge.id] ?? { joined: false, completedDays: 0 };
          const pct = Math.min(
            100,
            Math.round((state.completedDays / challenge.weeklyTargetDays) * 100)
          );
          const completedGoal = state.completedDays >= challenge.weeklyTargetDays;

          return (
            <article key={challenge.id} className="lg-panel p-6 flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs text-white/70">
                  <span>{challenge.category}</span>
                  <span className="tabular-nums">Goal: {challenge.weeklyTargetDays} days/week</span>
                </div>
                <h2 className="text-base font-semibold text-white">{challenge.title}</h2>
                <p className="text-sm text-white/85 leading-relaxed">{challenge.description}</p>
                <p className="text-xs text-sky-200 leading-relaxed">
                  <strong>Direct impact:</strong> {challenge.impact}
                </p>
              </div>

              <div className="pt-4 border-t border-white/15 space-y-3">
                {state.joined && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs tabular-nums text-white/85">
                      <span>
                        Progress: {state.completedDays}/{challenge.weeklyTargetDays} days
                      </span>
                      <span>{pct}%</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
                      <div
                        className="h-full bg-white rounded-full transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onToggleJoinChallenge(challenge.id)}
                    className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                      state.joined
                        ? 'bg-white/15 hover:bg-white/25 text-white border border-white/20'
                        : 'bg-white text-[#04121b] hover:bg-white/90'
                    }`}
                  >
                    {state.joined ? 'Leave Challenge' : 'Join Challenge'}
                  </button>

                  {state.joined && (
                    <button
                      type="button"
                      onClick={() =>
                        onLogChallengeDay(challenge.id, challenge.weeklyTargetDays)
                      }
                      disabled={completedGoal}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold text-[#04121b] bg-sky-200 hover:bg-sky-100 disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      {completedGoal ? (
                        <>
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Goal Reached</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Log Today’s Action</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 lg-panel overflow-hidden">
          <div className="px-6 py-4 border-b border-white/15">
            <h2 className="text-base font-semibold text-white">
              Local Pollution Awareness & Practical Ideas
            </h2>
          </div>
          <div className="divide-y divide-white/15">
            {tips.map((item) => (
              <article key={item.id} className="p-5 sm:px-6 space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-white/70">
                  <span className="font-semibold text-white">{item.author}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.neighborhood}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.isReference ? 'Reference tip' : item.createdAt}</span>
                  {item.isCloudSynced && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300/35 bg-emerald-500/18 px-2 py-0.5 text-[10px] font-medium text-emerald-100">
                      <Cloud className="w-3 h-3" aria-hidden="true" />
                      <span>Cloud Shared</span>
                    </span>
                  )}
                </div>
                <p className="text-sm text-white/95 leading-relaxed">{item.tip}</p>
                <p className="text-xs text-sky-200 leading-relaxed">
                  <strong>Direct impact:</strong> {item.impact}
                </p>
              </article>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmitTip} className="lg:col-span-5 lg-panel p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-white">Share a Practical Clean-Air Idea</h2>
            <p className="text-xs text-white/75 mt-0.5">
              {isCloudSignedIn
                ? 'Signed in — your tip publishes live to the shared Firestore community board.'
                : 'Saves locally on this device. Sign in via Household Preferences to publish to the shared cloud board.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="tip-author" className="block text-xs text-white/80 mb-1">
                Your name (optional)
              </label>
              <input
                id="tip-author"
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="e.g., Priya M."
                className="w-full px-3.5 py-2 rounded-xl border border-white/25 bg-white/10 text-sm text-white placeholder:text-white/50 focus:outline-none focus:border-white"
              />
            </div>
            <div>
              <label htmlFor="tip-category" className="block text-xs text-white/80 mb-1">
                Category
              </label>
              <select
                id="tip-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-white/25 bg-[#0b202d] text-sm text-white focus:outline-none focus:border-white"
              >
                <option value="Commute">Commute</option>
                <option value="Indoor Air">Indoor Air</option>
                <option value="School & Kids">School & Kids</option>
                <option value="Zero Burning">Zero Burning</option>
                <option value="Energy">Energy</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="tip-neighborhood" className="block text-xs text-white/80 mb-1">
              City or neighborhood
            </label>
            <input
              id="tip-neighborhood"
              type="text"
              value={neighborhood}
              onChange={(e) => setNeighborhood(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-white/25 bg-white/10 text-sm text-white focus:outline-none focus:border-white"
            />
          </div>

          <div>
            <label htmlFor="tip-body" className="block text-xs text-white/80 mb-1">
              Practical pollution-reduction idea
            </label>
            <textarea
              id="tip-body"
              rows={3}
              value={tipText}
              onChange={(e) => setTipText(e.target.value)}
              placeholder="e.g., Organize a neighborhood transit buddy group for weekday mornings."
              className="w-full px-3.5 py-2 rounded-xl border border-white/25 bg-white/10 text-sm text-white placeholder:text-white/50 focus:outline-none focus:border-white"
            />
          </div>

          <div>
            <label htmlFor="tip-impact" className="block text-xs text-white/80 mb-1">
              How does it help? (Direct impact)
            </label>
            <input
              id="tip-impact"
              type="text"
              value={impactText}
              onChange={(e) => setImpactText(e.target.value)}
              placeholder="e.g., Takes multiple solo cars off congested morning streets."
              className="w-full px-3.5 py-2 rounded-xl border border-white/25 bg-white/10 text-sm text-white placeholder:text-white/50 focus:outline-none focus:border-white"
            />
          </div>

          {formError && (
            <p role="alert" className="text-xs text-rose-200">
              {formError}
            </p>
          )}

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold text-[#04121b] bg-white hover:bg-white/90 transition-colors cursor-pointer"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            <span>Share Practical Idea</span>
          </button>
        </form>
      </section>
    </div>
  );
}
