'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Briefcase,
  Building2,
  Car,
  Footprints,
  GraduationCap,
  Home,
  Loader2,
  MapPin,
  Navigation,
  Plus,
  RefreshCw,
  Route as RouteIcon,
  ShieldCheck,
  Trash2,
  TrainFront,
  Bike,
} from 'lucide-react';
import type { AirQualityData, WatchlistPlace, WatchlistRole } from '@/lib/types';
import { classifyAqi } from '@/lib/aqi-engine';

interface WatchlistMapViewProps {
  airQuality: AirQualityData;
  watchlist: WatchlistPlace[];
  onAddPlace: (place: WatchlistPlace) => void;
  onUpdatePlace: (place: WatchlistPlace) => void;
  onRemovePlace: (id: string) => void;
  onSelectActiveCity: (city: string) => void;
}

type RouteTravelMode = 'WALKING' | 'BICYCLING' | 'TRANSIT' | 'DRIVING';

interface ComputedRouteSummary {
  distanceText: string;
  durationText: string;
  durationMinutes: number;
  travelMode: RouteTravelMode;
  estimatedDoseLevel: 'Low' | 'Moderate' | 'Elevated' | 'High';
  saferAdvice: string;
}

function getAqiPinColor(aqi: number | null): string {
  if (aqi === null) return '#64748b';
  if (aqi <= 50) return '#10b981';
  if (aqi <= 100) return '#f59e0b';
  if (aqi <= 150) return '#f97316';
  if (aqi <= 200) return '#ef4444';
  return '#be123c';
}

function roleIcon(role: WatchlistRole) {
  switch (role) {
    case 'home':
      return Home;
    case 'office':
      return Briefcase;
    case 'school':
      return GraduationCap;
    default:
      return Building2;
  }
}

interface RouteOverlayProps {
  origin: WatchlistPlace | null;
  destination: WatchlistPlace | null;
  travelMode: RouteTravelMode;
  routeTrigger: number;
  onRouteComputed: (summary: ComputedRouteSummary | null, errorMsg: string | null) => void;
}

