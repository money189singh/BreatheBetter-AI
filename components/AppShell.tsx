'use client';

import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import {
  CalendarClock,
  HeartPulse,
  Home,
  LayoutGrid,
  Leaf,
  MapPin,
  MessageSquareText,
  Plus,
  Search,
  SlidersHorizontal,
  Users,
  Wind,
} from 'lucide-react';
import stormBg from '@/src/assets/images/storm_background_1795715771827.jpg';
import morningBg from '@/src/assets/images/morning_horizon_sky_1795718077250.jpg';
import userAvatar from '@/src/assets/images/user_avatar_1795715772022.jpg';
import type { ActiveTab, AirQualityData, AtmospherePresetId, UserProfile } from '@/lib/types';
import { classifyAqi } from '@/lib/aqi-engine';
import { buildCleanAirGreeting, getDataStatusBadge } from '@/lib/dashboard-insights';
import { deriveAtmosphereScene, resolveEffectiveWeather } from '@/lib/weather-atmosphere';
import WeatherBackdropCanvas from './WeatherBackdropCanvas';
import PWAInstallButton from './PWAInstallButton';

interface AppShellProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  profile: UserProfile;
  airQuality: AirQualityData;
  atmospherePreset: AtmospherePresetId;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenLocationModal: () => void;
  onOpenProfileModal: () => void;
  isCloudSignedIn?: boolean;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: ActiveTab;
  label: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  delay: string;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid, delay: '0.34s' },
  { id: 'map', label: 'Air Map & Routes', icon: MapPin, delay: '0.38s' },
  { id: 'health', label: 'Health & Wellness Coach', icon: HeartPulse, delay: '0.42s' },
  { id: 'assistant', label: 'AI Assistant', icon: MessageSquareText, delay: '0.46s' },
  { id: 'routine', label: 'Daily Routine', icon: CalendarClock, delay: '0.50s' },
  { id: 'indoor', label: 'Indoor Air', icon: Home, delay: '0.54s' },
  { id: 'sustainable', label: 'Sustainable Choices', icon: Leaf, delay: '0.58s' },
  { id: 'community', label: 'Community Impact', icon: Users, delay: '0.62s' },
];

function getAqiRingColor(aqi: number | null): string {
  if (aqi === null) return '#94a3b8';
  if (aqi <= 50) return '#34d399';
  if (aqi <= 100) return '#fbbf24';
  if (aqi <= 150) return '#fb923c';
  if (aqi <= 200) return '#f87171';
  if (aqi <= 300) return '#c084fc';
  return '#f43f5e';
}

