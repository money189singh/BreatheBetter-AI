import { extractJsonString } from './gemini';
import type {
  DailyRoutinePlan,
  PhotoInspectionMode,
  PhotoInspectionResult,
} from './types';

export interface SafeChatMessageInput {
  role: 'user' | 'assistant';
  content: string;
}

export type JsonParseResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

/**
 * Safely parses a JSON request body and guarantees a plain JSON object.
 * Prevents malformed JSON payloads from causing unhandled 500 errors.
 */
export async function safeParseJsonBody<T extends object>(
  request: Request
): Promise<JsonParseResult<T>> {
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, error: 'Request body must be a valid JSON object.' };
    }
    return { ok: true, data: parsed as T };
  } catch {
    return { ok: false, error: 'Invalid JSON request payload.' };
  }
}

/**
 * Sanitizes and bounds chat history arrays before passing context to Gemini.
 */
export function sanitizeChatHistory(
  raw: unknown,
  maxItems = 6,
  maxCharsPerMessage = 400
): SafeChatMessageInput[] {
  if (!Array.isArray(raw)) return [];
  const valid: SafeChatMessageInput[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Record<string, unknown>;
    if (
      (item.role === 'user' || item.role === 'assistant') &&
      typeof item.content === 'string'
    ) {
      const cleaned = item.content.trim().slice(0, maxCharsPerMessage);
      if (cleaned.length > 0) {
        valid.push({ role: item.role, content: cleaned });
      }
    }
  }
  return valid.slice(-maxItems);
}

export interface NormalizedAssistantPayload {
  answer: string;
  actions: Array<{ action: string; impact: string }>;
  evidenceNote: string;
}

export function normalizeAssistantPayload(rawText: string): NormalizedAssistantPayload {
  const trimmed = rawText.trim();
  try {
    const parsed = JSON.parse(extractJsonString(trimmed)) as Record<string, unknown>;
    const answer =
      typeof parsed.answer === 'string' && parsed.answer.trim().length > 0
        ? parsed.answer.trim()
        : trimmed;
    const actions = Array.isArray(parsed.actions)
      ? parsed.actions
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
          .map((item) => ({
            action: typeof item.action === 'string' ? item.action.trim() : '',
            impact: typeof item.impact === 'string' ? item.impact.trim() : '',
          }))
          .filter((item) => item.action.length > 0 && item.impact.length > 0)
          .slice(0, 4)
      : [];
    const evidenceNote =
      typeof parsed.evidenceNote === 'string' ? parsed.evidenceNote.trim() : '';

    return { answer, actions, evidenceNote };
  } catch {
    return {
      answer: trimmed,
      actions: [],
      evidenceNote: 'Guidance generated from your current city and household profile.',
    };
  }
}

export interface NormalizedHealthCoachPayload {
  reply: string;
  dietChanges: Array<{ title: string; reason: string }>;
  stressTips: Array<{ title: string; reason: string }>;
  followUpPrompt: string;
}

function normalizeTitledItems(
  raw: unknown,
  maxItems = 3
): Array<{ title: string; reason: string }> {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      title: typeof item.title === 'string' ? item.title.trim() : '',
      reason: typeof item.reason === 'string' ? item.reason.trim() : '',
    }))
    .filter((item) => item.title.length > 0 && item.reason.length > 0)
    .slice(0, maxItems);
}

export function normalizeHealthCoachPayload(rawText: string): NormalizedHealthCoachPayload {
  const trimmed = rawText.trim();
  try {
    const parsed = JSON.parse(extractJsonString(trimmed)) as Record<string, unknown>;
    const reply =
      typeof parsed.reply === 'string' && parsed.reply.trim().length > 0
        ? parsed.reply.trim()
        : trimmed;
    const followUpPrompt =
      typeof parsed.followUpPrompt === 'string' ? parsed.followUpPrompt.trim() : '';

    return {
      reply,
      dietChanges: normalizeTitledItems(parsed.dietChanges, 3),
      stressTips: normalizeTitledItems(parsed.stressTips, 3),
      followUpPrompt,
    };
  } catch {
    return {
      reply: trimmed,
      dietChanges: [],
      stressTips: [],
      followUpPrompt: 'How does that feel for your routine today?',
    };
  }
}

