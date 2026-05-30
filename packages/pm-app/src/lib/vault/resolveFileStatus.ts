// ---------------------------------------------------------------------------
// Pure, framework-free helpers for the Vault (PDM) ↔ PM file link.
//
// A PM task links to a Vault file by FILENAME CONVENTION: the task stores a
// filename string (`part_file_name` / `drawing_file_name`) and the file's live
// presence / version / lock state is resolved here against the Vault file list.
// Centralizing the match keeps a future explicit `file_id` link a localized
// change, and keeps the matching logic unit-testable without a live DB.
// ---------------------------------------------------------------------------

/** Live status of a Vault file that a task links to. `present` is always true
 *  here — a missing file resolves to `null`. */
export interface VaultFileStatus {
  file_id: string;
  /** The Vault's stored filename (original case). */
  name: string;
  present: true;
  /** Latest version number, or null if unknown / not yet resolved. */
  version_num: number | null;
  /** User id holding an active (unreleased) lock, or null when unlocked. */
  locked_by: string | null;
  /** Author (user id) of the latest version, or null. */
  latest_author: string | null;
}

/** Vault files indexed by normalized filename key (see `fileNameKey`). */
export type VaultFileIndex = Map<string, VaultFileStatus>;

/** Strip any directory portion (handles both `/` and `\` separators). */
export function basename(path: string): string {
  const i = Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\"));
  return i >= 0 ? path.slice(i + 1) : path;
}

/** Matching key for a filename: basename, trimmed, lower-cased. Returns null
 *  for empty/blank input. Used for both index keys and lookups so the match is
 *  case-insensitive and path-insensitive. */
export function fileNameKey(name: string | null | undefined): string | null {
  if (name == null) return null;
  const base = basename(name).trim().toLowerCase();
  return base.length > 0 ? base : null;
}

/** Cleaned filename for STORAGE on a task: trimmed, original case preserved,
 *  null when blank. Use this when persisting a user-entered link. */
export function cleanFileName(name: string | null | undefined): string | null {
  if (name == null) return null;
  const trimmed = name.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** Resolve a task's linked filename to live Vault status, or null when the
 *  task has no link or the file is not present in the Vault. */
export function resolveFileStatus(
  name: string | null | undefined,
  index: VaultFileIndex,
): VaultFileStatus | null {
  const key = fileNameKey(name);
  if (!key) return null;
  return index.get(key) ?? null;
}

/** Distinguishes the three render states the UI cares about for a link. */
export type LinkState = "unlinked" | "in_vault" | "missing";

export function linkState(
  name: string | null | undefined,
  index: VaultFileIndex,
): LinkState {
  if (!fileNameKey(name)) return "unlinked";
  return index.has(fileNameKey(name) as string) ? "in_vault" : "missing";
}
