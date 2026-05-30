"use client";

import type { Subsystem, Subteam } from "@helios/pm-ui";
import {
  IconActivity,
  IconCalendar,
  IconCheck,
  IconChevronDown,
  IconChevronRight,
  IconClipboardList,
  IconColumns3,
  IconFileText,
  IconGraph,
  IconListDetails,
  IconPencil,
  IconPlus,
  IconStack2,
  IconSubtask,
  IconTimeline,
  IconTrash,
  IconTruck,
} from "@tabler/icons-react";
import { useEffect, useRef, useState, type ComponentType } from "react";
import { ProjectDialog } from "./ProjectDialog";
import { SubteamDialog } from "./SubteamDialog";
import { SubsystemDialog } from "./SubsystemDialog";
import { usePmStore } from "../lib/pmStore";
import { usePmDataSource } from "../lib/backend";
import { usePmNav } from "../lib/navContext";
import {
  BUILD_LABELS,
  BUILD_SEGMENTS,
  VIEW_SEGMENTS,
  WORKSPACES,
  WORKSPACE_LABELS,
  buildLocation,
  rememberScopeView,
  viewLocation,
  workspaceHomeLocation,
  type BuildSegment,
  type ViewSegment,
} from "../lib/nav";

type IconComponent = ComponentType<{ size?: number; strokeWidth?: number }>;

interface NavItem {
  view: ViewSegment;
  label: string;
  Icon: IconComponent;
}

const BUILD_ICON: Record<BuildSegment, IconComponent> = {
  desk: IconClipboardList,
  vendors: IconTruck,
  calendar: IconCalendar,
  gantt: IconTimeline,
};

const VIEW_LABEL: Record<ViewSegment, string> = {
  table: "Table",
  board: "Board",
  calendar: "Calendar",
  gantt: "Gantt",
  graph: "Graph",
  pages: "Pages",
  activity: "Activity",
};

const VIEW_ICON: Record<ViewSegment, NavItem["Icon"]> = {
  table: IconListDetails,
  board: IconColumns3,
  calendar: IconCalendar,
  gantt: IconTimeline,
  graph: IconGraph,
  pages: IconFileText,
  activity: IconActivity,
};

