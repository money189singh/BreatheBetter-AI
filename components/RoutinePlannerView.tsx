'use client';

import React, { useState } from 'react';
import { AlertCircle, Moon, RefreshCw, Sun, Sunrise } from 'lucide-react';
import type { AirQualityData, DailyRoutinePlan, RoutineStep, UserProfile } from '@/lib/types';
import { classifyAqi } from '@/lib/aqi-engine';

interface RoutinePlannerViewProps {
  profile: UserProfile;
  airQuality: AirQualityData;
  plan: DailyRoutinePlan;
  isRegenerating: boolean;
  error: string | null;
  onRegenerate: (focusNote: string) => void;
}

const FOCUS_PRESETS = [
  'Balanced family day',
  'School pickup & kids indoors',
  'Low-exposure office commute',
  'Severe smog home protection',
];

function RoutineSection({
  title,
  icon: Icon,
  steps,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  steps: RoutineStep[];
}) {
  return (
    <section className="lg-panel overflow-hidden">
      <div className="px-6 py-4 border-b border-white/15 flex items-center gap-2.5">
        <Icon className="w-4 h-4 text-sky-200" aria-hidden="true" />
        <h2 className="text-base font-semibold text-white">{title}</h2>
      </div>
      <div className="divide-y divide-white/15">
        {steps.map((step) => (
          <div key={step.id} className="p-5 sm:px-6 space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-white/70">
              <span className="tabular-nums font-medium text-white/90">{step.timeWindow}</span>
              <span aria-hidden="true">·</span>
              <span>
                {step.evidenceType === 'evidence_based' ? 'Evidence-based' : 'General guidance'}
              </span>
            </div>
            <h3 className="text-sm sm:text-base font-semibold text-white">{step.title}</h3>
            <p className="text-sm text-white/85 leading-relaxed">{step.detail}</p>
            <p className="text-xs text-sky-200 leading-relaxed pt-1">
              <strong>Direct impact:</strong> {step.impact}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function RoutinePlannerView({
  profile,
  airQuality,
  plan,
  isRegenerating,
  error,
  onRegenerate,
}: RoutinePlannerViewProps) {
  const [focusNote, setFocusNote] = useState('');
  const aqiMeta = classifyAqi(airQuality.aqi);

  return (
    <div className="lg-workspace space-y-5 pb-6">
      <div className="lg-panel p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-white/75">
              <span>{airQuality.city}</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-white">
                {airQuality.aqi !== null
                  ? `AQI ${airQuality.aqi} (${aqiMeta.shortLabel})`
                  : 'AQI Unavailable'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {plan.source === 'ai' ? 'AI-personalized schedule' : 'Baseline adaptive schedule'}
              </span>
            </div>
            <h1 className="font-tight text-2xl sm:text-3xl font-medium text-white">
              Personalized Daily Routine Planner
            </h1>
            <p className="text-sm text-white/85 max-w-2xl leading-relaxed">{plan.summary}</p>
          </div>

          <button
            type="button"
            onClick={() => onRegenerate(focusNote)}
            disabled={isRegenerating}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold text-[#04121b] bg-white hover:bg-white/90 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 self-start cursor-pointer"
          >
            <RefreshCw
              className={`w-4 h-4 ${isRegenerating ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{isRegenerating ? 'Regenerating...' : 'Regenerate Plan'}</span>
          </button>
        </div>

        <div className="pt-4 border-t border-white/15 space-y-3">
          <label htmlFor="routine-focus-note" className="sr-only">
            Optional focus for today’s plan
          </label>
          <input
            id="routine-focus-note"
            type="text"
            value={focusNote}
            onChange={(e) => setFocusNote(e.target.value)}
            placeholder={`Optional focus for today (e.g., "School pickup at 3pm" or "Elderly parents visiting")`}
            className="w-full px-4 py-2.5 rounded-full border border-white/25 bg-white/10 text-sm text-white placeholder:text-white/60 focus:outline-none focus:border-white"
          />
          <div className="flex flex-wrap gap-2">
            {FOCUS_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                disabled={isRegenerating}
                onClick={() => {
                  setFocusNote(preset);
                  onRegenerate(preset);
                }}
                className="px-3.5 py-1.5 rounded-full text-xs font-medium text-white/90 bg-white/12 hover:bg-white/22 border border-white/15 transition-colors cursor-pointer"
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-rose-950/50 border border-rose-300/35 text-xs text-rose-100"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {isRegenerating ? (
        <div className="space-y-4 animate-pulse" aria-busy="true">
          {[1, 2, 3].map((k) => (
            <div key={k} className="lg-panel p-6 space-y-3">
              <div className="h-4 w-32 rounded bg-white/20" />
              <div className="h-4 w-3/4 rounded bg-white/20" />
              <div className="h-3.5 w-full rounded bg-white/20" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <RoutineSection title="Morning" icon={Sunrise} steps={plan.morning} />
          <RoutineSection title="Afternoon" icon={Sun} steps={plan.afternoon} />
          <RoutineSection title="Evening" icon={Moon} steps={plan.evening} />
        </div>
      )}

      <p className="text-xs text-white/70">
        Tailored for a {profile.householdType || 'standard'} household (
        {profile.dailyRoutine || 'daily'} routine, traveling by{' '}
        {(profile.travelMethod || 'mixed transit').replace('_', ' ')}).
      </p>
    </div>
  );
}
