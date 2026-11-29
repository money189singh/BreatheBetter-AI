import { NextRequest, NextResponse } from 'next/server';
import { safeParseJsonBody, sanitizeHttpsUrl } from '@/lib/api-validation';

interface CalendarCreateBody {
  summary?: string;
  description?: string;
  location?: string;
  startIso?: string;
  endIso?: string;
  timeZone?: string;
}

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization') || '';
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    const accessToken = match?.[1]?.trim();

    if (!accessToken || accessToken.length < 20) {
      return NextResponse.json(
        {
          error:
            'Missing Google Calendar authorization token. Please sign in with Google to grant Calendar permission.',
        },
        { status: 401 }
      );
    }

    const parsedBody = await safeParseJsonBody<CalendarCreateBody>(request);
    if (!parsedBody.ok) {
      return NextResponse.json({ error: parsedBody.error }, { status: 400 });
    }
    const body = parsedBody.data;
    const summary = typeof body.summary === 'string' ? body.summary.trim().slice(0, 140) : '';
    const description =
      typeof body.description === 'string' ? body.description.trim().slice(0, 600) : '';
    const location = typeof body.location === 'string' ? body.location.trim().slice(0, 120) : '';
    const startIso = typeof body.startIso === 'string' ? body.startIso.trim() : '';
    const endIso = typeof body.endIso === 'string' ? body.endIso.trim() : '';
    const timeZone =
      typeof body.timeZone === 'string' && body.timeZone.trim().length > 0
        ? body.timeZone.trim().slice(0, 64)
        : 'UTC';

    const startMs = Date.parse(startIso);
    const endMs = Date.parse(endIso);
    if (!summary || Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
      return NextResponse.json(
        { error: 'Please provide a valid event title and start/end time window.' },
        { status: 400 }
      );
    }

    const googleRes = await fetch(
      'https://www.googleapis.com/calendar/v3/calendars/primary/events',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          summary,
          description,
          location,
          start: {
            dateTime: new Date(startMs).toISOString(),
            timeZone,
          },
          end: {
            dateTime: new Date(endMs).toISOString(),
            timeZone,
          },
          reminders: {
            useDefault: true,
          },
        }),
        signal: AbortSignal.timeout(9000),
      }
    );

    if (!googleRes.ok) {
      const status = googleRes.status === 401 || googleRes.status === 403 ? googleRes.status : 502;
      return NextResponse.json(
        {
          error:
            status === 401 || status === 403
              ? 'Google Calendar permission expired or was not granted. Please reconnect your Google account.'
              : 'Could not save the event to Google Calendar right now.',
        },
        { status }
      );
    }

    const created = (await googleRes.json()) as {
      id?: string;
      htmlLink?: string;
      summary?: string;
    };

    return NextResponse.json({
      id: typeof created.id === 'string' ? created.id : '',
      htmlLink: sanitizeHttpsUrl(created.htmlLink),
      summary: typeof created.summary === 'string' && created.summary.trim() ? created.summary : summary,
    });
  } catch {
    return NextResponse.json(
      { error: 'Unexpected error while scheduling your Google Calendar clean-air window.' },
      { status: 500 }
    );
  }
}
