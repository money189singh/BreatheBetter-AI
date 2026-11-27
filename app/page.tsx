import React, { Suspense } from 'react';
import BreatheBetterApp from '@/components/BreatheBetterApp';

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#04121b] flex items-center justify-center p-6">
          <div className="w-full max-w-md space-y-4 animate-pulse">
            <div className="h-6 w-40 rounded-full bg-white/15 mx-auto" />
            <div className="h-32 rounded-3xl bg-white/10 border border-white/15" />
          </div>
        </div>
      }
    >
      <BreatheBetterApp />
    </Suspense>
  );
}
