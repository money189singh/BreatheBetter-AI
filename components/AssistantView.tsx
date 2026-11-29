'use client';

import React, { useState, useRef, useEffect } from 'react';
import Markdown from 'react-markdown';
import {
  AlertCircle,
  MessageSquareText,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { AirQualityData, ChatMessage, UserProfile } from '@/lib/types';
import { classifyAqi, EXAMPLE_ASSISTANT_QUESTIONS } from '@/lib/aqi-engine';
import VoiceCoachControl from './VoiceCoachControl';

interface AssistantViewProps {
  profile: UserProfile;
  airQuality: AirQualityData;
  messages: ChatMessage[];
  isLoading: boolean;
  onSendQuestion: (question: string) => void;
  onAppendVoiceTurn?: (transcript: string, answer: string) => void;
  onClearChat: () => void;
}

export default function AssistantView({
  profile,
  airQuality,
  messages,
  isLoading,
  onSendQuestion,
  onAppendVoiceTurn,
  onClearChat,
}: AssistantViewProps) {
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const aqiMeta = classifyAqi(airQuality.aqi);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isLoading]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;
    onSendQuestion(trimmed);
    setInput('');
  };

  return (
    <div className="lg-workspace space-y-5">
      {/* Header panel */}
      <div className="lg-panel p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-tight text-2xl sm:text-3xl font-medium text-white">
            AI Personal Air Quality Assistant
          </h1>
          <p className="text-xs sm:text-sm text-white/80">
            Grounded in {airQuality.city} (
            {airQuality.aqi !== null
              ? `AQI ${airQuality.aqi} · ${aqiMeta.shortLabel}`
              : 'AQI unavailable'}
            ) · {profile.householdType || 'Household'} ·{' '}
            {(profile.travelMethod || 'Flexible travel').replace('_', ' ')}
          </p>
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={onClearChat}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium text-white bg-white/15 hover:bg-white/25 border border-white/20 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>New conversation</span>
          </button>
        )}
      </div>

      {/* Natural-language Search Panel */}
      <form onSubmit={handleSubmit} className="lg-panel p-5 space-y-4">
        <label htmlFor="assistant-question-input" className="block text-sm font-semibold text-white">
          Ask in plain language
        </label>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            id="assistant-question-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isLoading}
            placeholder="e.g., Is it safe for my child to play outside today?"
            className="flex-1 px-4 py-3 rounded-full border border-white/25 bg-white/10 text-sm text-white placeholder:text-white/60 focus:outline-none focus:border-white"
          />
          <button
            type="submit"
            disabled={isLoading || input.trim().length < 2}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full text-sm font-semibold text-[#04121b] bg-white hover:bg-white/90 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            <span>{isLoading ? 'Thinking...' : 'Ask'}</span>
          </button>
        </div>

        <div>
          <p className="text-xs text-white/70 mb-2">Common everyday questions</p>
          <div className="flex flex-wrap gap-2">
            {EXAMPLE_ASSISTANT_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={isLoading}
                onClick={() => onSendQuestion(q)}
                className="text-left px-3.5 py-1.5 rounded-full text-xs font-medium text-white/90 bg-white/12 hover:bg-white/22 border border-white/15 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        <VoiceCoachControl
          city={airQuality.city}
          currentAqi={airQuality.aqi}
          pm25={airQuality.pm25}
          onTranscriptAndAnswer={onAppendVoiceTurn}
        />
      </form>

      {/* Conversation */}
      <div className="space-y-4 pb-6">
        {messages.length === 0 && !isLoading ? (
          <div className="lg-panel p-8 text-center space-y-3">
            <div className="w-11 h-11 rounded-full bg-white/15 border border-white/20 flex items-center justify-center mx-auto">
              <MessageSquareText className="w-5 h-5 text-white" aria-hidden="true" />
            </div>
            <h2 className="text-base font-semibold text-white">
              Ask about outdoor safety, commuting, or indoor air
            </h2>
            <p className="text-sm text-white/75 max-w-lg mx-auto leading-relaxed">
              Every answer adapts to your household profile and current air conditions in{' '}
              {airQuality.city}, pairing practical next steps with clear explanations of their
              direct impact.
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <article
              key={msg.id}
              className={`rounded-[22px] border p-5 sm:p-6 backdrop-blur-xl ${
                msg.role === 'user'
                  ? 'bg-white/22 border-white/30 ml-auto max-w-3xl text-white'
                  : msg.isError
                    ? 'bg-rose-950/55 border-rose-300/35 text-white'
                    : 'lg-panel'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2.5 text-xs text-white/70">
                <span className="font-semibold text-white inline-flex items-center gap-1.5">
                  {msg.role === 'assistant' && !msg.isError && (
                    <Sparkles className="w-3.5 h-3.5 text-sky-200" aria-hidden="true" />
                  )}
                  {msg.isError && (
                    <AlertCircle className="w-3.5 h-3.5 text-rose-200" aria-hidden="true" />
                  )}
                  <span>{msg.role === 'user' ? 'You' : 'BreatheBetter AI'}</span>
                </span>
                <span className="tabular-nums">{msg.createdAt}</span>
              </div>

              <div className="prose prose-sm prose-invert max-w-none text-white/95 leading-relaxed">
                <Markdown
                  urlTransform={(url) => {
                    const trimmed = url.trim();
                    if (/^(https?:|mailto:)/i.test(trimmed)) return trimmed;
                    return '';
                  }}
                  components={{
                    a: ({ href, children }) =>
                      href ? (
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sky-200 underline hover:text-white"
                        >
                          {children}
                        </a>
                      ) : (
                        <span>{children}</span>
                      ),
                  }}
                >
                  {msg.content}
                </Markdown>
              </div>

              {msg.isError && !isLoading && (
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={() => {
                      const prevUser = [...messages].reverse().find((m) => m.role === 'user');
                      if (prevUser) onSendQuestion(prevUser.content);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white/15 hover:bg-white/25 border border-white/25 text-white cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Retry question</span>
                  </button>
                </div>
              )}

              {msg.actions && msg.actions.length > 0 && (
                <div className="mt-5 pt-4 border-t border-white/15 space-y-3">
                  <p className="text-xs font-semibold text-white/90">
                    Recommended actions and direct impact
                  </p>
                  <div className="divide-y divide-white/15">
                    {msg.actions.map((item, idx) => (
                      <div key={idx} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                        <p className="text-sm font-semibold text-white">{item.action}</p>
                        <p className="text-xs text-sky-200 leading-relaxed">
                          <strong>Direct impact:</strong> {item.impact}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {msg.evidenceNote && (
                <div className="mt-4 pt-3 border-t border-white/15 flex items-start gap-2 text-xs text-white/75">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{msg.evidenceNote}</span>
                </div>
              )}
            </article>
          ))
        )}

        {isLoading && (
          <div
            aria-busy="true"
            aria-label="Generating personalized air quality guidance"
            className="lg-panel p-6 space-y-3 animate-pulse"
          >
            <div className="h-3.5 w-32 rounded bg-white/20" />
            <div className="h-4 w-full rounded bg-white/20" />
            <div className="h-4 w-5/6 rounded bg-white/20" />
          </div>
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
