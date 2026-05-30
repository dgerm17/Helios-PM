"use client";

import { useCallback, useEffect, useState } from "react";
import { usePmClient } from "../backend";
import { fetchAllRows } from "./paginate";
import {
  fileNameKey,
  type VaultFileIndex,
  type VaultFileStatus,
} from "./resolveFileStatus";

// Minimal row shapes we read from the live Vault (pdm) schema. Mirrors
// apps/desktop/src/modules/vault/data/types.ts (VaultFile / Version / Lock).
interface FileRow {
  id: string;
  vault_id: string;
  name: string;
  latest_version_id: string | null;
}
interface VersionRow {
  id: string;
  version_num: number;
  author_id: string | null;
}
interface LockRow {
  file_id: string;
  user_id: string;
  released_at: string | null;
}

export interface VaultFilesResult {
  /** Files indexed by normalized filename key — for task link resolution. */
  index: VaultFileIndex;
  /** Distinct original filenames (sorted) — for the editor typeahead. */
  names: string[];
  loading: boolean;
  error: Error | null;
  /** True when a live Supabase connection is present (vs. offline/seed). */
  enabled: boolean;
  refetch: () => void;
}

const EMPTY: VaultFileIndex = new Map();

// Batch helper for `.in(col, ids)` — PostgREST/URL length caps mean we can't
// pass thousands of ids in one filter.
function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

/**
 * Loads the live Vault (PDM) file list and builds a name-indexed map of file
 * status (presence + latest version + active lock + latest author), used to
 * resolve a PM task's linked filename to its real Vault state.
 *
 * Degrades cleanly when PM is disconnected (web, or no connection configured):
 * returns an empty index with `enabled: false`, so callers render the
 * offline/seed state. Reads from the default `pdm` schema the client is
 * configured with.
 */
export function useVaultFiles(): VaultFilesResult {
  const client = usePmClient();
  const [index, setIndex] = useState<VaultFileIndex>(EMPTY);
  const [names, setNames] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!client) {
      setIndex(EMPTY);
      setNames([]);
      setLoading(false);
      setError(null);
      return;
    }
    let mounted = true;
    setLoading(true);
    setError(null);

    (async () => {
      // 1. All files (paginated).
      const { rows: files, error: filesErr } = await fetchAllRows<FileRow>(() =>
        (client.from("files") as any)
          .select("id, vault_id, name, latest_version_id")
          .order("id", { ascending: true }),
      );
      if (!mounted) return;
      if (filesErr) {
        setError(filesErr);
        setIndex(EMPTY);
        setNames([]);
        setLoading(false);
        return;
      }

      // 2. Latest version rows for those files (batched .in lookups). Best
      //    effort — a failure here still yields presence, just no version #.
      const versionIds = files
        .map((f) => f.latest_version_id)
        .filter((v): v is string => !!v);
      const versionById = new Map<string, VersionRow>();
      for (const batch of chunk(versionIds, 300)) {
        const { data } = await (client.from("versions") as any)
          .select("id, version_num, author_id")
          .in("id", batch);
        if (!mounted) return;
        for (const v of (data ?? []) as VersionRow[]) versionById.set(v.id, v);
      }

      // 3. Active (unreleased) locks → file_id → user_id.
      const lockByFile = new Map<string, string>();
      {
        const { rows: locks } = await fetchAllRows<LockRow>(() =>
          (client.from("locks") as any)
            .select("file_id, user_id, released_at")
            .is("released_at", null)
            .order("file_id", { ascending: true }),
        );
        if (!mounted) return;
        for (const l of locks) lockByFile.set(l.file_id, l.user_id);
      }

      // 4. Build the index. On basename collisions (same name across vaults)
      //    last write wins — acceptable for the filename-convention link.
      const nextIndex: VaultFileIndex = new Map();
      const nameSet = new Set<string>();
      for (const f of files) {
        const key = fileNameKey(f.name);
        if (!key) continue;
        nameSet.add(f.name);
        const ver = f.latest_version_id ? versionById.get(f.latest_version_id) : undefined;
        const status: VaultFileStatus = {
          file_id: f.id,
          name: f.name,
          present: true,
          version_num: ver?.version_num ?? null,
          locked_by: lockByFile.get(f.id) ?? null,
          latest_author: ver?.author_id ?? null,
        };
        nextIndex.set(key, status);
      }

      setIndex(nextIndex);
      setNames([...nameSet].sort((a, b) => a.localeCompare(b)));
      setLoading(false);
    })().catch((e) => {
      if (!mounted) return;
      setError(e instanceof Error ? e : new Error(String(e)));
      setLoading(false);
    });

    return () => {
      mounted = false;
    };
  }, [client, tick]);

  const refetch = useCallback(() => setTick((t) => t + 1), []);
  return { index, names, loading, error, enabled: client !== null, refetch };
}
