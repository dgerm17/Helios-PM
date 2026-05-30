import type {
  Activity,
  Block,
  BuildRecord,
  CalendarEvent,
  DrawingReview,
  Milestone,
  Page,
  Project,
  Subsystem,
  Subteam,
  TaskComment,
  TaskDependency,
  TaskRow,
  User,
  Vendor,
} from "@helios/pm-ui";
import { create } from "zustand";
import { embedSubteams } from "./subteamEmbed";

// Per-project snapshot of the working arrays. The store keeps one of these
// projected into its flat top-level fields (the active project) so every
// existing view/selector keeps reading the flat fields unchanged.
export interface ProjectData {
  tasks: TaskRow[];
  subteams: Subteam[];
  subsystems: Subsystem[];
  users: User[];
  dependencies: TaskDependency[];
  milestones: Milestone[];
  pages: Page[];
  blocks: Block[];
  activity: Activity[];
  vendors: Vendor[];
  comments: TaskComment[];
  buildRecords: BuildRecord[];
  events: CalendarEvent[];
}

export interface BaselineOrg {
  subteams: ReadonlyArray<Subteam>;
  subsystems: ReadonlyArray<Subsystem>;
  users: ReadonlyArray<User>;
}

interface HydrateInput {
  projects: ReadonlyArray<Project>;
  projectData: Record<string, ProjectData>;
  activeProjectId: string;
  currentUserId: string;
  baselineOrg: BaselineOrg;
}

// Snapshot the active flat fields back into a ProjectData record.
function snapshotFlat(s: PmState): ProjectData {
  return {
    tasks: s.tasks,
    subteams: s.subteams,
    subsystems: s.subsystems,
    users: s.users,
    dependencies: s.dependencies,
    milestones: s.milestones,
    pages: s.pages,
    blocks: s.blocks,
    activity: s.activity,
    vendors: s.vendors,
    comments: s.comments,
    buildRecords: s.buildRecords,
    events: s.events,
  };
}

// Load a ProjectData record into the flat fields (fresh array instances so
// later mutations never alias another project's stored arrays).
function loadFlat(d: ProjectData) {
  return {
    tasks: [...d.tasks],
    subteams: [...d.subteams],
    subsystems: [...d.subsystems],
    users: [...d.users],
    dependencies: [...d.dependencies],
    milestones: [...d.milestones],
    pages: [...d.pages],
    blocks: [...d.blocks],
    activity: [...d.activity],
    vendors: [...d.vendors],
    comments: [...d.comments],
    buildRecords: [...d.buildRecords],
    events: [...d.events],
  };
}

// A brand-new project keeps the org structure (subteams/subsystems/users) but
// starts with no tasks, pages, vendors, etc.
function emptyProjectData(org: BaselineOrg): ProjectData {
  return {
    tasks: [],
    subteams: org.subteams.map((x) => ({ ...x })),
    subsystems: org.subsystems.map((x) => ({ ...x })),
    users: org.users.map((x) => ({ ...x })),
    dependencies: [],
    milestones: [],
    pages: [],
    blocks: [],
    activity: [],
    vendors: [],
    comments: [],
    buildRecords: [],
    events: [],
  };
}

// --- Browser persistence ----------------------------------------------------
// Only the projects list (names + created), the active project id, and renames
// persist. Per-project data edits intentionally do not (seed re-hydrates).

const ACTIVE_PROJECT_KEY = "helios:activeProject";
const PROJECTS_KEY = "helios:projects";

function persistActiveProject(id: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ACTIVE_PROJECT_KEY, id);
  } catch {
    // ignore storage failures (private mode, quota)
  }
}

function persistProjects(projects: Project[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
  } catch {
    // ignore
  }
}

export function readPersistedActiveProject(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(ACTIVE_PROJECT_KEY);
  } catch {
    return null;
  }
}

