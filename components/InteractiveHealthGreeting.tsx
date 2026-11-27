'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { motion } from 'motion/react';
import {
  Activity,
  ArrowRight,
  Brain,
  Check,
  HeartPulse,
  MapPin,
  Moon,
  Send,
  ShieldCheck,
  Sparkles,
  Utensils,
  Wind,
} from 'lucide-react';
import morningBg from '@/src/assets/images/morning_horizon_sky_1795718077250.jpg';
import type {
  DietHabitLevel,
  HealthCheckInEntry,
  HealthSymptom,
  MoodFeeling,
  UserProfile,
  WellnessProfile,
} from '@/lib/types';
import {
  buildDoctorLifestyleGuidance,
  calculateDailyHealthScore,
  classifyHealthScore,
  DIET_LABELS,
  FEELING_LABELS,
  getTodayDateKey,
  sanitizeUserName,
  SYMPTOM_LABELS,
} from '@/lib/health-wellness';
import { sanitizeCityInput } from '@/lib/onboarding-profile';

interface InteractiveHealthGreetingProps {
  initialProfile: UserProfile;
  initialWellnessProfile: WellnessProfile;
  onComplete: (payload: {
    city: string;
    wellnessProfile: WellnessProfile;
    checkIn: HealthCheckInEntry;
    destination: 'health' | 'dashboard';
  }) => void;
}

interface GreetingTurn {
  id: string;
  sender: 'ai' | 'user';
  text: string;
}

const QUICK_CITIES = ['New Delhi', 'London', 'Los Angeles', 'Central Jakarta', 'Singapore'];

const FEELING_CARDS: Array<{ value: MoodFeeling; label: string; reply: string }> = [
  { value: 'energized', label: 'Energized & clear', reply: 'Feeling energized and clear today!' },
  { value: 'calm', label: 'Calm & steady', reply: 'Feeling pretty calm and steady.' },
  { value: 'tired', label: 'Tired / sluggish', reply: 'Honestly feeling pretty tired and sluggish.' },
  { value: 'stressed', label: 'Stressed or tense', reply: 'Carrying a lot of stress and tension today.' },
  { value: 'under_weather', label: 'Under the weather', reply: 'Feeling a bit under the weather today.' },
];

const SLEEP_PRESETS: Array<{ hours: number; quality: 1 | 2 | 3 | 4 | 5; label: string }> = [
  { hours: 5, quality: 2, label: 'Under 5.5h · Restless' },
  { hours: 6, quality: 3, label: '6h · A bit short' },
  { hours: 7.5, quality: 4, label: '7.5h · Solid rest' },
  { hours: 8.5, quality: 5, label: '8+ hrs · Deeply rested' },
];

const SYMPTOM_OPTIONS: Array<{ value: HealthSymptom; label: string }> = [
  { value: 'none', label: 'Feeling clear' },
  { value: 'fatigue', label: 'Fatigue / low energy' },
  { value: 'headache', label: 'Headache / fog' },
  { value: 'cough_throat', label: 'Cough / dry throat' },
  { value: 'congestion', label: 'Sinus congestion' },
  { value: 'eye_irritation', label: 'Itchy / dry eyes' },
  { value: 'shortness_of_breath', label: 'Chest tightness' },
];

const STRESS_OPTIONS: Array<{ level: 1 | 2 | 3 | 4 | 5; label: string; desc: string }> = [
  { level: 1, label: '1 · Very relaxed', desc: 'Light load, feeling grounded' },
  { level: 2, label: '2 · Mild', desc: 'Normal everyday rhythm' },
  { level: 3, label: '3 · Moderate', desc: 'Busy mind, manageable' },
  { level: 4, label: '4 · High stress', desc: 'Tight shoulders, mental pressure' },
  { level: 5, label: '5 · Overwhelmed', desc: 'Running on empty, need relief' },
];

