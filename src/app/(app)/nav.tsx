"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

export const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: "🏠" },
  { href: "/profile", label: "Profile & Goals", icon: "🎯" },
  { href: "/activity", label: "Activity", icon: "🚶" },
  { href: "/diet", label: "Diet Plan", icon: "🥗" },
  { href: "/progress", label: "Progress & Fasting", icon: "⏱️" },
  { href: "/sleep", label: "Sleep", icon: "😴" },
  { href: "/challenges", label: "Challenges", icon: "🏆" },
  { href: "/coach", label: "AI Coach", icon: "🤖" },
  { href: "/friends", label: "Friends", icon: "👥" },
  { href: "/community", label: "Community", icon: "🧘" },
  { href: "/reports", label: "Reports", icon: "📊" },
  { href: "/wearables", label: "Wearables", icon: "⌚" },
  { href: "/consultation", label: "Consultation", icon: "👨‍⚕️" },
  { href: "/guardian", label: "Guardian Access", icon: "👪" },
  { href: "/plans", label: "Plans", icon: "💎" },
  { href: "/emergency", label: "Emergency", icon: "🚑" },
];

export function Nav() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="btn-outline lg:hidden" onClick={() => setOpen(!open)} aria-label="Toggle menu">
        ☰ Menu
      </button>
      <nav className={`${open ? "block" : "hidden"} lg:block`}>
        <ul className="space-y-0.5">
          {NAV.map((n) => {
            const active = path === n.href || path.startsWith(n.href + "/");
            return (
              <li key={n.href}>
                <Link
                  href={n.href}
                  onClick={() => setOpen(false)}
                  className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm ${
                    active ? "bg-emerald-50 font-semibold text-emerald-700" : "text-slate-600 hover:bg-slate-50"
                  } ${n.href === "/emergency" ? "text-red-600" : ""}`}
                >
                  <span>{n.icon}</span>
                  {n.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
