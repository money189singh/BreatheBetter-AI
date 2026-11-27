'use client';

import React from 'react';
import {
  ArrowRight,
  CalendarClock,
  Check,
  Clock,
  Compass,
  Gauge,
  HeartPulse,
  Home,
  Leaf,
  MessageSquareText,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
} from 'lucide-react';
import type {
  ActionPlanItem,
  ActiveTab,
  AirQualityData,
  ExposureEstimate,
  ExposureLogEntry,
  OutdoorWindowResult,
  UserProfile,
  VentilationDecision,
} from '@/lib/types';
import {
  buildFamilyShieldSummary,
  calculateExposureIndicator,
  getDataStatusBadge,
  selectDailyCleanAirMission,
} from '@/lib/dashboard-insights';
import PollutionExposureTracker from './PollutionExposureTracker';

interface DashboardInsightsDeckProps {
  profile: UserProfile;
  airQuality: AirQualityData;
  actions: ActionPlanItem[];
  completedActionIds: string[];
  onToggleAction: (id: string) => void;
  completedMissionIds: string[];
  onToggleMission: (missionId: string) => void;
  outdoorWindows: OutdoorWindowResult;
  ventilation: VentilationDecision;
  exposure: ExposureEstimate;
  exposureLogs: ExposureLogEntry[];
  onAddExposureLog: (entry: ExposureLogEntry) => void;
  onRemoveExposureLog: (id: string) => void;
  onClearSampleExposureLogs: () => void;
  onLoadSampleExposureLogs: () => void;
  weeklyHealthScore?: number | null;
  pollutionImpactLevel?: string;
  wellnessUserName?: string;
  onNavigate: (tab: ActiveTab) => void;
  onOpenLocationModal: () => void;
  onOpenProfileModal?: () => void;
}

