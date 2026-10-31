"use client";

import { useEffect, useState } from "react";

export function FastingTimer({ startedAt, targetHours }: { startedAt: string; targetHours: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const ms = Math.max(0, now - new Date(startedAt).getTime());
  const h = Math.floor(ms / 36e5);
  const m = Math.floor((ms % 36e5) / 6e4);
  const s = Math.floor((ms % 6e4) / 1000);
  const pct = Math.min(100, (ms / (targetHours * 36e5)) * 100);
  const r = 70;
  const c = 2 * Math.PI * r;
  return (
    <div className="flex flex-col items-center">
      <svg width="180" height="180" viewBox="0 0 180 180" role="img" aria-label={`${h} hours fasted`}>
        <circle cx="90" cy="90" r={r} fill="none" stroke="#e2e8f0" strokeWidth="14" />
        <circle
          cx="90" cy="90" r={r} fill="none" stroke={pct >= 100 ? "#10b981" : "#34d399"} strokeWidth="14"
          strokeDasharray={c} strokeDashoffset={c - (pct / 100) * c} strokeLinecap="round" transform="rotate(-90 90 90)"
        />
        <text x="90" y="88" textAnchor="middle" className="fill-slate-800 text-2xl font-bold">
          {String(h).padStart(2, "0")}:{String(m).padStart(2, "0")}:{String(s).padStart(2, "0")}
        </text>
        <text x="90" y="112" textAnchor="middle" className="fill-slate-500 text-xs">of {targetHours} h</text>
      </svg>
      {pct >= 100 && <p className="text-sm font-semibold text-emerald-600">🎉 Target reached!</p>}
    </div>
  );
}
