'use client';

import React, { useState } from 'react';
import { AlertCircle, Check, Leaf } from 'lucide-react';
import type { AirQualityData, SustainableOption, UserProfile } from '@/lib/types';
import { buildSustainableAlternatives, classifyAqi } from '@/lib/aqi-engine';

interface SustainableViewProps {
  profile: UserProfile;
  airQuality: AirQualityData;
  adoptedIds: string[];
  onToggleAdopted: (id: string) => void;
}

type CategoryFilter = 'all' | SustainableOption['category'];

const CATEGORY_LABELS: Record<CategoryFilter, string> = {
  all: 'All Alternatives',
  commute: 'Commute',
  errands: 'Errands',
  cooking: 'Cleaner Cooking',
  home_energy: 'Home Energy',
};

export default function SustainableView({
  profile,
  airQuality,
  adoptedIds,
  onToggleAdopted,
}: SustainableViewProps) {
  const [category, setCategory] = useState<CategoryFilter>('all');
  const options = buildSustainableAlternatives(airQuality.aqi, profile);
  const aqiMeta = classifyAqi(airQuality.aqi);

  const visibleOptions =
    category === 'all' ? options : options.filter((o) => o.category === category);

  return (
    <div className="lg-workspace space-y-5 pb-6">
      <section className="lg-panel-light p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-5">
        <div className="space-y-2 max-w-2xl">
          <div className="flex items-center gap-2 text-xs text-white/80">
            <Leaf className="w-4 h-4 text-emerald-200" aria-hidden="true" />
            <span>
              Tailored for {airQuality.city} · Current travel:{' '}
              {(profile.travelMethod || 'Mixed').replace('_', ' ')} ·{' '}
              {airQuality.aqi !== null
                ? `AQI ${airQuality.aqi} (${aqiMeta.shortLabel})`
                : 'AQI unavailable'}
            </span>
          </div>
          <h1 className="font-tight text-2xl sm:text-3xl font-medium text-white">
            Practical Sustainable Alternatives
          </h1>
          <p className="text-sm text-white/85 leading-relaxed">
            Realistic everyday swaps that reduce neighborhood pollution without disrupting family
            schedules. Walking and cycling automatically pause when outdoor AQI is unhealthy.
          </p>
        </div>

        <div className="shrink-0 p-4 rounded-2xl bg-white/12 border border-white/20 min-w-[170px]">
          <p className="text-xs text-white/75">Household swaps</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-white">
            {adoptedIds.length} / {options.length}
          </p>
          <p className="text-xs text-white/75 mt-0.5">Active commitments</p>
        </div>
      </section>

      <div
        className="inline-flex flex-wrap items-center gap-1 p-1 rounded-full bg-white/12 border border-white/18 backdrop-blur-md"
        role="group"
        aria-label="Filter sustainable alternatives by category"
      >
        {(Object.keys(CATEGORY_LABELS) as CategoryFilter[]).map((key) => {
          const active = category === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setCategory(key)}
              aria-pressed={active}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                active ? 'bg-white text-[#04121b]' : 'text-white/85 hover:text-white'
              }`}
            >
              {CATEGORY_LABELS[key]}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {visibleOptions.map((opt) => {
          const adopted = adoptedIds.includes(opt.id);
          return (
            <article
              key={opt.id}
              className={`rounded-[22px] border p-6 flex flex-col justify-between gap-4 backdrop-blur-xl transition-colors ${
                adopted
                  ? 'bg-white/24 border-white/45 text-white'
                  : 'lg-panel'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-white/75">
                    {CATEGORY_LABELS[opt.category]}
                    {!opt.recommendedNow ? ' · Hold until AQI improves' : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleAdopted(opt.id)}
                    aria-pressed={adopted}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                      adopted
                        ? 'bg-white text-[#04121b]'
                        : 'bg-white/15 hover:bg-white/25 text-white border border-white/20'
                    }`}
                  >
                    {adopted && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                    <span>{adopted ? 'Committed' : 'Adopt Swap'}</span>
                  </button>
                </div>

                <h2 className="text-base font-semibold text-white leading-snug">{opt.title}</h2>
                <p className="text-sm text-white/85 leading-relaxed">{opt.swapDescription}</p>

                {opt.aqiSafetyNote && (
                  <p className="flex items-start gap-2 text-xs font-medium text-amber-200">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{opt.aqiSafetyNote}</span>
                  </p>
                )}
              </div>

              <div className="pt-4 border-t border-white/15 space-y-1.5 text-xs">
                <p className="text-sky-200 leading-relaxed">
                  <strong>Direct impact:</strong> {opt.impact}
                </p>
                <p className="text-white/70 leading-relaxed">Note: {opt.assumptionNote}</p>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
