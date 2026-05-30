import type { Subteam } from "@helios/pm-ui";

/**
 * Given a task's `subteam_ids` and the available subteam list, derive the
 * denormalized fields the views read: the embedded member `subteams`, plus the
 * PRIMARY (`subteam_id` + embedded `subteam` = first member). Single-element
 * input yields the same shape the app used before multi-subteam tasks.
 *
 * Order is preserved (first id = primary). Ids with no matching subteam are
 * dropped; callers guarantee at least one valid id.
 */
export function embedSubteams(
  subteamIds: ReadonlyArray<string>,
  all: ReadonlyArray<Subteam>,
): { subteam_id: string; subteam: Subteam; subteams: Subteam[] } {
  const byId = new Map(all.map((s) => [s.id, s]));
  const subteams = subteamIds
    .map((id) => byId.get(id))
    .filter((s): s is Subteam => s !== undefined);
  const primary = subteams[0] ?? all.find((s) => s.id === subteamIds[0]);
  // Fallback keeps the function total even if ids are stale; in practice the
  // first id always resolves.
  const resolvedPrimary = primary ?? all[0]!;
  return {
    subteam_id: resolvedPrimary.id,
    subteam: resolvedPrimary,
    subteams: subteams.length > 0 ? subteams : [resolvedPrimary],
  };
}
