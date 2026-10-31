"use client";

import { useState } from "react";
import { getRecognition } from "./speech";

/** Parses phrases like "I'm 30 years old, 172 cm, 82 kilos, vegetarian, want to lose 8 kg in 12 weeks". */
export function parseProfileSpeech(text: string) {
  const t = text.toLowerCase();
  const out: Record<string, string> = {};
  const n = (re: RegExp) => t.match(re)?.[1];
  const age = n(/(\d{1,3})\s*(?:years?|yrs?)/);
  if (age) out.age = age;
  const cm = n(/(\d{2,3}(?:\.\d+)?)\s*(?:cm|centimet)/);
  if (cm) out.height_cm = cm;
  const ft = t.match(/(\d)\s*(?:feet|foot|ft)\s*(\d{1,2})?/);
  if (!cm && ft) out.height_cm = String(Math.round((+ft[1] * 12 + +(ft[2] ?? 0)) * 2.54));
  const kgs = [...t.matchAll(/(\d{2,3}(?:\.\d+)?)\s*(?:kg|kilo)/g)].map((m) => ({ v: m[1], i: m.index ?? 0 }));
  const lose = t.match(/(lose|reduce|drop|gain|put on)\s*(\d{1,3}(?:\.\d+)?)\s*(?:kg|kilo)/);
  if (lose) {
    out.goal_type = /gain|put on/.test(lose[1]) ? "gain" : "lose";
    out.change_kg = lose[2];
  }
  const goal = t.match(/(?:goal|target|reach|to be)\D{0,15}(\d{2,3}(?:\.\d+)?)\s*(?:kg|kilo)/);
  if (goal) out.goal_weight_kg = goal[1];
  const weight = kgs.find((k) => k.v !== lose?.[2] && k.v !== goal?.[1]);
  if (weight) out.weight_kg = weight.v;
  const weeks = n(/(\d{1,3})\s*weeks?/);
  if (weeks) out.goal_weeks = weeks;
  const months = n(/(\d{1,2})\s*months?/);
  if (!weeks && months) out.goal_weeks = String(+months * 4);
  const bf = n(/(\d{1,2})\s*(?:%|percent)\s*body\s*fat/);
  if (bf) out.goal_body_fat_pct = bf;
  if (/non[\s-]?veg|chicken|fish|meat/.test(t)) out.diet_pref = "non_veg";
  else if (/vegan/.test(t)) out.diet_pref = "vegan";
  else if (/egg/.test(t)) out.diet_pref = "eggetarian";
  else if (/veg/.test(t)) out.diet_pref = "veg";
  if (/\b(male|man)\b/.test(t)) out.sex = "male";
  if (/\b(female|woman)\b/.test(t)) out.sex = "female";
  if (/healthier|healthy lifestyle/.test(t)) out.goal_type = "healthy";
  return out;
}

export function VoiceProfileInput({ formId }: { formId: string }) {
  const [state, setState] = useState<"idle" | "listening" | "unsupported">("idle");
  const [heard, setHeard] = useState("");

  function start() {
    const r = getRecognition();
    if (!r) return setState("unsupported");
    setState("listening");
    r.onresult = (e: { results: { 0: { transcript: string } }[] }) => {
      const text = e.results[0][0].transcript;
      setHeard(text);
      const values = parseProfileSpeech(text);
      const form = document.getElementById(formId) as HTMLFormElement | null;
      for (const [k, v] of Object.entries(values)) {
        const el = form?.elements.namedItem(k) as HTMLInputElement | HTMLSelectElement | null;
        if (el) el.value = v;
      }
    };
    r.onend = () => setState("idle");
    r.onerror = () => setState("idle");
    r.start();
  }

  return (
    <div className="rounded-xl border border-dashed border-emerald-300 bg-emerald-50/50 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn" onClick={start} disabled={state === "listening"}>
          🎙️ {state === "listening" ? "Listening…" : "Fill by voice"}
        </button>
        <span className="text-xs text-slate-500">
          Try: &quot;I&apos;m 30 years old, male, 172 cm, 82 kg, vegetarian, want to lose 8 kg in 12 weeks&quot;
        </span>
      </div>
      {state === "unsupported" && <p className="mt-2 text-sm text-amber-700">Voice input isn&apos;t supported in this browser. Try Chrome or Edge.</p>}
      {heard && <p className="mt-2 text-sm text-slate-600">Heard: &quot;{heard}&quot; — review the fields below and save.</p>}
    </div>
  );
}
