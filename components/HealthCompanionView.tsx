'use client';

import React, { useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  Brain,
  Check,
  HeartPulse,
  MessageCircleHeart,
  Moon,
  Plus,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  TrendingDown,
  TrendingUp,
  Utensils,
  Wind,
} from 'lucide-react';
import type {
  AirQualityData,
  DietHabitLevel,
  HealthCheckInEntry,
  HealthCoachMessage,
  HealthSymptom,
  MoodFeeling,
  UserProfile,
  WellnessProfile,
} from '@/lib/types';
import {
  buildWeeklyHealthSummary,
  classifyHealthScore,
  DIET_LABELS,
  FEELING_LABELS,
  getTodayDateKey,
  SYMPTOM_LABELS,
} from '@/lib/health-wellness';

interface HealthCompanionViewProps {
  profile: UserProfile;
  wellnessProfile: WellnessProfile;
  airQuality: AirQualityData;
  checkIns: HealthCheckInEntry[];
  messages: HealthCoachMessage[];
  coachLoading: boolean;
  onSaveCheckIn: (entry: HealthCheckInEntry) => void;
  onClearSampleCheckIns: () => void;
  onLoadSampleCheckIns: () => void;
  onSendCoachMessage: (text: string) => void;
  onReopenGreeting: () => void;
}

const SYMPTOM_KEYS: HealthSymptom[] = [
  'none',
  'fatigue',
  'headache',
  'cough_throat',
  'congestion',
  'eye_irritation',
  'shortness_of_breath',
];

const QUICK_FRIEND_PROMPTS = [
  'What should I eat today to protect my lungs from pollution?',
  'I feel stressed and didn’t sleep well — help me reset today',
  'How is today’s AQI affecting my sleep and energy cycle?',
  'Give me a gentle evening wind-down routine for tonight',
];

