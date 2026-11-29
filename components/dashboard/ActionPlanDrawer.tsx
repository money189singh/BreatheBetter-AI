'use client';

import React from 'react';
import { Check } from 'lucide-react';
import type { ActionPlanItem, ActiveTab, ExposureEstimate } from '@/lib/types';
import { useEscapeKey } from '@/hooks/use-escape-key';

interface ActionPlanDrawerProps {
  open: boolean;
  actions: ActionPlanItem[];
  completedActionIds: string[];
  exposure: ExposureEstimate;
  onToggleAction: (id: string) => void;
  onNavigate: (tab: ActiveTab) => void;
  onClose: () => void;
}

export default function ActionPlanDrawer({
  open,
  actions,
  completedActionIds,
  exposure,
  onToggleAction,
  onNavigate,
  onClose,
}: ActionPlanDrawerProps) {
  useEscapeKey(open, onClose);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#04121b]/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="action-plan-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="lg-panel w-full max-w-2xl max-h-[85vh] overflow-y-auto p-6 space-y-5">
        <div className="flex items-start justify-between gap-4 border-b border-white/15 pb-4">
          <div>
            <h2 id="action-plan-dialog-title" className="text-lg font-semibold text-white">
              Today’s Personalized Action Plan
            </h2>
            <p className="text-xs text-white/75 mt-1">
              Check off actions to estimate personal PM2.5 inhalation reduction (capped
              conservatively at 65%).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-full text-xs font-medium bg-white/15 hover:bg-white/25 text-white cursor-pointer"
          >
            Close
          </button>
        </div>

        <div className="flex flex-wrap items-baseline justify-between gap-3 p-4 rounded-2xl bg-white/10 border border-white/15">
          <div>
            <p className="text-xs text-white/75">Estimated exposure reduction</p>
            <p className="text-3xl font-semibold tabular-nums text-white mt-0.5">
              ~{exposure.estimatedReductionPct}%
            </p>
          </div>
          <p className="text-xs text-white/80 max-w-sm leading-relaxed">{exposure.label}</p>
        </div>

        <div className="divide-y divide-white/15">
          {actions.map((item) => {
            const checked = completedActionIds.includes(item.id);
            return (
              <div key={item.id} className="py-4 flex items-start gap-3.5">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={checked}
                  aria-label={`Mark "${item.title}" as planned`}
                  onClick={() => onToggleAction(item.id)}
                  className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                    checked
                      ? 'bg-white border-white text-[#04121b]'
                      : 'border-white/40 bg-white/10 text-transparent'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <div className="space-y-1 text-sm">
                  <p className="font-semibold text-white">{item.title}</p>
                  <p className="text-xs text-white/80 leading-relaxed">{item.detail}</p>
                  <p className="text-xs text-sky-200 leading-relaxed">
                    <strong>Direct impact:</strong> {item.impact}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="pt-3 border-t border-white/15 space-y-2">
          <p className="text-xs font-semibold text-white/90">Assumptions &amp; transparency</p>
          <ul className="list-disc pl-4 space-y-1 text-xs text-white/75 leading-relaxed">
            {exposure.assumptions.slice(0, 3).map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
          <div className="pt-2 flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigate('indoor');
              }}
              className="px-4 py-2 rounded-full text-xs font-semibold bg-white/15 text-white hover:bg-white/25 cursor-pointer"
            >
              Indoor Air Guide
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigate('routine');
              }}
              className="px-4 py-2 rounded-full text-xs font-semibold bg-white text-[#04121b] hover:bg-white/90 cursor-pointer"
            >
              Open Full Daily Routine
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
