"use client";

import type { Subteam, User } from "@helios/pm-ui";
import { useEffect, useState } from "react";
import { usePmClient } from "../backend";
import {
  mapVaultSubteams,
  mapVaultUsers,
  type RawVaultSubteam,
  type RawVaultUser,
} from "./subteamMap";

export interface PmOrgResult {
  subteams: Subteam[];
  users: User[];
  loading: boolean;
  error: Error | null;
  /** True when a live Supabase connection is present. */
  enabled: boolean;
}

/**
 * Loads the shared org from the live Vault backend: subteams from
 * `pdm.subteams` (ordered by sort_order) and the user roster from the
 * `admin_list_users` RPC. Maps both into PM's shapes.
 *
 * Degrades cleanly offline (web, or no connection): returns empty arrays with
 * `enabled: false` so the caller keeps the in-memory seed org. The roster RPC
 * is admin-gated, so a non-admin user still gets subteams even if the user list
 * comes back empty/forbidden.
 */
export function usePmOrg(): PmOrgResult {
  const client = usePmClient();
  const [subteams, setSubteams] = useState<Subteam[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!client) {
      setSubteams([]);
      setUsers([]);
      setLoading(false);
      setError(null);
      return;
    }
    let mounted = true;
    setLoading(true);
    setError(null);

    (async () => {
      const { data: subRows, error: subErr } = await (client.from("subteams") as any)
        .select("*")
        .order("sort_order", { ascending: true });
      if (!mounted) return;
      if (subErr) {
        setError(new Error(subErr.message ?? String(subErr)));
        setSubteams([]);
        setUsers([]);
        setLoading(false);
        return;
      }
      setSubteams(mapVaultSubteams((subRows ?? []) as RawVaultSubteam[]));

      // Roster is admin-gated; a failure here is non-fatal — keep subteams.
      const { data: userRows, error: userErr } = await (client.rpc(
        "admin_list_users",
      ) as any);
      if (!mounted) return;
      if (userErr) {
        setUsers([]);
      } else {
        setUsers(mapVaultUsers((userRows ?? []) as RawVaultUser[]));
      }
      setLoading(false);
    })().catch((e) => {
      if (!mounted) return;
      setError(e instanceof Error ? e : new Error(String(e)));
      setLoading(false);
    });

    return () => {
      mounted = false;
    };
  }, [client]);

  return { subteams, users, loading, error, enabled: client !== null };
}