const DIET_OPTIONS: Array<{ value: DietHabitLevel; label: string; cups: number }> = [
  { value: 'balanced_fresh', label: 'Fresh greens, fruit & balanced meals', cups: 8 },
  { value: 'mostly_home', label: 'Mostly home-cooked meals', cups: 6 },
  { value: 'irregular_fast', label: 'Irregular / takeout & quick snacks', cups: 4 },
  { value: 'low_hydration', label: 'Skipped meals or low water', cups: 3 },
];

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function InteractiveHealthGreeting({
  initialProfile,
  initialWellnessProfile,
  onComplete,
}: InteractiveHealthGreetingProps) {
  // 0: Name & City | 1: Feeling | 2: Sleep | 3: Health/Symptoms | 4: Stress | 5: Diet & Water | 6: Summary
  const [step, setStep] = useState(0);
  const [userName, setUserName] = useState(initialWellnessProfile.userName || '');
  const [city, setCity] = useState(initialProfile.city || 'New Delhi');
  const [cityError, setCityError] = useState('');

  const [feeling, setFeeling] = useState<MoodFeeling>('calm');
  const [sleepHours, setSleepHours] = useState<number>(7);
  const [sleepQuality, setSleepQuality] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [symptoms, setSymptoms] = useState<HealthSymptom[]>(['none']);
  const [stressLevel, setStressLevel] = useState<1 | 2 | 3 | 4 | 5>(2);
  const [stressNote, setStressNote] = useState('');
  const [dietHabit, setDietHabit] = useState<DietHabitLevel>('mostly_home');
  const [hydrationCups, setHydrationCups] = useState<number>(6);

  const [chatLog, setChatLog] = useState<GreetingTurn[]>(() => [
    {
      id: 'ai-greet-0',
      sender: 'ai',
      text: `${getTimeGreeting()}! I’m your BreatheBetter AI health friend & personal wellness guide. Before we dive into today’s air quality, I’d love to check in on how you’re sleeping, feeling, and holding up — so I can tailor your weekly health score, daily health cycle, and diet & stress tips just for you. What should I call you, and which city are you in?`,
    },
  ]);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [chatLog.length, step]);

  const pushExchange = (userText: string, aiFollowUp: string) => {
    setChatLog((prev) => [
      ...prev,
      { id: `u-${Date.now()}-${Math.random()}`, sender: 'user', text: userText },
      { id: `a-${Date.now() + 1}-${Math.random()}`, sender: 'ai', text: aiFollowUp },
    ]);
  };

  const displayName = sanitizeUserName(userName) || 'friend';

  const handleStep0Submit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedCity = sanitizeCityInput(city);
    if (cleanedCity.length < 2) {
      setCityError('Please enter your city (at least 2 characters) or tap one below.');
      return;
    }
    setCity(cleanedCity);
    setCityError('');
    const cleanName = sanitizeUserName(userName);
    const intro = cleanName ? `I’m ${cleanName}, checking in from ${cleanedCity}.` : `Checking in from ${cleanedCity}.`;
    pushExchange(
      intro,
      `So good to meet you, ${cleanName || 'friend'}! Let’s check in on your body and mind first. Honestly, how are you feeling today?`
    );
    setStep(1);
  };

  const handlePickFeeling = (val: MoodFeeling, replyText: string) => {
    setFeeling(val);
    const empathy =
      val === 'stressed'
        ? `I hear you, ${displayName} — carrying heavy stress is exhausting, especially when city air isn't helping. `
        : val === 'tired' || val === 'under_weather'
          ? `Thanks for being honest, ${displayName} — let’s be gentle with your energy today. `
          : `Love hearing that, ${displayName}! Let’s help you protect that steady energy. `;
    pushExchange(
      replyText,
      `${empathy}How did you sleep last night? Pick a quick option or adjust your hours and rest quality below.`
    );
    setStep(2);
  };

  const handleConfirmSleep = () => {
    const sleepMsg = `I got about ${sleepHours} hours of sleep (rest quality ${sleepQuality}/5).`;
    const aiReply =
      sleepHours < 6.5 || sleepQuality <= 2
        ? `Oof, ${sleepHours} hours leaves your body working overtime to recover — we’ll factor that right into your daily health cycle and sleep plan. Next, how is your body and breathing feeling today? Tap any symptoms you’ve noticed.`
        : `${sleepHours} hours gives you a solid recovery foundation! Next, how is your body and breathing feeling today? Tap any symptoms you’ve noticed (or “Feeling clear”).`;
    pushExchange(sleepMsg, aiReply);
    setStep(3);
  };

  const toggleSymptom = (val: HealthSymptom) => {
    if (val === 'none') {
      setSymptoms(['none']);
      return;
    }
    setSymptoms((prev) => {
      const withoutNone = prev.filter((s) => s !== 'none');
      const next = withoutNone.includes(val)
        ? withoutNone.filter((s) => s !== val)
        : [...withoutNone, val];
      return next.length === 0 ? ['none'] : next;
    });
  };

  const handleConfirmSymptoms = () => {
    const active = symptoms.filter((s) => s !== 'none');
    const symMsg =
      active.length === 0
        ? 'Breathing clear — no symptoms today.'
        : `Noticing: ${active.map((s) => SYMPTOM_LABELS[s]).join(', ')}.`;
    const aiReply =
      active.length > 0
        ? `Got it — I’ve noted that so we can watch how air pollution links to those symptoms across your week. Now let’s talk about your mind: how much stress are you taking on right now? Feel free to tell me what’s on your mind too.`
        : `Glad your airways feel clear today! Now let’s check your mental load — how much stress are you taking on right now?`;
    pushExchange(symMsg, aiReply);
    setStep(4);
  };

  const handleConfirmStress = () => {
    const noteTrimmed = stressNote.trim();
    const userMsg = noteTrimmed
      ? `Stress is ${stressLevel}/5 — ${noteTrimmed}`
      : `My stress feels around ${stressLevel}/5 right now.`;
    const aiReply =
      stressLevel >= 4
        ? `Thank you for sharing that with me, ${displayName}. High stress and urban pollution both trigger inflammation, so I’ll put together calm nervous-system resets for you. Last question: how have your meals and water intake been lately?`
        : `Noted! One last thing so I can give you doctor-style nutrition tips: how have your meals and daily hydration been lately?`;
    pushExchange(userMsg, aiReply);
    setStep(5);
  };

  const handleConfirmDiet = () => {
    const userMsg = `${DIET_LABELS[dietHabit]}, drinking roughly ${hydrationCups} cups of water a day.`;
    pushExchange(
      userMsg,
      `All saved, ${displayName}! I’ve built your baseline Health Score, mapped your 24-hour Daily Health Cycle, and prepared your personalized doctor-style diet & stress adjustments. Ready to explore?`
    );
    setStep(6);
  };

  const draftCheckIn: HealthCheckInEntry = useMemo(
    () => ({
      id: `checkin-${getTodayDateKey()}`,
      date: getTodayDateKey(),
      sleepHours,
      sleepQuality,
      feeling,
      stressLevel,
      symptoms,
      dietHabit,
      hydrationCups,
      note: stressNote.trim() ? stressNote.trim().slice(0, 240) : undefined,
      matchedAqi: null,
      isSample: false,
    }),
    [sleepHours, sleepQuality, feeling, stressLevel, symptoms, dietHabit, hydrationCups, stressNote]
  );

  const previewScore = useMemo(() => calculateDailyHealthScore(draftCheckIn), [draftCheckIn]);
  const previewBand = useMemo(() => classifyHealthScore(previewScore), [previewScore]);
  const previewGuidance = useMemo(
    () => buildDoctorLifestyleGuidance(draftCheckIn, null, city),
    [draftCheckIn, city]
  );

  const finishGreeting = (destination: 'health' | 'dashboard') => {
    const cleanedCity = sanitizeCityInput(city) || 'New Delhi';
    const wellnessProfile: WellnessProfile = {
      userName: sanitizeUserName(userName) || 'Friend',
      completedFirstGreeting: true,
      lastCheckInDate: draftCheckIn.date,
    };
    onComplete({
      city: cleanedCity,
      wellnessProfile,
      checkIn: draftCheckIn,
      destination,
    });
  };

  const progressPct = Math.round(((step + 1) / 7) * 100);

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto overflow-x-hidden bg-[#04131c] text-white"
      data-testid="interactive-health-greeting"
    >
      {/* Serene Environmental Atmospheric Backdrop */}
      <div className="fixed inset-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <Image
          src={morningBg}
          alt=""
          fill
          referrerPolicy="no-referrer"
          className="object-cover object-center opacity-20 scale-105"
          style={{ filter: 'saturate(0.85) brightness(0.6) blur(12px)' }}
          sizes="100vw"
        />
        <div
          className="absolute inset-0"
          style={{
            background: `
              radial-gradient(60% 50% at 15% 10%, rgba(52, 211, 153, 0.22) 0%, transparent 65%),
              radial-gradient(56% 48% at 85% 18%, rgba(56, 189, 248, 0.20) 0%, transparent 64%),
              radial-gradient(60% 45% at 50% 96%, rgba(16, 185, 129, 0.16) 0%, transparent 62%),
              linear-gradient(180deg, rgba(4, 19, 28, 0.78) 0%, rgba(5, 22, 32, 0.88) 55%, rgba(3, 14, 22, 0.96) 100%)
            `,
          }}
        />
      </div>

      {/* Full-Screen Interactive Friend-Doctor Shell */}
      <div className="relative z-10 min-h-[100dvh] flex flex-col max-w-3xl mx-auto px-4 sm:px-8">
        {/* Top Minimal Header */}
        <header className="pt-5 sm:pt-6 pb-3 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-2xl flex items-center justify-center border border-emerald-300/45 bg-emerald-400/18 backdrop-blur-md"
                style={{ boxShadow: '0 0 18px rgba(52, 211, 153, 0.26)' }}
              >
                <HeartPulse className="w-5 h-5 text-emerald-200" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white leading-none">
                  BreatheBetter AI Companion
                </p>
                <p className="text-[11px] text-white/65 mt-1 leading-none">
                  Personal Health, Sleep & Clean-Air Friend
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-white/10 border border-white/18 text-xs font-medium text-white/85 tabular-nums">
                {step < 6 ? `Check-in ${step + 1} of 6` : 'Summary Ready'}
              </span>
              {step < 6 && (
                <button
                  type="button"
                  onClick={() => finishGreeting('dashboard')}
                  className="text-xs text-white/65 hover:text-white px-2.5 py-1 rounded-full hover:bg-white/10 transition cursor-pointer"
                >
                  Skip to app
                </button>
              )}
            </div>
          </div>

          <div
            className="w-full h-1.5 rounded-full bg-white/12 overflow-hidden"
            role="progressbar"
            aria-label="Health greeting progress"
            aria-valuemin={1}
            aria-valuemax={7}
            aria-valuenow={step + 1}
          >
            <motion.div
              className="h-full rounded-full"
              style={{ background: 'linear-gradient(90deg, #34d399 0%, #38bdf8 100%)' }}
              initial={false}
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            />
          </div>
        </header>

        {/* Conversational Stream */}
        <main className="flex-1 py-3 space-y-3.5 overflow-y-auto">
          <div className="space-y-3" aria-live="polite">
            {chatLog.map((turn) => (
              <motion.div
                key={turn.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
                className={`flex ${turn.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[88%] sm:max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    turn.sender === 'user'
                      ? 'bg-emerald-400/24 border border-emerald-300/40 text-white rounded-br-sm'
                      : 'bg-white/11 border border-white/18 text-white/95 backdrop-blur-xl rounded-bl-sm'
                  }`}
                >
                  {turn.sender === 'ai' && (
                    <p className="text-[10.5px] font-semibold uppercase tracking-wider text-emerald-300/90 mb-1 flex items-center gap-1">
                      <Sparkles className="w-3 h-3" aria-hidden="true" />
                      BreatheBetter Companion
                    </p>
                  )}
                  <p>{turn.text}</p>
                </div>
              </motion.div>
            ))}
          </div>

          {/* Interactive Response Panel for the Current Conversational Question */}
          <div
            className="rounded-3xl border border-white/20 p-4 sm:p-5 space-y-4 mt-4"
            style={{
              background:
                'linear-gradient(180deg, rgba(255,255,255,0.13) 0%, rgba(255,255,255,0.06) 100%)',
              backdropFilter: 'blur(24px)',
            }}
          >
            {/* STEP 0: Name & City */}
            {step === 0 && (
              <form onSubmit={handleStep0Submit} className="space-y-4" noValidate>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label htmlFor="greeting-name" className="block text-xs font-medium text-white/80">
                      Your first name (optional)
                    </label>
                    <input
                      id="greeting-name"
                      type="text"
                      value={userName}
                      onChange={(e) => setUserName(e.target.value)}
                      placeholder="e.g., Maya, Alex, Aarav"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/20 text-sm text-white placeholder:text-white/50 focus:outline-none focus:border-emerald-300/80"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="greeting-city" className="block text-xs font-medium text-white/80">
                      Your city (for live AQI impact)
                    </label>
                    <div className="relative">
                      <MapPin
                        className="w-4 h-4 text-emerald-300 absolute left-3 top-1/2 -translate-y-1/2"
                        aria-hidden="true"
                      />
                      <input
                        id="greeting-city"
                        type="text"
                        value={city}
                        onChange={(e) => {
                          setCity(e.target.value);
                          if (cityError) setCityError('');
                        }}
                        placeholder="e.g., London, New Delhi"
                        className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-white/10 border border-white/20 text-sm text-white placeholder:text-white/50 focus:outline-none focus:border-emerald-300/80"
                      />
                    </div>
                  </div>
                </div>

                {cityError && (
                  <p role="alert" className="text-xs text-rose-200">
                    {cityError}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_CITIES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => {
                          setCity(c);
                          setCityError('');
                        }}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer ${
                          city.trim().toLowerCase() === c.toLowerCase()
                            ? 'bg-white text-[#04131c] border-white'
                            : 'bg-white/10 text-white/85 border-white/18 hover:bg-white/18'
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-[#04131c] text-sm font-semibold hover:bg-emerald-50 transition cursor-pointer ml-auto"
                  >
                    <span>Start Check-In</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </form>
            )}

            {/* STEP 1: How Are You Feeling Today? */}
            {step === 1 && (
              <div className="space-y-3">
                <p className="text-xs font-medium text-white/75">
                  Tap how you’re feeling right now:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {FEELING_CARDS.map((card) => (
                    <button
                      key={card.value}
                      type="button"
                      onClick={() => handlePickFeeling(card.value, card.reply)}
                      className="text-left px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/18 hover:border-emerald-300/60 text-sm font-medium text-white transition flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span>{card.label}</span>
                      <ArrowRight className="w-4 h-4 text-white/60" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* STEP 2: Sleep Last Night */}
            {step === 2 && (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  {SLEEP_PRESETS.map((preset) => {
                    const active = sleepHours === preset.hours && sleepQuality === preset.quality;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setSleepHours(preset.hours);
                          setSleepQuality(preset.quality);
                        }}
                        className={`px-3.5 py-2 rounded-full text-xs font-medium border transition cursor-pointer ${
                          active
                            ? 'bg-white text-[#04131c] border-white'
                            : 'bg-white/10 text-white border-white/18 hover:bg-white/18'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="greeting-sleep-hours" className="text-xs font-medium text-white/85 flex justify-between">
                      <span className="flex items-center gap-1.5">
                        <Moon className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
                        Hours slept
                      </span>
                      <strong className="tabular-nums text-white">{sleepHours} hrs</strong>
                    </label>
                    <input
                      id="greeting-sleep-hours"
                      type="range"
                      min={3.5}
                      max={11}
                      step={0.5}
                      value={sleepHours}
                      onChange={(e) => setSleepHours(Number(e.target.value))}
                      className="w-full accent-emerald-400"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-xs font-medium text-white/85 block">
                      How rested did you wake up?
                    </span>
                    <div className="flex gap-1.5">
                      {([1, 2, 3, 4, 5] as const).map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => setSleepQuality(q)}
                          aria-pressed={sleepQuality === q}
                          className={`flex-1 py-2 rounded-xl border text-xs font-semibold transition cursor-pointer tabular-nums ${
                            sleepQuality === q
                              ? 'bg-emerald-400 text-[#04131c] border-emerald-200'
                              : 'bg-white/10 text-white border-white/18 hover:bg-white/18'
                          }`}
                        >
                          {q}/5
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleConfirmSleep}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-[#04131c] text-sm font-semibold hover:bg-emerald-50 transition cursor-pointer"
                  >
                    <span>Share Sleep</span>
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: Physical Health & Breathing Symptoms */}
            {step === 3 && (
              <div className="space-y-4">
                <p className="text-xs font-medium text-white/80 flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
                  Select any symptoms you’ve noticed today (multi-select):
                </p>
                <div className="flex flex-wrap gap-2">
                  {SYMPTOM_OPTIONS.map((opt) => {
                    const active = symptoms.includes(opt.value);
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => toggleSymptom(opt.value)}
                        aria-pressed={active}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium border transition cursor-pointer ${
                          active
                            ? 'bg-emerald-400 text-[#04131c] border-emerald-200 font-semibold'
                            : 'bg-white/10 text-white border-white/18 hover:bg-white/18'
                        }`}
                      >
                        {active && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleConfirmSymptoms}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-[#04131c] text-sm font-semibold hover:bg-emerald-50 transition cursor-pointer"
                  >
                    <span>Continue</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 4: Stress Level & Friendly Note */}
            {step === 4 && (
              <div className="space-y-4">
                <p className="text-xs font-medium text-white/80 flex items-center gap-1.5">
                  <Brain className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
                  How heavy is your stress today?
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                  {STRESS_OPTIONS.map((opt) => {
                    const active = stressLevel === opt.level;
                    return (
                      <button
                        key={opt.level}
                        type="button"
                        onClick={() => setStressLevel(opt.level)}
                        aria-pressed={active}
                        className={`text-left p-2.5 rounded-2xl border transition cursor-pointer ${
                          active
                            ? 'bg-white/22 border-emerald-300/80 text-white'
                            : 'bg-white/8 border-white/16 text-white/85 hover:bg-white/14'
                        }`}
                      >
                        <p className="text-xs font-semibold">{opt.label}</p>
                        <p className="text-[10.5px] text-white/65 mt-0.5 leading-snug">{opt.desc}</p>
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="greeting-stress-note" className="block text-xs text-white/75">
                    Want to vent or share what’s stressing you? (optional)
                  </label>
                  <input
                    id="greeting-stress-note"
                    type="text"
                    value={stressNote}
                    onChange={(e) => setStressNote(e.target.value)}
                    placeholder="e.g., Long work deadlines, poor sleep, heavy traffic commute..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/20 text-sm text-white placeholder:text-white/50 focus:outline-none focus:border-emerald-300/80"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleConfirmStress}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-[#04131c] text-sm font-semibold hover:bg-emerald-50 transition cursor-pointer"
                  >
                    <span>Share Stress Level</span>
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 5: Diet & Hydration */}
            {step === 5 && (
              <div className="space-y-4">
                <p className="text-xs font-medium text-white/80 flex items-center gap-1.5">
                  <Utensils className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
                  How have your meals & water intake been lately?
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {DIET_OPTIONS.map((opt) => {
                    const active = dietHabit === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          setDietHabit(opt.value);
                          setHydrationCups(opt.cups);
                        }}
                        aria-pressed={active}
                        className={`text-left px-4 py-3 rounded-2xl border text-xs sm:text-sm font-medium transition cursor-pointer ${
                          active
                            ? 'bg-white/22 border-emerald-300/80 text-white'
                            : 'bg-white/8 border-white/16 text-white/85 hover:bg-white/15'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="greeting-water" className="text-xs font-medium text-white/85 flex justify-between">
                    <span>Daily water intake</span>
                    <strong className="tabular-nums text-white">{hydrationCups} cups / day</strong>
                  </label>
                  <input
                    id="greeting-water"
                    type="range"
                    min={1}
                    max={12}
                    step={1}
                    value={hydrationCups}
                    onChange={(e) => setHydrationCups(Number(e.target.value))}
                    className="w-full accent-sky-400"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleConfirmDiet}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-[#04131c] text-sm font-semibold hover:bg-emerald-50 transition cursor-pointer"
                  >
                    <span>Build My Health Snapshot</span>
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 6: Personalized Snapshot Summary & Launch */}
            {step === 6 && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/10 border border-white/18 p-4">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-emerald-200/90">
                      Your Baseline Health Score
                    </p>
                    <div className="flex items-baseline gap-2 mt-1 tabular-nums">
                      <span
                        className="text-4xl font-semibold leading-none"
                        style={{ color: previewBand.colorHex }}
                        data-testid="greeting-health-score"
                      >
                        {previewScore}
                      </span>
                      <span className="text-sm text-white/65">/ 100</span>
                      <span
                        className={`ml-1 px-2.5 py-0.5 rounded-full border text-xs font-semibold ${previewBand.pillClass}`}
                      >
                        {previewBand.label}
                      </span>
                    </div>
                  </div>
                  <div className="text-xs text-white/80 space-y-1">
                    <p>
                      <strong className="text-white">Sleep:</strong> {sleepHours}h ({sleepQuality}/5)
                    </p>
                    <p>
                      <strong className="text-white">Mood & Stress:</strong>{' '}
                      {FEELING_LABELS[feeling]} · {stressLevel}/5
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-2xl bg-white/8 border border-white/14 p-3.5 space-y-1">
                    <p className="font-semibold text-emerald-200 flex items-center gap-1.5">
                      <Utensils className="w-3.5 h-3.5" aria-hidden="true" />
                      First Diet Focus
                    </p>
                    <p className="font-medium text-white">{previewGuidance.dietChanges[0]?.title}</p>
                    <p className="text-white/75 leading-relaxed">
                      {previewGuidance.dietChanges[0]?.detail}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white/8 border border-white/14 p-3.5 space-y-1">
                    <p className="font-semibold text-sky-200 flex items-center gap-1.5">
                      <Brain className="w-3.5 h-3.5" aria-hidden="true" />
                      First Stress & Sleep Focus
                    </p>
                    <p className="font-medium text-white">
                      {previewGuidance.stressGuidance[0]?.title}
                    </p>
                    <p className="text-white/75 leading-relaxed">
                      {previewGuidance.stressGuidance[0]?.detail}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => finishGreeting('dashboard')}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/18 border border-white/20 text-xs sm:text-sm font-medium text-white transition cursor-pointer"
                  >
                    <Wind className="w-4 h-4" aria-hidden="true" />
                    <span>Explore Air Dashboard</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => finishGreeting('health')}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-sm font-semibold text-[#04131c] bg-gradient-to-r from-emerald-300 via-teal-200 to-sky-200 hover:brightness-105 transition shadow-[0_0_24px_rgba(52,211,153,0.35)] cursor-pointer"
                  >
                    <HeartPulse className="w-4 h-4" aria-hidden="true" />
                    <span>Open My Health Hub & Chat</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <div ref={scrollEndRef} />
        </main>

        {/* Privacy Footer */}
        <footer className="py-3 border-t border-white/12 flex items-center justify-between text-[11px] text-white/60">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
            Saved privately on your device · Educational wellness guidance
          </span>
          <span className="hidden sm:inline">{city}</span>
        </footer>
      </div>
    </div>
  );
}