export default function DashboardInsightsDeck({
  profile,
  airQuality,
  actions,
  completedActionIds,
  onToggleAction,
  completedMissionIds,
  onToggleMission,
  outdoorWindows,
  ventilation,
  exposure,
  exposureLogs,
  onAddExposureLog,
  onRemoveExposureLog,
  onClearSampleExposureLogs,
  onLoadSampleExposureLogs,
  weeklyHealthScore,
  pollutionImpactLevel,
  wellnessUserName,
  onNavigate,
  onOpenLocationModal,
}: DashboardInsightsDeckProps) {
  const familyShield = buildFamilyShieldSummary(airQuality.aqi, profile, ventilation);
  const exposureIndicator = calculateExposureIndicator(airQuality.aqi, airQuality.pm25, exposure);
  const mission = selectDailyCleanAirMission(airQuality.aqi, profile, outdoorWindows);
  const dataStatus = getDataStatusBadge(airQuality.source, airQuality.updatedAt);

  const missionDone = completedMissionIds.includes(mission.id);

  const shieldToneStyles: Record<typeof familyShield.statusTone, string> = {
    emerald: 'bg-emerald-500/22 border-emerald-300/45 text-emerald-100',
    amber: 'bg-amber-500/22 border-amber-300/45 text-amber-100',
    orange: 'bg-orange-500/24 border-orange-300/45 text-orange-100',
    rose: 'bg-rose-500/28 border-rose-300/50 text-rose-100',
    slate: 'bg-white/14 border-white/25 text-white/90',
  };

  const quickActions: Array<{
    id: string;
    label: string;
    sublabel: string;
    tab: ActiveTab;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'ask-ai',
      label: 'Ask AI',
      sublabel: 'Instant location-aware advice',
      tab: 'assistant',
      icon: MessageSquareText,
    },
    {
      id: 'daily-plan',
      label: 'Create Daily Plan',
      sublabel: 'Morning, afternoon & evening',
      tab: 'routine',
      icon: CalendarClock,
    },
    {
      id: 'indoor-tips',
      label: 'Indoor Air Tips',
      sublabel: 'Ventilation & low-cost filtration',
      tab: 'indoor',
      icon: Home,
    },
    {
      id: 'safer-commute',
      label: 'Safer Commute',
      sublabel: 'Lower exposure & cleaner travel',
      tab: 'sustainable',
      icon: Leaf,
    },
  ];

  return (
    <section
      id="clean-air-deck"
      aria-label="Personalized clean-air plan, family shield, exposure indicator, and daily mission"
      className="lg-deck-section space-y-5"
    >
      {/* Section Header + Data Source Transparency Pill */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/75">
            Personal Air Intelligence
          </p>
          <h2 className="font-tight text-2xl sm:text-3xl font-medium text-white mt-0.5">
            Clean-Air Guidance for {airQuality.city}
          </h2>
        </div>

        <button
          type="button"
          onClick={onOpenLocationModal}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full border text-xs font-semibold backdrop-blur-md transition hover:brightness-110 cursor-pointer ${dataStatus.pillClass}`}
          title="Switch city, load demo scenario, or enter manual AQI"
        >
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: dataStatus.dotHex }}
            aria-hidden="true"
          />
          <span>{dataStatus.badgeLabel}</span>
          <span className="opacity-80 font-normal hidden sm:inline">· {dataStatus.detail}</span>
        </button>
      </div>

      {/* Prominent Demo Banner whenever Simulated Demo data is active */}
      {dataStatus.isDemo && (
        <div
          role="status"
          className="rounded-2xl border border-amber-300/40 bg-amber-500/18 backdrop-blur-md px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-50"
        >
          <p className="leading-relaxed">
            <strong>Demo Mode Active:</strong> Values shown for {airQuality.city} are simulated
            illustrative readings, not live sensors.
          </p>
          <button
            type="button"
            onClick={onOpenLocationModal}
            className="px-3 py-1.5 rounded-full bg-white text-[#04121b] font-semibold hover:bg-white/90 transition cursor-pointer shrink-0"
          >
            Switch to Live City
          </button>
        </div>
      )}

      {/* Personal Health & Sleep Companion Callout Card */}
      <div className="lg-panel p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <span className="w-10 h-10 rounded-2xl bg-emerald-400/20 border border-emerald-300/40 flex items-center justify-center shrink-0 text-emerald-200">
            <HeartPulse className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-200/95">
              Personal Health & Sleep Companion
            </p>
            <p className="text-sm sm:text-base font-semibold text-white">
              {wellnessUserName ? `${wellnessUserName}’s ` : ''}Weekly Health Score:{' '}
              <span className="text-emerald-300 tabular-nums">
                {weeklyHealthScore !== null && weeklyHealthScore !== undefined
                  ? `${weeklyHealthScore}/100`
                  : 'Ready to check in'}
              </span>
              {pollutionImpactLevel ? ` · Pollution Impact: ${pollutionImpactLevel}` : ''}
            </p>
            <p className="text-xs text-white/75">
              View your 24h Daily Health Cycle chart, doctor-style diet & stress advice, and chat
              with your AI health friend.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('health')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white text-[#04121b] hover:bg-emerald-50 text-xs font-semibold transition cursor-pointer shrink-0"
        >
          <span>Open Health Hub</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Row 1: Prominent Today's Clean-Air Plan (7 cols) + Family Shield & Exposure Indicator (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* 2. Prominent "Today's Clean-Air Plan" Card */}
        <article className="lg-panel lg:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-sky-200/90 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  Today’s Clean-Air Plan
                </p>
                <h3 className="text-lg sm:text-xl font-semibold text-white mt-1">
                  {ventilation.headline}
                </h3>
                <p className="text-xs text-white/75 mt-1 leading-relaxed">
                  Check off steps you plan to take today to see your estimated reduction in personal
                  PM2.5 exposure.
                </p>
              </div>
              <span className="px-3 py-1 rounded-full bg-white/14 border border-white/22 text-xs font-semibold text-white tabular-nums shrink-0">
                {exposure.completedCount}/{exposure.totalCount} Done
              </span>
            </div>

            <div className="divide-y divide-white/12 border-t border-b border-white/12">
              {actions.map((item) => {
                const checked = completedActionIds.includes(item.id);
                return (
                  <div key={item.id} className="py-3.5 flex items-start gap-3">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      aria-label={`Toggle clean-air action: ${item.title}`}
                      onClick={() => onToggleAction(item.id)}
                      className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition cursor-pointer ${
                        checked
                          ? 'bg-emerald-400 border-emerald-300 text-[#04121b]'
                          : 'bg-white/10 border-white/35 text-transparent hover:border-white/65'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <div className="min-w-0 space-y-1">
                      <p
                        className={`text-sm font-medium leading-snug ${
                          checked ? 'text-white/70 line-through' : 'text-white'
                        }`}
                      >
                        {item.title}
                      </p>
                      <p className="text-xs text-white/75 leading-relaxed">{item.impact}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs text-white/80">
              Projected exposure reduction:{' '}
              <strong className="text-emerald-300 tabular-nums">
                ~{exposure.estimatedReductionPct}%
              </strong>{' '}
              <span className="text-white/60">(capped conservatively at 65%)</span>
            </p>
            <button
              type="button"
              onClick={() => onNavigate('routine')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white text-[#04121b] text-xs font-semibold hover:bg-white/90 transition cursor-pointer"
            >
              <span>Open Full Routine</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </article>

        {/* Right Stack: Family Shield + Pollution Exposure Indicator */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          {/* 3. "Family Shield" Household Safety Summary */}
          <article className="lg-panel p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-white/75 flex items-center gap-1.5">
                  {familyShield.statusTone === 'rose' || familyShield.statusTone === 'orange' ? (
                    <ShieldAlert className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                  ) : (
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
                  )}
                  Family Shield
                </p>
                <p className="text-sm font-semibold text-white mt-1">
                  {familyShield.householdLabel} · {familyShield.sensitiveGroups.join(', ')}
                </p>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full border text-[11px] font-semibold shrink-0 ${
                  shieldToneStyles[familyShield.statusTone]
                }`}
              >
                {familyShield.statusLabel}
              </span>
            </div>

            <p className="text-xs text-white/85 leading-relaxed">{familyShield.headline}</p>

            <div className="grid grid-cols-3 gap-2">
              {familyShield.shieldChecks.map((chk) => (
                <div
                  key={chk.label}
                  className="rounded-xl bg-white/8 border border-white/14 p-2.5 space-y-1"
                >
                  <p className="text-[11px] text-white/65">{chk.label}</p>
                  <p
                    className={`text-xs font-semibold leading-tight ${
                      chk.safe ? 'text-emerald-200' : 'text-amber-200'
                    }`}
                  >
                    {chk.value}
                  </p>
                </div>
              ))}
            </div>
          </article>

          {/* 4. Pollution Exposure Indicator */}
          <article className="lg-panel p-5 sm:p-6 space-y-4 flex-1 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-white/75 flex items-center gap-1.5">
                    <Gauge className="w-3.5 h-3.5" aria-hidden="true" />
                    Pollution Exposure Indicator
                  </p>
                  <p className="text-2xl font-semibold text-white mt-1 flex items-baseline gap-2">
                    <span style={{ color: exposureIndicator.colorHex }}>
                      {exposureIndicator.level}
                    </span>
                    {airQuality.aqi !== null && (
                      <span className="text-xs font-normal text-white/75 tabular-nums">
                        Risk index {exposureIndicator.protectedScore}/100
                        {exposure.estimatedReductionPct > 0
                          ? ` (down from ${exposureIndicator.score})`
                          : ''}
                      </span>
                    )}
                  </p>
                </div>
                <span className="text-xs text-white/75 tabular-nums text-right">
                  {exposureIndicator.pm25Note}
                </span>
              </div>

              {/* Dual-layer Ambient vs Protected Exposure Meter */}
              <div className="space-y-1.5">
                <div
                  className="relative h-2.5 rounded-full bg-white/14 overflow-hidden"
                  role="progressbar"
                  aria-label="Projected pollution exposure level"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={exposureIndicator.protectedScore}
                >
                  {/* Baseline ambient exposure ghost bar */}
                  <div
                    className="absolute inset-y-0 left-0 rounded-full opacity-35 transition-all duration-500"
                    style={{
                      width: `${exposureIndicator.score}%`,
                      backgroundColor: exposureIndicator.colorHex,
                    }}
                  />
                  {/* Protected exposure active bar */}
                  <div
                    className="absolute inset-y-0 left-0 rounded-full transition-all duration-500"
                    style={{
                      width: `${exposureIndicator.protectedScore}%`,
                      backgroundColor: exposureIndicator.colorHex,
                    }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-white/60">
                  <span>Low</span>
                  <span>Moderate</span>
                  <span>High</span>
                  <span>Severe</span>
                </div>
              </div>
            </div>

            <p className="text-xs text-white/80 leading-relaxed">{exposureIndicator.summary}</p>
          </article>
        </div>
      </div>

      {/* Pollution Exposure Tracker: Logged Travel Routes, Outdoor Time & 7-Day Exposure Trend */}
      <PollutionExposureTracker
        profile={profile}
        airQuality={airQuality}
        entries={exposureLogs}
        onAddEntry={onAddExposureLog}
        onRemoveEntry={onRemoveExposureLog}
        onClearSamples={onClearSampleExposureLogs}
        onLoadSamples={onLoadSampleExposureLogs}
      />

      {/* Row 2: Best Time to Go Outside (6 cols) + Today's Clean Air Mission (6 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* 5. "Best Time to Go Outside" Recommendation */}
        <article className="lg-panel lg:col-span-6 p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-sky-200/90 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  Best Time to Go Outside
                </p>
                <h3 className="text-base sm:text-lg font-semibold text-white mt-1">
                  {outdoorWindows.windows[0]
                    ? `${outdoorWindows.windows[0].startLabel} – ${outdoorWindows.windows[0].endLabel}`
                    : 'Hourly AQI Data Needed'}
                </h3>
              </div>

              <span
                className={`px-2.5 py-1 rounded-full border text-[11px] font-semibold shrink-0 ${
                  outdoorWindows.windows.length === 0
                    ? 'bg-white/12 border-white/25 text-white/85'
                    : outdoorWindows.hasSafeWindow
                      ? 'bg-emerald-500/22 border-emerald-300/45 text-emerald-100'
                      : 'bg-amber-500/24 border-amber-300/45 text-amber-100'
                }`}
              >
                {outdoorWindows.windows.length === 0
                  ? 'Unavailable'
                  : outdoorWindows.hasSafeWindow
                    ? 'Cleaner Window'
                    : 'Keep Brief'}
              </span>
            </div>

            <p className="text-xs text-white/85 leading-relaxed">{outdoorWindows.summary}</p>

            {outdoorWindows.windows.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {outdoorWindows.windows.map((win, idx) => (
                  <div
                    key={`${win.startLabel}-${win.endLabel}`}
                    className="rounded-xl bg-white/8 border border-white/14 p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white tabular-nums">
                        {idx === 0 ? 'Primary: ' : 'Backup: '}
                        {win.startLabel}–{win.endLabel}
                      </span>
                      <span className="text-xs font-semibold text-sky-200 tabular-nums">
                        AQI {win.averageAqi}
                      </span>
                    </div>
                    <p className="text-[11px] text-white/75 leading-snug">{win.advisory}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl bg-white/8 border border-white/14 p-3 text-xs text-white/75">
                Switch to a live city or demo scenario to inspect hourly AQI curves and pinpoint
                cleaner outdoor time slots.
              </div>
            )}
          </div>
        </article>

        {/* 6. "Today's Clean Air Mission" Card */}
        <article className="lg-panel lg:col-span-6 p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-200/90 flex items-center gap-1.5">
                  <Target className="w-3.5 h-3.5" aria-hidden="true" />
                  Today’s Clean Air Mission
                </p>
                <h3 className="text-base sm:text-lg font-semibold text-white mt-1">
                  {mission.title}
                </h3>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-white/12 border border-white/22 text-[11px] font-semibold text-white/90 shrink-0">
                {mission.badge}
              </span>
            </div>

            <p className="text-xs text-white/85 leading-relaxed">{mission.description}</p>

            <div className="rounded-xl bg-white/8 border border-white/14 p-3 text-xs text-sky-100/90 leading-relaxed">
              <strong className="text-white">Why it matters:</strong> {mission.impact}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => onToggleMission(mission.id)}
              aria-pressed={missionDone}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition cursor-pointer ${
                missionDone
                  ? 'bg-emerald-400 text-[#04121b] hover:bg-emerald-300'
                  : 'bg-white text-[#04121b] hover:bg-white/90'
              }`}
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{missionDone ? 'Mission Completed Today' : 'Mark Mission Complete'}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('community')}
              className="text-xs text-white/80 hover:text-white underline-offset-2 hover:underline bg-transparent border-0 p-0 cursor-pointer"
            >
              Explore community challenges
            </button>
          </div>
        </article>
      </div>

      {/* 7. Quick-Action Section */}
      <div className="lg-panel p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-white/75 flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5" aria-hidden="true" />
            Quick Actions
          </p>
          <span className="text-[11px] text-white/65">Jump directly to guided tools</span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {quickActions.map((qa) => {
            const Icon = qa.icon;
            return (
              <button
                key={qa.id}
                type="button"
                onClick={() => onNavigate(qa.tab)}
                className="group text-left rounded-2xl bg-white/10 hover:bg-white/18 border border-white/16 hover:border-white/30 p-3.5 transition flex items-start gap-3 cursor-pointer"
              >
                <span className="w-9 h-9 rounded-xl bg-white/14 border border-white/20 flex items-center justify-center shrink-0 text-white">
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white flex items-center gap-1">
                    <span className="truncate">{qa.label}</span>
                  </p>
                  <p className="text-[11px] text-white/72 mt-0.5 leading-snug">{qa.sublabel}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