export default function AppShell({
  activeTab,
  onSelectTab,
  profile,
  airQuality,
  atmospherePreset,
  onOpenLocationModal,
  onOpenProfileModal,
  isCloudSignedIn = false,
  children,
}: AppShellProps) {
  const [avatarFailed, setAvatarFailed] = useState(false);

  const effectiveWeather = useMemo(
    () => resolveEffectiveWeather(airQuality.weather, atmospherePreset),
    [airQuality.weather, atmospherePreset]
  );

  const scene = useMemo(() => deriveAtmosphereScene(effectiveWeather), [effectiveWeather]);
  const aqiClass = useMemo(() => classifyAqi(airQuality.aqi), [airQuality.aqi]);
  const greeting = useMemo(
    () => buildCleanAirGreeting(scene.timeOfDay, airQuality.aqi, profile),
    [scene.timeOfDay, airQuality.aqi, profile]
  );
  const dataStatus = useMemo(
    () => getDataStatusBadge(airQuality.source, airQuality.updatedAt),
    [airQuality.source, airQuality.updatedAt]
  );
  const aqiRingColor = getAqiRingColor(airQuality.aqi);

  const activeIdx = Math.max(
    0,
    NAV_ITEMS.findIndex((n) => n.id === activeTab)
  );
  // Pip aligns dynamically with each nav icon (logo top 22u + 44u + 34u margin = 100u start, 49u stride)
  const pipTopU = 97 + activeIdx * 49;

  const isMorningOrDay = scene.backdropVariant === 'morning_day';

  return (
    <div
      className="lg-stage"
      data-atmosphere-time={scene.timeOfDay}
      data-atmosphere-weather={scene.weatherKind}
      data-atmosphere-backdrop={scene.backdropVariant}
    >
      {/* Sunlit Morning / Daytime Horizon Photo */}
      <Image
        src={morningBg}
        alt=""
        fill
        priority
        referrerPolicy="no-referrer"
        className="lg-stage-img object-cover object-[center_35%] pointer-events-none select-none transition-all duration-700"
        style={{
          opacity: isMorningOrDay ? scene.photoOpacity : 0,
          filter: scene.photoFilter,
        }}
        sizes="100vw"
      />

      {/* Dramatic Night / Storm Landscape Photo */}
      <Image
        src={stormBg}
        alt=""
        fill
        priority
        referrerPolicy="no-referrer"
        className="lg-stage-img object-cover object-[center_25%] pointer-events-none select-none transition-all duration-700"
        style={{
          opacity: isMorningOrDay ? 0 : scene.photoOpacity,
          filter: scene.photoFilter,
        }}
        sizes="100vw"
      />

      {/* Live 60fps Advanced Weather & Time-of-Day Animated Atmospheric Layer */}
      <WeatherBackdropCanvas scene={scene} />

      {/* Left Floating Liquid-Glass Sidebar (becomes fixed bottom dock on <=860px) */}
      <aside className="lg-sidebar" aria-label="Primary navigation">
        {/* Glowing active white pip */}
        <span
          className="lg-pip"
          aria-hidden="true"
          style={{ top: `calc(${pipTopU} * var(--u))` }}
        />

        {/* Refined BreatheBetter AQI Brand Emblem */}
        <button
          type="button"
          onClick={() => onSelectTab('dashboard')}
          aria-label={`BreatheBetter AQI Home — ${aqiClass.shortLabel}`}
          title={`BreatheBetter AI · AQI ${airQuality.aqi ?? 'N/A'} (${aqiClass.shortLabel})`}
          className="lg-sidebar-brand anim-pop cursor-pointer flex flex-col items-center justify-center relative rounded-2xl border transition hover:scale-105 focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2"
          style={
            {
              width: 'calc(44 * var(--u))',
              height: 'calc(44 * var(--u))',
              background: 'linear-gradient(155deg, rgba(255,255,255,0.22), rgba(255,255,255,0.08))',
              borderColor: 'rgba(255,255,255,0.34)',
              boxShadow: `0 0 calc(14 * var(--u)) ${aqiRingColor}44`,
              '--d': '0.26s',
            } as React.CSSProperties
          }
        >
          <span
            className="absolute inset-[2px] rounded-[13px] pointer-events-none"
            style={{
              border: `1.5px solid ${aqiRingColor}`,
              opacity: 0.85,
            }}
            aria-hidden="true"
          />
          <Wind
            className="text-white"
            style={{ width: 'calc(18 * var(--u))', height: 'calc(18 * var(--u))' }}
            aria-hidden="true"
          />
          <span
            className="font-bold tracking-wider text-white leading-none"
            style={{ fontSize: 'calc(8.5 * var(--u))', marginTop: 'calc(2 * var(--u))' }}
          >
            AQI
          </span>
        </button>

        {/* Nav icons */}
        <nav
          aria-label="Main navigation"
          className="lg-sidebar-nav flex flex-col items-center"
          style={{
            marginTop: 'calc(34 * var(--u))',
            gap: 'calc(26 * var(--u))',
          }}
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                title={item.label}
                className="lg-nav-btn anim-rise"
                style={
                  {
                    width: 'calc(23 * var(--u))',
                    height: 'calc(23 * var(--u))',
                    '--d': item.delay,
                  } as React.CSSProperties
                }
              >
                <Icon className="w-full h-full" aria-hidden="true" />
              </button>
            );
          })}
        </nav>

        {/* Bottom Preferences / Profile button */}
        <div className="lg-sidebar-footer mt-auto">
          <button
            type="button"
            onClick={onOpenProfileModal}
            aria-label="Edit Preferences"
            title="Household Preferences"
            className="lg-nav-btn anim-rise"
            style={
              {
                width: 'calc(23 * var(--u))',
                height: 'calc(23 * var(--u))',
                '--d': '0.7s',
              } as React.CSSProperties
            }
          >
            <SlidersHorizontal className="w-full h-full" aria-hidden="true" />
          </button>
        </div>
      </aside>

      {/* Subtle top readability scrim when dashboard scrolls underneath fixed header */}
      <div
        className="hidden md:block fixed top-0 inset-x-0 pointer-events-none z-20"
        style={{
          height: 'calc(94 * var(--u))',
          background:
            'linear-gradient(180deg, rgba(4,16,24,0.48) 0%, rgba(4,16,24,0.18) 62%, transparent 100%)',
        }}
        aria-hidden="true"
      />

      {/* Top Floating Header */}
      <header className="lg-header">
        <div className="min-w-0 pr-3">
          <p
            className="anim-rise leading-snug truncate"
            style={
              {
                fontSize: 'calc(14.5 * var(--u))',
                fontWeight: 500,
                color: 'rgba(255,255,255,0.95)',
                '--d': '0.14s',
              } as React.CSSProperties
            }
          >
            {greeting.headline}
          </p>
          <div
            className="anim-rise flex flex-wrap items-center leading-none"
            style={
              {
                marginTop: 'calc(7 * var(--u))',
                gap: 'calc(8 * var(--u))',
                '--d': '0.22s',
              } as React.CSSProperties
            }
          >
            <span
              className="truncate"
              style={{
                fontSize: 'calc(18.5 * var(--u))',
                fontWeight: 700,
                letterSpacing: 'calc(-0.35 * var(--u))',
                color: '#ffffff',
              }}
            >
              BreatheBetter AI
            </span>
            <span
              className="hidden sm:inline font-normal truncate"
              style={{
                fontSize: 'calc(13.5 * var(--u))',
                color: 'rgba(255,255,255,0.82)',
              }}
            >
              · {airQuality.city || profile.city}
              {scene.localClockLabel ? ` · ${scene.localClockLabel}` : ''}
            </span>
            <button
              type="button"
              onClick={onOpenLocationModal}
              aria-label={`Data status: ${dataStatus.badgeLabel}. Click to change source or city.`}
              title={dataStatus.detail}
              className={`inline-flex items-center rounded-full border transition hover:brightness-110 cursor-pointer shrink-0 ${dataStatus.pillClass}`}
              style={{
                padding: 'calc(3 * var(--u)) calc(9 * var(--u))',
                gap: 'calc(5 * var(--u))',
                fontSize: 'calc(11 * var(--u))',
                fontWeight: 600,
                backdropFilter: 'blur(12px)',
              }}
            >
              <span
                className="rounded-full shrink-0"
                style={{
                  width: 'calc(6.5 * var(--u))',
                  height: 'calc(6.5 * var(--u))',
                  backgroundColor: dataStatus.dotHex,
                }}
                aria-hidden="true"
              />
              <span>{dataStatus.badgeLabel}</span>
            </button>
          </div>
        </div>

        {/* Right Circular Glass Tools + PWA Install + Avatar */}
        <div
          className="lg-header-tools flex items-center shrink-0"
          style={{ gap: 'calc(14 * var(--u))' }}
        >
          <PWAInstallButton />

          <button
            type="button"
            onClick={onOpenLocationModal}
            aria-label="Change city or enter manual AQI"
            title="Switch location, enter manual AQI, or load demo"
            className="lg-tool anim-pop"
            style={{ '--d': '0.30s' } as React.CSSProperties}
          >
            <Plus
              style={{ width: 'calc(20 * var(--u))', height: 'calc(20 * var(--u))' }}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('assistant')}
            aria-label="Ask AI Assistant"
            title="Ask BreatheBetter AI"
            className="lg-tool anim-pop"
            style={{ '--d': '0.365s' } as React.CSSProperties}
          >
            <Search
              style={{ width: 'calc(19 * var(--u))', height: 'calc(19 * var(--u))' }}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={onOpenProfileModal}
            aria-label="Household Preferences and Cloud Sync"
            title={
              isCloudSignedIn
                ? 'Household preferences & Cloud Sync active'
                : 'Household preferences, family profiles & Google Sign-In'
            }
            className="lg-tool anim-pop"
            style={{ '--d': '0.43s' } as React.CSSProperties}
          >
            <SlidersHorizontal
              style={{ width: 'calc(19 * var(--u))', height: 'calc(19 * var(--u))' }}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={onOpenProfileModal}
            aria-label="Open household profile and cloud sync"
            title={isCloudSignedIn ? 'Cloud Sync Active — Manage Family Profiles' : 'Manage Household & Sign In'}
            className={`lg-tool anim-pop overflow-hidden p-0 relative ${
              isCloudSignedIn ? 'ring-2 ring-emerald-300/80' : ''
            }`}
            style={{ '--d': '0.495s' } as React.CSSProperties}
          >
            {!avatarFailed ? (
              <Image
                src={userAvatar}
                alt="Household member profile"
                fill
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="object-cover"
                sizes="60px"
              />
            ) : (
              <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
                <circle cx="20" cy="15" r="7" fill="rgba(255,255,255,0.85)" />
                <path
                  d="M8 35 C8 27 13 24 20 24 C27 24 32 27 32 35"
                  fill="rgba(255,255,255,0.85)"
                />
              </svg>
            )}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 h-full">{children}</main>
    </div>
  );
}
