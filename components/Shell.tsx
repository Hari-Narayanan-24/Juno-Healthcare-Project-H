"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const STEPS = [
  { path: "/start", label: "Your letter" },
  { path: "/scan", label: "What we found" },
  { path: "/call", label: "The call" },
  { path: "/result", label: "Your result" },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem("recourse-theme");
    const prefers = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const isDark = stored ? stored === "dark" : prefers;
    setDark(isDark);
    document.documentElement.dataset.theme = isDark ? "dark" : "light";
  }, []);

  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.dataset.theme = next ? "dark" : "light";
    localStorage.setItem("recourse-theme", next ? "dark" : "light");
  };

  const activeIdx = STEPS.findIndex((s) => pathname.startsWith(s.path));

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <Link href="/" className="brand">
            <span className="brand-mark">R</span> Recourse
          </Link>
          {activeIdx >= 0 && (
            <nav className="steps" aria-label="Progress">
              {STEPS.map((s, i) => (
                <span key={s.path} style={{ display: "flex", alignItems: "center", gap: 4 }}>
                  {i > 0 && <span className="step-sep">→</span>}
                  <span className={`step ${i < activeIdx ? "done" : i === activeIdx ? "now" : ""}`}>
                    {i < activeIdx ? "✓ " : ""}
                    {s.label}
                  </span>
                </span>
              ))}
            </nav>
          )}
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Link href="/voices" className="topnav-link" data-active={pathname === "/voices"}>Voices</Link>
            <Link href="/keys" className="topnav-link" data-active={pathname === "/keys"}>Keys</Link>
            <button className="theme-btn" onClick={toggle} aria-label="Toggle theme">
              {dark ? "☀" : "☾"}
            </button>
          </div>
        </div>
      </header>
      <main>{children}</main>
    </>
  );
}
