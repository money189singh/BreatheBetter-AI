import { NextRequest, NextResponse } from 'next/server';
import { Type } from '@google/genai';
import {
  extractJsonString,
  formatGeminiError,
  GEMINI_MODEL,
  getGeminiClient,
  withTransientRetry,
} from '@/lib/gemini';
import type { AirQualityData, UserProfile } from '@/lib/types';

interface AssistantRequestBody {
  question?: string;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  profile?: UserProfile;
  airQuality?: AirQualityData;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as AssistantRequestBody;
    const question = typeof body.question === 'string' ? body.question.trim() : '';

    if (!question || question.length < 2) {
      return NextResponse.json(
        { error: 'Please enter a question about air quality, health, or daily routines.' },
        { status: 400 }
      );
    }

    if (question.length > 1000) {
      return NextResponse.json(
        { error: 'Please keep your question under 1,000 characters.' },
        { status: 400 }
      );
    }

    const ai = getGeminiClient();
    if (!ai) {
      return NextResponse.json(
        {
          error:
            'The AI assistant is unavailable because no Gemini API key is configured on the server.',
        },
        { status: 503 }
      );
    }

    const profile = body.profile;
    const aq = body.airQuality;
    const safeHistory = Array.isArray(body.history)
      ? body.history
          .slice(-6)
          .filter(
            (m) =>
              (m.role === 'user' || m.role === 'assistant') &&
              typeof m.content === 'string' &&
              m.content.trim().length > 0
          )
      : [];

    const contextLines = [
      `City: ${aq?.city || profile?.city || 'Unspecified'}`,
      `Data source: ${aq?.source || 'unavailable'} (${aq?.sourceLabel || 'No live feed'})`,
      `Current US AQI: ${aq?.aqi !== null && aq?.aqi !== undefined ? aq.aqi : 'Unavailable (do NOT invent a live AQI number)'}`,
      `PM2.5: ${aq?.pm25 !== null && aq?.pm25 !== undefined ? `${aq.pm25} µg/m³` : 'Unavailable'}`,
      `PM10: ${aq?.pm10 !== null && aq?.pm10 !== undefined ? `${aq.pm10} µg/m³` : 'Unavailable'}`,
      `Weather: ${
        aq?.weather?.temperatureC !== null && aq?.weather?.temperatureC !== undefined
          ? `${aq.weather.temperatureC}°C, ${aq.weather.conditionLabel || 'conditions noted'}, wind ${aq.weather.windKmh ?? '?'} km/h`
          : 'Unavailable'
      }`,
      `Household type: ${profile?.householdType || 'Not specified'}`,
      `Household members: ${profile?.householdMembers?.length ? profile.householdMembers.join(', ') : 'Not specified'}`,
      `Daily routine: ${profile?.dailyRoutine || 'Not specified'}`,
      `Main travel method: ${profile?.travelMethod || 'Not specified'}`,
      `Outdoor activity frequency: ${profile?.outdoorActivity || 'Not specified'}`,
      `Main concerns: ${profile?.concerns?.length ? profile.concerns.join(', ') : 'General health'}`,
      `Indoor facilities available: ${profile?.facilities?.length ? profile.facilities.join(', ') : 'None specified'}`,
      `Monthly clean-air budget: ${profile?.monthlyBudget || 'Not specified'}`,
    ].join('\n');

    const historyText = safeHistory.length
      ? `\nRecent conversation:\n${safeHistory
          .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content.slice(0, 400)}`)
          .join('\n')}`
      : '';

    const systemInstruction = `You are BreatheBetter AI, a calm, practical, science-grounded Urban Air Quality Assistant helping families and communities navigate high AQI, winter smog, and urban pollution.

Rules you MUST follow:
1. Write in clear, warm, everyday plain language. Avoid unnecessary scientific jargon.
2. Personalize your advice directly to the user's city, current AQI status, household type, routine, travel method, concerns, and indoor facilities.
3. NEVER invent or fabricate a live AQI value. If AQI is marked Unavailable or Demo Mode, explicitly state that and guide them accordingly.
4. For every key action you recommend, explain the direct, realistic impact (why it helps protect health or reduce pollution). Never fabricate precise environmental savings percentages unless clearly labeled as rough general ranges.
5. Clearly distinguish evidence-based protection (HEPA filtration, fitted N95 masks, closing windows in severe smog, kitchen exhaust ventilation, avoiding indoor smoke/incense) from general practical tips.
6. NEVER recommend indoor houseplants as a substitute for proper air filtration or HEPA purifiers.
7. Keep the main answer concise (2-4 short paragraphs or crisp bullet points) and provide 2-4 concrete Action + Impact pairs in the JSON fields.`;

    const prompt = `User context:\n${contextLines}${historyText}\n\nUser question: ${question}`;

    const response = await withTransientRetry(() =>
      ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              answer: {
                type: Type.STRING,
                description:
                  'Clear, empathetic, practical Markdown answer tailored to the user context in simple language.',
              },
              actions: {
                type: Type.ARRAY,
                description: '2 to 4 concrete recommended actions paired with their direct impact.',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    action: {
                      type: Type.STRING,
                      description: 'Practical action the user can take today.',
                    },
                    impact: {
                      type: Type.STRING,
                      description:
                        'Plain-language explanation of the direct health or pollution-reduction impact.',
                    },
                  },
                  required: ['action', 'impact'],
                },
              },
              evidenceNote: {
                type: Type.STRING,
                description:
                  'One brief sentence distinguishing evidence-based advice from general assumptions or noting if AQI was unavailable/demo.',
              },
            },
            required: ['answer', 'actions', 'evidenceNote'],
          },
        },
      })
    );

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      return NextResponse.json(
        { error: 'The AI assistant returned an empty response. Please try asking again.' },
        { status: 502 }
      );
    }

    let parsed: {
      answer: string;
      actions?: Array<{ action: string; impact: string }>;
      evidenceNote?: string;
    };

    try {
      parsed = JSON.parse(extractJsonString(rawText)) as typeof parsed;
    } catch {
      parsed = {
        answer: rawText,
        actions: [],
        evidenceNote: 'Guidance generated from your current city and household profile.',
      };
    }

    return NextResponse.json({
      answer: parsed.answer,
      actions: Array.isArray(parsed.actions) ? parsed.actions.slice(0, 4) : [],
      evidenceNote: parsed.evidenceNote || '',
    });
  } catch (err) {
    console.error('[BreatheBetter /api/assistant error]', err instanceof Error ? err.message : err);
    const formatted = formatGeminiError(err);
    return NextResponse.json({ error: formatted.message }, { status: formatted.status });
  }
}
