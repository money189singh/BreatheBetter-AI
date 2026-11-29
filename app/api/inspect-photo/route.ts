import { NextRequest, NextResponse } from 'next/server';
import { Type } from '@google/genai';
import {
  formatGeminiError,
  GEMINI_MODEL,
  getGeminiClient,
  withTransientRetry,
} from '@/lib/gemini';
import { normalizePhotoInspectionPayload, safeParseJsonBody } from '@/lib/api-validation';
import type { PhotoInspectionMode } from '@/lib/types';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const VALID_MODES = new Set<PhotoInspectionMode>(['room_placement', 'filter_check', 'sky_haze']);
const MAX_BASE64_CHARS = 6_000_000; // ~4.5 MB raw image cap

interface InspectPhotoRequestBody {
  mode?: PhotoInspectionMode;
  imageBase64?: string;
  mimeType?: string;
  city?: string;
  currentAqi?: number | null;
}

export async function POST(request: NextRequest) {
  try {
    const parsedBody = await safeParseJsonBody<InspectPhotoRequestBody>(request);
    if (!parsedBody.ok) {
      return NextResponse.json({ error: parsedBody.error }, { status: 400 });
    }
    const body = parsedBody.data;
    const mode = body.mode;
    const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : '';
    const rawBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';

    if (!mode || !VALID_MODES.has(mode)) {
      return NextResponse.json(
        { error: 'Invalid inspection mode. Choose room_placement, filter_check, or sky_haze.' },
        { status: 400 }
      );
    }

    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      return NextResponse.json(
        { error: 'Unsupported image format. Please upload a JPG, PNG, or WebP photo.' },
        { status: 400 }
      );
    }

    const cleanedBase64 = rawBase64.replace(/^data:image\/[a-z0-9+.-]+;base64,/i, '');
    if (!cleanedBase64 || cleanedBase64.length < 100 || cleanedBase64.length > MAX_BASE64_CHARS) {
      return NextResponse.json(
        { error: 'Please upload a clear photo under 4 MB.' },
        { status: 400 }
      );
    }

    const ai = getGeminiClient();
    if (!ai) {
      return NextResponse.json(
        {
          error:
            'AI photo inspection requires a configured GEMINI_API_KEY in server environment secrets.',
        },
        { status: 503 }
      );
    }

    const city = typeof body.city === 'string' ? body.city.trim().slice(0, 80) : 'your city';
    const aqiNote =
      typeof body.currentAqi === 'number' && Number.isFinite(body.currentAqi)
        ? `Current reported outdoor AQI in ${city} is ${Math.round(body.currentAqi)}.`
        : `Live AQI for ${city} is currently unavailable.`;

    const modeInstructions: Record<PhotoInspectionMode, string> = {
      room_placement:
        'Analyze this indoor room photo for air-quality layout: where to position a HEPA air purifier for unobstructed airflow (at least 30 cm clearance), window/door draft sealing gaps, dust-trapping textiles, and practical cross-ventilation opportunities.',
      filter_check:
        'Inspect this HEPA or air-conditioner filter photo for visible dust loading, gray/dark discoloration, fiber clogging, or pre-filter debris. Estimate whether it looks clean, needs vacuuming/pre-filter rinse, or needs replacement soon. Be honest if lighting or angle limits certainty.',
      sky_haze:
        'Assess visible outdoor haze, horizon visibility, particulate scatter, and smog layers in this sky/window photo. Compare qualitatively with the reported AQI without fabricating exact numerical PM2.5 measurements.',
    };

    const prompt = [
      'You are BreatheBetter AI, an evidence-based urban air quality & indoor health inspector.',
      aqiNote,
      modeInstructions[mode],
      'Return practical, plain-language observations and zero-cost actions. Never fabricate exact sensor numbers from a photo.',
    ].join('\n');

    const response = await withTransientRetry(() =>
      ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: [
          {
            role: 'user',
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType,
                  data: cleanedBase64,
                },
              },
            ],
          },
        ],
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              conditionRating: {
                type: Type.STRING,
                enum: ['good', 'attention', 'replace_soon', 'high_haze'],
              },
              findings: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    detail: { type: Type.STRING },
                    impact: { type: Type.STRING },
                  },
                  required: ['title', 'detail', 'impact'],
                },
              },
              zeroCostTips: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              caveat: { type: Type.STRING },
            },
            required: ['summary', 'conditionRating', 'findings', 'zeroCostTips', 'caveat'],
          },
        },
      })
    );

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      return NextResponse.json(
        { error: 'Photo inspection returned an empty response. Please try again.' },
        { status: 502 }
      );
    }

    const result = normalizePhotoInspectionPayload(rawText, mode);
    if (!result) {
      return NextResponse.json(
        { error: 'Could not parse visual inspection output. Please try a clearer photo.' },
        { status: 502 }
      );
    }

    return NextResponse.json(result);
  } catch (err) {
    const formatted = formatGeminiError(err);
    return NextResponse.json({ error: formatted.message }, { status: formatted.status });
  }
}
