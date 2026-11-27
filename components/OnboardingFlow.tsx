'use client';

import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Baby,
  Bike,
  Building2,
  Car,
  Check,
  Coins,
  Fan,
  Footprints,
  GraduationCap,
  HardHat,
  HeartHandshake,
  Home,
  Laptop,
  Leaf,
  MapPin,
  Pencil,
  School,
  ShieldCheck,
  Sparkles,
  Sun,
  TrainFront,
  Trees,
  Users,
  Wallet,
  Wind,
} from 'lucide-react';
import morningBg from '@/src/assets/images/morning_horizon_sky_1795718077250.jpg';
import type {
  AirQualityBudget,
  DailyRoutineType,
  HouseholdMemberGroup,
  HouseholdType,
  IndoorFacility,
  OutdoorActivityFrequency,
  TravelMethod,
  UserProfile,
} from '@/lib/types';
import {
  buildOnboardingSummary,
  sanitizeAndBuildProfile,
  sanitizeCityInput,
} from '@/lib/onboarding-profile';

interface OnboardingFlowProps {
  initialProfile: UserProfile;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onComplete: (profile: UserProfile) => void;
}

const QUICK_CITIES = [
  'New Delhi',
  'Central Jakarta',
  'London',
  'Los Angeles',
  'Lahore',
  'Singapore',
];

const HOUSEHOLD_OPTIONS: Array<{
  value: HouseholdType;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    value: 'family',
    label: 'Family household',
    desc: 'Shared daily routines for parents, children, or multi-generational homes',
    icon: Users,
  },
  {
    value: 'individual',
    label: 'Living solo',
    desc: 'Personal commute timing, outdoor workouts, and apartment air care',
    icon: Home,
  },
  {
    value: 'students',
    label: 'Students / shared home',
    desc: 'Campus travel, dorm or roommate spaces, and low-cost indoor habits',
    icon: GraduationCap,
  },
  {
    value: 'elderly',
    label: 'Elderly household',
    desc: 'Gentler AQI safety thresholds and calm overnight bedroom air quality',
    icon: HeartHandshake,
  },
];

const MEMBER_OPTIONS: Array<{
  value: HouseholdMemberGroup;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    value: 'adults',
    label: 'Adults',
    desc: 'Standard daily exposure & commute protection',
    icon: Users,
  },
  {
    value: 'young_children',
    label: 'Infants & young children',
    desc: 'Stricter outdoor play limits and clean nursery air',
    icon: Baby,
  },
  {
    value: 'school_kids',
    label: 'School-age children',
    desc: 'Safer school drop-offs, pickup timing, and sports checks',
    icon: School,
  },
  {
    value: 'elderly',
    label: 'Older adults (65+)',
    desc: 'Lower pollution risk thresholds and quiet indoor routines',
    icon: HeartHandshake,
  },
  {
    value: 'sensitive_lungs',
    label: 'Asthma, allergies, or sensitive lungs',
    desc: 'Early haze warnings, dust control, and mask alerts',
    icon: Activity,
  },
];

const ROUTINE_OPTIONS: Array<{
  value: DailyRoutineType;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    value: 'office',
    label: 'Office commuter',
    desc: 'Morning and evening travel during peak traffic hours',
    icon: Building2,
  },
  {
    value: 'school',
    label: 'School schedule',
    desc: 'Morning drop-offs, afternoon pickups, and outdoor play checks',
    icon: School,
  },
  {
    value: 'wfh',
    label: 'Work from home',
    desc: 'Mostly indoors with timed cross-ventilation and clean desk air',
    icon: Laptop,
  },
  {
    value: 'outdoor',
    label: 'Outdoor work',
    desc: 'Extended time outside with practical mask and break planning',
    icon: HardHat,
  },
];

const COMMUTE_OPTIONS: Array<{
  value: TravelMethod;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    value: 'public_transport',
    label: 'Public transit',
    desc: 'Metro, train, or bus commutes',
    icon: TrainFront,
  },
  {
    value: 'car',
    label: 'Car or rideshare',
    desc: 'Cabin recirculation & trip batching guidance',
    icon: Car,
  },
  {
    value: 'two_wheeler',
    label: 'Two-wheeler',
    desc: 'Direct traffic exposure protection for scooters & bikes',
    icon: Wind,
  },
  {
    value: 'walking',
    label: 'Walking',
    desc: 'Cleaner side-street routes and timing windows',
    icon: Footprints,
  },
  {
    value: 'bicycle',
    label: 'Bicycle',
    desc: 'Smog-aware cycling safety & low-traffic timing',
    icon: Bike,
  },
];

