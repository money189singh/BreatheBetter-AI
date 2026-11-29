'use client';

import React, { useState } from 'react';
import { CloudFog, MapPin, RefreshCw, Sliders, X } from 'lucide-react';
import type { AirQualityData } from '@/lib/types';
import { DEMO_SCENARIOS } from '@/lib/aqi-engine';
import { useEscapeKey } from '@/hooks/use-escape-key';

interface LocationAqiModalProps {
  open: boolean;
  currentCity: string;
  currentAqi: number | null;
  loadingLive: boolean;
  liveError: string | null;
  onClose: () => void;
  onFetchLiveCity: (city: string) => Promise<void>;
  onApplyManualAqi: (data: {
    city: string;
    aqi: number;
    pm25: number | null;
    pm10: number | null;
  }) => void;
  onApplyDemoScenario: (scenario: AirQualityData) => void;
}

export default function LocationAqiModal({
  open,
  currentCity,
  currentAqi,
  loadingLive,
  liveError,
  onClose,
  onFetchLiveCity,
  onApplyManualAqi,
  onApplyDemoScenario,
}: LocationAqiModalProps) {
  const [mode, setMode] = useState<'live' | 'manual' | 'demo'>('live');
  const [cityInput, setCityInput] = useState(currentCity);
  const [manualCity, setManualCity] = useState(currentCity);
  const [manualAqi, setManualAqi] = useState(currentAqi !== null ? String(currentAqi) : '185');
  const [manualPm25, setManualPm25] = useState('');
  const [manualPm10, setManualPm10] = useState('');
  const [validationError, setValidationError] = useState('');
  useEscapeKey(open, onClose);

  if (!open) return null;

  const handleLiveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cityInput.trim().length < 2) {
      setValidationError('Please enter a valid city name (at least 2 characters).');
      return;
    }
    setValidationError('');
    await onFetchLiveCity(cityInput.trim());
    onClose();
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAqi = Number(manualAqi);
    if (!Number.isFinite(parsedAqi) || parsedAqi < 0 || parsedAqi > 500) {
      setValidationError('Please enter an AQI value between 0 and 500.');
      return;
    }
    const parsedPm25 = manualPm25.trim() === '' ? null : Number(manualPm25);
    const parsedPm10 = manualPm10.trim() === '' ? null : Number(manualPm10);

    if (
      (parsedPm25 !== null && (!Number.isFinite(parsedPm25) || parsedPm25 < 0)) ||
      (parsedPm10 !== null && (!Number.isFinite(parsedPm10) || parsedPm10 < 0))
    ) {
      setValidationError('PM2.5 and PM10 values must be positive numbers or left blank.');
      return;
    }

    setValidationError('');
    onApplyManualAqi({
      city: manualCity.trim() || currentCity || 'My Location',
      aqi: Math.round(parsedAqi),
      pm25: parsedPm25 !== null ? Math.round(parsedPm25 * 10) / 10 : null,
      pm10: parsedPm10 !== null ? Math.round(parsedPm10 * 10) / 10 : null,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#04121b]/65 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="location-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="lg-panel w-full max-w-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-white/15 flex items-center justify-between gap-4">
          <h2 id="location-modal-title" className="text-base font-semibold text-white">
            Location & Air Quality Source
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close location modal"
            className="p-1.5 rounded-full text-white/75 hover:bg-white/15 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-6 pt-5">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-full bg-white/10 border border-white/15">
            {(['live', 'manual', 'demo'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m);
                  setValidationError('');
                }}
                className={`py-2 px-3 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  mode === m ? 'bg-white text-[#04121b]' : 'text-white/80 hover:text-white'
                }`}
              >
                {m === 'live' ? 'Live City Lookup' : m === 'manual' ? 'Manual AQI' : 'Demo Scenarios'}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6">
          {mode === 'live' && (
            <form onSubmit={handleLiveSubmit} className="space-y-4">
              <div>
                <label htmlFor="modal-city-input" className="block text-xs font-medium text-white/85 mb-1.5">
                  City name
                </label>
                <div className="relative">
                  <MapPin
                    className="w-4 h-4 text-white/65 absolute left-3.5 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    id="modal-city-input"
                    type="text"
                    value={cityInput}
                    onChange={(e) => setCityInput(e.target.value)}
                    placeholder="e.g., Central Jakarta, New Delhi, London"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-white/25 bg-white/10 text-sm text-white placeholder:text-white/50 focus:outline-none focus:border-white"
                  />
                </div>
                <p className="mt-1.5 text-xs text-white/65">
                  Fetches current US AQI, PM2.5, PM10, hourly trends, and weather via Open-Meteo.
                </p>
              </div>

              {liveError && <p role="alert" className="text-xs text-rose-200">{liveError}</p>}
              {validationError && <p role="alert" className="text-xs text-rose-200">{validationError}</p>}

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-medium text-white/80 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loadingLive}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold text-[#04121b] bg-white hover:bg-white/90 disabled:opacity-60 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingLive ? 'animate-spin' : ''}`} aria-hidden="true" />
                  <span>{loadingLive ? 'Checking...' : 'Fetch Live Air Quality'}</span>
                </button>
              </div>
            </form>
          )}

          {mode === 'manual' && (
            <form onSubmit={handleManualSubmit} className="space-y-4">
              <p className="text-xs text-white/75 leading-relaxed">
                Enter the reading from your local monitor. All guidance updates immediately and is
                labeled as manual entry.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="manual-city" className="block text-xs text-white/80 mb-1">
                    City or area label
                  </label>
                  <input
                    id="manual-city"
                    type="text"
                    value={manualCity}
                    onChange={(e) => setManualCity(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-white/25 bg-white/10 text-sm text-white"
                  />
                </div>
                <div>
                  <label htmlFor="manual-aqi" className="block text-xs text-white/80 mb-1">
                    Current AQI (0–500)
                  </label>
                  <input
                    id="manual-aqi"
                    type="number"
                    min={0}
                    max={500}
                    value={manualAqi}
                    onChange={(e) => setManualAqi(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-white/25 bg-white/10 text-sm tabular-nums text-white"
                  />
                </div>
                <div>
                  <label htmlFor="manual-pm25" className="block text-xs text-white/80 mb-1">
                    PM2.5 (µg/m³, optional)
                  </label>
                  <input
                    id="manual-pm25"
                    type="number"
                    min={0}
                    step="0.1"
                    value={manualPm25}
                    onChange={(e) => setManualPm25(e.target.value)}
                    placeholder="e.g., 142"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-white/25 bg-white/10 text-sm tabular-nums text-white placeholder:text-white/45"
                  />
                </div>
                <div>
                  <label htmlFor="manual-pm10" className="block text-xs text-white/80 mb-1">
                    PM10 (µg/m³, optional)
                  </label>
                  <input
                    id="manual-pm10"
                    type="number"
                    min={0}
                    step="0.1"
                    value={manualPm10}
                    onChange={(e) => setManualPm10(e.target.value)}
                    placeholder="e.g., 215"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-white/25 bg-white/10 text-sm tabular-nums text-white placeholder:text-white/45"
                  />
                </div>
              </div>

              {validationError && <p role="alert" className="text-xs text-rose-200">{validationError}</p>}

              <div className="flex justify-end gap-2.5 pt-2">
                <button type="button" onClick={onClose} className="px-4 py-2 text-xs text-white/80 cursor-pointer">
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold text-[#04121b] bg-white hover:bg-white/90 cursor-pointer"
                >
                  <Sliders className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Apply Manual AQI</span>
                </button>
              </div>
            </form>
          )}

          {mode === 'demo' && (
            <div className="space-y-3">
              <p className="text-xs text-white/75 leading-relaxed">
                Sample datasets are always clearly marked as Demo Mode (not live).
              </p>

              <button
                type="button"
                onClick={() => {
                  onApplyDemoScenario({
                    ...DEMO_SCENARIOS.severe_winter_smog,
                    updatedAt: new Date().toISOString(),
                  });
                  onClose();
                }}
                className="w-full text-left p-4 rounded-2xl border border-white/20 bg-white/10 hover:bg-white/18 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-sm font-semibold text-white">
                    <CloudFog className="w-4 h-4 text-rose-200" aria-hidden="true" />
                    Severe Winter Smog (Sample)
                  </span>
                  <span className="tabular-nums text-xs font-semibold text-rose-200">AQI 312</span>
                </div>
                <p className="mt-1 text-xs text-white/75">
                  Dense winter temperature inversion in New Delhi (PM2.5 238 µg/m³).
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  onApplyDemoScenario({
                    ...DEMO_SCENARIOS.moderate_urban,
                    updatedAt: new Date().toISOString(),
                  });
                  onClose();
                }}
                className="w-full text-left p-4 rounded-2xl border border-white/20 bg-white/10 hover:bg-white/18 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-sm font-semibold text-white">
                    <MapPin className="w-4 h-4 text-sky-200" aria-hidden="true" />
                    Moderate Urban Day (Sample)
                  </span>
                  <span className="tabular-nums text-xs font-semibold text-sky-200">AQI 68</span>
                </div>
                <p className="mt-1 text-xs text-white/75">
                  Mild urban day in London with cleaner midday ventilation windows.
                </p>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
