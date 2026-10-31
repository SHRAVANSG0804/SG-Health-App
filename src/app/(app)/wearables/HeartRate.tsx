"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from "react";

/** Connects to any Bluetooth LE heart-rate device (chest straps, many smartwatches in HR-broadcast mode). */
export function HeartRate() {
  const [bpm, setBpm] = useState<number | null>(null);
  const [status, setStatus] = useState("Not connected");

  async function connect() {
    const bt = (navigator as any).bluetooth;
    if (!bt) return setStatus("Web Bluetooth isn't supported here — use Chrome on Android/desktop.");
    try {
      setStatus("Choose your device…");
      const device = await bt.requestDevice({ filters: [{ services: ["heart_rate"] }] });
      const server = await device.gatt.connect();
      const service = await server.getPrimaryService("heart_rate");
      const ch = await service.getCharacteristic("heart_rate_measurement");
      await ch.startNotifications();
      ch.addEventListener("characteristicvaluechanged", (e: any) => {
        const v: DataView = e.target.value;
        const is16 = v.getUint8(0) & 1;
        setBpm(is16 ? v.getUint16(1, true) : v.getUint8(1));
      });
      device.addEventListener("gattserverdisconnected", () => setStatus("Disconnected"));
      setStatus(`Connected to ${device.name ?? "device"}`);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Connection failed");
    }
  }

  return (
    <div className="flex items-center gap-4">
      <div className="text-4xl">❤️</div>
      <div className="flex-1">
        <div className="text-3xl font-bold">{bpm ?? "--"} <span className="text-sm font-normal text-slate-500">bpm</span></div>
        <div className="text-xs text-slate-500">{status}</div>
      </div>
      <button className="btn" onClick={connect}>Connect</button>
    </div>
  );
}
