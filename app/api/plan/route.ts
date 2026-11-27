import { NextRequest, NextResponse } from 'next/server';
import { Type } from '@google/genai';
import {
  extractJsonString,
  formatGeminiError,
  GEMINI_MODEL,
  getGeminiClient,
  withTransientRetry,
} from '@/lib/gemini';
import type { AirQualityData, DailyRoutinePlan, UserProfile } from '@/lib/types';

interface PlanRequestBody {
  profile?: UserProfile;
  airQuality?: AirQualityData;
  focusNote?: string;
}

const stepSchema = {
  type: Type.OBJECT,
  properties: {
    timeWindow: {
      type: Type.STRING,
      description: 'Short readable time range, e.g., "07:00 – 08:30".',
    },
    title: {
      type: Type.STRING,
      description: 'Actionable, concise routine step title.',
    },
    detail: {
      type: Type.STRING,
      description: 'Practical 1-2 sentence explanation in everyday language.',
    },
    impact: {
      type: Type.STRING,
      description: 'Clear direct impact on exposure reduction or pollution reduction.',
    },
    evidenceType: {
      type: Type.STRING,
      description: 'Either "evidence_based" or "general_guidance".',
    },
  },
  required: ['timeWindow', 'title', 'detail', 'impact', 'evidenceType'],
};

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as PlanRequestBody;
    const ai = getGeminiClient();
    if (!ai) {
      return NextResponse.json(
        {
          error:
            'AI routine regeneration is unavailable because no Gemini API key is configured on the server.',
        },
        { status: 503 }
      );
    }

    const profile = body.profile;
    const aq = body.airQuality;
    const focusNote =
      typeof body.focusNote === 'string' ? body.focusNote.trim().slice(0, 240) : '';

    const contextSummary = [
      `City: ${aq?.city || profile?.city || 'Urban area'}`,
      `Current AQI: ${aq?.aqi !== null && aq?.aqi !== undefined ? aq.aqi : 'Unavailable'} (${aq?.source || 'unknown'})`,
      `PM2.5: ${aq?.pm25 !== null && aq?.pm25 !== undefined ? `${aq.pm25} µg/m³` : 'Unavailable'}`,
      `Household: ${profile?.householdType || 'family'}`,
      `Household members: ${profile?.householdMembers?.length ? profile.householdMembers.join(', ') : 'Not specified'}`,
      `Daily routine: ${profile?.dailyRoutine || 'office'}`,
      `Travel method: ${profile?.travelMethod || 'public_transport'}`,
      `Outdoor activity frequency: ${profile?.outdoorActivity || 'Not specified'}`,
      `Concerns: ${profile?.concerns?.length ? profile.concerns.join(', ') : 'general'}`,
      `Indoor facilities: ${profile?.facilities?.length ? profile.facilities.join(', ') : 'basic'}`,
      `Monthly clean-air budget: ${profile?.monthlyBudget || 'Not specified'}`,
      focusNote ? `User focus for today: ${focusNote}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const systemInstruction = `You are BreatheBetter AI generating a personalized Morning, Afternoon, and Evening daily air-quality routine.

Requirements:
- Tailor every step to the user's city, AQI, household type, routine, travel method, concerns, and indoor facilities.
- Use simple, realistic, non-preachy everyday language.
- Provide exactly 2 items for Morning, 2 items for Afternoon, and 2 items for Evening.
- Every item must clearly explain its direct impact without inventing fake numerical savings.
- Never recommend indoor plants as a substitute for HEPA air filtration.
- Never recommend vigorous outdoor cycling/running when AQI is above 150.
- Set evidenceType strictly to "evidence_based" for well-established health/filtration/ventilation actions and "general_guidance" for practical planning habits.`;

    const response = await withTransientRetry(() =>
      ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: `Create a fresh personalized daily pollution-safe routine for this user:\n${contextSummary}`,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: {
                type: Type.STRING,
                description: '2-sentence plain-language overview of today’s strategy.',
              },
              morning: {
                type: Type.ARRAY,
                items: stepSchema,
              },
              afternoon: {
                type: Type.ARRAY,
                items: stepSchema,
              },
              evening: {
                type: Type.ARRAY,
                items: stepSchema,
              },
            },
            required: ['summary', 'morning', 'afternoon', 'evening'],
          },
        },
      })
    );

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      return NextResponse.json(
        { error: 'Unable to generate a routine right now. Please try again.' },
        { status: 502 }
      );
    }

    const parsed = JSON.parse(extractJsonString(rawText)) as {
      summary: string;
      morning: Array<{
        timeWindow: string;
        title: string;
        detail: string;
        impact: string;
        evidenceType: string;
      }>;
      afternoon: Array<{
        timeWindow: string;
        title: string;
        detail: string;
        impact: string;
        evidenceType: string;
      }>;
      evening: Array<{
        timeWindow: string;
        title: string;
        detail: string;
        impact: string;
        evidenceType: string;
      }>;
    };

    const normalizeSteps = (
      items: typeof parsed.morning,
      prefix: string
    ): DailyRoutinePlan['morning'] =>
      (Array.isArray(items) ? items : []).slice(0, 3).map((item, idx) => ({
        id: `${prefix}-${Date.now()}-${idx}`,
        timeWindow: item.timeWindow || 'Today',
        title: item.title,
        detail: item.detail,
        impact: item.impact,
        evidenceType:
          item.evidenceType === 'general_guidance' ? 'general_guidance' : 'evidence_based',
      }));

    const plan: DailyRoutinePlan = {
      generatedAt: new Date().toISOString(),
      source: 'ai',
      summary: parsed.summary,
      morning: normalizeSteps(parsed.morning, 'm'),
      afternoon: normalizeSteps(parsed.afternoon, 'a'),
      evening: normalizeSteps(parsed.evening, 'e'),
    };

    return NextResponse.json(plan);
  } catch (err) {
    console.error('[BreatheBetter /api/plan error]', err instanceof Error ? err.message : err);
    const formatted = formatGeminiError(err);
    return NextResponse.json({ error: formatted.message }, { status: formatted.status });
  }
}
