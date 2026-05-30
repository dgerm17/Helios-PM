"use client";

import type { Project } from "@helios/pm-ui";
import { useEffect, useRef } from "react";
import {
  type BaselineOrg,
  type ProjectData,
  readPersistedActiveProject,
  readPersistedProjects,
  usePmStore,
} from "../lib/pmStore";

export interface StoreHydratorProps {
  projects: ReadonlyArray<Project>;
  projectData: Record<string, ProjectData>;
  activeProjectId: string;
  currentUserId: string;
  baselineOrg: BaselineOrg;
}

export function StoreHydrator(props: StoreHydratorProps) {
  const done = useRef(false);
  if (!done.current && !usePmStore.getState().hydrated) {
    usePmStore.getState().hydrate(props);
    done.current = true;
  }

  // After mount, reconcile browser-persisted project list + active project over
  // the seed. Runs client-only to avoid an SSR mismatch.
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

  return null;
}
