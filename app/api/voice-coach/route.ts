import { NextRequest, NextResponse } from 'next/server';
import {
  formatGeminiError,
  GEMINI_MODEL,
  getGeminiClient,
  withTransientRetry,
} from '@/lib/gemini';
import { safeParseJsonBody, sanitizeAudioMimeType } from '@/lib/api-validation';

const TRANSCRIBE_MODEL = 'gemini-3.5-transcribe';
const TTS_MODEL = 'gemini-3.8-flash-lite-tts';
const MAX_AUDIO_BASE64_CHARS = 7_500_000;

interface VoiceCoachBody {
  audioBase64?: string;
  mimeType?: string;
  city?: string;
  currentAqi?: number | null;
  pm25?: number | null;
  speakResponse?: boolean;
}

export async function POST(request: NextRequest) {
  try {
    const parsedBody = await safeParseJsonBody<VoiceCoachBody>(request);
    if (!parsedBody.ok) {
      return NextResponse.json({ error: parsedBody.error }, { status: 400 });
    }
    const body = parsedBody.data;
    const rawAudio = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
    const mimeType = sanitizeAudioMimeType(body.mimeType);

    const cleanedAudio = rawAudio.replace(/^data:audio\/[a-z0-9+.-]+(?:;[^,]+)?;base64,/i, '');
    if (!cleanedAudio || cleanedAudio.length < 100 || cleanedAudio.length > MAX_AUDIO_BASE64_CHARS) {
      return NextResponse.json(
        { error: 'Audio recording was empty or too long. Please record a brief 2–20 second question.' },
        { status: 400 }
      );
    }

    const ai = getGeminiClient();
    if (!ai) {
      return NextResponse.json(
        { error: 'Voice Coach requires a configured GEMINI_API_KEY in server environment secrets.' },
        { status: 503 }
      );
    }

    // Step 1: Transcribe spoken question with gemini-3.5-transcribe
    const transcribeRes = await withTransientRetry(() =>
      ai.models.generateContent({
        model: TRANSCRIBE_MODEL,
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: 'Transcribe the user question verbatim in plain text. If silent or unintelligible, return "Unclear audio".',
              },
              {
                inlineData: {
                  mimeType,
                  data: cleanedAudio,
                },
              },
            ],
          },
        ],
      })
    );

    const transcript = (transcribeRes.text || '').trim() || 'Unclear audio';
    if (transcript.toLowerCase() === 'unclear audio') {
      return NextResponse.json(
        {
          transcript,
          answer:
            'I could not catch that clearly. Please tap the mic and ask a short question about today’s air quality, commute safety, or indoor ventilation.',
          audioBase64: null,
          audioMimeType: null,
        },
        { status: 200 }
      );
    }

    // Step 2: Generate concise spoken-friendly air quality answer with gemini-4-hydrogen
    const city = typeof body.city === 'string' ? body.city.trim().slice(0, 80) : 'your area';
    const aqiPart =
      typeof body.currentAqi === 'number' && Number.isFinite(body.currentAqi)
        ? `Current AQI in ${city} is ${Math.round(body.currentAqi)}${
            typeof body.pm25 === 'number' && Number.isFinite(body.pm25)
              ? ` (PM2.5 ${body.pm25} µg/m³)`
              : ''
          }.`
        : `Live AQI in ${city} is unavailable.`;

    const answerRes = await withTransientRetry(() =>
      ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: [
          'You are BreatheBetter AI Voice Coach. Answer in 2 to 4 clear, calm, actionable spoken sentences (no markdown bullets or asterisks).',
          aqiPart,
          `User asked: "${transcript}"`,
        ].join('\n'),
      })
    );

    const answer =
      (answerRes.text || '').replace(/[*#`_]/g, '').trim() ||
      'Keep indoor air filtered during peak traffic hours and plan outdoor walks when AQI drops.';

    // Step 3: Optionally synthesize unary WAV speech with gemini-3.8-flash-lite-tts
    let audioBase64: string | null = null;
    let audioMimeType: string | null = null;

    if (body.speakResponse !== false) {
      try {
        const ttsRes = await ai.models.generateContent({
          model: TTS_MODEL,
          contents: [{ parts: [{ text: answer.slice(0, 600) }] }],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: 'Kore' },
              },
            },
          },
        });
        const inlineAudio = ttsRes.candidates?.[0]?.content?.parts?.[0]?.inlineData;
        if (inlineAudio?.data) {
          audioBase64 = inlineAudio.data;
          audioMimeType = inlineAudio.mimeType || 'audio/wav';
        }
      } catch {
        // Non-blocking: text transcript and answer still return cleanly if TTS fails
      }
    }

    return NextResponse.json({
      transcript,
      answer,
      audioBase64,
      audioMimeType,
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    return NextResponse.json({ error: formatted.message }, { status: formatted.status });
  }
}
