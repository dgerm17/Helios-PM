"use client";

// ---------------------------------------------------------------------------
// PM backend context.
//
// PM must run in two hosts with different auth setups:
//   - Desktop (Tauri): mounted INSIDE <AuthShell>/<SupabaseAuthProvider>, so a
//     live Supabase client is available.
//   - Web (apps/web): mounted with NO auth provider at all.
//
// `@helios/auth`'s hooks THROW when no provider is present, so PM cannot call
// them directly without crashing the web app. Instead, whoever mounts <PmApp/>
// passes the client (and current user id) in; PM reads them from this local
// context, which defaults to "disconnected" (null) and never throws. This is
// the single seam through which PM reaches the live Vault (pdm.*) tables.
// ---------------------------------------------------------------------------

import { createContext, useContext, type ReactNode } from "react";
import type { SupabaseClient } from "@helios/auth";

export interface PmBackend {
  /** Live Supabase client, or null when PM runs disconnected (web, or desktop
   *  before the user has configured a connection). */
  client: SupabaseClient | null;
  /** The signed-in user's id, or null when disconnected. */
  currentUserId: string | null;
}

const PmBackendContext = createContext<PmBackend>({
  client: null,
  currentUserId: null,
});

export function PmBackendProvider({
  client,
  currentUserId,
  children,
}: {
  client: SupabaseClient | null;
  currentUserId: string | null;
  children: ReactNode;
}) {
  return (
    <PmBackendContext.Provider value={{ client, currentUserId }}>
      {children}
    </PmBackendContext.Provider>
  );
}

/** The live Supabase client, or null when PM is disconnected. Never throws. */
export function usePmClient(): SupabaseClient | null {
  return useContext(PmBackendContext).client;
}

/** The signed-in user's id from the host, or null when disconnected. */
export function usePmBackendUserId(): string | null {
  return useContext(PmBackendContext).currentUserId;
}

/** "live" when a Supabase client is present, else "seed" (offline / in-memory).
 *  Drives the data-source badge in the UI. */
export function usePmDataSource(): "live" | "seed" {
  return useContext(PmBackendContext).client ? "live" : "seed";
}