export function readPersistedProjects(): Project[] | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PROJECTS_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    const ok = parsed.every(
      (p) =>
        p &&
        typeof p === "object" &&
        typeof (p as Project).id === "string" &&
        typeof (p as Project).name === "string",
    );
    if (!ok) return null;
    return parsed.map((p) => ({
      id: (p as Project).id,
      name: (p as Project).name,
      description: (p as Project).description ?? null,
    }));
  } catch {
    return null;
  }
}

interface PmState {
  hydrated: boolean;
  projectId: string;
  currentUserId: string;

  // Multi-project support. The flat fields below mirror the active project.
  projects: Project[];
  activeProjectId: string;
  projectData: Record<string, ProjectData>;
  baselineOrg: BaselineOrg;

  tasks: TaskRow[];
  subteams: Subteam[];
  subsystems: Subsystem[];
  users: User[];
  dependencies: TaskDependency[];
  milestones: Milestone[];
  pages: Page[];
  blocks: Block[];
  activity: Activity[];
  vendors: Vendor[];
  comments: TaskComment[];
  buildRecords: BuildRecord[];
  events: CalendarEvent[];

  // UI state: the task whose detail sheet is open, or null
  selectedTaskId: string | null;
  selectTask: (id: string | null) => void;

  // Per-view memory of the most recently viewed milestone for the details popover
  selectedMilestoneId: string | null;
  selectMilestone: (id: string | null) => void;

  // Calendar countdown dim toggles — milestone IDs that the user has dimmed
  dimmedMilestoneIds: Set<string>;
  toggleMilestoneDim: (id: string) => void;

  hydrate: (input: HydrateInput) => void;

  // Project actions
  setActiveProject: (id: string) => void;
  addProject: (name: string, description?: string) => void;
  renameProject: (id: string, patch: { name?: string; description?: string | null }) => void;
  // Reconcile browser-persisted project list + active id over the seed.
  reconcilePersisted: (persisted: {
    projects?: Project[];
    activeProjectId?: string;
  }) => void;

  // Subteam mutations
  addSubteam: (subteam: Subteam) => void;
  updateSubteam: (id: string, patch: Partial<Subteam>) => void;
  deleteSubteam: (id: string) => void;

  // Subsystem mutations
  addSubsystem: (subsystem: Subsystem) => void;
  updateSubsystem: (id: string, patch: Partial<Subsystem>) => void;
  deleteSubsystem: (id: string) => void;

  // Replace the shared org (subteams + users) with live Vault data, leaving
  // tasks in place. Used by <PmOrgSync> when a live connection is present so
  // the sidebar, pickers, and filters reflect the real backend org.
  setLiveOrg: (org: {
    subteams: Subteam[];
    users: User[];
    currentUserId?: string | null;
  }) => void;

  // Task mutations
  addTask: (task: TaskRow) => void;
  updateTask: (id: string, patch: Partial<TaskRow>) => void;
  deleteTask: (id: string) => void;

  // Dependency mutations
  addDependency: (dep: TaskDependency) => void;
  removeDependency: (predecessorId: string, successorId: string) => void;

  // Block mutations
  updateBlock: (id: string, patch: Partial<Block>) => void;

  // Milestone mutations
  addMilestone: (m: Milestone) => void;
  updateMilestone: (id: string, patch: Partial<Milestone>) => void;
  deleteMilestone: (id: string) => void;

  // Vendor mutations (Build workspace)
  addVendor: (v: Vendor) => void;
  updateVendor: (id: string, patch: Partial<Vendor>) => void;
  deleteVendor: (id: string) => void;

  // Comment mutations
  addComment: (c: TaskComment) => void;
  deleteComment: (id: string) => void;

  // Calendar event mutations
  addEvent: (e: CalendarEvent) => void;
  updateEvent: (id: string, patch: Partial<CalendarEvent>) => void;
  deleteEvent: (id: string) => void;

  // Build record mutations (part file / drawing / review)
  updateBuildRecord: (taskId: string, patch: Partial<BuildRecord>) => void;
  reviewDrawing: (taskId: string, review: DrawingReview) => void;
}