function normalizeRoutineSteps(
  raw: unknown,
  prefix: string,
  timestamp: number
): DailyRoutinePlan['morning'] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => ({
      id: `${prefix}-${timestamp}-${idx}`,
      timeWindow:
        typeof item.timeWindow === 'string' && item.timeWindow.trim().length > 0
          ? item.timeWindow.trim()
          : 'Today',
      title: typeof item.title === 'string' ? item.title.trim() : '',
      detail: typeof item.detail === 'string' ? item.detail.trim() : '',
      impact: typeof item.impact === 'string' ? item.impact.trim() : '',
      evidenceType:
        item.evidenceType === 'general_guidance'
          ? ('general_guidance' as const)
          : ('evidence_based' as const),
    }))
    .filter((step) => step.title.length > 0 && step.detail.length > 0)
    .slice(0, 3);
}

export function normalizeRoutinePlanPayload(
  rawText: string,
  now = new Date()
): DailyRoutinePlan | null {
  try {
    const parsed = JSON.parse(extractJsonString(rawText.trim())) as Record<string, unknown>;
    const ts = now.getTime();
    const morning = normalizeRoutineSteps(parsed.morning, 'm', ts);
    const afternoon = normalizeRoutineSteps(parsed.afternoon, 'a', ts);
    const evening = normalizeRoutineSteps(parsed.evening, 'e', ts);
    const summary =
      typeof parsed.summary === 'string' && parsed.summary.trim().length > 0
        ? parsed.summary.trim()
        : 'Personalized pollution-aware routine tailored for your household today.';

    if (morning.length === 0 && afternoon.length === 0 && evening.length === 0) {
      return null;
    }

    return {
      generatedAt: now.toISOString(),
      source: 'ai',
      summary,
      morning,
      afternoon,
      evening,
    };
  } catch {
    return null;
  }
}

const VALID_CONDITION_RATINGS = new Set<PhotoInspectionResult['conditionRating']>([
  'good',
  'attention',
  'replace_soon',
  'high_haze',
]);

export function normalizePhotoInspectionPayload(
  rawText: string,
  mode: PhotoInspectionMode
): PhotoInspectionResult | null {
  try {
    const parsed = JSON.parse(extractJsonString(rawText.trim())) as Record<string, unknown>;
    const rawRating = parsed.conditionRating;
    const conditionRating: PhotoInspectionResult['conditionRating'] =
      typeof rawRating === 'string' &&
      VALID_CONDITION_RATINGS.has(rawRating as PhotoInspectionResult['conditionRating'])
        ? (rawRating as PhotoInspectionResult['conditionRating'])
        : 'attention';

    const findings = Array.isArray(parsed.findings)
      ? parsed.findings
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
          .map((item) => ({
            title: typeof item.title === 'string' ? item.title.trim() : '',
            detail: typeof item.detail === 'string' ? item.detail.trim() : '',
            impact: typeof item.impact === 'string' ? item.impact.trim() : '',
          }))
          .filter((item) => item.title.length > 0 && item.detail.length > 0)
          .slice(0, 4)
      : [];

    const zeroCostTips = Array.isArray(parsed.zeroCostTips)
      ? parsed.zeroCostTips
          .filter((tip): tip is string => typeof tip === 'string' && tip.trim().length > 0)
          .map((tip) => tip.trim())
          .slice(0, 4)
      : [];

    const summary =
      typeof parsed.summary === 'string' && parsed.summary.trim().length > 0
        ? parsed.summary.trim()
        : 'Visual air-quality inspection complete.';

    const caveat =
      typeof parsed.caveat === 'string' && parsed.caveat.trim().length > 0
        ? parsed.caveat.trim()
        : 'Visual estimates supplement—but do not replace—calibrated PM2.5 sensors or manufacturer filter specs.';

    return {
      mode,
      summary,
      conditionRating,
      findings,
      zeroCostTips,
      caveat,
    };
  } catch {
    return null;
  }
}

const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/ogg',
  'audio/x-m4a',
  'audio/aac',
]);

export function sanitizeAudioMimeType(raw: unknown): string {
  if (typeof raw !== 'string') return 'audio/webm';
  const normalized = raw.split(';')[0].trim().toLowerCase();
  return ALLOWED_AUDIO_MIME_TYPES.has(normalized) ? normalized : 'audio/webm';
}

export function sanitizeHttpsUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' ? parsed.toString() : '';
  } catch {
    return '';
  }
}
