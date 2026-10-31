"use client";

import { useState } from "react";

type Contact = { id: string; kind: string; name: string; phone: string };

export function SosPanel({ contacts, hospital }: { contacts: Contact[]; hospital: { name: string | null; phone: string | null } }) {
  const [loc, setLoc] = useState<{ lat: number; lng: number } | null>(null);
  const [msg, setMsg] = useState("");

  function locate(then?: (l: { lat: number; lng: number }) => void) {
    if (!navigator.geolocation) return setMsg("Location isn't available on this device.");
    setMsg("Getting your location…");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const l = { lat: p.coords.latitude, lng: p.coords.longitude };
        setLoc(l);
        setMsg("");
        then?.(l);
      },
      () => setMsg("Location permission denied."),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  const mapsLink = (l: { lat: number; lng: number }) => `https://maps.google.com/?q=${l.lat},${l.lng}`;
  const nearestHospitals = () => locate((l) => window.open(`https://www.google.com/maps/search/hospital/@${l.lat},${l.lng},14z`, "_blank"));
  const shareSms = (phone: string) =>
    locate((l) => { window.location.href = `sms:${phone}?body=${encodeURIComponent(`I need help. My location: ${mapsLink(l)}`)}`; });

  const family = contacts.filter((c) => c.kind === "family");

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <a href="tel:112" className="btn-danger py-6 text-lg">📞 Call 112<br />Emergency</a>
        <a href="tel:108" className="btn-danger py-6 text-lg">🚑 Call 108<br />Ambulance</a>
        {hospital.phone ? (
          <a href={`tel:${hospital.phone}`} className="btn-danger py-6 text-lg">🏥 Call {hospital.name || "my hospital"}</a>
        ) : (
          <button onClick={nearestHospitals} className="btn-danger py-6 text-lg">🏥 Nearest hospitals</button>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <button className="btn-outline" onClick={nearestHospitals}>🗺️ Find hospitals near me</button>
        {family.map((f) => (
          <button key={f.id} className="btn-outline" onClick={() => shareSms(f.phone)}>📍 Send location to {f.name}</button>
        ))}
        <button className="btn-outline" onClick={() => locate()}>📍 Show my location</button>
      </div>
      {msg && <p className="text-sm text-slate-500">{msg}</p>}
      {loc && <p className="text-sm">Your location: <a className="text-emerald-700 underline" href={mapsLink(loc)} target="_blank" rel="noreferrer">{loc.lat.toFixed(5)}, {loc.lng.toFixed(5)}</a></p>}
    </div>
  );
}
