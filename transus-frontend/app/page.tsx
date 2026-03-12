"use client";

import { useCallback, useRef, useState } from "react";
import clsx from "clsx";

// Browser speech recognition (Chrome, Edge; Safari has limited support)
interface SpeechRecognitionLike extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  onresult: ((e: { results: { [i: number]: { isFinal: boolean; [j: number]: { transcript: string } } }; resultIndex: number }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: Event) => void) | null;
}
const getSpeechRecognition = (): (new () => SpeechRecognitionLike) | null => {
  if (typeof window === "undefined") return null;
  const w = window as Window & { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

type ConflictResult = {
  partner_a_feelings: string[];
  partner_b_feelings: string[];
  partner_a_intent: string;
  partner_b_intent: string;
  misunderstanding: string;
  reframes: string[];
  next_prompt: string;
  safety_flag:
    | "none"
    | "abuse"
    | "coercion"
    | "threat"
    | "self_harm"
    | "other_risk";
};

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8080";

export default function HomePage() {
  const [partnerA, setPartnerA] = useState("");
  const [partnerB, setPartnerB] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ConflictResult | null>(null);
  const [listeningFor, setListeningFor] = useState<"a" | "b" | null>(null);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const canAnalyze = partnerA.trim().length > 0 && partnerB.trim().length > 0;

  const stopListening = useCallback(() => {
    const rec = recognitionRef.current;
    if (rec) {
      try {
        rec.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setListeningFor(null);
  }, []);

  const startVoiceInput = useCallback(
    (partner: "a" | "b") => {
      const SpeechRecognitionClass = getSpeechRecognition();
      if (!SpeechRecognitionClass) {
        setSpeechError("Voice input is not supported in this browser. Try Chrome or Edge.");
        return;
      }
      setSpeechError(null);
      stopListening();
      const rec = new SpeechRecognitionClass();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = "en-US";
      rec.onresult = (e: { results: { [i: number]: { isFinal: boolean; [j: number]: { transcript: string } } }; resultIndex: number }) => {
        const last = e.results[e.resultIndex];
        const transcript = (last[0] as { transcript: string } | undefined)?.transcript ?? "";
        if (!transcript.trim()) return;
        if (last.isFinal) {
          if (partner === "a") {
            setPartnerA((prev) => (prev ? `${prev} ${transcript}` : transcript));
          } else {
            setPartnerB((prev) => (prev ? `${prev} ${transcript}` : transcript));
          }
        }
      };
      rec.onend = () => {
        recognitionRef.current = null;
        setListeningFor(null);
      };
      rec.onerror = (e: Event) => {
        const err = e as { error?: string };
        if (err.error === "not-allowed") {
          setSpeechError("Microphone access was denied.");
        } else {
          setSpeechError("Voice input failed. Try again.");
        }
        setListeningFor(null);
        recognitionRef.current = null;
      };
      recognitionRef.current = rec;
      setListeningFor(partner);
      rec.start();
    },
    [stopListening]
  );

  const toggleVoiceInput = useCallback(
    (partner: "a" | "b") => {
      if (listeningFor === partner) {
        stopListening();
      } else {
        startVoiceInput(partner);
      }
    },
    [listeningFor, startVoiceInput, stopListening]
  );

  const handleAnalyze = async () => {
    if (!canAnalyze || loading) return;

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch(`${API_BASE}/analyze-conflict`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          partner_a: partnerA.trim(),
          partner_b: partnerB.trim(),
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail ?? "Something went wrong. Please try again.");
      }

      const data: ConflictResult = await res.json();
      setResult(data);
    } catch (err: any) {
      setError(err.message ?? "Unexpected error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const safetyLabelMap: Record<ConflictResult["safety_flag"], string> = {
    none: "No specific safety risk detected, but this tool cannot guarantee safety.",
    abuse: "Possible abuse present. Consider reaching out to a trusted person or professional support service.",
    coercion:
      "Possible coercion or controlling behavior present. You may want to seek advice from a professional or trusted resource.",
    threat:
      "Possible threats or intimidation present. If you feel in danger, consider contacting local emergency services.",
    self_harm:
      "Possible self-harm or suicidality present. If you or someone is in immediate danger, contact local emergency services or a crisis hotline.",
    other_risk:
      "Possible safety concerns present. Consider reaching out to professional, legal, or crisis resources.",
  };

  const safetyTone =
    result && result.safety_flag !== "none"
      ? "text-red-700 bg-red-50 border-red-200"
      : "text-slate-700 bg-slate-50 border-slate-200";

  return (
    <main className="flex min-h-screen flex-col items-center px-4 py-10">
      <div className="w-full max-w-5xl space-y-8">
        <header className="space-y-3 text-center">
          <span className="inline-flex items-center rounded-full bg-accent.soft px-3 py-1 text-xs font-medium text-accent.dark">
            TransUs · Relationship reflection
          </span>
          <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">
            TransUs
          </h1>
          <p className="text-sm text-slate-600 md:text-base">
            Translate conflict into understanding. A neutral AI companion to help
            you reflect on emotions, intentions, and misunderstandings between you
            and your partner.
          </p>
          <p className="text-xs text-slate-500">
            TransUs is not therapy and does not provide diagnoses or emergency
            support.
          </p>
        </header>

        <section className="grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl bg-card p-5 shadow-sm ring-1 ring-slate-100">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-medium text-slate-800">Partner A</h2>
              <button
                type="button"
                onClick={() => toggleVoiceInput("a")}
                className={clsx(
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition",
                  listeningFor === "a"
                    ? "bg-red-100 text-red-700"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                )}
                title={listeningFor === "a" ? "Stop listening" : "Start voice input"}
              >
                <span aria-hidden>🎤</span>
                {listeningFor === "a" ? "Listening…" : "Voice input"}
              </button>
            </div>
            <p className="mb-3 text-xs text-slate-500">
              Paste or describe what you said, did, or felt during the conflict. You can also use voice input.
            </p>
            <textarea
              className="h-52 w-full resize-none rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-sm text-slate-800 outline-none ring-accent.soft focus:bg-white focus:ring-2"
              placeholder='For example: "I told them they never listen to me and walked out of the room."'
              value={partnerA}
              onChange={(e) => setPartnerA(e.target.value)}
            />
          </div>

          <div className="rounded-2xl bg-card p-5 shadow-sm ring-1 ring-slate-100">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-medium text-slate-800">Partner B</h2>
              <button
                type="button"
                onClick={() => toggleVoiceInput("b")}
                className={clsx(
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition",
                  listeningFor === "b"
                    ? "bg-red-100 text-red-700"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                )}
                title={listeningFor === "b" ? "Stop listening" : "Start voice input"}
              >
                <span aria-hidden>🎤</span>
                {listeningFor === "b" ? "Listening…" : "Voice input"}
              </button>
            </div>
            <p className="mb-3 text-xs text-slate-500">
              Paste or describe what you said, did, or felt during the conflict. You can also use voice input.
            </p>
            <textarea
              className="h-52 w-full resize-none rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-sm text-slate-800 outline-none ring-accent.soft focus:bg-white focus:ring-2"
              placeholder='For example: "I said I was just trying to help and asked why they were overreacting."'
              value={partnerB}
              onChange={(e) => setPartnerB(e.target.value)}
            />
          </div>
        </section>

        {speechError && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800">
            {speechError}
          </div>
        )}

        <div className="flex flex-col items-center gap-3 md:flex-row md:justify-between">
          <button
            onClick={handleAnalyze}
            disabled={!canAnalyze || loading}
            className={clsx(
              "inline-flex items-center justify-center rounded-full px-6 py-2 text-sm font-medium text-white shadow-sm transition",
              canAnalyze && !loading
                ? "bg-accent hover:bg-accent.dark"
                : "cursor-not-allowed bg-slate-300"
            )}
          >
            {loading ? "Analyzing..." : "Analyze with TransUs"}
          </button>
          <p className="text-xs text-slate-500">
            Your inputs stay in this session for reflection only. Do not share
            identifying or emergency information.
          </p>
        </div>

        {error && (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {result && (
          <section className="grid gap-5 md:grid-cols-3">
            <div className="rounded-2xl bg-card p-4 shadow-sm ring-1 ring-slate-100 md:col-span-1">
              <h3 className="mb-2 text-sm font-semibold text-slate-900">
                What Partner A may be feeling
              </h3>
              <ul className="space-y-1.5 text-sm text-slate-700">
                {result.partner_a_feelings.map((item, idx) => (
                  <li key={idx} className="flex gap-2">
                    <span className="mt-1 h-1.5 w-1.5 rounded-full bg-accent" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl bg-card p-4 shadow-sm ring-1 ring-slate-100 md:col-span-1">
              <h3 className="mb-2 text-sm font-semibold text-slate-900">
                What Partner B may be feeling
              </h3>
              <ul className="space-y-1.5 text-sm text-slate-700">
                {result.partner_b_feelings.map((item, idx) => (
                  <li key={idx} className="flex gap-2">
                    <span className="mt-1 h-1.5 w-1.5 rounded-full bg-accent" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl bg-card p-4 shadow-sm ring-1 ring-slate-100 md:col-span-1">
              <h3 className="mb-2 text-sm font-semibold text-slate-900">
                Main misunderstanding
              </h3>
              <p className="text-sm text-slate-700">{result.misunderstanding}</p>
            </div>

            <div className="rounded-2xl bg-card p-4 shadow-sm ring-1 ring-slate-100 md:col-span-1">
              <h3 className="mb-2 text-sm font-semibold text-slate-900">
                What Partner A may have meant
              </h3>
              <p className="text-sm text-slate-700">{result.partner_a_intent}</p>
            </div>

            <div className="rounded-2xl bg-card p-4 shadow-sm ring-1 ring-slate-100 md:col-span-1">
              <h3 className="mb-2 text-sm font-semibold text-slate-900">
                What Partner B may have meant
              </h3>
              <p className="text-sm text-slate-700">{result.partner_b_intent}</p>
            </div>

            <div className="rounded-2xl bg-card p-4 shadow-sm ring-1 ring-slate-100 md:col-span-1">
              <h3 className="mb-2 text-sm font-semibold text-slate-900">
                Calmer rephrasings
              </h3>
              <ul className="space-y-2 text-sm text-slate-700">
                {result.reframes.map((r, idx) => (
                  <li
                    key={idx}
                    className="rounded-xl bg-slate-50 px-3 py-2 text-slate-700"
                  >
                    {r}
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl bg-card p-4 shadow-sm ring-1 ring-slate-100 md:col-span-2">
              <h3 className="mb-2 text-sm font-semibold text-slate-900">
                Reflection prompt
              </h3>
              <p className="text-sm text-slate-700">{result.next_prompt}</p>
            </div>

            <div
              className={clsx(
                "rounded-2xl border px-4 py-3 text-xs",
                safetyTone
              )}
            >
              <p className="font-medium">Safety note</p>
              <p className="mt-1">
                {safetyLabelMap[result.safety_flag]}
              </p>
              <p className="mt-1 text-[11px] opacity-80">
                This is not an emergency or crisis service. If you are in
                immediate danger, contact local emergency services or a crisis
                hotline in your area.
              </p>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

