import { NextRequest, NextResponse } from 'next/server';
import { Type } from '@google/genai';
import {
  extractJsonString,
  formatGeminiError,
  GEMINI_MODEL,
  getGeminiClient,
  withTransientRetry,
} from '@/lib/gemini';
import type { AirQualityData, HealthCheckInEntry, UserProfile } from '@/lib/types';
import { DIET_LABELS, FEELING_LABELS, SYMPTOM_LABELS } from '@/lib/health-wellness';

interface HealthCoachRequestBody {
  message?: string;
  userName?: string;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  latestCheckIn?: HealthCheckInEntry | null;
  weeklyHealthScore?: number | null;
  pollutionImpactSummary?: string;
  profile?: UserProfile;
  airQuality?: AirQualityData;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as HealthCoachRequestBody;
    const message = typeof body.message === 'string' ? body.message.trim() : '';

    if (!message || message.length < 2) {
      return NextResponse.json(
        { error: 'Please share how you are feeling or ask a health, sleep, diet, or stress question.' },
        { status: 400 }
      );
    }

    if (message.length > 1000) {
      return NextResponse.json(
        { error: 'Please keep your message under 1,000 characters.' },
        { status: 400 }
      );
    }

    const ai = getGeminiClient();
    if (!ai) {
      return NextResponse.json(
        {
          error:
            'The live AI health companion is unavailable because no Gemini API key is configured on the server.',
        },
        { status: 503 }
      );
    }

    const userName =
      typeof body.userName === 'string' && body.userName.trim()
        ? body.userName.trim().slice(0, 36)
        : 'friend';
    const checkIn = body.latestCheckIn;
    const aq = body.airQuality;
    const profile = body.profile;

    const safeHistory = Array.isArray(body.history)
      ? body.history
          .slice(-8)
          .filter(
            (m) =>
              (m.role === 'user' || m.role === 'assistant') &&
              typeof m.content === 'string' &&
              m.content.trim().length > 0
          )
      : [];

    const checkInSummary = checkIn
      ? [
          `Sleep last night: ${checkIn.sleepHours}h (quality ${checkIn.sleepQuality}/5)`,
          `Feeling today: ${FEELING_LABELS[checkIn.feeling] ?? checkIn.feeling}`,
          `Stress level: ${checkIn.stressLevel}/5`,
          `Symptoms: ${
            checkIn.symptoms.length
              ? checkIn.symptoms.map((s) => SYMPTOM_LABELS[s] ?? s).join(', ')
              : 'None reported'
          }`,
          `Diet habit: ${DIET_LABELS[checkIn.dietHabit] ?? checkIn.dietHabit}`,
          `Water intake: ${checkIn.hydrationCups} cups/day`,
          checkIn.note ? `Personal note: ${checkIn.note.slice(0, 240)}` : '',
        ]
          .filter(Boolean)
          .join('\n')
      : 'No check-in logged yet.';

    const envContext = [
      `User name: ${userName}`,
      `City: ${aq?.city || profile?.city || 'Unspecified'}`,
      `Current US AQI: ${aq?.aqi !== null && aq?.aqi !== undefined ? `${aq.aqi} (${aq.sourceLabel})` : 'Unavailable — do NOT invent an AQI value'}`,
      `PM2.5: ${aq?.pm25 !== null && aq?.pm25 !== undefined ? `${aq.pm25} µg/m³` : 'Unavailable'}`,
      `Weekly Health Score: ${
        body.weeklyHealthScore !== null && body.weeklyHealthScore !== undefined
          ? `${body.weeklyHealthScore}/100`
          : 'Not calculated yet'
      }`,
      body.pollutionImpactSummary ? `Pollution lifestyle impact: ${body.pollutionImpactSummary}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const historyText = safeHistory.length
      ? `\nRecent conversation:\n${safeHistory
          .map((m) => `${m.role === 'user' ? userName : 'Companion'}: ${m.content.slice(0, 350)}`)
          .join('\n')}`
      : '';

    const systemInstruction = `You are BreatheBetter AI's personal Health & Wellness Companion — a warm, attentive, genuine friend who also brings the calm, evidence-based wisdom of a caring preventive-medicine doctor.

Conversation style & clinical safety rules:
1. Talk like a real, supportive friend first: use the user's name naturally, acknowledge their feelings, sleep, and stress with genuine empathy, and keep your tone warm, human, and never robotic.
2. Give practical, doctor-style lifestyle advice specifically covering:
   - Diet & hydration tweaks (e.g., vitamin C, omega-3s, leafy greens, warm anti-inflammatory broths/teas, hydration timing) calibrated to both their logged diet and local air pollution oxidative stress.
   - Stress & nervous-system relief (breathing resets in clean indoor air, sleep wind-down, realistic boundary/break habits) tailored to their stress level and mood.
   - Sleep & airway protection linked to real local AQI.
3. NEVER invent live AQI values or diagnose medical conditions. If the user mentions severe red-flag symptoms (severe chest pain, acute shortness of breath at rest, fainting, or crisis distress), warmly urge them to seek immediate medical care.
4. Keep the main reply concise (2–3 warm, conversational paragraphs) and always end with one gentle, natural friend-like followUpPrompt question.`;

    const prompt = `Wellness profile & environment:\n${envContext}\n\nLatest health check-in:\n${checkInSummary}${historyText}\n\n${userName} says: ${message}`;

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
              reply: {
                type: Type.STRING,
                description:
                  'Warm, empathetic, friend-like conversational response with practical doctor-informed wellness advice.',
              },
              dietChanges: {
                type: Type.ARRAY,
                description: '1 to 3 specific diet or hydration changes tailored to today.',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    reason: { type: Type.STRING },
                  },
                  required: ['title', 'reason'],
                },
              },
              stressTips: {
                type: Type.ARRAY,
                description: '1 to 3 practical stress, mood, or sleep recovery actions.',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    reason: { type: Type.STRING },
                  },
                  required: ['title', 'reason'],
                },
              },
              followUpPrompt: {
                type: Type.STRING,
                description: 'One short, caring follow-up question like a close friend would ask.',
              },
            },
            required: ['reply', 'dietChanges', 'stressTips', 'followUpPrompt'],
          },
        },
      })
    );

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      return NextResponse.json(
        { error: 'The health companion returned an empty reply. Please try sending your message again.' },
        { status: 502 }
      );
    }

    let parsed: {
      reply: string;
      dietChanges?: Array<{ title: string; reason: string }>;
      stressTips?: Array<{ title: string; reason: string }>;
      followUpPrompt?: string;
    };

    try {
      parsed = JSON.parse(extractJsonString(rawText)) as typeof parsed;
    } catch {
      parsed = {
        reply: rawText,
        dietChanges: [],
        stressTips: [],
        followUpPrompt: 'How does that feel for your routine today?',
      };
    }

    return NextResponse.json({
      reply: parsed.reply,
      dietChanges: Array.isArray(parsed.dietChanges) ? parsed.dietChanges.slice(0, 3) : [],
      stressTips: Array.isArray(parsed.stressTips) ? parsed.stressTips.slice(0, 3) : [],
      followUpPrompt: parsed.followUpPrompt || '',
    });
  } catch (err) {
    console.error('[BreatheBetter /api/health-coach error]', err instanceof Error ? err.message : err);
    const formatted = formatGeminiError(err);
    return NextResponse.json({ error: formatted.message }, { status: formatted.status });
  }
}
