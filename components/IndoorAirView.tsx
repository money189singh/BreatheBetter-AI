'use client';

import React, { useState } from 'react';
import { AlertTriangle, ArrowRight, Home, ShieldCheck, Wind } from 'lucide-react';
import type { AirQualityData, UserProfile } from '@/lib/types';
import { buildIndoorGuidance, getVentilationDecision } from '@/lib/aqi-engine';
import PhotoInspectorPanel from './PhotoInspectorPanel';

interface IndoorAirViewProps {
  profile: UserProfile;
  airQuality: AirQualityData;
  onAskAssistant: (question: string) => void;
}

type IndoorFilter = 'all' | 'evidence_based' | 'general_guidance' | 'low_cost';

export default function IndoorAirView({
  profile,
  airQuality,
  onAskAssistant,
}: IndoorAirViewProps) {
  const [filter, setFilter] = useState<IndoorFilter>('all');

  const ventilation = getVentilationDecision(airQuality.aqi, profile.facilities);
  const allItems = buildIndoorGuidance(airQuality.aqi, profile);

  const filteredItems = allItems.filter((item) => {
    if (filter === 'evidence_based') return item.evidenceType === 'evidence_based';
    if (filter === 'general_guidance') return item.evidenceType === 'general_guidance';
    if (filter === 'low_cost') return item.lowCost;
    return true;
  });

  return (
    <div className="lg-workspace space-y-5 pb-6">
      {/* Live Ventilation Decision Hero */}
      <section aria-label="Current indoor ventilation advice" className="lg-panel-light p-6 sm:p-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-medium text-white/85">
            <Home className="w-4 h-4 text-sky-200" aria-hidden="true" />
            <span>
              Indoor Ventilation Decision · {airQuality.city}
              {airQuality.aqi !== null ? ` (AQI ${airQuality.aqi})` : ' (AQI unavailable)'}
            </span>
          </div>
          <button
            type="button"
            onClick={() =>
              onAskAssistant('Should I open my windows today and how should I clean my indoor air?')
            }
            className="inline-flex items-center gap-1 text-xs font-semibold text-white hover:underline cursor-pointer"
          >
            <span>Ask AI about your rooms</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <h1 className="font-tight text-2xl sm:text-3xl font-medium text-white">
          {ventilation.headline}
        </h1>
        <p className="text-sm text-white/90 leading-relaxed max-w-3xl">{ventilation.guidance}</p>

        <div className="pt-3.5 border-t border-white/20 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-white/85">
          <div>
            <p className="font-semibold text-white mb-0.5">Filtration & setup tip</p>
            <p className="leading-relaxed">{ventilation.purifierTip}</p>
          </div>
          <div>
            <p className="font-semibold text-sky-200 mb-0.5">Direct impact</p>
            <p className="leading-relaxed">{ventilation.impact}</p>
          </div>
        </div>
      </section>

      {/* Science Clarity Banner: Plants vs Real Filtration */}
      <section className="lg-panel p-5 flex items-start gap-3.5">
        <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-1">
          <p className="text-sm font-semibold text-white">
            Evidence-based note: Indoor plants do not replace air filtration
          </p>
          <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
            Controlled building studies show houseplants remove airborne particles far too slowly to
            protect against urban smog. During high AQI, rely on sealing drafts, eliminating indoor
            smoke, wet mopping, and mechanical HEPA or MERV-13 filtration.
          </p>
        </div>
      </section>

      {/* Multimodal AI Home, HEPA Filter & Sky Haze Photo Inspector */}
      <PhotoInspectorPanel city={airQuality.city} currentAqi={airQuality.aqi} />

      {/* Segmented Filter */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          className="inline-flex flex-wrap items-center gap-1 p-1 rounded-full bg-white/12 border border-white/18 backdrop-blur-md"
          role="group"
          aria-label="Filter indoor air recommendations"
        >
          {(
            [
              { id: 'all', label: 'All Guidance' },
              { id: 'evidence_based', label: 'Evidence-Based' },
              { id: 'general_guidance', label: 'General Suggestions' },
              { id: 'low_cost', label: 'Low-Cost / No Purifier' },
            ] as Array<{ id: IndoorFilter; label: string }>
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                aria-pressed={active}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  active ? 'bg-white text-[#04121b]' : 'text-white/85 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() =>
            onAskAssistant('What can I do to clean indoor air if I cannot afford an air purifier?')
          }
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-200 hover:underline cursor-pointer"
        >
          <Wind className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Ask for budget indoor tips</span>
        </button>
      </div>

      {/* Guidance Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredItems.map((item) => (
          <article key={item.id} className="lg-panel p-6 flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-white/70">
                <span className="font-medium text-white/90">{item.topic}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-emerald-200">
                  {item.evidenceType === 'evidence_based' && (
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  {item.evidenceType === 'evidence_based' ? 'Evidence-based' : 'General suggestion'}
                </span>
                {item.lowCost && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Low-cost</span>
                  </>
                )}
              </div>

              <h2 className="text-base font-semibold text-white leading-snug">{item.title}</h2>
              <p className="text-sm text-white/85 leading-relaxed">{item.detail}</p>

              {item.highlightNote && (
                <p className="text-xs font-medium text-amber-200 pt-1">{item.highlightNote}</p>
              )}
            </div>

            <div className="pt-3.5 border-t border-white/15 text-xs text-sky-200 leading-relaxed">
              <strong>Direct impact:</strong> {item.impact}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
