// View nav helpers. When inside a /team/[slug]/* route, the view nav stays
// inside that subteam. When at the project root, the view nav points to global
// /[view] routes.

export const VIEW_SEGMENTS = ["table", "board", "calendar", "gantt", "graph", "pages", "activity"] as const;
export type ViewSegment = (typeof VIEW_SEGMENTS)[number];

// --- Workspaces -------------------------------------------------------------
// The PDM is organized into three connected workspaces for the same project:
// Design (all the PM views), Build (manufacturing workflow), and Compete
// (scaffolded placeholder for now).

export const WORKSPACES = ["design", "build", "compete"] as const;
export type Workspace = (typeof WORKSPACES)[number];

export const WORKSPACE_LABELS: Record<Workspace, string> = {
  design: "Design",
  build: "Build",
  compete: "Compete",
};

export const BUILD_SEGMENTS = ["desk", "vendors", "calendar", "gantt"] as const;
export type BuildSegment = (typeof BUILD_SEGMENTS)[number];

export const BUILD_LABELS: Record<BuildSegment, string> = {
  desk: "The desk",
  vendors: "Vendors",
  calendar: "Calendar",
  gantt: "Gantt",
};

export function activeWorkspace(pathname: string): Workspace {
  const parts = pathname.split("/").filter(Boolean);
  if (parts[0] === "build") return "build";
  if (parts[0] === "compete") return "compete";
  return "design";
}

export function activeBuildSegment(pathname: string): BuildSegment | null {
  const parts = pathname.split("/").filter(Boolean);
  if (parts[0] !== "build") return null;
  const candidate = parts[1];
  if (candidate && (BUILD_SEGMENTS as readonly string[]).includes(candidate)) {
    return candidate as BuildSegment;
  }
  return null;
}

// Home href for each workspace. Design reopens the project's last-used view
// (falling back to the table); Build opens the desk; Compete its placeholder.
export function workspaceHomeHref(ws: Workspace): string {
  if (ws === "build") return "/build/desk";
  if (ws === "compete") return "/compete";
  return `/${recallScopeView(null) ?? "table"}`;
}

export function activeTeamSlug(pathname: string): string | null {
  if (!pathname.startsWith("/team/")) return null;
  const parts = pathname.split("/").filter(Boolean);
  return parts[1] ?? null;
}

export function activeViewSegment(pathname: string): ViewSegment | null {
  const parts = pathname.split("/").filter(Boolean);
  // global: /[view]/...
  // team: /team/[slug]/[view]/...
  const candidate = parts[0] === "team" ? parts[2] : parts[0];
  if (candidate && (VIEW_SEGMENTS as readonly string[]).includes(candidate)) {
    return candidate as ViewSegment;
  }
  return null;
}

export function viewHref(view: ViewSegment, teamSlug: string | null): string {
  return teamSlug ? `/team/${teamSlug}/${view}` : `/${view}`;
}

export function teamHomeHref(teamSlug: string): string {
  return `/team/${teamSlug}/table`;
}

// --- Framework-agnostic location model -------------------------------------
// The PM app navigates by mutating a location object rather than a URL. The web
// app maps this object to/from real browser URLs; the desktop tab keeps it in
// memory. `view`/`buildSegment`/`teamSlug`/`pageId` are only meaningful for the
// workspace that owns them.

export interface PmLocation {
  workspace: Workspace;
  view: ViewSegment | null;
  teamSlug: string | null;
  buildSegment: BuildSegment | null;
  pageId: string | null;
}

export const DEFAULT_LOCATION: PmLocation = {
  workspace: "design",
  view: "table",
  teamSlug: null,
  buildSegment: null,
  pageId: null,
};

export function viewLocation(view: ViewSegment, teamSlug: string | null): PmLocation {
  return { workspace: "design", view, teamSlug, buildSegment: null, pageId: null };
}

export function buildLocation(seg: BuildSegment): PmLocation {
  return { workspace: "build", view: null, teamSlug: null, buildSegment: seg, pageId: null };
}

export function pageLocation(pageId: string | null, teamSlug: string | null): PmLocation {
  return { workspace: "design", view: "pages", teamSlug, buildSegment: null, pageId };
}

// Home location for a workspace. Design reopens the project's last-used view;
// Build opens the desk; Compete its placeholder.
export function workspaceHomeLocation(ws: Workspace): PmLocation {
  if (ws === "build") return buildLocation("desk");
  if (ws === "compete") {
    return { workspace: "compete", view: null, teamSlug: null, buildSegment: null, pageId: null };
  }
  return viewLocation(recallScopeView(null) ?? "table", null);
}

// --- URL <-> location (used by the web adapter only) -----------------------

export function pathToLocation(pathname: string): PmLocation {
  const workspace = activeWorkspace(pathname);
  const teamSlug = activeTeamSlug(pathname);
  const view = activeViewSegment(pathname);
  const buildSegment = activeBuildSegment(pathname);
  let pageId: string | null = null;
  if (view === "pages") {
    const parts = pathname.split("/").filter(Boolean);
    const idx = parts.indexOf("pages");
    pageId = (idx >= 0 ? parts[idx + 1] : undefined) ?? null;
  }
  return { workspace, view, teamSlug, buildSegment, pageId };
}

export function locationToPath(loc: PmLocation): string {
  if (loc.workspace === "build") return `/build/${loc.buildSegment ?? "desk"}`;
  if (loc.workspace === "compete") return "/compete";
  const view = loc.view ?? "table";
  const base = loc.teamSlug ? `/team/${loc.teamSlug}` : "";
  if (view === "pages" && loc.pageId) return `${base}/pages/${loc.pageId}`;
  return `${base}/${view}`;
}

// --- Per-scope last-view memory --------------------------------------------
// Remembers which view was last open for each scope (the project, or a given
// subteam) so that switching scopes reopens that scope's last-used view rather
// than carrying the current view across.

const PROJECT_SCOPE_KEY = "__project__";

export function scopeKey(teamSlug: string | null): string {
  return teamSlug ?? PROJECT_SCOPE_KEY;
}

function storageKey(teamSlug: string | null): string {
  return `helios:lastView:${scopeKey(teamSlug)}`;
}

export function rememberScopeView(teamSlug: string | null, view: ViewSegment): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKey(teamSlug), view);
  } catch {
    // ignore storage failures (private mode, quota)
  }
}

export function recallScopeView(teamSlug: string | null): ViewSegment | null {
  if (typeof window === "undefined") return null;
  try {
    const v = window.localStorage.getItem(storageKey(teamSlug));
    if (v && (VIEW_SEGMENTS as readonly string[]).includes(v)) {
      return v as ViewSegment;
    }
  } catch {
    // ignore
  }
  return null;
}