const OUTDOOR_OPTIONS: Array<{
  value: OutdoorActivityFrequency;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    value: 'rarely',
    label: 'Mostly indoors',
    desc: 'Short errands only; indoor air quality is the priority',
    icon: Home,
  },
  {
    value: 'few_times_week',
    label: '2–3 times a week',
    desc: 'Regular parks, errands, or casual neighborhood walks',
    icon: Trees,
  },
  {
    value: 'daily_walks',
    label: 'Daily walks & outdoor time',
    desc: 'Daily walking, kids’ playtime, or pet walks outdoors',
    icon: Footprints,
  },
  {
    value: 'daily_exercise',
    label: 'Daily outdoor exercise',
    desc: 'Running, cycling, or sports where breathing rate climbs',
    icon: Sun,
  },
];

const FACILITY_OPTIONS: Array<{
  value: IndoorFacility;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    value: 'air_purifier',
    label: 'HEPA air purifier',
    desc: 'Portable filtration unit for bedroom or living room',
    icon: Wind,
  },
  {
    value: 'exhaust_fan',
    label: 'Kitchen exhaust fan',
    desc: 'Vents cooking smoke and fine particles outdoors',
    icon: Fan,
  },
  {
    value: 'ventilation',
    label: 'Cross-ventilation windows',
    desc: 'Windows on opposite sides for fresh-air flushing',
    icon: Sparkles,
  },
  {
    value: 'balcony',
    label: 'Balcony or terrace',
    desc: 'Semi-outdoor home area for cleaner air breaks',
    icon: Trees,
  },
  {
    value: 'plants',
    label: 'Indoor plants',
    desc: 'Noted for comfort alongside real filtration habits',
    icon: Leaf,
  },
];

const BUDGET_OPTIONS: Array<{
  value: AirQualityBudget;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    value: 'zero_low_cost',
    label: 'No extra spend · Free habits',
    desc: 'Timing, wet-mopping, window sealing, and zero-cost routines',
    icon: Leaf,
  },
  {
    value: 'under_25',
    label: 'Under $25 / month',
    desc: 'Fitted N95 masks, door draft strips, or DIY box-fan filters',
    icon: Coins,
  },
  {
    value: '25_to_75',
    label: '$25 – $75 / month',
    desc: 'HEPA filter replacements, indoor AQI monitor, or room upgrades',
    icon: Wallet,
  },
  {
    value: 'over_75',
    label: '$75+ / month',
    desc: 'Multi-room HEPA filtration and full home air-care setup',
    icon: ShieldCheck,
  },
];

const QUESTION_STEPS = [
  {
    eyebrow: 'Location',
    title: 'Where do you live?',
    subtitle: 'We sync live local AQI, 7-day history, and sky conditions to your city.',
    optional: false,
  },
  {
    eyebrow: 'Household',
    title: 'What best describes your household?',
    subtitle: 'Helps tailor daily air-safety advice to how your home runs.',
    optional: true,
  },
  {
    eyebrow: 'Household Members',
    title: 'Who are we protecting at home?',
    subtitle: 'Select all that apply so Family Shield calibrates sensitivity accurately.',
    optional: true,
  },
  {
    eyebrow: 'Daily Rhythm',
    title: 'What does your typical day look like?',
    subtitle: 'Shapes your morning, afternoon, and evening pollution-safe plan.',
    optional: true,
  },
  {
    eyebrow: 'Commute',
    title: 'How do you usually get around?',
    subtitle: 'Tailors safer travel habits and lower-exposure commute guidance.',
    optional: true,
  },
  {
    eyebrow: 'Outdoor Time',
    title: 'How often are you active outdoors?',
    subtitle: 'Helps us highlight the cleanest daily time windows for your movement.',
    optional: true,
  },
  {
    eyebrow: 'Home Setup',
    title: 'What indoor facilities do you have?',
    subtitle: 'Select any you own — we always include practical zero-cost options too.',
    optional: true,
  },
  {
    eyebrow: 'Clean-Air Budget',
    title: 'What’s your monthly budget for air care?',
    subtitle: 'Keeps every recommendation realistic and respectful of your budget.',
    optional: true,
  },
] as const;

const TOTAL_QUESTIONS = QUESTION_STEPS.length; // 8 questions
const SUMMARY_STEP = TOTAL_QUESTIONS; // Step index 8 = Summary screen