function logActivity(
  state: PmState,
  partial: Omit<Activity, "id" | "created_at" | "project_id" | "actor_id">,
): Activity[] {
  const entry: Activity = {
    id: crypto.randomUUID(),
    project_id: state.projectId,
    actor_id: state.currentUserId || null,
    created_at: new Date().toISOString(),
    ...partial,
  };
  return [entry, ...state.activity].slice(0, 250);
}

function subteamsForTask(task: TaskRow | undefined): string[] {
  return task ? [...task.subteam_ids] : [];
}

export const usePmStore = create<PmState>((set) => ({
  hydrated: false,
  projectId: "",
  currentUserId: "",
  projects: [],
  activeProjectId: "",
  projectData: {},
  baselineOrg: { subteams: [], subsystems: [], users: [] },
  tasks: [],
  subteams: [],
  subsystems: [],
  users: [],
  dependencies: [],
  milestones: [],
  pages: [],
  blocks: [],
  activity: [],
  vendors: [],
  comments: [],
  buildRecords: [],
  events: [],

  selectedTaskId: null,
  selectTask: (id) => set({ selectedTaskId: id }),

  selectedMilestoneId: null,
  selectMilestone: (id) => set({ selectedMilestoneId: id }),

  dimmedMilestoneIds: new Set<string>(),
  toggleMilestoneDim: (id) =>
    set((s) => {
      const next = new Set(s.dimmedMilestoneIds);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return { dimmedMilestoneIds: next };
    }),

  hydrate: (input) =>
    set(() => {
      const active =
        input.projectData[input.activeProjectId] ??
        emptyProjectData(input.baselineOrg);
      return {
        hydrated: true,
        projectId: input.activeProjectId,
        activeProjectId: input.activeProjectId,
        currentUserId: input.currentUserId,
        projects: input.projects.map((p) => ({ ...p })),
        projectData: input.projectData,
        baselineOrg: {
          subteams: [...input.baselineOrg.subteams],
          subsystems: [...input.baselineOrg.subsystems],
          users: [...input.baselineOrg.users],
        },
        ...loadFlat(active),
      };
    }),

  setActiveProject: (id) =>
    set((s) => {
      if (id === s.activeProjectId) return {};
      const target = s.projectData[id];
      if (!target) return {};
      const projectData = { ...s.projectData, [s.activeProjectId]: snapshotFlat(s) };
      persistActiveProject(id);
      return {
        projectData,
        activeProjectId: id,
        projectId: id,
        selectedTaskId: null,
        selectedMilestoneId: null,
        ...loadFlat(target),
      };
    }),

  addProject: (name, description) =>
    set((s) => {
      const id = crypto.randomUUID();
      const project: Project = {
        id,
        name: name.trim() || "Untitled project",
        description: description?.trim() || null,
      };
      const data = emptyProjectData(s.baselineOrg);
      const projects = [...s.projects, project];
      const projectData = {
        ...s.projectData,
        [s.activeProjectId]: snapshotFlat(s),
        [id]: data,
      };
      persistProjects(projects);
      persistActiveProject(id);
      return {
        projects,
        projectData,
        activeProjectId: id,
        projectId: id,
        selectedTaskId: null,
        selectedMilestoneId: null,
        ...loadFlat(data),
      };
    }),

  renameProject: (id, patch) =>
    set((s) => {
      const projects = s.projects.map((p) =>
        p.id === id ? { ...p, ...patch } : p,
      );
      persistProjects(projects);
      return { projects };
    }),

  reconcilePersisted: (persisted) =>
    set((s) => {
      let projects = s.projects;
      let projectData = s.projectData;

      if (persisted.projects && persisted.projects.length > 0) {
        const nextData: Record<string, ProjectData> = { ...s.projectData };
        const merged: Project[] = [];
        const seen = new Set<string>();
        for (const p of persisted.projects) {
          merged.push({ id: p.id, name: p.name, description: p.description ?? null });
          seen.add(p.id);
          if (!nextData[p.id]) {
            // User-created project (its data is not persisted) → recreate empty.
            nextData[p.id] = emptyProjectData(s.baselineOrg);
          }
        }
        // Keep any seed projects missing from the persisted list.
        for (const p of s.projects) {
          if (!seen.has(p.id)) merged.push(p);
        }
        projects = merged;
        projectData = nextData;
      }

      const targetId = persisted.activeProjectId;
      const target = targetId ? projectData[targetId] : undefined;
      if (targetId && target && targetId !== s.activeProjectId) {
        const snapshot = { ...projectData, [s.activeProjectId]: snapshotFlat(s) };
        return {
          projects,
          projectData: snapshot,
          activeProjectId: targetId,
          projectId: targetId,
          selectedTaskId: null,
          selectedMilestoneId: null,
          ...loadFlat(target),
        };
      }

      return { projects, projectData };
    }),

  setLiveOrg: ({ subteams, users, currentUserId }) =>
    set((s) => ({
      subteams,
      users,
      baselineOrg: { ...s.baselineOrg, subteams, users },
      currentUserId: currentUserId ?? s.currentUserId,
    })),

  addSubteam: (subteam) =>
    set((s) => ({
      subteams: [...s.subteams, subteam],
      activity: logActivity(s, {
        action: "created",
        target_type: "subteam",
        target_id: subteam.id,
        target_name: subteam.name,
        subteam_ids: [subteam.id],
        payload: { code: subteam.code },
      }),
    })),

  updateSubteam: (id, patch) =>
    set((s) => {
      const current = s.subteams.find((x) => x.id === id);
      if (!current) return {};
      const next: Subteam = { ...current, ...patch };
      const subteams = s.subteams.map((x) => (x.id === id ? next : x));
      return {
        subteams,
        // Tasks embed copies of their member subteams — re-embed any task that
        // includes this subteam (as primary or as an additional member).
        tasks: s.tasks.map((t) =>
          t.subteam_ids.includes(id)
            ? { ...t, ...embedSubteams(t.subteam_ids, subteams) }
            : t,
        ),
        activity: logActivity(s, {
          action: "updated",
          target_type: "subteam",
          target_id: id,
          target_name: next.name,
          subteam_ids: [id],
          payload: patch,
        }),
      };
    }),

  deleteSubteam: (id) =>
    set((s) => {
      const removed = s.subteams.find((x) => x.id === id);
      if (!removed) return {};
      const subteams = s.subteams.filter((x) => x.id !== id);

      // Tasks: drop this subteam from membership. A task is removed only if it
      // had no other subteam (single-subteam tasks behave exactly as before);
      // multi-subteam tasks survive with the id stripped and re-embedded.
      const removedTaskIds = new Set<string>();
      const keptTasks: TaskRow[] = [];
      for (const t of s.tasks) {
        if (!t.subteam_ids.includes(id)) {
          keptTasks.push(t);
          continue;
        }
        const nextIds = t.subteam_ids.filter((x) => x !== id);
        if (nextIds.length === 0) {
          removedTaskIds.add(t.id);
          continue;
        }
        keptTasks.push({ ...t, subteam_ids: nextIds, ...embedSubteams(nextIds, subteams) });
      }

      // Subsystems: drop the subteam; remove a subsystem only if it becomes
      // unowned. Reparent children of any removed subsystem to its parent.
      const subsystems = s.subsystems
        .map((x) =>
          x.subteam_ids.includes(id)
            ? { ...x, subteam_ids: x.subteam_ids.filter((y) => y !== id) }
            : x,
        )
        .filter((x) => x.subteam_ids.length > 0);
      const keptSubsystemIds = new Set(subsystems.map((x) => x.id));

      return {
        subteams,
        subsystems,
        // Tasks whose subsystem was fully removed lose the subsystem assignment.
        tasks: keptTasks.map((t) =>
          t.subsystem_id && !keptSubsystemIds.has(t.subsystem_id)
            ? { ...t, subsystem_id: null, subsystem: null }
            : t,
        ),
        dependencies: s.dependencies.filter(
          (d) =>
            !removedTaskIds.has(d.predecessor_id) &&
            !removedTaskIds.has(d.successor_id),
        ),
        pages: s.pages.map((p) =>
          p.subteam_id === id ? { ...p, subteam_id: null } : p,
        ),
        activity: logActivity(s, {
          action: "deleted",
          target_type: "subteam",
          target_id: id,
          target_name: removed.name,
          subteam_ids: [id],
          payload: null,
        }),
      };
    }),

  addSubsystem: (subsystem) =>
    set((s) => ({
      subsystems: [...s.subsystems, subsystem],
      activity: logActivity(s, {
        action: "created",
        target_type: "subsystem",
        target_id: subsystem.id,
        target_name: subsystem.name,
        subteam_ids: subsystem.subteam_ids,
        payload: { code: subsystem.code },
      }),
    })),

  updateSubsystem: (id, patch) =>
    set((s) => {
      const current = s.subsystems.find((x) => x.id === id);
      if (!current) return {};
      const next: Subsystem = { ...current, ...patch };
      return {
        subsystems: s.subsystems.map((x) => (x.id === id ? next : x)),
        // Tasks embed a copy of their subsystem — re-embed the updated record.
        tasks: s.tasks.map((t) =>
          t.subsystem_id === id ? { ...t, subsystem: next } : t,
        ),
        activity: logActivity(s, {
          action: "updated",
          target_type: "subsystem",
          target_id: id,
          target_name: next.name,
          subteam_ids: next.subteam_ids,
          payload: patch,
        }),
      };
    }),

  deleteSubsystem: (id) =>
    set((s) => {
      const removed = s.subsystems.find((x) => x.id === id);
      if (!removed) return {};
      return {
        // Drop it; reparent any child subsystems to the removed node's parent
        // so a subassembly delete doesn't orphan its children.
        subsystems: s.subsystems
          .filter((x) => x.id !== id)
          .map((x) =>
            x.parent_subsystem_id === id
              ? { ...x, parent_subsystem_id: removed.parent_subsystem_id }
              : x,
          ),
        // Tasks keep existing; they just lose the subsystem assignment.
        tasks: s.tasks.map((t) =>
          t.subsystem_id === id
            ? { ...t, subsystem_id: null, subsystem: null }
            : t,
        ),
        activity: logActivity(s, {
          action: "deleted",
          target_type: "subsystem",
          target_id: id,
          target_name: removed.name,
          subteam_ids: removed.subteam_ids,
          payload: null,
        }),
      };
    }),

  addTask: (task) =>
    set((s) => {
      // Normalize embedded subteam fields from subteam_ids so callers only need
      // to set membership (primary + embedded copies are derived here).
      const normalized: TaskRow = { ...task, ...embedSubteams(task.subteam_ids, s.subteams) };
      return {
        tasks: [normalized, ...s.tasks],
        activity: logActivity(s, {
          action: "created",
          target_type: "task",
          target_id: normalized.id,
          target_name: normalized.title,
          subteam_ids: subteamsForTask(normalized),
          payload: { type: normalized.type },
        }),
      };
    }),

  updateTask: (id, patch) =>
    set((s) => {
      const current = s.tasks.find((t) => t.id === id);
      if (!current) return {};
      const next: TaskRow = { ...current, ...patch };

      // Re-embed subteam membership when it changes. Prefer the multi-subteam
      // `subteam_ids`; fall back to a single `subteam_id` patch (legacy callers).
      if (patch.subteam_ids !== undefined) {
        const e = embedSubteams(patch.subteam_ids, s.subteams);
        next.subteam_id = e.subteam_id;
        next.subteam = e.subteam;
        next.subteams = e.subteams;
      } else if (patch.subteam_id !== undefined) {
        const e = embedSubteams([patch.subteam_id], s.subteams);
        next.subteam_id = e.subteam_id;
        next.subteam = e.subteam;
        next.subteams = e.subteams;
      }
      if (patch.subsystem_id !== undefined) {
        next.subsystem = s.subsystems.find((x) => x.id === patch.subsystem_id) ?? null;
      }
      if (patch.owner_id !== undefined) {
        next.owner = s.users.find((x) => x.id === patch.owner_id) ?? null;
      }

      const tasks = s.tasks.map((t) => (t.id === id ? next : t));

      const statusChanged =
        patch.status !== undefined && patch.status !== current.status;

      const activity = statusChanged
        ? logActivity(s, {
            action: "status_changed",
            target_type: "task",
            target_id: id,
            target_name: next.title,
            subteam_ids: subteamsForTask(next),
            payload: { from: current.status, to: next.status },
          })
        : logActivity(s, {
            action: "updated",
            target_type: "task",
            target_id: id,
            target_name: next.title,
            subteam_ids: subteamsForTask(next),
            payload: patch,
          });

      return { tasks, activity };
    }),

  deleteTask: (id) =>
    set((s) => {
      const removed = s.tasks.find((t) => t.id === id);
      if (!removed) return {};
      return {
        tasks: s.tasks.filter((t) => t.id !== id),
        dependencies: s.dependencies.filter(
          (d) => d.predecessor_id !== id && d.successor_id !== id,
        ),
        activity: logActivity(s, {
          action: "deleted",
          target_type: "task",
          target_id: id,
          target_name: removed.title,
          subteam_ids: subteamsForTask(removed),
          payload: null,
        }),
      };
    }),

  addDependency: (dep) =>
    set((s) => {
      if (dep.predecessor_id === dep.successor_id) return {};
      const exists = s.dependencies.some(
        (d) =>
          d.predecessor_id === dep.predecessor_id &&
          d.successor_id === dep.successor_id,
      );
      if (exists) return {};
      const reverseExists = s.dependencies.some(
        (d) =>
          d.predecessor_id === dep.successor_id &&
          d.successor_id === dep.predecessor_id,
      );
      if (reverseExists) return {};

      const pred = s.tasks.find((t) => t.id === dep.predecessor_id);
      const succ = s.tasks.find((t) => t.id === dep.successor_id);
      const teams = new Set<string>();
      if (pred) teams.add(pred.subteam_id);
      if (succ) teams.add(succ.subteam_id);

      return {
        dependencies: [...s.dependencies, dep],
        activity: logActivity(s, {
          action: "linked",
          target_type: "task_dependency",
          target_id: dep.successor_id,
          target_name: succ ? succ.title : null,
          subteam_ids: [...teams],
          payload: { predecessor: pred?.title ?? null },
        }),
      };
    }),

  removeDependency: (predecessorId, successorId) =>
    set((s) => {
      const exists = s.dependencies.some(
        (d) =>
          d.predecessor_id === predecessorId && d.successor_id === successorId,
      );
      if (!exists) return {};
      const pred = s.tasks.find((t) => t.id === predecessorId);
      const succ = s.tasks.find((t) => t.id === successorId);
      const teams = new Set<string>();
      if (pred) teams.add(pred.subteam_id);
      if (succ) teams.add(succ.subteam_id);
      return {
        dependencies: s.dependencies.filter(
          (d) =>
            !(d.predecessor_id === predecessorId && d.successor_id === successorId),
        ),
        activity: logActivity(s, {
          action: "unlinked",
          target_type: "task_dependency",
          target_id: successorId,
          target_name: succ ? succ.title : null,
          subteam_ids: [...teams],
          payload: { predecessor: pred?.title ?? null },
        }),
      };
    }),

  updateBlock: (id, patch) =>
    set((s) => ({
      blocks: s.blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)),
    })),

  addMilestone: (m) =>
    set((s) => ({
      milestones: [...s.milestones, m].sort((a, b) =>
        a.target_date.localeCompare(b.target_date),
      ),
      activity: logActivity(s, {
        action: "created",
        target_type: "milestone",
        target_id: m.id,
        target_name: m.name,
        subteam_ids: [],
        payload: { date: m.target_date, type: m.type },
      }),
    })),

  updateMilestone: (id, patch) =>
    set((s) => {
      const current = s.milestones.find((x) => x.id === id);
      if (!current) return {};
      const next = { ...current, ...patch };
      return {
        milestones: s.milestones.map((m) => (m.id === id ? next : m)),
        activity: logActivity(s, {
          action: "updated",
          target_type: "milestone",
          target_id: id,
          target_name: next.name,
          subteam_ids: [],
          payload: patch,
        }),
      };
    }),

  deleteMilestone: (id) =>
    set((s) => {
      const removed = s.milestones.find((x) => x.id === id);
      if (!removed) return {};
      return {
        milestones: s.milestones.filter((m) => m.id !== id),
        activity: logActivity(s, {
          action: "deleted",
          target_type: "milestone",
          target_id: id,
          target_name: removed.name,
          subteam_ids: [],
          payload: null,
        }),
      };
    }),

  addVendor: (v) =>
    set((s) => ({
      vendors: [...s.vendors, v].sort((a, b) => a.name.localeCompare(b.name)),
      activity: logActivity(s, {
        action: "created",
        target_type: "vendor",
        target_id: v.id,
        target_name: v.name,
        subteam_ids: [],
        payload: { category: v.category },
      }),
    })),

  updateVendor: (id, patch) =>
    set((s) => {
      const current = s.vendors.find((x) => x.id === id);
      if (!current) return {};
      const next = { ...current, ...patch };
      return {
        vendors: s.vendors
          .map((v) => (v.id === id ? next : v))
          .sort((a, b) => a.name.localeCompare(b.name)),
        activity: logActivity(s, {
          action: "updated",
          target_type: "vendor",
          target_id: id,
          target_name: next.name,
          subteam_ids: [],
          payload: patch,
        }),
      };
    }),

  deleteVendor: (id) =>
    set((s) => {
      const removed = s.vendors.find((x) => x.id === id);
      if (!removed) return {};
      return {
        vendors: s.vendors.filter((v) => v.id !== id),
        activity: logActivity(s, {
          action: "deleted",
          target_type: "vendor",
          target_id: id,
          target_name: removed.name,
          subteam_ids: [],
          payload: null,
        }),
      };
    }),

  addComment: (c) =>
    set((s) => ({ comments: [c, ...s.comments] })),

  deleteComment: (id) =>
    set((s) => ({ comments: s.comments.filter((c) => c.id !== id) })),

  addEvent: (e) =>
    set((s) => ({
      events: [...s.events, e].sort((a, b) => a.date.localeCompare(b.date)),
    })),

  updateEvent: (id, patch) =>
    set((s) => ({
      events: s.events
        .map((e) => (e.id === id ? { ...e, ...patch } : e))
        .sort((a, b) => a.date.localeCompare(b.date)),
    })),

  deleteEvent: (id) =>
    set((s) => ({ events: s.events.filter((e) => e.id !== id) })),

  updateBuildRecord: (taskId, patch) =>
    set((s) => {
      const exists = s.buildRecords.some((b) => b.task_id === taskId);
      const buildRecords = exists
        ? s.buildRecords.map((b) => (b.task_id === taskId ? { ...b, ...patch } : b))
        : [
            ...s.buildRecords,
            {
              task_id: taskId,
              part_file: null,
              drawing_file: null,
              drawing_review: "not_submitted" as DrawingReview,
              ...patch,
            },
          ];
      return { buildRecords };
    }),

  reviewDrawing: (taskId, review) =>
    set((s) => {
      const task = s.tasks.find((t) => t.id === taskId);
      const exists = s.buildRecords.some((b) => b.task_id === taskId);
      const buildRecords = exists
        ? s.buildRecords.map((b) =>
            b.task_id === taskId ? { ...b, drawing_review: review } : b,
          )
        : [
            ...s.buildRecords,
            {
              task_id: taskId,
              part_file: null,
              drawing_file: null,
              drawing_review: review,
            },
          ];
      return {
        buildRecords,
        activity: logActivity(s, {
          action: "reviewed",
          target_type: "task",
          target_id: taskId,
          target_name: task ? task.title : null,
          subteam_ids: subteamsForTask(task),
          payload: { drawing_review: review },
        }),
      };
    }),
}));

