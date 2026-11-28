'use client';

import { useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  CloudFog,
  Filter,
  Home,
  Loader2,
  Sparkles,
  Upload,
} from 'lucide-react';
import type { PhotoInspectionMode, PhotoInspectionResult } from '@/lib/types';

interface PhotoInspectorPanelProps {
  city: string;
  currentAqi: number | null;
}

const MODES: Array<{
  id: PhotoInspectionMode;
  label: string;
  desc: string;
  icon: typeof Home;
}> = [
  {
    id: 'room_placement',
    label: 'Room & Purifier Layout',
    desc: 'Optimal purifier clearance & draft sealing',
    icon: Home,
  },
  {
    id: 'filter_check',
    label: 'HEPA Filter Check',
    desc: 'Check dust loading & replacement wear',
    icon: Filter,
  },
  {
    id: 'sky_haze',
    label: 'Outdoor Sky Haze',
    desc: 'Visual smog layer vs reported AQI',
    icon: CloudFog,
  },
];

export default function PhotoInspectorPanel({ city, currentAqi }: PhotoInspectorPanelProps) {
  const [mode, setMode] = useState<PhotoInspectionMode>('room_placement');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imagePayload, setImagePayload] = useState<{ base64: string; mimeType: string } | null>(
    null
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PhotoInspectionResult | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setResult(null);

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Please choose a JPG, PNG, or WebP photo.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setError('Please select a photo smaller than 4 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      setPreviewUrl(dataUrl);
      setImagePayload({ base64: dataUrl, mimeType: file.type });
    };
    reader.readAsDataURL(file);
  };

  const handleInspect = async () => {
    if (!imagePayload) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/inspect-photo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          imageBase64: imagePayload.base64,
          mimeType: imagePayload.mimeType,
          city,
          currentAqi,
        }),
      });
      const data = (await res.json()) as PhotoInspectionResult & { error?: string };
      if (!res.ok) {
        setError(data.error || 'Could not inspect this photo right now.');
        return;
      }
      setResult(data);
    } catch {
      setError('Network error during photo inspection. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const ratingStyle: Record<PhotoInspectionResult['conditionRating'], string> = {
    good: 'border-emerald-300/40 bg-emerald-500/20 text-emerald-100',
    attention: 'border-amber-300/40 bg-amber-500/20 text-amber-100',
    replace_soon: 'border-orange-300/40 bg-orange-500/20 text-orange-100',
    high_haze: 'border-rose-300/40 bg-rose-500/20 text-rose-100',
  };

  return (
    <section className="lg-panel p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-sky-200/90">
            <Camera className="h-3.5 w-3.5" />
            <span>Multimodal AI Home &amp; Filter Inspector</span>
          </div>
          <h2 className="mt-1 text-lg font-semibold text-white">
            Inspect Room Airflow, HEPA Filter Wear, or Sky Haze
          </h2>
          <p className="mt-0.5 text-xs text-white/75">
            Upload a quick photo for practical placement tips, filter checkups, and zero-cost
            improvements.
          </p>
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        {MODES.map((m) => {
          const Icon = m.icon;
          const active = mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setMode(m.id);
                setResult(null);
              }}
              className={`rounded-2xl border p-3 text-left transition ${
                active
                  ? 'border-sky-300/55 bg-sky-400/20 text-white'
                  : 'border-white/15 bg-white/6 text-white/80 hover:bg-white/12'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-semibold">
                <Icon className="h-4 w-4 text-sky-200" />
                <span>{m.label}</span>
              </div>
              <p className="mt-1 text-[11px] text-white/65">{m.desc}</p>
            </button>
          );
        })}
      </div>

      {/* Upload + Action Row */}
      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleFileChange}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-dashed border-white/30 bg-white/8 px-4 py-3 text-xs font-medium text-white transition hover:bg-white/15"
        >
          <Upload className="h-4 w-4 text-sky-200" />
          <span>{previewUrl ? 'Choose Different Photo' : 'Upload Photo (JPG / PNG / WebP)'}</span>
        </button>

        {imagePayload && (
          <button
            type="button"
            onClick={handleInspect}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-sky-300/45 bg-sky-500/25 px-5 py-3 text-xs font-semibold text-white transition hover:bg-sky-500/35 disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            <span>{loading ? 'Analyzing Photo...' : 'Analyze with BreatheBetter AI'}</span>
          </button>
        )}
      </div>

      {previewUrl && (
        <div className="mt-4 flex flex-col gap-4 md:flex-row">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewUrl}
            alt="Uploaded photo for air quality inspection"
            className="h-44 w-full rounded-2xl border border-white/15 object-cover md:w-56"
          />

          {result && (
            <div className="flex-1 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-white">{result.summary}</p>
                <span
                  className={`rounded-lg border px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                    ratingStyle[result.conditionRating]
                  }`}
                >
                  {result.conditionRating.replace('_', ' ')}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {result.findings.map((f, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-white/12 bg-white/6 p-3 text-xs"
                  >
                    <p className="font-semibold text-white">{f.title}</p>
                    <p className="mt-1 text-white/80">{f.detail}</p>
                    <p className="mt-1 text-[11px] text-emerald-200">{f.impact}</p>
                  </div>
                ))}
              </div>

              {result.zeroCostTips.length > 0 && (
                <div className="rounded-xl border border-emerald-300/20 bg-emerald-500/10 p-3 text-xs">
                  <p className="font-semibold text-emerald-100">Zero-Cost Next Steps</p>
                  <ul className="mt-1.5 space-y-1 text-white/85">
                    {result.zeroCostTips.map((tip, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" />
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <p className="text-[11px] text-white/60">{result.caveat}</p>
            </div>
          )}
        </div>
      )}

      {error && (
        <p className="mt-3 rounded-xl border border-rose-300/35 bg-rose-500/15 px-3 py-2 text-xs text-rose-100">
          {error}
        </p>
      )}
    </section>
  );
}