export default function OnboardingFlow({
  initialProfile,
  onComplete,
}: OnboardingFlowProps) {
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);

  const isReturningUser = Boolean(initialProfile.onboardingCompleted);

  const [city, setCity] = useState(initialProfile.city || 'New Delhi');
  const [cityError, setCityError] = useState('');
  const [householdType, setHouseholdType] = useState<HouseholdType | undefined>(
    isReturningUser ? initialProfile.householdType : undefined
  );
  const [householdMembers, setHouseholdMembers] = useState<HouseholdMemberGroup[]>(() => {
    if (!isReturningUser) return [];
    if (initialProfile.householdMembers && initialProfile.householdMembers.length > 0) {
      return initialProfile.householdMembers;
    }
    const inferred: HouseholdMemberGroup[] = [];
    if (initialProfile.concerns.includes('children')) inferred.push('school_kids');
    if (initialProfile.concerns.includes('elderly_members')) inferred.push('elderly');
    if (initialProfile.concerns.includes('allergies')) inferred.push('sensitive_lungs');
    return inferred;
  });
  const [dailyRoutine, setDailyRoutine] = useState<DailyRoutineType | undefined>(
    isReturningUser ? initialProfile.dailyRoutine : undefined
  );
  const [travelMethod, setTravelMethod] = useState<TravelMethod | undefined>(
    isReturningUser ? initialProfile.travelMethod : undefined
  );
  const [outdoorActivity, setOutdoorActivity] = useState<OutdoorActivityFrequency | undefined>(
    isReturningUser ? initialProfile.outdoorActivity : undefined
  );
  const [facilities, setFacilities] = useState<IndoorFacility[]>(
    isReturningUser ? initialProfile.facilities || [] : []
  );
  const [monthlyBudget, setMonthlyBudget] = useState<AirQualityBudget | undefined>(
    isReturningUser ? initialProfile.monthlyBudget : undefined
  );

  const isSummary = step === SUMMARY_STEP;
  const currentMeta = !isSummary ? QUESTION_STEPS[step] : null;

  const builtProfile = useMemo(
    () =>
      sanitizeAndBuildProfile({
        city,
        householdType,
        householdMembers,
        dailyRoutine,
        travelMethod,
        outdoorActivity,
        facilities,
        monthlyBudget,
        existingConcerns: isReturningUser ? initialProfile.concerns : [],
      }),
    [
      city,
      householdType,
      householdMembers,
      dailyRoutine,
      travelMethod,
      outdoorActivity,
      facilities,
      monthlyBudget,
      isReturningUser,
      initialProfile.concerns,
    ]
  );

  const summary = useMemo(() => buildOnboardingSummary(builtProfile), [builtProfile]);

  const progressPct = isSummary
    ? 100
    : Math.round(((step + 1) / (TOTAL_QUESTIONS + 1)) * 100);

  const toggleMember = (val: HouseholdMemberGroup) => {
    setHouseholdMembers((prev) =>
      prev.includes(val) ? prev.filter((item) => item !== val) : [...prev, val]
    );
  };

  const toggleFacility = (val: IndoorFacility) => {
    setFacilities((prev) =>
      prev.includes(val) ? prev.filter((item) => item !== val) : [...prev, val]
    );
  };

  const goToStep = (target: number) => {
    setDirection(target >= step ? 1 : -1);
    setStep(target);
  };

  const handleContinue = () => {
    if (step === 0) {
      const cleaned = sanitizeCityInput(city);
      if (cleaned.length < 2) {
        setCityError('Please enter your city name (at least 2 characters) or pick one below.');
        return;
      }
      setCity(cleaned);
      setCityError('');
    }
    if (step < SUMMARY_STEP) {
      goToStep(step + 1);
    } else {
      onComplete(builtProfile);
    }
  };

  const handleBack = () => {
    if (step > 0) {
      goToStep(step - 1);
    }
  };

  const handleSkip = () => {
    // Clear optional selection if user explicitly skips the current question
    if (step === 1) setHouseholdType(undefined);
    if (step === 2) setHouseholdMembers([]);
    if (step === 3) setDailyRoutine(undefined);
    if (step === 4) setTravelMethod(undefined);
    if (step === 5) setOutdoorActivity(undefined);
    if (step === 6) setFacilities([]);
    if (step === 7) setMonthlyBudget(undefined);

    if (step < SUMMARY_STEP) {
      goToStep(step + 1);
    }
  };

  const handleCreatePlan = () => {
    onComplete(builtProfile);
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto overflow-x-hidden bg-[#04131c] text-white"
      data-testid="onboarding-flow"
    >
      {/* Soft Environmental Atmospheric Gradient & Subtle Horizon Wash */}
      <div className="fixed inset-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <Image
          src={morningBg}
          alt=""
          fill
          referrerPolicy="no-referrer"
          className="object-cover object-center opacity-22 scale-105"
          style={{ filter: 'saturate(0.85) brightness(0.62) blur(10px)' }}
          sizes="100vw"
        />
        <div
          className="absolute inset-0"
          style={{
            background: `
              radial-gradient(62% 52% at 14% 12%, rgba(45, 212, 191, 0.22) 0%, transparent 65%),
              radial-gradient(56% 50% at 86% 18%, rgba(56, 189, 248, 0.20) 0%, transparent 64%),
              radial-gradient(60% 48% at 50% 96%, rgba(16, 185, 129, 0.16) 0%, transparent 62%),
              linear-gradient(180deg, rgba(4, 19, 28, 0.72) 0%, rgba(5, 24, 34, 0.84) 55%, rgba(3, 15, 23, 0.94) 100%)
            `,
          }}
        />
      </div>

      {/* Full-Screen Minimalist Vertical Shell */}
      <div className="relative z-10 min-h-[100dvh] flex flex-col">
        {/* Top Minimal Header & Animated Progress Track */}
        <header className="w-full max-w-3xl mx-auto px-5 sm:px-8 pt-5 sm:pt-7 pb-2.5 space-y-3.5">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-2xl flex flex-col items-center justify-center border border-white/28 relative"
                style={{
                  background:
                    'linear-gradient(155deg, rgba(255,255,255,0.22), rgba(255,255,255,0.07))',
                  backdropFilter: 'blur(16px)',
                  boxShadow: '0 0 18px rgba(52, 211, 153, 0.28)',
                }}
              >
                <span
                  className="absolute inset-[2px] rounded-[13px] border border-emerald-300/70 pointer-events-none"
                  aria-hidden="true"
                />
                <Wind className="w-4 h-4 text-white" aria-hidden="true" />
                <span className="text-[7.5px] font-bold tracking-wider text-white leading-none mt-0.5">
                  AQI
                </span>
              </div>
              <div>
                <p className="text-sm font-semibold tracking-tight text-white leading-none">
                  BreatheBetter AI
                </p>
                <p className="text-[11px] text-white/65 mt-1 leading-none">
                  Personal Clean-Air Setup
                </p>
              </div>
            </div>

            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/16 backdrop-blur-md text-xs font-medium text-white/90 tabular-nums">
              <span>{isSummary ? 'Summary' : `Step ${step + 1} of ${TOTAL_QUESTIONS}`}</span>
            </div>
          </div>

          {/* Smooth Animated Progress Bar */}
          <div
            className="w-full h-1.5 rounded-full bg-white/12 overflow-hidden"
            role="progressbar"
            aria-label="Onboarding setup progress"
            aria-valuemin={1}
            aria-valuemax={TOTAL_QUESTIONS + 1}
            aria-valuenow={step + 1}
          >
            <motion.div
              className="h-full rounded-full"
              style={{
                background: 'linear-gradient(90deg, #34d399 0%, #38bdf8 100%)',
              }}
              initial={false}
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
            />
          </div>
        </header>

        {/* Centered Single-Question Stage */}
        <main className="flex-1 w-full max-w-3xl mx-auto px-5 sm:px-8 py-4 sm:py-5 flex flex-col justify-center">
          <AnimatePresence mode="wait" initial={false}>
            <motion.section
              key={step}
              initial={{ opacity: 0, x: direction * 26 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: direction * -26 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              aria-live="polite"
              className="w-full space-y-6"
            >
              {/* QUESTION STEPS 1–8 */}
              {!isSummary && currentMeta && (
                <>
                  <div className="space-y-2.5 max-w-xl">
                    <div className="flex items-center gap-2.5 text-xs">
                      <span className="font-semibold uppercase tracking-[0.14em] text-emerald-300/95">
                        {currentMeta.eyebrow}
                      </span>
                      <span className="text-white/35">·</span>
                      <span className="text-white/65">
                        {currentMeta.optional ? 'Optional' : 'Required'}
                      </span>
                    </div>
                    <h1 className="font-tight text-3xl sm:text-[42px] font-medium text-white leading-[1.12] tracking-tight">
                      {currentMeta.title}
                    </h1>
                    <p className="text-sm sm:text-base text-white/78 leading-relaxed">
                      {currentMeta.subtitle}
                    </p>
                  </div>

                  {/* Step 1: City or Location */}
                  {step === 0 && (
                    <div className="space-y-5">
                      <div
                        className="rounded-3xl p-5 sm:p-6 border border-white/20 space-y-4"
                        style={{
                          background:
                            'linear-gradient(180deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.06) 100%)',
                          backdropFilter: 'blur(24px)',
                        }}
                      >
                        <label
                          htmlFor="onboarding-city-input"
                          className="block text-xs font-medium text-white/80"
                        >
                          Enter your city or neighborhood
                        </label>
                        <div className="relative">
                          <MapPin
                            className="w-5 h-5 text-emerald-300 absolute left-4 top-1/2 -translate-y-1/2"
                            aria-hidden="true"
                          />
                          <input
                            id="onboarding-city-input"
                            type="text"
                            autoFocus
                            value={city}
                            onChange={(e) => {
                              setCity(e.target.value);
                              if (cityError) setCityError('');
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleContinue();
                              }
                            }}
                            placeholder="e.g., New Delhi, London, Los Angeles, Jakarta"
                            className="w-full pl-12 pr-4 py-4 rounded-2xl border border-white/22 bg-white/10 text-white placeholder:text-white/50 text-base focus:outline-none focus:border-emerald-300/80 focus:bg-white/14 transition"
                          />
                        </div>
                        {cityError && (
                          <p role="alert" className="text-xs text-rose-200">
                            {cityError}
                          </p>
                        )}

                        <div className="pt-1 space-y-2.5">
                          <p className="text-xs text-white/60">Quick select</p>
                          <div className="flex flex-wrap gap-2">
                            {QUICK_CITIES.map((c) => {
                              const active = city.trim().toLowerCase() === c.toLowerCase();
                              return (
                                <button
                                  key={c}
                                  type="button"
                                  onClick={() => {
                                    setCity(c);
                                    setCityError('');
                                  }}
                                  className={`px-4 py-2.5 rounded-full text-xs sm:text-sm font-medium border transition cursor-pointer ${
                                    active
                                      ? 'bg-white text-[#04131c] border-white shadow-sm'
                                      : 'bg-white/10 text-white border-white/18 hover:bg-white/18'
                                  }`}
                                >
                                  {c}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Step 2: Household Type */}
                  {step === 1 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {HOUSEHOLD_OPTIONS.map((opt) => {
                        const Icon = opt.icon;
                        const active = householdType === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setHouseholdType(opt.value)}
                            aria-pressed={active}
                            className={`group text-left p-5 rounded-3xl border transition-all duration-200 cursor-pointer backdrop-blur-xl ${
                              active
                                ? 'bg-white/22 border-emerald-300/80 shadow-[0_0_24px_rgba(52,211,153,0.16)]'
                                : 'bg-white/9 border-white/16 hover:bg-white/15 hover:border-white/30'
                            }`}
                          >
                            <div className="flex items-center justify-between mb-3.5">
                              <span
                                className={`w-10 h-10 rounded-2xl flex items-center justify-center border transition ${
                                  active
                                    ? 'bg-emerald-400 text-[#04131c] border-emerald-200'
                                    : 'bg-white/12 text-white border-white/18'
                                }`}
                              >
                                <Icon className="w-5 h-5" aria-hidden="true" />
                              </span>
                              <span
                                className={`w-6 h-6 rounded-full border flex items-center justify-center transition ${
                                  active
                                    ? 'bg-white border-white text-[#04131c]'
                                    : 'border-white/25 text-transparent'
                                }`}
                              >
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              </span>
                            </div>
                            <p className="text-base font-semibold text-white">{opt.label}</p>
                            <p className="text-xs sm:text-sm text-white/75 mt-1 leading-relaxed">
                              {opt.desc}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Step 3: Household Members (Multi-select) */}
                  {step === 2 && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {MEMBER_OPTIONS.map((opt) => {
                          const Icon = opt.icon;
                          const active = householdMembers.includes(opt.value);
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => toggleMember(opt.value)}
                              aria-pressed={active}
                              className={`text-left p-4 sm:p-5 rounded-3xl border transition-all duration-200 cursor-pointer backdrop-blur-xl flex items-start gap-3.5 ${
                                active
                                  ? 'bg-white/22 border-emerald-300/80 shadow-[0_0_20px_rgba(52,211,153,0.14)]'
                                  : 'bg-white/9 border-white/16 hover:bg-white/15 hover:border-white/30'
                              }`}
                            >
                              <span
                                className={`w-10 h-10 rounded-2xl flex items-center justify-center border shrink-0 transition ${
                                  active
                                    ? 'bg-emerald-400 text-[#04131c] border-emerald-200'
                                    : 'bg-white/12 text-white border-white/18'
                                }`}
                              >
                                <Icon className="w-5 h-5" aria-hidden="true" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <p className="text-sm sm:text-base font-semibold text-white">
                                    {opt.label}
                                  </p>
                                  <span
                                    className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition ${
                                      active
                                        ? 'bg-white border-white text-[#04131c]'
                                        : 'border-white/30 text-transparent'
                                    }`}
                                  >
                                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                  </span>
                                </div>
                                <p className="text-xs text-white/75 mt-1 leading-relaxed">
                                  {opt.desc}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                      <p className="text-xs text-white/60">
                        {householdMembers.length > 0
                          ? `${householdMembers.length} group${householdMembers.length > 1 ? 's' : ''} selected`
                          : 'You can pick multiple groups or skip this step.'}
                      </p>
                    </div>
                  )}

                  {/* Step 4: Daily Routine */}
                  {step === 3 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {ROUTINE_OPTIONS.map((opt) => {
                        const Icon = opt.icon;
                        const active = dailyRoutine === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setDailyRoutine(opt.value)}
                            aria-pressed={active}
                            className={`text-left p-5 rounded-3xl border transition-all duration-200 cursor-pointer backdrop-blur-xl ${
                              active
                                ? 'bg-white/22 border-emerald-300/80 shadow-[0_0_24px_rgba(52,211,153,0.16)]'
                                : 'bg-white/9 border-white/16 hover:bg-white/15 hover:border-white/30'
                            }`}
                          >
                            <div className="flex items-center justify-between mb-3.5">
                              <span
                                className={`w-10 h-10 rounded-2xl flex items-center justify-center border transition ${
                                  active
                                    ? 'bg-emerald-400 text-[#04131c] border-emerald-200'
                                    : 'bg-white/12 text-white border-white/18'
                                }`}
                              >
                                <Icon className="w-5 h-5" aria-hidden="true" />
                              </span>
                              <span
                                className={`w-6 h-6 rounded-full border flex items-center justify-center transition ${
                                  active
                                    ? 'bg-white border-white text-[#04131c]'
                                    : 'border-white/25 text-transparent'
                                }`}
                              >
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              </span>
                            </div>
                            <p className="text-base font-semibold text-white">{opt.label}</p>
                            <p className="text-xs sm:text-sm text-white/75 mt-1 leading-relaxed">
                              {opt.desc}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Step 5: Main Commute Method */}
                  {step === 4 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {COMMUTE_OPTIONS.map((opt) => {
                        const Icon = opt.icon;
                        const active = travelMethod === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setTravelMethod(opt.value)}
                            aria-pressed={active}
                            className={`text-left p-4 sm:p-5 rounded-3xl border transition-all duration-200 cursor-pointer backdrop-blur-xl flex items-start gap-3.5 ${
                              active
                                ? 'bg-white/22 border-emerald-300/80 shadow-[0_0_20px_rgba(52,211,153,0.14)]'
                                : 'bg-white/9 border-white/16 hover:bg-white/15 hover:border-white/30'
                            }`}
                          >
                            <span
                              className={`w-10 h-10 rounded-2xl flex items-center justify-center border shrink-0 transition ${
                                active
                                  ? 'bg-emerald-400 text-[#04131c] border-emerald-200'
                                  : 'bg-white/12 text-white border-white/18'
                              }`}
                            >
                              <Icon className="w-5 h-5" aria-hidden="true" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-sm sm:text-base font-semibold text-white">
                                  {opt.label}
                                </p>
                                <span
                                  className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition ${
                                    active
                                      ? 'bg-white border-white text-[#04131c]'
                                      : 'border-white/25 text-transparent'
                                  }`}
                                >
                                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                </span>
                              </div>
                              <p className="text-xs text-white/75 mt-1 leading-relaxed">
                                {opt.desc}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Step 6: Outdoor Activity Frequency */}
                  {step === 5 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {OUTDOOR_OPTIONS.map((opt) => {
                        const Icon = opt.icon;
                        const active = outdoorActivity === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setOutdoorActivity(opt.value)}
                            aria-pressed={active}
                            className={`text-left p-5 rounded-3xl border transition-all duration-200 cursor-pointer backdrop-blur-xl ${
                              active
                                ? 'bg-white/22 border-emerald-300/80 shadow-[0_0_24px_rgba(52,211,153,0.16)]'
                                : 'bg-white/9 border-white/16 hover:bg-white/15 hover:border-white/30'
                            }`}
                          >
                            <div className="flex items-center justify-between mb-3.5">
                              <span
                                className={`w-10 h-10 rounded-2xl flex items-center justify-center border transition ${
                                  active
                                    ? 'bg-emerald-400 text-[#04131c] border-emerald-200'
                                    : 'bg-white/12 text-white border-white/18'
                                }`}
                              >
                                <Icon className="w-5 h-5" aria-hidden="true" />
                              </span>
                              <span
                                className={`w-6 h-6 rounded-full border flex items-center justify-center transition ${
                                  active
                                    ? 'bg-white border-white text-[#04131c]'
                                    : 'border-white/25 text-transparent'
                                }`}
                              >
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              </span>
                            </div>
                            <p className="text-base font-semibold text-white">{opt.label}</p>
                            <p className="text-xs sm:text-sm text-white/75 mt-1 leading-relaxed">
                              {opt.desc}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Step 7: Indoor Facilities (Multi-select) */}
                  {step === 6 && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {FACILITY_OPTIONS.map((opt) => {
                          const Icon = opt.icon;
                          const active = facilities.includes(opt.value);
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => toggleFacility(opt.value)}
                              aria-pressed={active}
                              className={`text-left p-4 sm:p-5 rounded-3xl border transition-all duration-200 cursor-pointer backdrop-blur-xl flex items-start gap-3.5 ${
                                active
                                  ? 'bg-white/22 border-emerald-300/80 shadow-[0_0_20px_rgba(52,211,153,0.14)]'
                                  : 'bg-white/9 border-white/16 hover:bg-white/15 hover:border-white/30'
                              }`}
                            >
                              <span
                                className={`w-10 h-10 rounded-2xl flex items-center justify-center border shrink-0 transition ${
                                  active
                                    ? 'bg-emerald-400 text-[#04131c] border-emerald-200'
                                    : 'bg-white/12 text-white border-white/18'
                                }`}
                              >
                                <Icon className="w-5 h-5" aria-hidden="true" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <p className="text-sm sm:text-base font-semibold text-white">
                                    {opt.label}
                                  </p>
                                  <span
                                    className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition ${
                                      active
                                        ? 'bg-white border-white text-[#04131c]'
                                        : 'border-white/30 text-transparent'
                                    }`}
                                  >
                                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                  </span>
                                </div>
                                <p className="text-xs text-white/75 mt-1 leading-relaxed">
                                  {opt.desc}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                      <p className="text-xs text-white/60">
                        {facilities.length > 0
                          ? `${facilities.length} indoor option${facilities.length > 1 ? 's' : ''} selected`
                          : 'No purifier? Select none or skip — we include proven zero-cost indoor steps.'}
                      </p>
                    </div>
                  )}

                  {/* Step 8: Monthly Budget */}
                  {step === 7 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {BUDGET_OPTIONS.map((opt) => {
                        const Icon = opt.icon;
                        const active = monthlyBudget === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setMonthlyBudget(opt.value)}
                            aria-pressed={active}
                            className={`text-left p-5 rounded-3xl border transition-all duration-200 cursor-pointer backdrop-blur-xl ${
                              active
                                ? 'bg-white/22 border-emerald-300/80 shadow-[0_0_24px_rgba(52,211,153,0.16)]'
                                : 'bg-white/9 border-white/16 hover:bg-white/15 hover:border-white/30'
                            }`}
                          >
                            <div className="flex items-center justify-between mb-3.5">
                              <span
                                className={`w-10 h-10 rounded-2xl flex items-center justify-center border transition ${
                                  active
                                    ? 'bg-emerald-400 text-[#04131c] border-emerald-200'
                                    : 'bg-white/12 text-white border-white/18'
                                }`}
                              >
                                <Icon className="w-5 h-5" aria-hidden="true" />
                              </span>
                              <span
                                className={`w-6 h-6 rounded-full border flex items-center justify-center transition ${
                                  active
                                    ? 'bg-white border-white text-[#04131c]'
                                    : 'border-white/25 text-transparent'
                                }`}
                              >
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              </span>
                            </div>
                            <p className="text-base font-semibold text-white">{opt.label}</p>
                            <p className="text-xs sm:text-sm text-white/75 mt-1 leading-relaxed">
                              {opt.desc}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </>
              )}

              {/* STEP 9: PERSONALIZED PROFILE SUMMARY */}
              {isSummary && (
                <div className="space-y-4">
                  <div className="space-y-1.5 max-w-xl">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-300/95 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                      Your Clean-Air Profile Is Ready
                    </p>
                    <h1 className="font-tight text-3xl sm:text-[38px] font-medium text-white leading-[1.1] tracking-tight">
                      Tailored for {summary.city}
                    </h1>
                    <p className="text-sm text-white/75 leading-relaxed">
                      Review your preferences below. You can adjust any answer now or anytime later
                      in Household Preferences.
                    </p>
                  </div>

                  {/* Liquid-Glass Profile Summary Card */}
                  <div
                    className="rounded-3xl border border-white/20 p-4 sm:p-5 space-y-4"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(255,255,255,0.13) 0%, rgba(255,255,255,0.06) 100%)',
                      backdropFilter: 'blur(26px)',
                    }}
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {summary.rows.map((row) => (
                        <div
                          key={row.label}
                          className="rounded-2xl bg-white/8 border border-white/14 px-3.5 py-2.5 flex items-start justify-between gap-2.5"
                        >
                          <div className="min-w-0">
                            <p className="text-[10.5px] uppercase tracking-wider text-white/60">
                              {row.label}
                            </p>
                            <p
                              className={`text-sm font-medium mt-0.5 leading-snug ${
                                row.skipped ? 'text-white/50 italic' : 'text-white'
                              }`}
                            >
                              {row.value}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => goToStep(row.stepIndex)}
                            aria-label={`Edit ${row.label}`}
                            className="p-1.5 rounded-full text-white/60 hover:text-white hover:bg-white/14 transition shrink-0 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>

                    {/* Tailored Intelligence Preview */}
                    <div className="pt-3.5 border-t border-white/14 space-y-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-200/90">
                        How BreatheBetter AI will personalize your guidance
                      </p>
                      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5">
                        {summary.highlights.map((item) => (
                          <li
                            key={item}
                            className="flex items-start gap-2 text-xs text-white/85 leading-relaxed"
                          >
                            <Check
                              className="w-3.5 h-3.5 text-emerald-300 shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </motion.section>
          </AnimatePresence>
        </main>

        {/* Bottom Navigation Footer: Sticky on Mobile, Crisp on Desktop */}
        <footer className="sticky bottom-0 z-20 w-full bg-[#04131c]/82 backdrop-blur-xl sm:bg-transparent sm:backdrop-blur-none">
          <div className="w-full max-w-3xl mx-auto px-5 sm:px-8 pb-5 sm:pb-6 pt-3">
            <div className="border-t border-white/14 pt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {step > 0 ? (
                  <button
                    type="button"
                    onClick={handleBack}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-medium text-white/85 bg-white/8 hover:bg-white/16 border border-white/16 transition cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Back</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2 text-xs text-white/65">
                    <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" aria-hidden="true" />
                    <span>Saved locally on your device · Private by default</span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-3 ml-auto">
                {!isSummary && currentMeta?.optional && (
                  <button
                    type="button"
                    onClick={handleSkip}
                    className="px-4 py-2.5 rounded-full text-sm font-medium text-white/80 hover:text-white hover:bg-white/12 transition cursor-pointer"
                  >
                    Skip
                  </button>
                )}

                {!isSummary ? (
                  <button
                    type="button"
                    onClick={handleContinue}
                    className="inline-flex items-center gap-2 px-6 py-2.5 sm:py-3 rounded-full text-sm font-semibold text-[#04131c] bg-white hover:bg-emerald-50 transition shadow-sm cursor-pointer"
                  >
                    <span>{step === TOTAL_QUESTIONS - 1 ? 'Review Profile' : 'Continue'}</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleCreatePlan}
                    className="inline-flex items-center gap-2 px-6 sm:px-7 py-3 rounded-full text-sm sm:text-base font-semibold text-[#04131c] bg-gradient-to-r from-emerald-300 via-teal-200 to-sky-200 hover:brightness-105 transition shadow-[0_0_28px_rgba(52,211,153,0.35)] cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                    <span>Create My Clean-Air Plan</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
