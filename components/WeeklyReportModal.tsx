'use client';

import { useMemo } from 'react';
import { Download, FileText, Printer, ShieldAlert, X } from 'lucide-react';
import type {
  AirQualityData,
  ExposureLogEntry,
  FamilyMemberProfile,
  HealthCheckInEntry,
  UserProfile,
} from '@/lib/types';
import { buildDoctorWeeklyReport, formatDoctorReportMarkdown } from '@/lib/weekly-report';
import { useEscapeKey } from '@/hooks/use-escape-key';

interface WeeklyReportModalProps {
  open: boolean;
  onClose: () => void;
  profile: UserProfile;
  airQuality: AirQualityData;
  exposureLogs: ExposureLogEntry[];
  healthCheckIns: HealthCheckInEntry[];
  familyMembers: FamilyMemberProfile[];
}

export default function WeeklyReportModal({
  open,
  onClose,
  profile,
  airQuality,
  exposureLogs,
  healthCheckIns,
  familyMembers,
}: WeeklyReportModalProps) {
  const report = useMemo(
    () =>
      buildDoctorWeeklyReport({
        profile,
        airQuality,
        exposureLogs,
        healthCheckIns,
        familyMembers,
      }),
    [airQuality, exposureLogs, familyMembers, healthCheckIns, profile]
  );

  useEscapeKey(open, onClose);

  if (!open) return null;

  const handleDownloadMarkdown = () => {
    const md = formatDoctorReportMarkdown(report);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `breathebetter-weekly-report-${new Date().toISOString().slice(0, 10)}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md print:static print:block print:bg-white print:p-0"
      role="dialog"
      aria-modal="true"
      aria-label="Weekly Doctor-Ready Air Exposure and Health Report"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="print-report-surface lg-panel flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden text-white">
        {/* Top bar */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-white/15 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-300/30 bg-sky-400/15">
              <FileText className="h-4 w-4 text-sky-200" />
            </div>
            <div>
              <h2 className="text-base font-semibold">Doctor-Ready Weekly Report</h2>
              <p className="text-xs text-white/70">
                7-day air exposure, symptom correlation &amp; household sensitivity summary
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadMarkdown}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export .md</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-300/40 bg-sky-500/25 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-500/35"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close weekly report"
              className="rounded-lg border border-white/15 bg-white/10 p-1.5 text-white/80 hover:bg-white/20"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Printable Report Content */}
        <div className="space-y-5 overflow-y-auto p-6 text-sm">
          <div className="border-b border-white/15 pb-4">
            <h1 className="text-lg font-bold">
              BreatheBetter AI — Weekly Air Exposure &amp; Health Summary
            </h1>
            <p className="mt-1 text-xs text-white/75">
              Generated {report.generatedDate} · Location: <strong>{report.city}</strong> ·{' '}
              {report.dataSourceLabel}
            </p>
          </div>

          {/* 4 KPI Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-white/15 bg-white/8 p-3">
              <p className="text-[11px] text-white/70">7-Day Avg / Peak AQI</p>
              <p className="mt-1 tabular-nums text-lg font-bold">
                {report.weeklyAvgAqi ?? '—'} / {report.weeklyPeakAqi ?? '—'}
              </p>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/8 p-3">
              <p className="text-[11px] text-white/70">Exposure Score</p>
              <p className="mt-1 tabular-nums text-lg font-bold">{report.avgExposureScore}/100</p>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/8 p-3">
              <p className="text-[11px] text-white/70">Health Score</p>
              <p className="mt-1 tabular-nums text-lg font-bold">{report.weeklyHealthScore}/100</p>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/8 p-3">
              <p className="text-[11px] text-white/70">Masked Trips</p>
              <p className="mt-1 tabular-nums text-lg font-bold">{report.maskedTripRatioPct}%</p>
            </div>
          </div>

          {/* Wellness & Exposure Correlation */}
          <div className="rounded-2xl border border-white/15 bg-white/8 p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-200">
              Wellness &amp; Symptom Correlation
            </h3>
            <p className="mt-2 text-sm text-white/90">{report.pollutionImpactSummary}</p>
            <div className="mt-3 grid grid-cols-1 gap-2 text-xs text-white/80 sm:grid-cols-2">
              <p>
                Average Sleep: <strong>{report.avgSleepHours} hrs/night</strong>
              </p>
              <p>
                Average Stress: <strong>{report.avgStress} / 5</strong>
              </p>
              <p>
                Logged Outdoor Time: <strong>{report.totalOutdoorMinutes} minutes</strong>
              </p>
              <p>
                Reported Symptoms:{' '}
                <strong>
                  {report.topSymptoms.length > 0 ? report.topSymptoms.join(', ') : 'None logged'}
                </strong>
              </p>
            </div>
          </div>

          {/* Household Sensitivity & Family Profiles */}
          <div className="rounded-2xl border border-white/15 bg-white/8 p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-200">
              Household Sensitivity &amp; Individual Profiles
            </h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-white/85">
              {report.sensitivityNotes.map((note, idx) => (
                <li key={idx}>{note}</li>
              ))}
            </ul>
            {report.familyMembers.length > 0 && (
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {report.familyMembers.map((member) => (
                  <div
                    key={member.id}
                    className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs"
                  >
                    <p className="font-semibold text-white">{member.name}</p>
                    <p className="text-white/75">
                      {member.ageGroup.replace('_', ' ')} ·{' '}
                      {member.sensitivityLevel.replace('_', ' ')} · Safe AQI ≤ {member.safeAqiLimit}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Healthcare Visit Discussion Points */}
          <div className="rounded-2xl border border-white/15 bg-white/8 p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-200">
              Suggested Discussion Points for Your Clinician
            </h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-white/90">
              {report.recommendedDiscussionPoints.map((pt, idx) => (
                <li key={idx}>{pt}</li>
              ))}
            </ul>
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-amber-300/25 bg-amber-500/10 p-3 text-[11px] text-amber-100">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <p>
              Informational summary generated from self-logged check-ins and public Open-Meteo AQI
              data. Not a medical diagnosis—always consult a qualified healthcare professional for
              respiratory symptoms.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
