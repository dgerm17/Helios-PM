import { describe, it, expect } from "vitest";
import type { Subteam, TaskRow } from "@helios/pm-ui";
import { embedSubteams } from "../src/lib/subteamEmbed";
import { EMPTY_FILTERS, taskMatchesScopeFilters } from "../src/lib/filters";
import { scopeTasksToSubteam } from "../src/lib/pmStore";

const A: Subteam = { id: "a", name: "Suspension", code: "SUS", slug: "sus", color: "#1" };
const B: Subteam = { id: "b", name: "Brakes", code: "BRK", slug: "brk", color: "#2" };
const C: Subteam = { id: "c", name: "DAQ", code: "DAQ", slug: "daq", color: "#3" };
const ALL = [A, B, C];

function mkTask(id: string, subteamIds: string[]): TaskRow {
  const e = embedSubteams(subteamIds, ALL);
  return {
    id,
    project_id: "p",
    subteam_id: e.subteam_id,
    subteam_ids: subteamIds,
    subsystem_id: null,
    parent_task_id: null,
    title: id,
    description: null,
    type: "general",
    status: "backlog",
    priority: "medium",
    owner_id: null,
    start_date: null,
    due_date: null,
    estimate_days: null,
    mrl: null,
    on_critical_path: false,
    part_file_name: null,
    drawing_file_name: null,
    subteam: e.subteam,
    subteams: e.subteams,
    subsystem: null,
    owner: null,
  };
}

describe("embedSubteams", () => {
  it("derives primary = first id and embeds all members in order", () => {
    const e = embedSubteams(["b", "a", "c"], ALL);
    expect(e.subteam_id).toBe("b");
    expect(e.subteam).toBe(B);
    expect(e.subteams.map((s) => s.id)).toEqual(["b", "a", "c"]);
  });
  it("drops ids with no matching subteam", () => {
    const e = embedSubteams(["a", "zzz"], ALL);
    expect(e.subteams.map((s) => s.id)).toEqual(["a"]);
    expect(e.subteam_id).toBe("a");
  });
});

describe("taskMatchesScopeFilters (any-membership)", () => {
  const task = mkTask("t1", ["a", "b"]);
  it("matches when any member subteam is selected", () => {
    expect(taskMatchesScopeFilters(task, { ...EMPTY_FILTERS, subteamIds: ["b"] })).toBe(true);
    expect(taskMatchesScopeFilters(task, { ...EMPTY_FILTERS, subteamIds: ["a"] })).toBe(true);
  });
  it("does not match when no member subteam is selected", () => {
    expect(taskMatchesScopeFilters(task, { ...EMPTY_FILTERS, subteamIds: ["c"] })).toBe(false);
  });
  it("matches everything when no subteam filter is set", () => {
    expect(taskMatchesScopeFilters(task, EMPTY_FILTERS)).toBe(true);
  });
});

describe("scopeTasksToSubteam (membership)", () => {
  it("treats a multi-subteam task as owned by each of its subteams", () => {
    const tasks = [mkTask("solo", ["a"]), mkTask("cross", ["a", "b", "c"])];
    const underBrakes = scopeTasksToSubteam(tasks, [], "b");
    const owned = underBrakes.filter((r) => r.relation === "owned").map((r) => r.task.id);
    expect(owned).toContain("cross");
    expect(owned).not.toContain("solo");

    const underSus = scopeTasksToSubteam(tasks, [], "a");
    const ownedSus = underSus.filter((r) => r.relation === "owned").map((r) => r.task.id);
    expect(ownedSus).toEqual(expect.arrayContaining(["solo", "cross"]));
  });
});
