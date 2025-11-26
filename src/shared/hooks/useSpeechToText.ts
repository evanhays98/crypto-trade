import { useCallback, useEffect, useRef, useState } from 'react';

interface UseSpeechToTextOptions {
  lang?: string; // e.g. 'fr-FR'
  continuous?: boolean;
  interimResults?: boolean;
  autoStopOnSilenceMs?: number; // optional manual silence timer
  onFinalChunk?: (text: string) => void; // each final result chunk
  onInterimUpdate?: (text: string) => void; // interim aggregated text
}

interface UseSpeechToTextReturn {
  supported: boolean;
  listening: boolean;
  transcript: string; // accumulated final transcript for current session
  interim: string; // latest interim text
  error: string | null;
  start: () => void;
  stop: () => void;
  reset: () => void;
}

// Basic browser speech recognition hook (Web Speech API)
export function useSpeechToText(options: UseSpeechToTextOptions = {}): UseSpeechToTextReturn {
  const {
    lang = 'fr-FR',
    continuous = false,
    interimResults = true,
    autoStopOnSilenceMs,
    onFinalChunk,
    onInterimUpdate,
  } = options;

  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const [supported] = useState<boolean>(() => {
    return typeof window !== 'undefined' && !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
  });
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interim, setInterim] = useState('');
  const [error, setError] = useState<string | null>(null);
  const silenceTimerRef = useRef<number | null>(null);

  const clearSilenceTimer = () => {
    if (silenceTimerRef.current) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  };

  const scheduleSilenceStop = () => {
    clearSilenceTimer();
    if (!autoStopOnSilenceMs) return;
    silenceTimerRef.current = window.setTimeout(() => {
      stop();
    }, autoStopOnSilenceMs);
  };

  // Initialize recognition instance lazily on first start
  const initRecognition = useCallback(() => {
    if (!supported) return;
    if (recognitionRef.current) return;
    const SpeechRecognitionImpl: any = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const rec: SpeechRecognition = new SpeechRecognitionImpl();
    rec.lang = lang;
    rec.continuous = continuous;
    rec.interimResults = interimResults;

    rec.onstart = () => {
      setListening(true);
      setError(null);
      scheduleSilenceStop();
    };

    rec.onerror = (e: any) => {
      setError(e.error || 'speech_error');
      setListening(false);
    };

    rec.onend = () => {
      setListening(false);
      clearSilenceTimer();
      // Some browsers auto-end quickly when not continuous; that's OK.
    };

    rec.onresult = (event: SpeechRecognitionEvent) => {
      let interimAgg = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const text = result[0].transcript;
        if (result.isFinal) {
          setTranscript(prev => {
            const next = prev ? prev + ' ' + text.trim() : text.trim();
            return next;
          });
          onFinalChunk?.(text.trim());
          scheduleSilenceStop(); // reset silence timer on speech
        } else {
          interimAgg += text;
        }
      }
      if (interimAgg) {
        setInterim(interimAgg);
        onInterimUpdate?.(interimAgg);
        scheduleSilenceStop();
      } else {
        setInterim('');
      }
    };

    recognitionRef.current = rec;
  }, [supported, lang, continuous, interimResults, onFinalChunk, onInterimUpdate, autoStopOnSilenceMs]);

  const start = useCallback(() => {
    if (!supported) return;
    initRecognition();
    if (!recognitionRef.current) return;
    if (listening) return; // already
    try {
      recognitionRef.current.start();
    } catch (e) {
      // Some browsers throw if started twice
    }
  }, [supported, initRecognition, listening]);

  const stop = useCallback(() => {
    if (!recognitionRef.current) return;
    try {
      recognitionRef.current.stop();
    } catch {
    }
  }, []);

  const reset = useCallback(() => {
    setTranscript('');
    setInterim('');
    setError(null);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
        }
      }
      clearSilenceTimer();
    };
  }, []);

  return { supported, listening, transcript, interim, error, start, stop, reset };
}

// Minimal TypeScript declarations for browsers missing them
// (If TypeScript already has these types, this is harmless.)
declare global {
  interface SpeechRecognition extends EventTarget {
    lang: string;
    continuous: boolean;
    interimResults: boolean;
    start: () => void;
    stop: () => void;
    abort: () => void;
    onaudiostart: ((this: SpeechRecognition, ev: Event) => any) | null;
    onaudioend: ((this: SpeechRecognition, ev: Event) => any) | null;
    onend: ((this: SpeechRecognition, ev: Event) => any) | null;
    onerror: ((this: SpeechRecognition, ev: any) => any) | null;
    onnomatch: ((this: SpeechRecognition, ev: any) => any) | null;
    onresult: ((this: SpeechRecognition, ev: SpeechRecognitionEvent) => any) | null;
    onsoundstart: ((this: SpeechRecognition, ev: Event) => any) | null;
    onsoundend: ((this: SpeechRecognition, ev: Event) => any) | null;
    onspeechend: ((this: SpeechRecognition, ev: Event) => any) | null;
    onstart: ((this: SpeechRecognition, ev: Event) => any) | null;
  }

  interface SpeechRecognitionResult {
    readonly isFinal: boolean;
    readonly length: number;

    [index: number]: SpeechRecognitionAlternative;
  }

  interface SpeechRecognitionAlternative {
    readonly transcript: string;
    readonly confidence: number;
  }

  interface SpeechRecognitionEvent extends Event {
    readonly resultIndex: number;
    readonly results: SpeechRecognitionResultList;
  }

  interface SpeechRecognitionResultList {
    readonly length: number; // changed to readonly to match existing lib definition

    item(index: number): SpeechRecognitionResult;

    [index: number]: SpeechRecognitionResult;
  }

  interface Window {
    webkitSpeechRecognition: any;
  }
}
