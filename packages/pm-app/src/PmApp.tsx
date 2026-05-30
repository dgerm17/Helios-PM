"use client";

import { useEffect, useState } from "react";
import type { SupabaseClient } from "@helios/auth";
import { PmBackendProvider } from "./lib/backend";
import { PmOrgSync } from "./components/PmOrgSync";
import { Sidebar } from "./components/Sidebar";
import { TaskDetailSheet } from "./components/TaskDetailSheet";
import { seedHydrateInput } from "./lib/data";
import { DEFAULT_LOCATION, type PmLocation } from "./lib/nav";
import { PmNavProvider } from "./lib/navContext";
import {
  readPersistedActiveProject,
  readPersistedProjects,
  usePmStore,
} from "./lib/pmStore";
import { ActivityFeedClient } from "./views/ActivityView";
import { BoardViewClient } from "./views/BoardView";
import { CalendarViewClient } from "./views/CalendarView";
import { CompeteView } from "./views/CompeteView";
import { DeskViewClient } from "./views/DeskView";
import { GanttViewClient } from "./views/GanttView";
import { GraphViewClient } from "./views/GraphView";
import { PageListClient } from "./views/PagesListView";
import { PageViewClient } from "./views/PageView";
import { TableViewClient } from "./views/TableView";
import { VendorsViewClient } from "./views/VendorsView";

export interface PmAppProps {
  // Controlled mode (the web app): drive the location from outside (e.g. the
  // browser URL) and receive navigation intents. Omit both for uncontrolled
  // in-memory navigation (the desktop tab).
  location?: PmLocation;
  onNavigate?: (loc: PmLocation) => void;
  // Live backend, supplied by the host. The desktop tab passes the shared
  // Supabase client (it mounts inside <AuthShell>) + the signed-in user id so
  // PM can read the live Vault (pdm.*) tables; the web app omits both and PM
  // runs disconnected on seed data.
  supabaseClient?: SupabaseClient | null;
  currentUserId?: string | null;
}

// Hydrate the in-memory seed store eagerly at module load — before any
// component (server or client) renders. Hydrating during render instead left
// subscribers committed to the empty pre-hydrate snapshot: zustand's
// useSyncExternalStore captures the store state for the render that matches the
// SSR markup (0 tasks) and a mutation during that same render does not schedule
// a re-render, so the views stayed empty until an unrelated store update. Doing
// it at module scope means the very first render already sees the seed.
if (!usePmStore.getState().hydrated) {
  usePmStore.getState().hydrate(seedHydrateInput());
}

// Reconcile any browser-persisted project list / active project after mount.
// This must stay in an effect: localStorage is unavailable during SSR, and a
// post-mount switch is a client-only update that can't cause a hydration
// mismatch.
function useReconcilePersisted() {
  useEffect(() => {
    const projects = readPersistedProjects();
    const activeProjectId = readPersistedActiveProject();
    if (projects || activeProjectId) {
      usePmStore.getState().reconcilePersisted({
        projects: projects ?? undefined,
        activeProjectId: activeProjectId ?? undefined,
      });
    }
  }, []);
}

function ActiveView({ location }: { location: PmLocation }) {
  if (location.workspace === "compete") return <CompeteView />;

  if (location.workspace === "build") {
    switch (location.buildSegment) {
      case "vendors":
        return <VendorsViewClient />;
      case "calendar":
        return <CalendarViewClient manufacturingOnly />;
      case "gantt":
        return <GanttViewClient manufacturingOnly />;
      case "desk":
      default:
        return <DeskViewClient />;
    }
  }

  const teamSlug = location.teamSlug;
  switch (location.view) {
    case "board":
      return <BoardViewClient teamSlug={teamSlug} />;
    case "calendar":
      return <CalendarViewClient teamSlug={teamSlug} />;
    case "gantt":
      return <GanttViewClient teamSlug={teamSlug} />;
    case "graph":
      return <GraphViewClient teamSlug={teamSlug} />;
    case "activity":
      return <ActivityFeedClient teamSlug={teamSlug} />;
    case "pages":
      return location.pageId ? (
        <PageViewClient pageId={location.pageId} teamSlug={teamSlug} />
      ) : (
        <PageListClient teamSlug={teamSlug} />
      );
    case "table":
    default:
      return <TableViewClient teamSlug={teamSlug} />;
  }
}

export function PmApp({
  location: controlledLocation,
  onNavigate,
  supabaseClient = null,
  currentUserId = null,
}: PmAppProps) {
  useReconcilePersisted();

  const [internal, setInternal] = useState<PmLocation>(
    controlledLocation ?? DEFAULT_LOCATION,
  );
  const isControlled = controlledLocation !== undefined;
  const location = isControlled ? controlledLocation : internal;

  const navigate = (loc: PmLocation) => {
    if (!isControlled) setInternal(loc);
    onNavigate?.(loc);
  };

  return (
    <PmBackendProvider client={supabaseClient} currentUserId={currentUserId}>
      <PmOrgSync />
      <PmNavProvider value={{ location, navigate }}>
        <div className="flex h-full min-h-0 w-full bg-helios-base text-helios-text">
          <Sidebar />
          <div className="min-w-0 flex-1 overflow-auto">
            <ActiveView location={location} />
          </div>
        </div>
        <TaskDetailSheet />
      </PmNavProvider>
    </PmBackendProvider>
  );
}
