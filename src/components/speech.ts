// Minimal typings for the browser Web Speech API.
/* eslint-disable @typescript-eslint/no-explicit-any */
export function getRecognition(): any | null {
  if (typeof window === "undefined") return null;
  const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  if (!SR) return null;
  const r = new SR();
  r.lang = "en-IN";
  r.interimResults = false;
  r.maxAlternatives = 1;
  return r;
}

export function speak(text: string) {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/[*#_`]/g, ""));
  u.lang = "en-IN";
  window.speechSynthesis.speak(u);
}