export default function HealthCompanionView({
  wellnessProfile,
  airQuality,
  checkIns,
  messages,
  coachLoading,
  onSaveCheckIn,
  onClearSampleCheckIns,
  onLoadSampleCheckIns,
  onSendCoachMessage,
  onReopenGreeting,
}: HealthCompanionViewProps) {
  const referenceDate = useMemo(() => new Date(), []);
  const hourlySource = useMemo(
    () =>
      airQuality.hourly && airQuality.hourly.length > 0
        ? airQuality.hourly
        : airQuality.hourlyAqiHistory ?? [],
    [airQuality.hourly, airQuality.hourlyAqiHistory]
  );

  const summary = useMemo(
    () =>
      buildWeeklyHealthSummary(
        checkIns,
        referenceDate,
        hourlySource,
        airQuality.dailyAqiHistory,
        airQuality.aqi,
        airQuality.city
      ),
    [checkIns, referenceDate, hourlySource, airQuality.dailyAqiHistory, airQuality.aqi, airQuality.city]
  );

  const weeklyBand = classifyHealthScore(summary.weeklyHealthScore);
  const displayName = wellnessProfile.userName || 'Friend';

  // Interactive Daily Cycle phase selection
  const [selectedPhaseId, setSelectedPhaseId] = useState<string>('afternoon');
  const selectedPhase =
    summary.dailyCycle.find((p) => p.id === selectedPhaseId) ?? summary.dailyCycle[0];

  // Collapsible Quick Today Check-In Updater
  const [showCheckInForm, setShowCheckInForm] = useState(false);
  const [sleepHours, setSleepHours] = useState<number>(summary.latestEntry?.sleepHours ?? 7);
  const [sleepQuality, setSleepQuality] = useState<1 | 2 | 3 | 4 | 5>(
    summary.latestEntry?.sleepQuality ?? 4
  );
  const [feeling, setFeeling] = useState<MoodFeeling>(summary.latestEntry?.feeling ?? 'calm');
  const [stressLevel, setStressLevel] = useState<1 | 2 | 3 | 4 | 5>(
    summary.latestEntry?.stressLevel ?? 2
  );
  const [symptoms, setSymptoms] = useState<HealthSymptom[]>(
    summary.latestEntry?.symptoms?.length ? summary.latestEntry.symptoms : ['none']
  );
  const [dietHabit, setDietHabit] = useState<DietHabitLevel>(
    summary.latestEntry?.dietHabit ?? 'mostly_home'
  );
  const [hydrationCups, setHydrationCups] = useState<number>(
    summary.latestEntry?.hydrationCups ?? 6
  );
  const [checkInNote, setCheckInNote] = useState('');
  const [savedToast, setSavedToast] = useState(false);

  // Interactive Friend-Doctor Chat Input
  const [chatInput, setChatInput] = useState('');
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const toggleSymptom = (val: HealthSymptom) => {
    if (val === 'none') {
      setSymptoms(['none']);
      return;
    }
    setSymptoms((prev) => {
      const cleaned = prev.filter((s) => s !== 'none');
      const next = cleaned.includes(val) ? cleaned.filter((s) => s !== val) : [...cleaned, val];
      return next.length === 0 ? ['none'] : next;
    });
  };

  const handleSaveTodayCheckIn = (e: React.FormEvent) => {
    e.preventDefault();
    const todayDate = getTodayDateKey();
    onSaveCheckIn({
      id: `checkin-${todayDate}-${Date.now()}`,
      date: todayDate,
      sleepHours,
      sleepQuality,
      feeling,
      stressLevel,
      symptoms,
      dietHabit,
      hydrationCups,
      note: checkInNote.trim() ? checkInNote.trim().slice(0, 240) : undefined,
      matchedAqi: airQuality.aqi,
      isSample: false,
    });
    setShowCheckInForm(false);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 3000);
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed || coachLoading) return;
    onSendCoachMessage(trimmed);
    setChatInput('');
    setTimeout(() => {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 120);
  };

  // Build SVG polylines for the 24-Hour Daily Health Cycle chart
  const { vitalityPoints, stressPoints } = useMemo(() => {
    const n = summary.dailyCycle.length;
    const toPoint = (idx: number, val: number) => {
      const x = 42 + (idx / Math.max(1, n - 1)) * 516;
      const y = 148 - (Math.max(0, Math.min(100, val)) / 100) * 124;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    };
    return {
      vitalityPoints: summary.dailyCycle.map((p, i) => toPoint(i, p.vitalityScore)).join(' '),
      stressPoints: summary.dailyCycle.map((p, i) => toPoint(i, p.stressLoad)).join(' '),
    };
  }, [summary.dailyCycle]);

  return (
    <div className="lg-subview-scroll" data-testid="health-companion-view">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* TOP HERO BAR: Personalized Greeting + Weekly Health Score + Quick Check-In Button */}
        <section className="lg-panel p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-200/95 flex items-center gap-1.5">
                  <HeartPulse className="w-3.5 h-3.5" aria-hidden="true" />
                  Personal Health & Lifestyle Companion
                </p>
                {summary.hasSampleEntries && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-300/35 text-[10.5px] font-medium text-amber-100">
                    Prior Days Include Samples
                  </span>
                )}
              </div>
              <h1 className="font-tight text-2xl sm:text-3xl font-medium text-white">
                Hi {displayName}, here’s your weekly health & air rhythm
              </h1>
              <p className="text-xs sm:text-sm text-white/78 leading-relaxed">
                {summary.pollutionImpact.headline}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setShowCheckInForm((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white text-[#04121b] hover:bg-emerald-50 text-xs sm:text-sm font-semibold transition cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>{showCheckInForm ? 'Close Check-In' : 'Update Today’s Check-In'}</span>
              </button>
              <button
                type="button"
                onClick={onReopenGreeting}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-white/10 hover:bg-white/18 border border-white/20 text-xs font-medium text-white transition cursor-pointer"
              >
                <MessageCircleHeart className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Guided Check-In</span>
              </button>
            </div>
          </div>

          {savedToast && (
            <div
              role="status"
              className="rounded-xl bg-emerald-500/20 border border-emerald-300/40 px-4 py-2.5 text-xs text-emerald-100 flex items-center gap-2"
            >
              <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Today’s health, sleep, and stress check-in saved — your weekly score and daily cycle updated.</span>
            </div>
          )}

          {/* Collapsible Today's Health Check-In Form */}
          {showCheckInForm && (
            <form
              onSubmit={handleSaveTodayCheckIn}
              className="rounded-2xl bg-white/10 border border-white/18 p-4 sm:p-5 space-y-4"
              data-testid="health-checkin-form"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-white">Today’s Health, Sleep & Mood Check-In</p>
                <span className="text-xs text-white/70">
                  {airQuality.city} · AQI {airQuality.aqi ?? 'N/A'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="space-y-1">
                  <label htmlFor="hc-sleep-hours" className="text-xs text-white/80 flex justify-between">
                    <span>Sleep hours</span>
                    <strong className="tabular-nums text-white">{sleepHours}h</strong>
                  </label>
                  <input
                    id="hc-sleep-hours"
                    type="range"
                    min={3.5}
                    max={11}
                    step={0.5}
                    value={sleepHours}
                    onChange={(e) => setSleepHours(Number(e.target.value))}
                    className="w-full accent-emerald-400"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="hc-sleep-quality" className="text-xs text-white/80 block">
                    Sleep quality (1–5)
                  </label>
                  <select
                    id="hc-sleep-quality"
                    value={sleepQuality}
                    onChange={(e) => setSleepQuality(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)}
                    className="w-full px-3 py-2 rounded-xl bg-[#0b2331] border border-white/20 text-xs text-white"
                  >
                    <option value={1}>1 — Very restless</option>
                    <option value={2}>2 — Light / interrupted</option>
                    <option value={3}>3 — Fair</option>
                    <option value={4}>4 — Good rest</option>
                    <option value={5}>5 — Deep & refreshed</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label htmlFor="hc-feeling" className="text-xs text-white/80 block">
                    How you feel today
                  </label>
                  <select
                    id="hc-feeling"
                    value={feeling}
                    onChange={(e) => setFeeling(e.target.value as MoodFeeling)}
                    className="w-full px-3 py-2 rounded-xl bg-[#0b2331] border border-white/20 text-xs text-white"
                  >
                    {(Object.keys(FEELING_LABELS) as MoodFeeling[]).map((f) => (
                      <option key={f} value={f}>
                        {FEELING_LABELS[f]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label htmlFor="hc-stress" className="text-xs text-white/80 flex justify-between">
                    <span>Stress level</span>
                    <strong className="tabular-nums text-white">{stressLevel}/5</strong>
                  </label>
                  <input
                    id="hc-stress"
                    type="range"
                    min={1}
                    max={5}
                    step={1}
                    value={stressLevel}
                    onChange={(e) => setStressLevel(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)}
                    className="w-full accent-amber-400"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="hc-diet" className="text-xs text-white/80 block">
                    Diet today
                  </label>
                  <select
                    id="hc-diet"
                    value={dietHabit}
                    onChange={(e) => setDietHabit(e.target.value as DietHabitLevel)}
                    className="w-full px-3 py-2 rounded-xl bg-[#0b2331] border border-white/20 text-xs text-white"
                  >
                    {(Object.keys(DIET_LABELS) as DietHabitLevel[]).map((d) => (
                      <option key={d} value={d}>
                        {DIET_LABELS[d]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label htmlFor="hc-water" className="text-xs text-white/80 flex justify-between">
                    <span>Water intake</span>
                    <strong className="tabular-nums text-white">{hydrationCups} cups</strong>
                  </label>
                  <input
                    id="hc-water"
                    type="range"
                    min={1}
                    max={12}
                    step={1}
                    value={hydrationCups}
                    onChange={(e) => setHydrationCups(Number(e.target.value))}
                    className="w-full accent-sky-400"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs text-white/80 block">Symptoms noticed today</span>
                <div className="flex flex-wrap gap-1.5">
                  {SYMPTOM_KEYS.map((s) => {
                    const active = symptoms.includes(s);
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => toggleSymptom(s)}
                        aria-pressed={active}
                        className={`px-3 py-1.5 rounded-full text-xs border transition cursor-pointer ${
                          active
                            ? 'bg-emerald-400 text-[#04121b] border-emerald-200 font-semibold'
                            : 'bg-white/10 text-white/85 border-white/18 hover:bg-white/18'
                        }`}
                      >
                        {SYMPTOM_LABELS[s]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  value={checkInNote}
                  onChange={(e) => setCheckInNote(e.target.value)}
                  placeholder="Optional note on stress, sleep, or energy..."
                  className="flex-1 min-w-[200px] px-3.5 py-2 rounded-xl bg-white/10 border border-white/20 text-xs text-white placeholder:text-white/50 focus:outline-none focus:border-emerald-300/80"
                />
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full bg-emerald-400 text-[#04121b] hover:bg-emerald-300 text-xs font-semibold transition cursor-pointer"
                >
                  Save Today’s Check-In
                </button>
              </div>
            </form>
          )}

          {/* 4-Card KPI Strip: Weekly Health Score, Pollution Lifestyle Drag, Sleep Avg, Stress Avg */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-2xl bg-white/10 border border-white/16 p-4 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] uppercase tracking-wider text-white/65">Weekly Health Score</p>
                <span className={`px-2 py-0.5 rounded-full border text-[10.5px] font-semibold ${weeklyBand.pillClass}`}>
                  {weeklyBand.label}
                </span>
              </div>
              <p className="text-3xl font-semibold tabular-nums leading-none" style={{ color: weeklyBand.colorHex }} data-testid="weekly-health-score">
                {summary.weeklyHealthScore ?? '—'}
                <span className="text-xs font-normal text-white/60"> / 100</span>
              </p>
              <p className="text-[11px] text-white/70 flex items-center gap-1">
                {summary.trendDirection === 'improving' ? (
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
                ) : summary.trendDirection === 'dipping' ? (
                  <TrendingDown className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                ) : (
                  <Activity className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
                )}
                <span>
                  {summary.loggedDaysCount} logged {summary.loggedDaysCount === 1 ? 'day' : 'days'} this week
                </span>
              </p>
            </div>

            <div className="rounded-2xl bg-white/10 border border-white/16 p-4 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] uppercase tracking-wider text-white/65">Pollution Impact</p>
                <span className={`px-2 py-0.5 rounded-full border text-[10.5px] font-semibold ${summary.pollutionImpact.pillClass}`}>
                  {summary.pollutionImpact.level}
                </span>
              </div>
              <p className="text-3xl font-semibold tabular-nums leading-none" style={{ color: summary.pollutionImpact.colorHex }}>
                −{summary.pollutionImpact.estimatedPointDrag}
                <span className="text-xs font-normal text-white/60"> pts drag</span>
              </p>
              <p className="text-[11px] text-white/70 truncate">
                {airQuality.city} · AQI {airQuality.aqi ?? 'N/A'}
              </p>
            </div>

            <div className="rounded-2xl bg-white/10 border border-white/16 p-4 space-y-1.5">
              <p className="text-[11px] uppercase tracking-wider text-white/65 flex items-center gap-1">
                <Moon className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
                Weekly Sleep Avg
              </p>
              <p className="text-3xl font-semibold text-white tabular-nums leading-none">
                {summary.sleepAverageHours !== null ? `${summary.sleepAverageHours}h` : '—'}
              </p>
              <p className="text-[11px] text-white/70">
                Target: 7–8.5 hrs clean-air rest
              </p>
            </div>

            <div className="rounded-2xl bg-white/10 border border-white/16 p-4 space-y-1.5">
              <p className="text-[11px] uppercase tracking-wider text-white/65 flex items-center gap-1">
                <Brain className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                Avg Stress Load
              </p>
              <p className="text-3xl font-semibold text-white tabular-nums leading-none">
                {summary.stressAverage !== null ? `${summary.stressAverage}` : '—'}
                <span className="text-xs font-normal text-white/60"> / 5</span>
              </p>
              <p className="text-[11px] text-white/70">
                Today: {summary.latestEntry ? FEELING_LABELS[summary.latestEntry.feeling] : 'Not logged'}
              </p>
            </div>
          </div>

          {/* How Pollution Is Affecting Your Lifestyle Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="rounded-2xl bg-white/8 border border-white/14 p-3.5 space-y-1">
              <p className="text-xs font-semibold text-sky-200 flex items-center gap-1.5">
                <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                Sleep & Overnight Recovery
              </p>
              <p className="text-xs text-white/80 leading-relaxed">
                {summary.pollutionImpact.sleepEffect}
              </p>
            </div>
            <div className="rounded-2xl bg-white/8 border border-white/14 p-3.5 space-y-1">
              <p className="text-xs font-semibold text-emerald-200 flex items-center gap-1.5">
                <Wind className="w-3.5 h-3.5" aria-hidden="true" />
                Breathing & Physical Comfort
              </p>
              <p className="text-xs text-white/80 leading-relaxed">
                {summary.pollutionImpact.breathingEffect}
              </p>
            </div>
            <div className="rounded-2xl bg-white/8 border border-white/14 p-3.5 space-y-1">
              <p className="text-xs font-semibold text-amber-200 flex items-center gap-1.5">
                <Brain className="w-3.5 h-3.5" aria-hidden="true" />
                Stress & Daily Energy
              </p>
              <p className="text-xs text-white/80 leading-relaxed">
                {summary.pollutionImpact.stressEnergyEffect}
              </p>
            </div>
          </div>
        </section>

        {/* CHARTS ROW: Daily Health Cycle Chart (7 cols) + 7-Day Weekly Health Trend (5 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* 1. DAILY HEALTH CYCLE CHART */}
          <article className="lg-panel lg:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-4" data-testid="daily-health-cycle-chart">
            <div className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-200/90">
                    24-Hour Rhythm
                  </p>
                  <h2 className="font-tight text-xl font-medium text-white mt-0.5">
                    Your Daily Health Cycle vs. Hourly AQI
                  </h2>
                </div>
                <div className="flex items-center gap-3 text-[11px] text-white/75">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-0.5 bg-emerald-300 rounded-full" />
                    Vitality
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-0.5 bg-amber-300 rounded-full" />
                    Stress Load
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2 bg-sky-300/35 rounded-sm" />
                    AQI
                  </span>
                </div>
              </div>

              {/* Dual-Curve SVG Daily Health Cycle Chart */}
              <div className="rounded-2xl bg-white/6 border border-white/12 p-3 space-y-2">
                <svg
                  viewBox="0 0 600 176"
                  className="w-full h-[176px]"
                  role="img"
                  aria-label="Daily health cycle showing vitality score, stress load, and hourly AQI across 24 hours"
                >
                  {/* Reference horizontal lines */}
                  {[25, 50, 75].map((pct) => {
                    const y = 148 - (pct / 100) * 124;
                    return (
                      <g key={pct}>
                        <line
                          x1="28"
                          y1={y}
                          x2="580"
                          y2={y}
                          stroke="rgba(255,255,255,0.1)"
                          strokeDasharray="4 4"
                        />
                        <text x="6" y={y + 3} fill="rgba(255,255,255,0.45)" fontSize="9.5">
                          {pct}
                        </text>
                      </g>
                    );
                  })}

                  {/* Background AQI columns per phase */}
                  {summary.dailyCycle.map((phase, idx) => {
                    const x = 42 + (idx / Math.max(1, summary.dailyCycle.length - 1)) * 516;
                    const aqiNorm = phase.aqi !== null ? Math.min(1, phase.aqi / 260) : 0;
                    const h = Math.max(8, aqiNorm * 110);
                    return (
                      <rect
                        key={`aqi-${phase.id}`}
                        x={x - 18}
                        y={148 - h}
                        width="36"
                        height={h}
                        rx="6"
                        fill={
                          phase.id === selectedPhase.id
                            ? 'rgba(56, 189, 248, 0.28)'
                            : 'rgba(56, 189, 248, 0.14)'
                        }
                      />
                    );
                  })}

                  {/* Stress Load Dashed Curve */}
                  <polyline
                    points={stressPoints}
                    fill="none"
                    stroke="#fbbf24"
                    strokeWidth="2.4"
                    strokeDasharray="6 4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {/* Vitality & Breathing Comfort Curve */}
                  <polyline
                    points={vitalityPoints}
                    fill="none"
                    stroke="#34d399"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {/* Nodes & Phase Labels */}
                  {summary.dailyCycle.map((phase, idx) => {
                    const x = 42 + (idx / Math.max(1, summary.dailyCycle.length - 1)) * 516;
                    const vy = 148 - (phase.vitalityScore / 100) * 124;
                    const sy = 148 - (phase.stressLoad / 100) * 124;
                    const active = phase.id === selectedPhase.id;
                    return (
                      <g key={phase.id}>
                        <circle
                          cx={x}
                          cy={vy}
                          r={active ? 5.5 : 4}
                          fill="#34d399"
                          stroke="#04121b"
                          strokeWidth="1.5"
                        />
                        <circle
                          cx={x}
                          cy={sy}
                          r={active ? 4.5 : 3.2}
                          fill="#fbbf24"
                          stroke="#04121b"
                          strokeWidth="1.2"
                        />
                        <text
                          x={x}
                          y="168"
                          textAnchor="middle"
                          fill={active ? '#ffffff' : 'rgba(255,255,255,0.68)'}
                          fontSize="10.5"
                          fontWeight={active ? 600 : 400}
                        >
                          {phase.shortLabel}
                        </text>
                      </g>
                    );
                  })}
                </svg>

                {/* Interactive Phase Selector Pills */}
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 pt-1">
                  {summary.dailyCycle.map((phase) => {
                    const active = phase.id === selectedPhase.id;
                    return (
                      <button
                        key={phase.id}
                        type="button"
                        onClick={() => setSelectedPhaseId(phase.id)}
                        aria-pressed={active}
                        className={`px-2 py-1.5 rounded-xl border text-[11px] font-medium transition cursor-pointer ${
                          active
                            ? 'bg-white text-[#04121b] border-white font-semibold'
                            : 'bg-white/8 text-white/80 border-white/14 hover:bg-white/16'
                        }`}
                      >
                        {phase.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Selected Phase Doctor Cue */}
            <div className="rounded-2xl bg-white/8 border border-white/14 p-3.5 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-white">{selectedPhase.label}</span>
                <span className="tabular-nums text-white/75">
                  Vitality <strong className="text-emerald-300">{selectedPhase.vitalityScore}</strong> ·
                  Stress <strong className="text-amber-300">{selectedPhase.stressLoad}</strong> · AQI{' '}
                  <strong className="text-sky-200">{selectedPhase.aqi ?? 'N/A'}</strong>
                </span>
              </div>
              <p className="text-xs text-white/85 leading-relaxed">{selectedPhase.phaseAdvice}</p>
            </div>
          </article>

          {/* 2. 7-DAY WEEKLY HEALTH SCORE TREND */}
          <article className="lg-panel lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-sky-200/90">
                    7-Day Lifestyle Curve
                  </p>
                  <h2 className="font-tight text-xl font-medium text-white mt-0.5">
                    Weekly Health Score Trend
                  </h2>
                </div>
                {summary.hasSampleEntries ? (
                  <button
                    type="button"
                    onClick={onClearSampleCheckIns}
                    className="text-[11px] text-white/70 hover:text-white underline underline-offset-2 bg-transparent border-0 p-0 cursor-pointer shrink-0"
                  >
                    Clear samples
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onLoadSampleCheckIns}
                    className="inline-flex items-center gap-1 text-[11px] text-white/70 hover:text-white underline underline-offset-2 bg-transparent border-0 p-0 cursor-pointer shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    <span>Sample week</span>
                  </button>
                )}
              </div>

              {/* 7-Day Health Score Bars + AQI Subtitle */}
              <div className="rounded-2xl bg-white/6 border border-white/12 p-3.5">
                <div className="grid grid-cols-7 gap-1.5 items-end pt-2">
                  {summary.days.map((day) => {
                    const pct = day.score !== null ? Math.max(12, day.score) : 0;
                    return (
                      <div key={day.date} className="flex flex-col items-center">
                        <span className="text-[11px] font-semibold tabular-nums text-white mb-1">
                          {day.score ?? '—'}
                        </span>
                        <div className="w-full max-w-[26px] h-[112px] rounded-lg bg-white/8 border border-white/10 flex items-end p-0.5 overflow-hidden">
                          {day.score !== null ? (
                            <motion.div
                              className="w-full rounded-md"
                              style={{
                                backgroundColor: day.band.colorHex,
                                opacity: day.entry?.isSample ? 0.68 : 0.96,
                              }}
                              initial={false}
                              animate={{ height: `${pct}%` }}
                              transition={{ duration: 0.35 }}
                            />
                          ) : (
                            <div className="w-full h-1 rounded-full bg-white/15" />
                          )}
                        </div>
                        <span
                          className={`text-[10.5px] mt-1.5 ${
                            day.isToday ? 'font-semibold text-white' : 'text-white/70'
                          }`}
                        >
                          {day.dayLabel}
                        </span>
                        <span className="text-[9.5px] text-sky-200/75 tabular-nums">
                          {day.matchedAqi !== null ? `AQI ${day.matchedAqi}` : '—'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-white/8 border border-white/14 p-3.5 text-xs text-white/82 leading-relaxed">
              <strong className="text-white">How it connects:</strong> Notice how days with higher
              AQI pull sleep quality and energy down — checking in daily builds your personal
              pollution-sensitivity profile.
            </div>
          </article>
        </div>

        {/* BOTTOM ROW: Doctor-Style Diet & Stress Plan (6 cols) + Interactive Friend-Doctor Chat (6 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* 3. DOCTOR-STYLE DIET, STRESS & SLEEP ADVISOR */}
          <article className="lg-panel lg:col-span-6 p-5 sm:p-6 flex flex-col justify-between gap-4" data-testid="doctor-lifestyle-advisor">
            <div className="space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-200/95 flex items-center gap-1.5">
                  <Stethoscope className="w-3.5 h-3.5" aria-hidden="true" />
                  Doctor-Style Lifestyle Advice
                </p>
                <h2 className="font-tight text-xl font-medium text-white mt-0.5">
                  Diet, Stress & Sleep Adjustments for You
                </h2>
                <p className="text-xs text-white/78 mt-1 leading-relaxed">
                  {summary.doctorGuidance.summary}
                </p>
              </div>

              {/* Diet & Hydration Changes */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-emerald-200 flex items-center gap-1.5">
                  <Utensils className="w-3.5 h-3.5" aria-hidden="true" />
                  Recommended Diet & Hydration Changes
                </p>
                <div className="space-y-2">
                  {summary.doctorGuidance.dietChanges.map((item) => (
                    <div
                      key={item.title}
                      className="rounded-2xl bg-white/8 border border-white/14 p-3 space-y-1"
                    >
                      <p className="text-xs sm:text-sm font-semibold text-white">{item.title}</p>
                      <p className="text-xs text-white/80 leading-relaxed">{item.detail}</p>
                      <p className="text-[11px] text-emerald-200/85 leading-relaxed">
                        <strong>Why:</strong> {item.whyItHelps}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Stress & Sleep Recovery */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-sky-200 flex items-center gap-1.5">
                  <Brain className="w-3.5 h-3.5" aria-hidden="true" />
                  Stress Relief & Sleep Recovery
                </p>
                <div className="space-y-2">
                  {summary.doctorGuidance.stressGuidance.map((item) => (
                    <div
                      key={item.title}
                      className="rounded-2xl bg-white/8 border border-white/14 p-3 space-y-1"
                    >
                      <p className="text-xs sm:text-sm font-semibold text-white">{item.title}</p>
                      <p className="text-xs text-white/80 leading-relaxed">{item.detail}</p>
                    </div>
                  ))}
                  <div className="rounded-2xl bg-sky-500/14 border border-sky-300/30 p-3 space-y-1">
                    <p className="text-xs sm:text-sm font-semibold text-white flex items-center gap-1.5">
                      <Moon className="w-3.5 h-3.5 text-sky-200" aria-hidden="true" />
                      {summary.doctorGuidance.sleepRecovery.title}
                    </p>
                    <p className="text-xs text-white/82 leading-relaxed">
                      {summary.doctorGuidance.sleepRecovery.detail}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <p className="text-[11px] text-white/60 border-t border-white/12 pt-3 flex items-start gap-1.5 leading-relaxed">
              <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5 text-white/55" aria-hidden="true" />
              <span>{summary.doctorGuidance.disclaimer}</span>
            </p>
          </article>

          {/* 4. INTERACTIVE FRIEND-LIKE AI CONVERSATION */}
          <article className="lg-panel lg:col-span-6 p-5 sm:p-6 flex flex-col justify-between gap-4 min-h-[520px]" data-testid="health-friend-chat">
            <div className="space-y-2 border-b border-white/14 pb-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-sky-200/95 flex items-center gap-1.5">
                <MessageCircleHeart className="w-3.5 h-3.5" aria-hidden="true" />
                Talk Like a Friend · Doctor-Informed AI
              </p>
              <h2 className="font-tight text-xl font-medium text-white">
                Chat About Your Diet, Stress, Sleep or Mood
              </h2>
              <p className="text-xs text-white/72">
                Share how your day is going — I remember your saved sleep, stress, diet, and{' '}
                {airQuality.city}’s AQI.
              </p>
            </div>

            {/* Messages Feed */}
            <div className="flex-1 overflow-y-auto space-y-3 pr-1 max-h-[360px]">
              {/* Warm Opening Friend Bubble */}
              <div className="rounded-2xl rounded-bl-sm bg-white/10 border border-white/16 p-3.5 text-xs sm:text-sm text-white/92 leading-relaxed space-y-1.5">
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-emerald-300 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                  Your Wellness Friend
                </p>
                <p>
                  Hey {displayName}! Looking at your latest check-in (
                  {summary.latestEntry
                    ? `${summary.latestEntry.sleepHours}h sleep, feeling ${FEELING_LABELS[summary.latestEntry.feeling].toLowerCase()}, stress ${summary.latestEntry.stressLevel}/5`
                    : 'ready whenever you want to log today'}
                  ), I’m right here if you want meal ideas, a quick stress reset, or just to talk
                  through how the air quality in {airQuality.city} is making you feel.
                </p>
              </div>

              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[90%] rounded-2xl p-3.5 text-xs sm:text-sm leading-relaxed space-y-2.5 ${
                      msg.role === 'user'
                        ? 'bg-emerald-400/24 border border-emerald-300/40 text-white rounded-br-sm'
                        : msg.isError
                          ? 'bg-rose-500/20 border border-rose-300/40 text-rose-100 rounded-bl-sm'
                          : 'bg-white/10 border border-white/16 text-white/92 rounded-bl-sm'
                    }`}
                  >
                    <p className="whitespace-pre-line">{msg.content}</p>

                    {msg.dietChanges && msg.dietChanges.length > 0 && (
                      <div className="rounded-xl bg-white/8 border border-white/14 p-2.5 space-y-1">
                        <p className="text-[10.5px] font-semibold uppercase tracking-wider text-emerald-200">
                          Diet Tweaks
                        </p>
                        {msg.dietChanges.map((d) => (
                          <p key={d.title} className="text-xs text-white/85">
                            <strong>{d.title}:</strong> {d.reason}
                          </p>
                        ))}
                      </div>
                    )}

                    {msg.stressTips && msg.stressTips.length > 0 && (
                      <div className="rounded-xl bg-white/8 border border-white/14 p-2.5 space-y-1">
                        <p className="text-[10.5px] font-semibold uppercase tracking-wider text-sky-200">
                          Stress & Recovery
                        </p>
                        {msg.stressTips.map((t) => (
                          <p key={t.title} className="text-xs text-white/85">
                            <strong>{t.title}:</strong> {t.reason}
                          </p>
                        ))}
                      </div>
                    )}

                    {msg.followUpPrompt && (
                      <p className="text-xs text-emerald-200/90 italic">{msg.followUpPrompt}</p>
                    )}
                  </div>
                </div>
              ))}

              {coachLoading && (
                <div className="rounded-2xl bg-white/10 border border-white/16 p-3.5 text-xs text-white/75 animate-pulse">
                  Thinking through your check-in and local air quality...
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Quick Friend Prompts + Input Composer */}
            <div className="space-y-2.5 pt-2 border-t border-white/12">
              <div className="flex flex-wrap gap-1.5">
                {QUICK_FRIEND_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={coachLoading}
                    onClick={() => onSendCoachMessage(q)}
                    className="px-2.5 py-1 rounded-full bg-white/8 hover:bg-white/16 border border-white/16 text-[11px] text-white/85 transition cursor-pointer disabled:opacity-50"
                  >
                    {q}
                  </button>
                ))}
              </div>

              <form onSubmit={handleSendChat} className="flex items-center gap-2">
                <label htmlFor="health-friend-input" className="sr-only">
                  Chat with your AI health friend
                </label>
                <input
                  id="health-friend-input"
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Tell me how you feel, what you ate, or what’s stressing you..."
                  className="flex-1 px-4 py-2.5 rounded-full bg-white/12 border border-white/22 text-xs sm:text-sm text-white placeholder:text-white/55 focus:outline-none focus:border-emerald-300/80"
                />
                <button
                  type="submit"
                  disabled={coachLoading || chatInput.trim().length < 2}
                  aria-label="Send message to AI health friend"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white text-[#04121b] hover:bg-emerald-50 text-xs sm:text-sm font-semibold transition cursor-pointer disabled:opacity-50 shrink-0"
                >
                  <span>Send</span>
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </form>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
