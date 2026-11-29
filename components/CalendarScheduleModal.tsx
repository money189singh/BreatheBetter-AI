'use client';

import { useState } from 'react';
import { Calendar, CheckCircle2, Clock, ExternalLink, Loader2, MapPin, ShieldAlert, X } from 'lucide-react';
import type { CalendarEventDraft } from '@/lib/alerts-scheduler';
import { getCalendarAccessToken, signInWithGoogleWorkspace } from '@/lib/firebase';
import { useEscapeKey } from '@/hooks/use-escape-key';

interface CalendarScheduleModalProps {
  open: boolean;
  draft: CalendarEventDraft | null;
  onClose: () => void;
}

export default function CalendarScheduleModal({
  open,
  draft,
  onClose,
}: CalendarScheduleModalProps) {
  const [summary, setSummary] = useState(draft?.summary ?? '');
  const [description, setDescription] = useState(draft?.description ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdLink, setCreatedLink] = useState<string | null>(null);
  useEscapeKey(open && Boolean(draft), onClose);

  if (!open || !draft) return null;

  const hasToken = Boolean(getCalendarAccessToken());

  const handleConnectCalendar = async () => {
    setConnecting(true);
    setError(null);
    try {
      const { calendarToken } = await signInWithGoogleWorkspace();
      if (!calendarToken) {
        setError(
          'Google sign-in completed, but Calendar permission was not granted. Please try again and allow calendar event access.'
        );
      }
    } catch {
      setError('Google Calendar sign-in popup was closed or blocked. Please try again.');
    } finally {
      setConnecting(false);
    }
  };

  const handleConfirmSchedule = async () => {
    setSubmitting(true);
    setError(null);
    try {
      let token = getCalendarAccessToken();
      if (!token) {
        const res = await signInWithGoogleWorkspace();
        token = res.calendarToken;
      }

      if (!token) {
        setError('Please sign in with Google Calendar permission to schedule this clean-air window.');
        return;
      }

      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      const response = await fetch('/api/calendar', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          summary: summary.trim() || draft.summary,
          description: description.trim() || draft.description,
          location: draft.location,
          startIso: draft.startIso,
          endIso: draft.endIso,
          timeZone,
        }),
      });

      const data = (await response.json()) as { htmlLink?: string; error?: string };
      if (!response.ok) {
        setError(data.error || 'Could not add this event to Google Calendar.');
        return;
      }

      setCreatedLink(data.htmlLink || 'https://calendar.google.com');
    } catch {
      setError('Could not complete Google Calendar scheduling. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Confirm Google Calendar Clean-Air Window"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="lg-panel w-full max-w-lg p-6 text-white">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-300/30 bg-sky-400/15">
              <Calendar className="h-5 w-5 text-sky-200" />
            </div>
            <div>
              <h2 className="text-base font-semibold">Schedule Clean-Air Window</h2>
              <p className="text-xs text-white/70">
                Review event details before adding to your Google Calendar
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close calendar confirmation"
            className="rounded-lg border border-white/15 bg-white/10 p-1.5 text-white/80 hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {createdLink ? (
          <div className="mt-5 space-y-4">
            <div className="flex items-start gap-3 rounded-2xl border border-emerald-300/35 bg-emerald-500/15 p-4">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" />
              <div className="text-sm">
                <p className="font-semibold text-emerald-100">Added to Google Calendar</p>
                <p className="mt-1 text-xs text-white/80">
                  <strong>{summary}</strong> is scheduled for {draft.timeLabel}.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2.5">
              <a
                href={createdLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-300/40 bg-sky-500/25 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500/35"
              >
                <span>Open in Google Calendar</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-xs font-medium text-white hover:bg-white/20"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <div className="flex flex-wrap gap-3 rounded-xl border border-white/15 bg-white/8 p-3 text-xs text-white/85">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-sky-300" />
                <span>{draft.timeLabel}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-emerald-300" />
                <span>{draft.location}</span>
              </span>
              {draft.estimatedAqi !== null && (
                <span className="rounded-md bg-white/10 px-2 py-0.5 font-medium text-sky-100">
                  Est. AQI {draft.estimatedAqi}
                </span>
              )}
            </div>

            <div className="space-y-3">
              <div>
                <label htmlFor="cal-event-title" className="mb-1 block text-xs font-medium text-white/80">
                  Event Title
                </label>
                <input
                  id="cal-event-title"
                  type="text"
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  className="w-full rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-sm text-white focus:border-sky-300 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="cal-event-notes" className="mb-1 block text-xs font-medium text-white/80">
                  Notes
                </label>
                <textarea
                  id="cal-event-notes"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs leading-relaxed text-white focus:border-sky-300 focus:outline-none"
                />
              </div>
            </div>

            {!hasToken && (
              <div className="flex items-start gap-2.5 rounded-xl border border-sky-300/25 bg-sky-500/10 p-3 text-xs text-sky-100">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
                <div className="flex-1">
                  <p>
                    You&apos;ll be prompted to authorize Google Calendar (event creation only). Your
                    token stays in memory and is never stored to disk.
                  </p>
                  <button
                    type="button"
                    onClick={handleConnectCalendar}
                    disabled={connecting}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/15 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-white/25 disabled:opacity-50"
                  >
                    {connecting && <Loader2 className="h-3 w-3 animate-spin" />}
                    <span>Connect Google Account First</span>
                  </button>
                </div>
              </div>
            )}

            {error && (
              <p
                role="alert"
                className="rounded-xl border border-rose-300/35 bg-rose-500/15 px-3 py-2 text-xs text-rose-100"
              >
                {error}
              </p>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-xs font-medium text-white/85 hover:bg-white/20"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmSchedule}
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-300/45 bg-emerald-500/25 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500/35 disabled:opacity-50"
              >
                {submitting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Calendar className="h-3.5 w-3.5" />
                )}
                <span>Confirm &amp; Add to Calendar</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
