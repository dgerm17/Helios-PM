"use client";

import { createContext, useContext } from "react";
import type { PmLocation } from "./nav";

export interface PmNav {
  location: PmLocation;
  navigate: (loc: PmLocation) => void;
}

const PmNavContext = createContext<PmNav | null>(null);

export const PmNavProvider = PmNavContext.Provider;

export function usePmNav(): PmNav {
  const ctx = useContext(PmNavContext);
  if (!ctx) {
    throw new Error("usePmNav must be used inside <PmApp>");
  }
  return ctx;
}
