"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

const TABS = [
  { path: "/", label: "Home" },
  { path: "/start", label: "Letter" },
  { path: "/scan", label: "Scan" },
  { path: "/call", label: "Call" },
  { path: "/result", label: "Result" },
  { path: "/cases", label: "Cases" },
  { path: "/voices", label: "Voices" },
  { path: "/keys", label: "Keys" },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  useEffect(() => {
    document.documentElement.dataset.theme = "dark";
  }, []);

  const isActive = (path: string) =>
    path === "/" ? pathname === "/" : pathname.startsWith(path);

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <Link href="/" className="brand">
            <span className="brand-mark">R</span> Recourse
          </Link>
          <nav className="navtabs" aria-label="Navigation">
            {TABS.map((t) => (
              <Link key={t.path} href={t.path} className={`navtab ${isActive(t.path) ? "on" : ""}`}>
                {t.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <main>{children}</main>
    </>
  );
}
