"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { CaseSession } from "./types";

const EMPTY: CaseSession = {
  letterText: "",
  insurer: "",
  language: "en",
  transcript: [],
};

const KEY = "recourse-session";

interface Store {
  session: CaseSession;
  update: (patch: Partial<CaseSession>) => void;
  reset: () => void;
  hydrated: boolean;
}

const Ctx = createContext<Store>({
  session: EMPTY,
  update: () => {},
  reset: () => {},
  hydrated: false,
});

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<CaseSession>(EMPTY);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(KEY);
      if (raw) setSession(JSON.parse(raw));
    } catch {}
    setHydrated(true);
  }, []);

  const update = (patch: Partial<CaseSession>) => {
    setSession((prev) => {
      const next = { ...prev, ...patch };
      try {
        sessionStorage.setItem(KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const reset = () => {
    try {
      sessionStorage.removeItem(KEY);
    } catch {}
    setSession(EMPTY);
  };

  return (
    <Ctx.Provider value={{ session, update, reset, hydrated }}>
      {children}
    </Ctx.Provider>
  );
}

export const useSession = () => useContext(Ctx);