function ModernRouteOverlay({
  origin,
  destination,
  travelMode,
  routeTrigger,
  onRouteComputed,
}: RouteOverlayProps) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);

  useEffect(() => {
    // Clear existing polylines on change or unmount
    polylinesRef.current.forEach((line) => line.setMap(null));
    polylinesRef.current = [];

    if (
      routeTrigger === 0 ||
      !map ||
      !routesLib ||
      !origin ||
      !destination ||
      origin.latitude === null ||
      origin.longitude === null ||
      destination.latitude === null ||
      destination.longitude === null ||
      origin.id === destination.id
    ) {
      return;
    }

    let cancelled = false;

    const compute = async () => {
      try {
        const RouteClass = (routesLib as unknown as {
          Route?: {
            computeRoutes: (req: Record<string, unknown>) => Promise<{
              routes?: Array<{
                distanceMeters?: number;
                durationMillis?: number;
                localizedValues?: {
                  distance?: string;
                  duration?: string;
                };
                viewport?: google.maps.LatLngBounds;
                createPolylines?: (opts?: Record<string, unknown>) => google.maps.Polyline[];
              }>;
            }>;
          };
        }).Route;

        if (!RouteClass?.computeRoutes) {
          onRouteComputed(
            null,
            'Modern Routes library is unavailable for this key; showing direct AQI comparison instead.'
          );
          return;
        }

        const response = await RouteClass.computeRoutes({
          origin: { lat: origin.latitude, lng: origin.longitude },
          destination: { lat: destination.latitude, lng: destination.longitude },
          travelMode,
          fields: ['path', 'distanceMeters', 'durationMillis', 'localizedValues', 'viewport'],
        });

        if (cancelled) return;
        const route = response?.routes?.[0];
        if (!route) {
          onRouteComputed(
            null,
            'No drivable/walkable route found between these cities. Try two locations in the same metro area.'
          );
          return;
        }

        if (typeof route.createPolylines === 'function') {
          const lines = route.createPolylines({
            polylineOptions: {
              strokeColor: '#38bdf8',
              strokeOpacity: 0.92,
              strokeWeight: 5,
            },
          });
          lines.forEach((l) => l.setMap(map));
          polylinesRef.current = lines;
        }

        if (route.viewport) {
          map.fitBounds(route.viewport, 60);
        }

        const durationMinutes = Math.max(
          1,
          Math.round(((route.durationMillis ?? 0) / 1000) / 60)
        );
        const distanceKm = ((route.distanceMeters ?? 0) / 1000).toFixed(1);
        const distanceText = route.localizedValues?.distance || `${distanceKm} km`;
        const durationText = route.localizedValues?.duration || `${durationMinutes} min`;

        const avgAqi =
          origin.aqi !== null && destination.aqi !== null
            ? Math.round((origin.aqi + destination.aqi) / 2)
            : origin.aqi ?? destination.aqi ?? 80;

        // Breathing rate factor: cycling/walking inhale more air volume than enclosed transit/car
        const modeFactor =
          travelMode === 'BICYCLING'
            ? 1.55
            : travelMode === 'WALKING'
              ? 1.25
              : travelMode === 'TRANSIT'
                ? 0.85
                : 0.72;
        const doseIndex = avgAqi * modeFactor * Math.min(2, Math.max(0.5, durationMinutes / 30));

        let estimatedDoseLevel: ComputedRouteSummary['estimatedDoseLevel'] = 'Low';
        let saferAdvice =
          'Route air quality is favorable. Enjoy the commute with standard outdoor hydration.';

        if (doseIndex >= 220) {
          estimatedDoseLevel = 'High';
          saferAdvice =
            travelMode === 'WALKING' || travelMode === 'BICYCLING'
              ? 'High inhaled dose along this corridor. Wear a fitted N95/KN95 or switch to enclosed transit/car with cabin recirculation.'
              : 'Elevated smog corridor. Keep vehicle cabin air on Recirculate and depart outside rush-hour peaks.';
        } else if (doseIndex >= 135) {
          estimatedDoseLevel = 'Elevated';
          saferAdvice =
            'Moderate-to-high roadside PM2.5 exposure. Prefer shaded side streets away from heavy arterial traffic or wear a mask.';
        } else if (doseIndex >= 80) {
          estimatedDoseLevel = 'Moderate';
          saferAdvice =
            'Acceptable commute exposure; sensitive lungs should avoid intense sprinting near major intersections.';
        }

        onRouteComputed(
          {
            distanceText,
            durationText,
            durationMinutes,
            travelMode,
            estimatedDoseLevel,
            saferAdvice,
          },
          null
        );
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        if (/429|quota|OVER_QUERY_LIMIT|RESOURCE_EXHAUSTED/i.test(msg)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        onRouteComputed(
          null,
          'Could not compute live route polyline between these two locations (may be across continents or quota-limited).'
        );
      }
    };

    void compute();

    return () => {
      cancelled = true;
      polylinesRef.current.forEach((line) => line.setMap(null));
      polylinesRef.current = [];
    };
  }, [destination, map, onRouteComputed, origin, routeTrigger, routesLib, travelMode]);

  return null;
}

