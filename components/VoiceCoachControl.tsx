'use client';

import { useRef, useState } from 'react';
import { Loader2, Mic, Square, Volume2, VolumeX } from 'lucide-react';

interface VoiceCoachControlProps {
  city: string;
  currentAqi: number | null;
  pm25: number | null;
  onTranscriptAndAnswer?: (transcript: string, answer: string) => void;
}

export default function VoiceCoachControl({
  city,
  currentAqi,
  pm25,
  onTranscriptAndAnswer,
}: VoiceCoachControlProps) {
  const [recording, setRecording] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<{
    transcript: string;
    answer: string;
    audioSrc: string | null;
  } | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setPlaying(false);
  };

  const playAudio = (src: string) => {
    stopAudio();
    const audio = new Audio(src);
    audioRef.current = audio;
    setPlaying(true);
    audio.onended = () => setPlaying(false);
    audio.onerror = () => setPlaying(false);
    void audio.play().catch(() => setPlaying(false));
  };

  const handleToggleRecording = async () => {
    setError(null);
    if (recording && recorderRef.current) {
      recorderRef.current.stop();
      setRecording(false);
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setError('Microphone recording is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size < 400) {
          setError('Recording was too short. Tap Ask by Voice and speak for 2–10 seconds.');
          return;
        }
        setProcessing(true);
        const reader = new FileReader();
        reader.onloadend = async () => {
          try {
            const base64 = typeof reader.result === 'string' ? reader.result : '';
            const res = await fetch('/api/voice-coach', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                audioBase64: base64,
                mimeType: blob.type || 'audio/webm',
                city,
                currentAqi,
                pm25,
                speakResponse: true,
              }),
            });
            const data = (await res.json()) as {
              transcript?: string;
              answer?: string;
              audioBase64?: string | null;
              audioMimeType?: string | null;
              error?: string;
            };
            if (!res.ok) {
              setError(data.error || 'Voice Coach could not process that audio.');
              return;
            }
            const transcript = data.transcript || '';
            const answer = data.answer || '';
            const audioSrc =
              data.audioBase64 && data.audioMimeType
                ? `data:${data.audioMimeType};base64,${data.audioBase64}`
                : null;
            setLastResult({ transcript, answer, audioSrc });
            onTranscriptAndAnswer?.(transcript, answer);
            if (audioSrc) {
              playAudio(audioSrc);
            }
          } catch {
            setError('Network error while contacting Voice Coach.');
          } finally {
            setProcessing(false);
          }
        };
        reader.readAsDataURL(blob);
      };

      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setError('Microphone access was denied. Enable mic permission to ask by voice.');
    }
  };

  return (
    <div className="rounded-2xl border border-white/15 bg-white/8 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleToggleRecording}
            disabled={processing}
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
              recording
                ? 'border-rose-300/60 bg-rose-500/35 text-white'
                : 'border-sky-300/40 bg-sky-500/20 text-white hover:bg-sky-500/30'
            } disabled:opacity-60`}
          >
            {processing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : recording ? (
              <Square className="h-3.5 w-3.5 fill-current" />
            ) : (
              <Mic className="h-3.5 w-3.5" />
            )}
            <span>
              {processing
                ? 'Transcribing & Answering...'
                : recording
                  ? 'Stop & Send Voice Question'
                  : 'Ask by Voice'}
            </span>
          </button>

          {lastResult?.audioSrc && (
            <button
              type="button"
              onClick={() => (playing ? stopAudio() : playAudio(lastResult.audioSrc!))}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-medium text-white hover:bg-white/20"
            >
              {playing ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              <span>{playing ? 'Stop Audio' : 'Replay Answer'}</span>
            </button>
          )}
        </div>

        <span className="text-[11px] text-white/65">
          Hands-free Q&amp;A (Gemini speech transcription + audio reply)
        </span>
      </div>

      {lastResult && (
        <div className="mt-2.5 space-y-1 border-t border-white/10 pt-2.5 text-xs">
          <p className="text-white/70">
            <strong>Heard:</strong> &ldquo;{lastResult.transcript}&rdquo;
          </p>
          <p className="leading-relaxed text-white/95">{lastResult.answer}</p>
        </div>
      )}

      {error && <p className="mt-2 text-xs text-amber-200">{error}</p>}
    </div>
  );
}