export function Sidebar() {
  const { location, navigate } = usePmNav();
  const dataSource = usePmDataSource();
  const subteams = usePmStore((s) => s.subteams);
  const projects = usePmStore((s) => s.projects);
  const activeProjectId = usePmStore((s) => s.activeProjectId);
  const setActiveProject = usePmStore((s) => s.setActiveProject);
  const addProject = usePmStore((s) => s.addProject);
  const renameProject = usePmStore((s) => s.renameProject);
  const addSubteam = usePmStore((s) => s.addSubteam);
  const updateSubteam = usePmStore((s) => s.updateSubteam);
  const deleteSubteam = usePmStore((s) => s.deleteSubteam);
  const subsystems = usePmStore((s) => s.subsystems);
  const addSubsystem = usePmStore((s) => s.addSubsystem);
  const updateSubsystem = usePmStore((s) => s.updateSubsystem);
  const deleteSubsystem = usePmStore((s) => s.deleteSubsystem);

  const activeProject = projects.find((p) => p.id === activeProjectId) ?? null;

  const currentWorkspace = location.workspace;
  const currentBuildSegment = location.buildSegment;
  const currentTeamSlug = location.teamSlug;
  const currentView = location.view;
  const currentTeam = currentTeamSlug
    ? subteams.find((s) => s.slug === currentTeamSlug)
    : null;

  // --- Project switcher popover ---------------------------------------------
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const switcherRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!switcherOpen) return;
    function onPointer(e: MouseEvent) {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setSwitcherOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setSwitcherOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [switcherOpen]);

  // --- Dialog state ----------------------------------------------------------
  const [projectDialogOpen, setProjectDialogOpen] = useState(false);
  const [renamingProjectId, setRenamingProjectId] = useState<string | null>(null);
  const renamingProject = renamingProjectId
    ? (projects.find((p) => p.id === renamingProjectId) ?? null)
    : null;

  const [subteamDialogOpen, setSubteamDialogOpen] = useState(false);
  const [editingSubteam, setEditingSubteam] = useState<Subteam | null>(null);

  // Subsystem management: which subteams are expanded to show their subsystems,
  // plus the create/edit dialog state.
  const [expandedSubteams, setExpandedSubteams] = useState<Set<string>>(
    () => new Set(),
  );
  const [subsystemDialogOpen, setSubsystemDialogOpen] = useState(false);
  const [editingSubsystem, setEditingSubsystem] = useState<Subsystem | null>(null);
  const [newSubsystemSubteamId, setNewSubsystemSubteamId] = useState<string | null>(
    null,
  );

  function openNewProject() {
    setRenamingProjectId(null);
    setProjectDialogOpen(true);
    setSwitcherOpen(false);
  }

  function openRenameProject(id: string) {
    setRenamingProjectId(id);
    setProjectDialogOpen(true);
    setSwitcherOpen(false);
  }

  function openNewSubteam() {
    setEditingSubteam(null);
    setSubteamDialogOpen(true);
  }

  function openEditSubteam(s: Subteam) {
    setEditingSubteam(s);
    setSubteamDialogOpen(true);
  }

  function handleDeleteSubteam(s: Subteam) {
    if (
      window.confirm(
        `Remove ${s.name}? Tasks and subsystems in this subteam will be deleted.`,
      )
    ) {
      deleteSubteam(s.id);
    }
  }

  function toggleSubteamExpanded(id: string) {
    setExpandedSubteams((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function openNewSubsystem(subteamId: string) {
    setEditingSubsystem(null);
    setNewSubsystemSubteamId(subteamId);
    setSubsystemDialogOpen(true);
  }

  function openEditSubsystem(sub: Subsystem) {
    setEditingSubsystem(sub);
    setNewSubsystemSubteamId(sub.subteam_ids[0] ?? null);
    setSubsystemDialogOpen(true);
  }

  function handleDeleteSubsystem(sub: Subsystem) {
    if (
      window.confirm(
        `Remove subsystem ${sub.name}? Tasks assigned to it will keep existing but lose their subsystem.`,
      )
    ) {
      deleteSubsystem(sub.id);
    }
  }

  // Order a subteam's subsystems as a tree: parents first, children indented.
  function orderedSubsystems(subteamId: string): Array<{ sub: Subsystem; depth: number }> {
    const inTeam = subsystems.filter((s) => s.subteam_ids.includes(subteamId));
    const byParent = new Map<string | null, Subsystem[]>();
    for (const s of inTeam) {
      const key = s.parent_subsystem_id ?? null;
      const arr = byParent.get(key);
      if (arr) arr.push(s);
      else byParent.set(key, [s]);
    }
    const out: Array<{ sub: Subsystem; depth: number }> = [];
    const walk = (parent: string | null, depth: number) => {
      const kids = (byParent.get(parent) ?? []).sort((a, b) =>
        a.name.localeCompare(b.name),
      );
      for (const k of kids) {
        out.push({ sub: k, depth });
        walk(k.id, depth + 1);
      }
    };
    walk(null, 0);
    // Safety: include any orphan whose parent isn't in this subteam.
    for (const s of inTeam) {
      if (!out.some((o) => o.sub.id === s.id)) out.push({ sub: s, depth: 0 });
    }
    return out;
  }

  // Switching scope (project ↔ subteam) keeps the current view. We still
  // remember the project-scope view so returning to the Design workspace from
  // Build/Compete reopens the last-used view (workspaceHomeHref).
  useEffect(() => {
    if (currentView) rememberScopeView(null, currentView);
  }, [currentView]);

  // The view a scope link should open: carry whatever view is active now.
  const carryView: ViewSegment = currentView ?? "table";

  return (
    <aside className="flex w-60 shrink-0 flex-col border-r border-helios-line bg-helios-panel">
      {/* Project switcher */}
      <div ref={switcherRef} className="relative border-b border-helios-line">
        <button
          type="button"
          onClick={() => setSwitcherOpen((o) => !o)}
          className="flex w-full items-center justify-between gap-2 px-4 py-4 text-left transition-colors hover:bg-helios-base/30"
        >
          <span className="min-w-0">
            <span className="block text-xs font-medium uppercase tracking-widest text-helios-dim">
              Project
            </span>
            <span className="mt-1 block truncate text-base font-medium text-helios-text">
              {activeProject?.name ?? "—"}
            </span>
            {activeProject?.description ? (
              <span className="block truncate text-xs text-helios-dim">
                {activeProject.description}
              </span>
            ) : null}
          </span>
          <IconChevronDown
            size={16}
            strokeWidth={1.5}
            className={
              "shrink-0 text-helios-dim transition-transform " +
              (switcherOpen ? "rotate-180" : "")
            }
          />
        </button>

        {switcherOpen ? (
          <div className="absolute inset-x-2 top-full z-20 mt-1 overflow-hidden rounded-md border border-helios-line bg-helios-panel shadow-lg">
            <ul className="max-h-64 overflow-y-auto py-1">
              {projects.map((p) => {
                const active = p.id === activeProjectId;
                return (
                  <li key={p.id} className="group flex items-center px-1">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveProject(p.id);
                        setSwitcherOpen(false);
                      }}
                      className={
                        "flex flex-1 items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-sm transition-colors " +
                        (active
                          ? "text-helios-text"
                          : "text-helios-dim hover:bg-helios-base hover:text-helios-text")
                      }
                    >
                      <span className="truncate">{p.name}</span>
                      {active ? (
                        <IconCheck size={14} strokeWidth={1.5} className="shrink-0 text-asu-gold" />
                      ) : null}
                    </button>
                    <button
                      type="button"
                      onClick={() => openRenameProject(p.id)}
                      aria-label={`Rename ${p.name}`}
                      className="rounded p-1 text-helios-dim opacity-0 transition-opacity hover:bg-helios-base hover:text-helios-text group-hover:opacity-100"
                    >
                      <IconPencil size={14} strokeWidth={1.5} />
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="border-t border-helios-line p-1">
              <button
                type="button"
                onClick={openNewProject}
                className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-sm font-normal text-helios-text hover:bg-helios-base"
              >
                <IconPlus size={14} strokeWidth={1.5} />
                New project
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {/* Workspace switcher */}
      <div className="border-b border-helios-line p-2">
        <div className="flex gap-0.5 rounded-md bg-helios-base p-0.5">
          {WORKSPACES.map((ws) => {
            const active = currentWorkspace === ws;
            return (
              <button
                key={ws}
                type="button"
                onClick={() => navigate(workspaceHomeLocation(ws))}
                className={
                  "flex-1 rounded px-2 py-1 text-center text-xs font-medium transition-colors " +
                  (active
                    ? "bg-asu-maroon text-white"
                    : "text-helios-dim hover:bg-helios-panel hover:text-helios-text")
                }
              >
                {WORKSPACE_LABELS[ws]}
              </button>
            );
          })}
        </div>
      </div>

      {currentWorkspace === "design" && (
        <>
          {/* Contextual scope label */}
          <div className="border-b border-helios-line px-4 py-2.5 text-xs font-medium uppercase tracking-widest text-helios-dim">
            Viewing{" "}
            {currentTeam ? (
              <span style={{ color: currentTeam.color ?? "#D8DCE2" }}>
                {currentTeam.name}
              </span>
            ) : (
              <span className="text-helios-text">Project</span>
            )}
          </div>

          <nav className="flex flex-col gap-0.5 px-2 py-3">
            <p className="px-2 pb-1.5 text-xs font-medium uppercase tracking-widest text-helios-dim">
              Views
            </p>
            {VIEW_SEGMENTS.map((view) => {
              const Icon = VIEW_ICON[view];
              const active = currentView === view;
              return (
                <button
                  key={view}
                  type="button"
                  onClick={() => navigate(viewLocation(view, currentTeamSlug))}
                  className={
                    "flex items-center gap-2 rounded px-2 py-1.5 text-left text-sm font-normal transition-colors " +
                    (active
                      ? "bg-helios-base text-helios-text"
                      : "text-helios-dim hover:bg-helios-base/60 hover:text-helios-text")
                  }
                >
                  <Icon size={16} strokeWidth={1.5} />
                  {VIEW_LABEL[view]}
                </button>
              );
            })}
          </nav>

          <div className="mt-2 border-t border-helios-line px-2 py-3">
            <div className="flex items-center justify-between px-2 pb-1.5">
              <p className="text-xs font-medium uppercase tracking-widest text-helios-dim">
                Subteams
              </p>
              <button
                type="button"
                onClick={openNewSubteam}
                aria-label="Add subteam"
                className="rounded p-0.5 text-helios-dim hover:bg-helios-base hover:text-helios-text"
              >
                <IconPlus size={14} strokeWidth={1.5} />
              </button>
            </div>
            <ul className="flex flex-col gap-0.5">
              <li className="flex items-center">
                <button
                  type="button"
                  onClick={() => navigate(viewLocation(carryView, null))}
                  className={
                    "flex flex-1 items-center gap-2 rounded px-2 py-1 text-left text-sm font-normal transition-colors " +
                    (!currentTeamSlug
                      ? "bg-helios-base text-helios-text"
                      : "text-helios-dim hover:bg-helios-base/60 hover:text-helios-text")
                  }
                >
                  <IconStack2 size={14} strokeWidth={1.5} className="shrink-0" />
                  <span className="truncate">All subteams</span>
                </button>
              </li>
              {subteams.map((s) => {
                const active = currentTeamSlug === s.slug;
                const expanded = expandedSubteams.has(s.id);
                const subs = expanded ? orderedSubsystems(s.id) : [];
                return (
                  <li key={s.id} className="flex flex-col">
                    <div className="group flex items-center">
                      <button
                        type="button"
                        onClick={() => toggleSubteamExpanded(s.id)}
                        aria-label={
                          expanded
                            ? `Collapse ${s.name} subsystems`
                            : `Expand ${s.name} subsystems`
                        }
                        aria-expanded={expanded}
                        className="rounded p-0.5 text-helios-dim hover:bg-helios-base hover:text-helios-text"
                      >
                        <IconChevronRight
                          size={13}
                          strokeWidth={1.5}
                          className={"transition-transform " + (expanded ? "rotate-90" : "")}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate(viewLocation(carryView, s.slug))}
                        className={
                          "flex flex-1 items-center gap-2 rounded px-2 py-1 text-left text-sm font-normal transition-colors " +
                          (active
                            ? "bg-helios-base text-helios-text"
                            : "text-helios-dim hover:bg-helios-base/60 hover:text-helios-text")
                        }
                      >
                        <span
                          aria-hidden
                          className="size-2 shrink-0 rounded-full"
                          style={{ backgroundColor: s.color ?? "#6B7280" }}
                        />
                        <span className="truncate">{s.name}</span>
                      </button>
                      <span className="flex items-center opacity-0 transition-opacity group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={() => openEditSubteam(s)}
                          aria-label={`Edit ${s.name}`}
                          className="rounded p-1 text-helios-dim hover:bg-helios-base hover:text-helios-text"
                        >
                          <IconPencil size={13} strokeWidth={1.5} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSubteam(s)}
                          aria-label={`Remove ${s.name}`}
                          className="rounded p-1 text-helios-dim hover:bg-helios-base hover:text-red-400"
                        >
                          <IconTrash size={13} strokeWidth={1.5} />
                        </button>
                      </span>
                    </div>

                    {expanded ? (
                      <ul className="mb-1 ml-5 flex flex-col gap-0.5 border-l border-helios-line/60 pl-1.5">
                        {subs.map(({ sub, depth }) => (
                          <li key={sub.id} className="group/sub flex items-center">
                            <span
                              className="flex flex-1 items-center gap-1.5 truncate rounded px-2 py-1 text-xs text-helios-dim"
                              style={{ paddingLeft: 8 + depth * 12 }}
                            >
                              <IconSubtask
                                size={12}
                                strokeWidth={1.5}
                                className="shrink-0 opacity-70"
                              />
                              <span className="truncate">{sub.name}</span>
                              {sub.code ? (
                                <span className="shrink-0 text-[10px] uppercase tracking-wide text-helios-dim/60">
                                  {sub.code}
                                </span>
                              ) : null}
                              {sub.subteam_ids.length > 1 ? (
                                <span
                                  title={`Shared across ${sub.subteam_ids.length} subteams`}
                                  className="shrink-0 rounded-full bg-asu-gold/15 px-1 text-[9px] font-medium text-asu-gold"
                                >
                                  ×{sub.subteam_ids.length}
                                </span>
                              ) : null}
                            </span>
                            <span className="flex items-center opacity-0 transition-opacity group-hover/sub:opacity-100">
                              <button
                                type="button"
                                onClick={() => openEditSubsystem(sub)}
                                aria-label={`Edit ${sub.name}`}
                                className="rounded p-1 text-helios-dim hover:bg-helios-base hover:text-helios-text"
                              >
                                <IconPencil size={12} strokeWidth={1.5} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteSubsystem(sub)}
                                aria-label={`Remove ${sub.name}`}
                                className="rounded p-1 text-helios-dim hover:bg-helios-base hover:text-red-400"
                              >
                                <IconTrash size={12} strokeWidth={1.5} />
                              </button>
                            </span>
                          </li>
                        ))}
                        <li>
                          <button
                            type="button"
                            onClick={() => openNewSubsystem(s.id)}
                            className="flex w-full items-center gap-1.5 rounded px-2 py-1 text-xs font-normal text-helios-dim hover:bg-helios-base/60 hover:text-helios-text"
                          >
                            <IconPlus size={12} strokeWidth={1.5} />
                            Add subsystem
                          </button>
                        </li>
                      </ul>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
        </>
      )}

      {currentWorkspace === "build" && (
        <nav className="flex flex-col gap-0.5 px-2 py-3">
          <p className="px-2 pb-1.5 text-xs font-medium uppercase tracking-widest text-helios-dim">
            Build
          </p>
          {BUILD_SEGMENTS.map((seg) => {
            const Icon = BUILD_ICON[seg];
            const active = currentBuildSegment === seg;
            return (
              <button
                key={seg}
                type="button"
                onClick={() => navigate(buildLocation(seg))}
                className={
                  "flex items-center gap-2 rounded px-2 py-1.5 text-left text-sm font-normal transition-colors " +
                  (active
                    ? "bg-helios-base text-helios-text"
                    : "text-helios-dim hover:bg-helios-base/60 hover:text-helios-text")
                }
              >
                <Icon size={16} strokeWidth={1.5} />
                {BUILD_LABELS[seg]}
              </button>
            );
          })}
        </nav>
      )}

      {currentWorkspace === "compete" && (
        <div className="px-4 py-3 text-xs text-helios-dim">
          Competition planning is coming soon.
        </div>
      )}

      <div
        className="mt-auto flex items-center gap-1.5 border-t border-helios-line px-4 py-3 text-[10px] text-helios-dim"
        title={
          dataSource === "live"
            ? "Connected to the live Supabase backend (Vault subteams, users, and files)."
            : "No backend connection — running on in-memory seed data."
        }
      >
        <span
          aria-hidden
          className={
            "size-1.5 rounded-full " +
            (dataSource === "live" ? "bg-emerald-400" : "bg-helios-dim")
          }
        />
        {dataSource === "live" ? "Live · Supabase" : "Offline · seed data"}
      </div>

      <ProjectDialog
        open={projectDialogOpen}
        onClose={() => setProjectDialogOpen(false)}
        project={renamingProject}
        onSave={(values) => {
          if (renamingProject) {
            renameProject(renamingProject.id, values);
          } else {
            addProject(values.name, values.description ?? undefined);
          }
        }}
      />

      <SubteamDialog
        open={subteamDialogOpen}
        onClose={() => setSubteamDialogOpen(false)}
        subteam={editingSubteam}
        onSave={(subteam) => {
          if (editingSubteam) {
            updateSubteam(editingSubteam.id, subteam);
          } else {
            addSubteam(subteam);
          }
        }}
      />

      <SubsystemDialog
        open={subsystemDialogOpen}
        onClose={() => setSubsystemDialogOpen(false)}
        subsystem={editingSubsystem}
        subteamId={newSubsystemSubteamId ?? ""}
        subteams={subteams}
        subsystems={subsystems}
        onSave={(sub) => {
          if (editingSubsystem) {
            updateSubsystem(editingSubsystem.id, sub);
          } else {
            addSubsystem(sub);
          }
        }}
      />
    </aside>
  );
}
