import { NextResponse } from 'next/server';

export async function GET() {
  const apiKey =
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() ||
    process.env.GOOGLE_MAPS_PLATFORM_KEY?.trim() ||
    process.env.GOOGLE_MAPS_PLATFORM_API_KEY?.trim() ||
    process.env.GOOGLE_MAPS_API_KEY?.trim() ||
    process.env.VITE_GOOGLE_MAPS_API_KEY?.trim() ||
    process.env.MAPS_API_KEY?.trim() ||
    '';

  return NextResponse.json(
    {
      apiKey,
      configured: apiKey.length > 10,
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    }
  );
}