// ---------------------------------------------------------------------------
// Helpers used by the per-subteam view scope rule:
//   "show all tasks in this subteam, plus any external tasks that participate
//    in a dependency with a task in this subteam — marked as either prerequisite
//    of, or dependent on, the subteam's work."
// ---------------------------------------------------------------------------

export type CrossTeamRelation = "owned" | "prerequisite_of_team" | "dependent_on_team";

export interface ScopedTask {
  task: TaskRow;
  relation: CrossTeamRelation;
  // The subteam's task(s) that this external task connects to, when relation
  // is prerequisite_of_team or dependent_on_team. Empty for "owned".
  bridgeTaskIds: string[];
}

export function scopeTasksToSubteam(
  tasks: ReadonlyArray<TaskRow>,
  dependencies: ReadonlyArray<TaskDependency>,
  subteamId: string,
): ScopedTask[] {
  const ownedIds = new Set(
    tasks.filter((t) => t.subteam_ids.includes(subteamId)).map((t) => t.id),
  );

  const out = new Map<string, ScopedTask>();
  // Own tasks first
  for (const t of tasks) {
    if (t.subteam_ids.includes(subteamId)) {
      out.set(t.id, { task: t, relation: "owned", bridgeTaskIds: [] });
    }
  }
  // External tasks tied via dependencies
  for (const d of dependencies) {
    const predOwned = ownedIds.has(d.predecessor_id);
    const succOwned = ownedIds.has(d.successor_id);

    if (predOwned && !succOwned) {
      // Successor is external, depends on us → external is "dependent on team"
      const extTask = tasks.find((t) => t.id === d.successor_id);
      if (extTask) {
        const existing = out.get(extTask.id);
        if (existing) {
          if (!existing.bridgeTaskIds.includes(d.predecessor_id))
            existing.bridgeTaskIds.push(d.predecessor_id);
        } else {
          out.set(extTask.id, {
            task: extTask,
            relation: "dependent_on_team",
            bridgeTaskIds: [d.predecessor_id],
          });
        }
      }
    } else if (succOwned && !predOwned) {
      // Predecessor is external, we depend on it → external is "prerequisite of team"
      const extTask = tasks.find((t) => t.id === d.predecessor_id);
      if (extTask) {
        const existing = out.get(extTask.id);
        if (existing) {
          if (!existing.bridgeTaskIds.includes(d.successor_id))
            existing.bridgeTaskIds.push(d.successor_id);
        } else {
          out.set(extTask.id, {
            task: extTask,
            relation: "prerequisite_of_team",
            bridgeTaskIds: [d.successor_id],
          });
        }
      }
    }
  }
  return [...out.values()];
}

// Selectors
export const selectChildTasks = (state: PmState, parentId: string) =>
  state.tasks.filter((t) => t.parent_task_id === parentId);

export const selectRootTasks = (state: PmState) =>
  state.tasks.filter((t) => t.parent_task_id === null);

// Comments for a task, newest first.
export const selectComments = (state: PmState, taskId: string) =>
  state.comments
    .filter((c) => c.task_id === taskId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

export const selectBuildRecord = (state: PmState, taskId: string) =>
  state.buildRecords.find((b) => b.task_id === taskId) ?? null;

export type { PmState };
