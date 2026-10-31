"use client";

import { useEffect, useRef, useState } from "react";
import { getRecognition, speak } from "@/components/speech";

type Msg = { role: "user" | "assistant"; content: string };

export function CoachChat({ initial, aiOn }: { initial: Msg[]; aiOn: boolean }) {
  const [msgs, setMsgs] = useState<Msg[]>(initial);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceReplies, setVoiceReplies] = useState(false);
  const [video, setVideo] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), [msgs]);

  async function send(text: string) {
    const t = text.trim();
    if (!t || busy) return;
    setMsgs((m) => [...m, { role: "user", content: t }]);
    setInput("");
    setBusy(true);
    try {
      const res = await fetch("/api/coach", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: t }) });
      const data = await res.json();
      const reply = data.reply ?? data.error ?? "Something went wrong.";
      setMsgs((m) => [...m, { role: "assistant", content: reply }]);
      if (voiceReplies || video) speak(reply);
    } finally {
      setBusy(false);
    }
  }

  function listen() {
    const r = getRecognition();
    if (!r) return alert("Voice input isn't supported in this browser. Try Chrome or Edge.");
    setListening(true);
    r.onresult = (e: { results: { 0: { transcript: string } }[] }) => send(e.results[0][0].transcript);
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    r.start();
  }

  async function toggleVideo() {
    if (video) {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setVideo(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      streamRef.current = stream;
      setVideo(true);
      setTimeout(() => { if (videoRef.current) videoRef.current.srcObject = stream; }, 0);
    } catch {
      alert("Camera access was blocked.");
    }
  }

  useEffect(() => () => streamRef.current?.getTracks().forEach((t) => t.stop()), []);

  async function clear() {
    await fetch("/api/coach", { method: "DELETE" });
    setMsgs([]);
  }

  return (
    <div className="card flex h-[70vh] flex-col p-0">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-3">
        <span className={`text-xs ${aiOn ? "text-emerald-600" : "text-amber-600"}`}>{aiOn ? "● AI coach online" : "● Basic mode (add ANTHROPIC_API_KEY)"}</span>
        <div className="ml-auto flex flex-wrap gap-2">
          <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={voiceReplies} onChange={(e) => setVoiceReplies(e.target.checked)} /> Speak replies</label>
          <button className="btn-outline px-3 py-1 text-xs" onClick={toggleVideo}>{video ? "End video" : "📹 Video call"}</button>
          <button className="btn-outline px-3 py-1 text-xs" onClick={clear}>Clear</button>
        </div>
      </div>

      {video && (
        <div className="grid grid-cols-2 gap-2 bg-slate-900 p-2">
          <div className="flex aspect-video items-center justify-center rounded-lg bg-gradient-to-br from-emerald-500 to-sky-600 text-center text-white">
            <div>
              <div className={`text-5xl ${busy ? "animate-pulse" : ""}`}>🤖</div>
              <div className="mt-1 text-sm">Coach SG {busy ? "is thinking…" : listening ? "is listening…" : ""}</div>
            </div>
          </div>
          <video ref={videoRef} autoPlay muted playsInline className="aspect-video w-full rounded-lg bg-black object-cover" />
        </div>
      )}

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {!msgs.length && (
          <div className="text-center text-sm text-slate-400">
            <p>Ask me anything about your diet, workouts, fasting or sleep.</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              {["What should I eat for dinner?", "I missed my workout, what now?", "How much water is left today?"].map((s) => (
                <button key={s} className="btn-outline text-xs" onClick={() => send(s)}>{s}</button>
              ))}
            </div>
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm whitespace-pre-wrap ${m.role === "user" ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-800"}`}>
              {m.content}
            </div>
          </div>
        ))}
        {busy && <div className="text-sm text-slate-400">Coach is typing…</div>}
        <div ref={endRef} />
      </div>

      <form className="flex gap-2 border-t border-slate-100 p-3" onSubmit={(e) => { e.preventDefault(); send(input); }}>
        <button type="button" className={`btn-outline ${listening ? "border-red-400 text-red-600" : ""}`} onClick={listen} aria-label="Speak">🎙️</button>
        <input className="input" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Type or tap the mic…" />
        <button className="btn" disabled={busy}>Send</button>
      </form>
    </div>
  );
}
