'use client';

import React from 'react';
import { Activity, AlertTriangle, Award } from 'lucide-react';
import type { AirQualityData } from '@/lib/types';
import type { AqiHistoryAnalysis } from '@/lib/aqi-history';
import { getAqiAccentHex } from '@/lib/aqi-engine';
import { useEscapeKey } from '@/hooks/use-escape-key';

interface AqiHistoryDrawerProps {
  open: boolean;
  airQuality: AirQualityData;
  historyAnalysis: AqiHistoryAnalysis;
  onClose: () => void;
}

export default function AqiHistoryDrawer({
  open,
  airQuality,
  historyAnalysis,
  onClose,
}: AqiHistoryDrawerProps) {
  useEscapeKey(open, onClose);

  if (!open) return null;

  const hourlyList =
    airQuality.hourlyAqiHistory && airQuality.hourlyAqiHistory.length > 0
      ? airQuality.hourlyAqiHistory
      : airQuality.hourly;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#04121b]/65 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="aqi-history-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="lg-panel w-full max-w-3xl max-h-[88vh] overflow-y-auto p-6 space-y-6">
        <div className="flex items-start justify-between gap-4 border-b border-white/15 pb-4">
          <div>
            <h2 id="aqi-history-drawer-title" className="text-lg font-semibold text-white">
              AQI History &amp; Record Breaks — {airQuality.city}
            </h2>
            <p className="text-xs text-white/75 mt-1">
              Real 7-day daily history, today’s hourly progression, and automated pollution
              record-break detection.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-full text-xs font-medium bg-white/15 hover:bg-white/25 text-white cursor-pointer"
          >
            Close
          </button>
        </div>

        {/* Record Breaks & Threshold Alerts */}
        <div className="space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-white/80">
            Record Breaks &amp; Air Quality Alerts
          </p>
          <div className="grid grid-cols-1 gap-2.5">
            {historyAnalysis.records.map((rec) => {
              const accent =
                rec.severity === 'critical'
                  ? 'bg-rose-500/22 border-rose-300/40'
                  : rec.severity === 'warning'
                    ? 'bg-amber-500/20 border-amber-300/38'
                    : rec.severity === 'positive'
                      ? 'bg-emerald-500/20 border-emerald-300/38'
                      : 'bg-white/8 border-white/15';
              return (
                <div
                  key={rec.id}
                  className={`p-4 rounded-2xl border flex flex-wrap items-start justify-between gap-3 ${accent}`}
                >
                  <div className="space-y-1 max-w-xl">
                    <p className="text-sm font-semibold text-white flex items-center gap-2">
                      {rec.severity === 'positive' ? (
                        <Award className="w-4 h-4 text-emerald-300 shrink-0" aria-hidden="true" />
                      ) : rec.kind === 'within_range' ? (
                        <Activity className="w-4 h-4 text-sky-300 shrink-0" aria-hidden="true" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
                      )}
                      <span>{rec.title}</span>
                    </p>
                    <p className="text-xs text-white/85 leading-relaxed">{rec.detail}</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-white/15 text-white tabular-nums shrink-0">
                    {rec.metricLabel}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* 7-Day Daily AQI History */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-white/80">
              7-Day Daily AQI History (Peak / Avg / Low)
            </p>
            {historyAnalysis.sevenDayPeak && (
              <span className="text-xs text-white/75 tabular-nums">
                7d High: {historyAnalysis.sevenDayPeak.aqi} ({historyAnalysis.sevenDayPeak.dayLabel})
              </span>
            )}
          </div>

          {airQuality.dailyAqiHistory && airQuality.dailyAqiHistory.length > 0 ? (
            <div className="space-y-2 rounded-2xl bg-white/8 border border-white/15 p-4">
              {airQuality.dailyAqiHistory.map((day) => {
                const maxScale = Math.max(200, historyAnalysis.sevenDayPeak?.aqi ?? 200);
                const widthPct = Math.min(100, Math.max(8, Math.round((day.peakAqi / maxScale) * 100)));
                const barHex = getAqiAccentHex(day.peakAqi);
                const isPeakDay =
                  historyAnalysis.sevenDayPeak &&
                  day.peakAqi === historyAnalysis.sevenDayPeak.aqi;

                return (
                  <div key={day.date} className="grid grid-cols-12 items-center gap-2 text-xs">
                    <div className="col-span-2 font-semibold text-white flex items-center gap-1.5">
                      <span>{day.dayLabel}</span>
                      {isPeakDay && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-400/25 text-rose-100">
                          Peak
                        </span>
                      )}
                    </div>
                    <div className="col-span-5">
                      <div className="h-2.5 rounded-full bg-white/12 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${widthPct}%`, backgroundColor: barHex }}
                        />
                      </div>
                    </div>
                    <div className="col-span-5 text-right tabular-nums text-white/85">
                      <strong className="text-white">{day.peakAqi}</strong> peak · {day.avgAqi}{' '}
                      avg · {day.minAqi} low
                      {day.peakPm25 !== null ? ` · PM2.5 ${Math.round(day.peakPm25)}` : ''}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-white/70 p-4 rounded-2xl bg-white/8 border border-white/15">
              Daily AQI history is available in Live mode or Demo Scenarios.
            </p>
          )}
        </div>

        {/* Hourly AQI History */}
        <div className="space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-white/80">
            Today’s Hourly AQI History
          </p>
          {hourlyList.length > 0 ? (
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {hourlyList.map((pt) => (
                <div
                  key={pt.time}
                  className="p-2.5 rounded-xl bg-white/8 border border-white/14 text-center space-y-1"
                >
                  <p className="text-[11px] text-white/70 tabular-nums">{pt.hourLabel}</p>
                  <p
                    className="text-base font-semibold tabular-nums"
                    style={{ color: getAqiAccentHex(pt.aqi) }}
                  >
                    {pt.aqi}
                  </p>
                  <p className="text-[10px] text-white/70 tabular-nums">
                    {pt.pm25 !== null ? `PM2.5 ${Math.round(pt.pm25)}` : 'AQI'}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-white/70 p-4 rounded-2xl bg-white/8 border border-white/15">
              Hourly AQI points are currently unavailable for manual-only entries.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