export default function WatchlistMapView({
  airQuality,
  watchlist,
  onAddPlace,
  onUpdatePlace,
  onRemovePlace,
  onSelectActiveCity,
}: WatchlistMapViewProps) {
  const [mapsApiKey, setMapsApiKey] = useState<string>(
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || ''
  );
  const [loadingKey, setLoadingKey] = useState(!process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY);
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);

  // Add place form
  const [newCity, setNewCity] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [newRole, setNewRole] = useState<WatchlistRole>('office');
  const [addingPlace, setAddingPlace] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [refreshingAll, setRefreshingAll] = useState(false);

  // Route planner state
  const [originId, setOriginId] = useState<string>(watchlist[0]?.id ?? '');
  const [destId, setDestId] = useState<string>(watchlist[1]?.id ?? '');
  const [travelMode, setTravelMode] = useState<RouteTravelMode>('WALKING');
  const [routeTrigger, setRouteTrigger] = useState(0);
  const [routeSummary, setRouteSummary] = useState<ComputedRouteSummary | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);

  useEffect(() => {
    if (mapsApiKey) return;
    let active = true;
    fetch('/api/maps-config')
      .then((res) => res.json())
      .then((data: { apiKey?: string }) => {
        if (!active) return;
        if (data.apiKey) setMapsApiKey(data.apiKey);
      })
      .catch(() => {
        // Ignore network errors
      })
      .finally(() => {
        if (active) setLoadingKey(false);
      });
    return () => {
      active = false;
    };
  }, [mapsApiKey]);

  const effectiveOriginId = originId || watchlist[0]?.id || '';
  const effectiveDestId = destId || watchlist[1]?.id || '';

  const mappablePlaces = useMemo(
    () =>
      watchlist.filter(
        (p) =>
          typeof p.latitude === 'number' &&
          Number.isFinite(p.latitude) &&
          typeof p.longitude === 'number' &&
          Number.isFinite(p.longitude)
      ),
    [watchlist]
  );

  const mapCenter = useMemo(() => {
    const selected = mappablePlaces.find((p) => p.id === selectedPinId);
    if (selected && selected.latitude !== null && selected.longitude !== null) {
      return { lat: selected.latitude, lng: selected.longitude };
    }
    if (
      typeof airQuality.latitude === 'number' &&
      typeof airQuality.longitude === 'number' &&
      Number.isFinite(airQuality.latitude) &&
      Number.isFinite(airQuality.longitude)
    ) {
      return { lat: airQuality.latitude, lng: airQuality.longitude };
    }
    if (mappablePlaces[0] && mappablePlaces[0].latitude !== null && mappablePlaces[0].longitude !== null) {
      return { lat: mappablePlaces[0].latitude, lng: mappablePlaces[0].longitude };
    }
    return { lat: 28.6139, lng: 77.209 };
  }, [airQuality.latitude, airQuality.longitude, mappablePlaces, selectedPinId]);

  const selectedPlace = useMemo(
    () => mappablePlaces.find((p) => p.id === selectedPinId) ?? null,
    [mappablePlaces, selectedPinId]
  );

  const originPlace = useMemo(
    () => watchlist.find((p) => p.id === effectiveOriginId) ?? null,
    [watchlist, effectiveOriginId]
  );
  const destPlace = useMemo(
    () => watchlist.find((p) => p.id === effectiveDestId) ?? null,
    [watchlist, effectiveDestId]
  );

  const handleAddWatchlistCity = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedCity = newCity.trim();
    if (trimmedCity.length < 2) {
      setAddError('Enter a city or district name (at least 2 characters).');
      return;
    }
    setAddingPlace(true);
    setAddError(null);
    try {
      const res = await fetch(`/api/aqi?city=${encodeURIComponent(trimmedCity)}`);
      const data = (await res.json()) as AirQualityData & { error?: string };
      if (!res.ok) {
        setAddError(data.error || 'Could not find live air quality for that location.');
        return;
      }

      const roleDefaults: Record<WatchlistRole, string> = {
        home: 'Home',
        office: 'Office',
        school: 'School',
        custom: data.city,
      };
      const place: WatchlistPlace = {
        id: `wl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        label: newLabel.trim() || `${roleDefaults[newRole]} · ${data.city}`,
        role: newRole,
        city: data.city,
        latitude: data.latitude ?? null,
        longitude: data.longitude ?? null,
        aqi: data.aqi,
        pm25: data.pm25,
        ozoneUgM3: data.pollutants?.ozoneUgM3 ?? null,
        uvIndex: data.pollutants?.uvIndex ?? null,
        conditionLabel: data.weather.conditionLabel,
        source: data.source,
        updatedAt: data.updatedAt,
      };

      onAddPlace(place);
      setSelectedPinId(place.id);
      setNewCity('');
      setNewLabel('');
    } catch {
      setAddError('Network error while adding watchlist location.');
    } finally {
      setAddingPlace(false);
    }
  };

  const handleRefreshWatchlist = async () => {
    setRefreshingAll(true);
    try {
      await Promise.all(
        watchlist.map(async (item) => {
          try {
            const res = await fetch(`/api/aqi?city=${encodeURIComponent(item.city)}`);
            if (!res.ok) return;
            const data = (await res.json()) as AirQualityData;
            onUpdatePlace({
              ...item,
              latitude: data.latitude ?? item.latitude,
              longitude: data.longitude ?? item.longitude,
              aqi: data.aqi,
              pm25: data.pm25,
              ozoneUgM3: data.pollutants?.ozoneUgM3 ?? null,
              uvIndex: data.pollutants?.uvIndex ?? null,
              conditionLabel: data.weather.conditionLabel,
              source: data.source,
              updatedAt: data.updatedAt,
            });
          } catch {
            // Keep existing snapshot on failure
          }
        })
      );
    } finally {
      setRefreshingAll(false);
    }
  };

  const handleRouteComputed = useCallback(
    (summary: ComputedRouteSummary | null, errorMsg: string | null) => {
      setRouteSummary(summary);
      setRouteError(errorMsg);
    },
    []
  );

  const cleanestPlace = useMemo(() => {
    const withAqi = watchlist.filter((w) => w.aqi !== null);
    if (withAqi.length === 0) return null;
    return withAqi.reduce((best, cur) => ((cur.aqi ?? 999) < (best.aqi ?? 999) ? cur : best));
  }, [watchlist]);

  return (
    <div className="space-y-5 pb-10">
      {/* Header Banner */}
      <div className="lg-panel flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-sky-200/90">
            <MapPin className="h-3.5 w-3.5" />
            <span>Multi-Location Air Map &amp; Safer Routes</span>
          </div>
          <h1 className="mt-1 text-xl font-semibold text-white">
            Compare Home, Office &amp; School Air Quality
          </h1>
          <p className="mt-1 text-sm text-white/75">
            Track multiple daily locations with live Open-Meteo AQI pins and evaluate commute
            exposure along Google Maps routes.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {cleanestPlace && (
            <div className="rounded-xl border border-emerald-300/30 bg-emerald-500/15 px-3.5 py-2 text-xs text-emerald-100">
              <span className="text-emerald-200/80">Cleanest saved spot: </span>
              <strong>
                {cleanestPlace.label} (AQI {cleanestPlace.aqi})
              </strong>
            </div>
          )}
          <button
            type="button"
            onClick={handleRefreshWatchlist}
            disabled={refreshingAll}
            className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/15 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-white/25 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshingAll ? 'animate-spin' : ''}`} />
            <span>{refreshingAll ? 'Refreshing...' : 'Refresh All AQI'}</span>
          </button>
        </div>
      </div>

      {/* Interactive Map + Watchlist Split */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Google Map Panel */}
        <div className="lg-panel overflow-hidden p-4 lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Navigation className="h-4 w-4 text-sky-300" />
              <span>Live Air Quality Map</span>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-white/75">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Good
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Moderate
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-orange-500" /> Sensitive
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-red-500" /> Unhealthy
              </span>
            </div>
          </div>

          <div className="relative h-[440px] w-full overflow-hidden rounded-2xl border border-white/15 bg-slate-950/60">
            {loadingKey ? (
              <div className="flex h-full items-center justify-center gap-2 text-sm text-white/75">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Loading Google Maps Platform...</span>
              </div>
            ) : mapsApiKey ? (
              <APIProvider apiKey={mapsApiKey}>
                <GoogleMap
                  defaultCenter={mapCenter}
                  defaultZoom={11}
                  mapId="DEMO_MAP_ID"
                  internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                  gestureHandling="greedy"
                  disableDefaultUI={false}
                  style={{ width: '100%', height: '100%' }}
                >
                  {mappablePlaces.map((place) => {
                    const pinColor = getAqiPinColor(place.aqi);
                    return (
                      <AdvancedMarker
                        key={place.id}
                        position={{ lat: place.latitude!, lng: place.longitude! }}
                        title={`${place.label}: AQI ${place.aqi ?? 'N/A'}`}
                        onClick={() => setSelectedPinId(place.id)}
                      >
                        <div
                          className="flex cursor-pointer items-center gap-1.5 rounded-full border-2 border-white px-2.5 py-1 text-xs font-bold text-white shadow-lg transition-transform hover:scale-105"
                          style={{ backgroundColor: pinColor }}
                        >
                          <span>{place.aqi ?? '—'}</span>
                          <span className="max-w-[90px] truncate text-[10px] font-medium opacity-95">
                            {place.city}
                          </span>
                        </div>
                      </AdvancedMarker>
                    );
                  })}

                  {selectedPlace && selectedPlace.latitude !== null && selectedPlace.longitude !== null && (
                    <InfoWindow
                      position={{ lat: selectedPlace.latitude, lng: selectedPlace.longitude }}
                      onCloseClick={() => setSelectedPinId(null)}
                    >
                      <div className="min-w-[180px] p-1 text-slate-900">
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                          {selectedPlace.role}
                        </p>
                        <p className="text-sm font-bold text-slate-900">{selectedPlace.label}</p>
                        <p className="mt-1 text-xs text-slate-700">
                          AQI: <strong>{selectedPlace.aqi ?? 'Unavailable'}</strong> ·{' '}
                          {classifyAqi(selectedPlace.aqi).shortLabel}
                        </p>
                        {selectedPlace.pm25 !== null && (
                          <p className="text-xs text-slate-600">PM2.5: {selectedPlace.pm25} µg/m³</p>
                        )}
                        <button
                          type="button"
                          onClick={() => onSelectActiveCity(selectedPlace.city)}
                          className="mt-2 rounded-md bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-slate-700"
                        >
                          Set as Active Dashboard City
                        </button>
                      </div>
                    </InfoWindow>
                  )}

                  <ModernRouteOverlay
                    origin={originPlace}
                    destination={destPlace}
                    travelMode={travelMode}
                    routeTrigger={routeTrigger}
                    onRouteComputed={handleRouteComputed}
                  />
                </GoogleMap>
              </APIProvider>
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-sm text-white/75">
                <MapPin className="h-8 w-8 text-sky-300/80" />
                <p className="font-medium text-white">Interactive Google Map ready on key load</p>
                <p className="max-w-sm text-xs text-white/70">
                  Your multi-location watchlist comparison below continues updating live AQI even
                  while the map key initializes.
                </p>
              </div>
            )}
          </div>

          {/* Safer Commute Route Evaluator */}
          <div className="mt-4 rounded-2xl border border-white/15 bg-white/8 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <RouteIcon className="h-4 w-4 text-emerald-300" />
              <span>Safer-Route Commute Exposure Checker</span>
            </div>
            <p className="mt-1 text-xs text-white/70">
              Compare route duration and breathing-rate smog dose between two saved spots.
            </p>

            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <select
                aria-label="Route origin"
                value={effectiveOriginId}
                onChange={(e) => setOriginId(e.target.value)}
                className="rounded-xl border border-white/20 bg-slate-950/60 px-3 py-2 text-xs text-white focus:border-sky-300 focus:outline-none"
              >
                {watchlist.map((p) => (
                  <option key={p.id} value={p.id}>
                    From: {p.label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Route destination"
                value={effectiveDestId}
                onChange={(e) => setDestId(e.target.value)}
                className="rounded-xl border border-white/20 bg-slate-950/60 px-3 py-2 text-xs text-white focus:border-sky-300 focus:outline-none"
              >
                {watchlist.map((p) => (
                  <option key={p.id} value={p.id}>
                    To: {p.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setRouteTrigger((n) => n + 1)}
                disabled={!originPlace || !destPlace || originPlace.id === destPlace.id}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-sky-300/40 bg-sky-500/25 px-3 py-2 text-xs font-semibold text-white transition hover:bg-sky-500/35 disabled:opacity-45"
              >
                <RouteIcon className="h-3.5 w-3.5" />
                <span>Evaluate Route</span>
              </button>
            </div>

            <div className="mt-2.5 flex flex-wrap gap-2">
              {(
                [
                  { id: 'WALKING', label: 'Walk', icon: Footprints },
                  { id: 'BICYCLING', label: 'Bike', icon: Bike },
                  { id: 'TRANSIT', label: 'Transit', icon: TrainFront },
                  { id: 'DRIVING', label: 'Drive', icon: Car },
                ] as const
              ).map((m) => {
                const Icon = m.icon;
                const active = travelMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setTravelMode(m.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                      active
                        ? 'border-sky-300/60 bg-sky-400/25 text-white'
                        : 'border-white/15 bg-white/5 text-white/75 hover:bg-white/15'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            {routeError && (
              <p className="mt-3 rounded-xl border border-amber-300/30 bg-amber-500/15 px-3 py-2 text-xs text-amber-100">
                {routeError}
              </p>
            )}

            {routeSummary && (
              <div className="mt-3 rounded-xl border border-emerald-300/25 bg-emerald-500/10 p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-white">
                    {routeSummary.distanceText} · {routeSummary.durationText}
                  </span>
                  <span className="rounded-md border border-white/20 bg-white/10 px-2 py-0.5 font-semibold text-sky-100">
                    Inhaled Dose: {routeSummary.estimatedDoseLevel}
                  </span>
                </div>
                <p className="mt-1.5 leading-relaxed text-white/85">{routeSummary.saferAdvice}</p>
              </div>
            )}
          </div>
        </div>

        {/* Multi-Location Watchlist Side Column */}
        <div className="space-y-4 lg:col-span-5">
          {/* Add Location Form */}
          <form onSubmit={handleAddWatchlistCity} className="lg-panel p-4">
            <h2 className="text-sm font-semibold text-white">Add Place to Watchlist</h2>
            <p className="mt-0.5 text-xs text-white/70">
              Pin your Home, Office, Kids&apos; School, or Parents&apos; city for side-by-side AQI.
            </p>

            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                value={newCity}
                onChange={(e) => setNewCity(e.target.value)}
                placeholder="City or district (e.g. Gurugram)"
                className="rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs text-white placeholder:text-white/50 focus:border-sky-300 focus:outline-none"
              />
              <input
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="Custom label (optional)"
                className="rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs text-white placeholder:text-white/50 focus:border-sky-300 focus:outline-none"
              />
            </div>

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {(['home', 'office', 'school', 'custom'] as WatchlistRole[]).map((role) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => setNewRole(role)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium capitalize transition ${
                      newRole === role
                        ? 'border-white/40 bg-white/20 text-white'
                        : 'border-white/15 bg-white/5 text-white/70 hover:bg-white/12'
                    }`}
                  >
                    {role}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                disabled={addingPlace}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/20 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/30 disabled:opacity-50"
              >
                {addingPlace ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                <span>Add Pin</span>
              </button>
            </div>

            {addError && <p className="mt-2 text-xs text-amber-200">{addError}</p>}
          </form>

          {/* Watchlist Cards */}
          <div className="lg-panel space-y-2.5 p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">
                Tracked Locations ({watchlist.length})
              </h2>
              <span className="text-[11px] text-white/60">Click a card to focus map</span>
            </div>

            <div className="space-y-2.5">
              {watchlist.map((place) => {
                const Icon = roleIcon(place.role);
                const band = classifyAqi(place.aqi);
                const isSelected = selectedPinId === place.id;
                return (
                  <div
                    key={place.id}
                    className={`rounded-2xl border p-3.5 transition ${
                      isSelected
                        ? 'border-sky-300/60 bg-white/18'
                        : 'border-white/15 bg-white/8 hover:bg-white/14'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedPinId(place.id)}
                        className="flex flex-1 items-start gap-2.5 text-left"
                      >
                        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10">
                          <Icon className="h-4 w-4 text-sky-200" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="truncate text-sm font-semibold text-white">
                              {place.label}
                            </p>
                          </div>
                          <p className="text-xs text-white/70">
                            {place.city}
                            {place.conditionLabel ? ` · ${place.conditionLabel}` : ''}
                          </p>
                        </div>
                      </button>

                      <div className="flex items-center gap-2">
                        <div className="text-right">
                          <p className="tabular-nums text-lg font-bold leading-none text-white">
                            {place.aqi ?? '—'}
                          </p>
                          <p className="mt-0.5 text-[10px] font-medium text-white/75">
                            {band.shortLabel}
                          </p>
                        </div>
                        {watchlist.length > 1 && (
                          <button
                            type="button"
                            onClick={() => onRemovePlace(place.id)}
                            aria-label={`Remove ${place.label}`}
                            className="rounded-lg p-1.5 text-white/50 hover:bg-white/10 hover:text-rose-200"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2 text-[11px] text-white/75">
                      <div className="flex flex-wrap gap-3">
                        <span>PM2.5: {place.pm25 !== null ? `${place.pm25} µg/m³` : '—'}</span>
                        <span>O₃: {place.ozoneUgM3 !== null ? `${place.ozoneUgM3}` : '—'}</span>
                        <span>UV: {place.uvIndex !== null ? place.uvIndex : '—'}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectActiveCity(place.city)}
                        className="inline-flex items-center gap-1 font-medium text-sky-200 hover:text-white"
                      >
                        <ShieldCheck className="h-3 w-3" />
                        <span>Use on Dashboard</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
