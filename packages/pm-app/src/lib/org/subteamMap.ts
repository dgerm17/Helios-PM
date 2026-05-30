// ---------------------------------------------------------------------------
// Pure mappers from the live Vault (pdm) org tables to PM's shapes.
//
// Vault's `pdm.subteams` row is `{ id, name, sort_order }` — PM additionally
// needs `code`, `slug`, and `color`. When those columns are present (after the
// 001_extend_pdm_subteams migration) they win; otherwise they're derived here
// so PM renders correctly against an un-migrated table. Kept pure + free of
// React/Supabase so they are unit-testable without a live DB.
// ---------------------------------------------------------------------------

import type { Subteam, User } from "@helios/pm-ui";

// Deterministic palette (the nine seed subteam colors) — assigned by index so
// a given subteam keeps a stable hue across reloads.
const PALETTE = [
  "#34D399", "#10B981", "#F87171", "#A78BFA", "#22D3EE",
  "#FB923C", "#F472B6", "#FBBF24", "#60A5FA",
];

/** URL-friendly slug from a display name, e.g. "Aero Design" -> "aero-design". */
export function deriveSlug(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Short uppercase code from a display name: word initials (max 3), falling
 *  back to the first three letters. "Aero Design" -> "AD", "Brakes" -> "BRA". */
export function deriveCode(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return words
      .slice(0, 3)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("");
  }
  const letters = name.replace(/[^a-zA-Z0-9]/g, "");
  return letters.slice(0, 3).toUpperCase();
}

/** Stable color for a subteam: explicit value wins, else palette by index. */
export function pickColor(index: number, explicit?: string | null): string {
  if (explicit && explicit.trim().length > 0) return explicit;
  return PALETTE[index % PALETTE.length] as string;
}

/** A raw `pdm.subteams` row (post-migration columns optional). */
export interface RawVaultSubteam {
  id: string;
  name: string;
  sort_order?: number | null;
  code?: string | null;
  slug?: string | null;
  color?: string | null;
}

export function mapVaultSubteam(row: RawVaultSubteam, index: number): Subteam {
  return {
    id: row.id,
    name: row.name,
    code: row.code && row.code.trim() ? row.code : deriveCode(row.name),
    slug: row.slug && row.slug.trim() ? row.slug : deriveSlug(row.name),
    color: pickColor(index, row.color),
  };
}

export function mapVaultSubteams(rows: RawVaultSubteam[]): Subteam[] {
  return rows.map((r, i) => mapVaultSubteam(r, i));
}

/** A raw row from the `admin_list_users` RPC. */
export interface RawVaultUser {
  user_id: string;
  email: string | null;
  display_name: string | null;
}

export function mapVaultUser(row: RawVaultUser): User {
  const name =
    (row.display_name && row.display_name.trim()) ||
    (row.email ? (row.email.split("@")[0] as string) : "User");
  return { id: row.user_id, name, email: row.email ?? null };
}

export function mapVaultUsers(rows: RawVaultUser[]): User[] {
  return rows.map(mapVaultUser);
}
