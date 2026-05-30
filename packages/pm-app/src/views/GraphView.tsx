"use client";

import type { TaskRow, TaskStatus } from "@helios/pm-ui";
import { computeCriticalPath, taskOutline } from "@helios/pm-ui";
import {
  Background,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  Panel,
  PanOnScrollMode,
  Position,
  ReactFlow,
  ReactFlowProvider,
  type Connection,
  type Edge,
  type EdgeChange,
  type Node,
  type NodeChange,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { IconPlus, IconRefresh } from "@tabler/icons-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CreateTaskDialog } from "../components/CreateTaskDialog";
import { Select } from "../components/ui/Select";
import { StatusLegend } from "../components/StatusLegend";
import { TaskFilterBar } from "../components/TaskFilterBar";
import { ViewHeader } from "../components/ViewHeader";
import {
  EMPTY_FILTERS,
  applyHardFilters,
  hasScopeFilters,
  taskMatchesScopeFilters,
  type TaskFilters,
} from "../lib/filters";
import { useScopeFilters, useFilterStore } from "../lib/filterStore";
import { scopeKey } from "../lib/nav";
import {
  scopeTasksToSubteam,
  usePmStore,
  type CrossTeamRelation,
} from "../lib/pmStore";

type GraphSort = "dependency" | "criticality" | "upcoming" | "subteam_asc" | "subteam_desc";

const SORT_LABEL: Record<GraphSort, string> = {
  dependency: "Dependency",
  criticality: "Most critical",
  upcoming: "Upcoming deadline",
  subteam_asc: "Subteam A→Z",
  subteam_desc: "Subteam Z→A",
};

const PRIORITY_RANK: Record<string, number> = { low: 0, medium: 1, high: 2, critical: 3 };

// Comparator for top-to-bottom ordering within each dependency column.
function sortComparator(
  sort: GraphSort,
  critical: Set<string>,
): (a: TaskRow, b: TaskRow) => number {
  switch (sort) {
    case "dependency":
      // Layout already orders columns by dependency depth; within a column keep
      // a stable, readable order by title.
      return (a, b) => a.title.localeCompare(b.title);
    case "criticality":
      return (a, b) => criticalityScore(b, critical) - criticalityScore(a, critical);
    case "upcoming":
      return (a, b) =>
        (a.due_date ?? "9999-12-31").localeCompare(b.due_date ?? "9999-12-31");
    case "subteam_asc":
      return (a, b) => a.subteam.name.localeCompare(b.subteam.name);
    case "subteam_desc":
      return (a, b) => b.subteam.name.localeCompare(a.subteam.name);
  }
}

function criticalityScore(t: TaskRow, critical: Set<string>): number {
  return (critical.has(t.id) ? 100 : 0) + (PRIORITY_RANK[t.priority] ?? 0);
}

const STATUS_DOT: Record<TaskStatus, string> = {
  backlog: "#9097A0",
  designing: "#60A5FA",
  manufacturing: "#FBBF24",
  testing: "#A78BFA",
  needs_review: "#FFC627",
  blocked: "#F87171",
  done: "#34D399",
};

const STATUS_LABEL: Record<TaskStatus, string> = {
  backlog: "Backlog",
  designing: "Designing",
  manufacturing: "Manufacturing",
  testing: "Testing",
  needs_review: "Needs review",
  blocked: "Blocked",
  done: "Done",
};

const NODE_WIDTH = 220;
const NODE_HEIGHT = 96;

interface TaskNodeData extends Record<string, unknown> {
  task: TaskRow;
  isCritical: boolean;
  inSelectedChain: boolean;
  dimmed: boolean;
  highlightCritical: boolean;
  relation: CrossTeamRelation;
}

type TaskNodeType = Node<TaskNodeData, "task">;

const nodeTypes = { task: TaskNode };

function TaskNode({ data }: NodeProps<TaskNodeType>) {
  const { task, isCritical, inSelectedChain, dimmed, highlightCritical, relation } = data;
  const selectTask = usePmStore((s) => s.selectTask);
  const showCritical = highlightCritical && isCritical;
  const isExternal = relation !== "owned";
  const outline = taskOutline(task);

  // Highlighted states (chain / critical) win; otherwise the main border shows
  // the status-outline state (past due, due soon, done, backlog).
  const highlighted = inSelectedChain || showCritical;
  const borderClass = inSelectedChain
    ? "border-asu-gold ring-2 ring-asu-gold/40"
    : showCritical
      ? "border-asu-gold"
      : "";

  // One ribbon segment per member subteam (cross-team tasks show stacked colors;
  // single-subteam tasks show one solid slice).
  const members = task.subteams.length > 0 ? task.subteams : [task.subteam];

  return (
    <div
      className={
        "relative overflow-hidden rounded border-2 bg-helios-panel py-2 pl-4 pr-3 transition-opacity " +
        (dimmed ? "opacity-15 " : isExternal ? "opacity-70 " : "opacity-100 ") +
        borderClass
      }
      style={{
        width: NODE_WIDTH,
        minHeight: NODE_HEIGHT,
        borderColor: highlighted ? undefined : outline.borderColor,
      }}
    >
      {/* Subteam-color ribbon */}
      <div className="absolute inset-y-0 left-0 flex w-1.5 flex-col" aria-hidden>
        {members.map((st, i) => (
          <span
            key={st.id + ":" + i}
            className="flex-1"
            style={{ backgroundColor: st.color ?? "#6B7280" }}
            title={st.name}
          />
        ))}
      </div>

      <Handle type="target" position={Position.Left} style={handleStyle} />
      <Handle type="source" position={Position.Right} style={handleStyle} />

      {/* Header: subteam code(s) + type */}
      <div className="flex items-center gap-1.5">
        <span
          className="truncate text-[10px] font-medium uppercase tracking-widest"
          style={{ color: task.subteam.color ?? "#9097A0" }}
        >
          {task.subteam.code}
          {members.length > 1 ? ` +${members.length - 1}` : ""}
        </span>
        <span className="ml-auto rounded bg-helios-base px-1.5 text-[10px] font-medium uppercase tracking-widest text-helios-dim">
          {task.type}
        </span>
      </div>

      {/* Title */}
      <p
        onClick={() => selectTask(task.id)}
        className={
          "mt-1 cursor-pointer text-xs font-normal leading-snug hover:underline " +
          (isExternal ? "italic text-helios-text/80" : "text-helios-text")
        }
        title="Open task details"
      >
        {task.title}
      </p>

      {/* Status readout (+ subsystem) */}
      <div className="mt-1 flex items-center gap-1.5 text-[10px]">
        <span
          aria-hidden
          className="size-2 shrink-0 rounded-full"
          style={{ backgroundColor: STATUS_DOT[task.status] }}
        />
        <span className="text-helios-text">{STATUS_LABEL[task.status]}</span>
        {task.subsystem ? (
          <span className="truncate text-helios-dim">· {task.subsystem.name}</span>
        ) : null}
      </div>

      {/* Owner + due */}
      <div className="mt-0.5 flex items-center justify-between text-[10px] text-helios-dim">
        <span className="truncate">{task.owner?.name ?? "Unassigned"}</span>
        {task.due_date ? <span className="tabular-nums">{task.due_date}</span> : null}
      </div>
    </div>
  );
}

const handleStyle = {
  width: 8,
  height: 8,
  background: "#5A5F66",
  border: "1px solid #16171B",
};

const COL_GAP = NODE_WIDTH + 110;
const ROW_GAP = NODE_HEIGHT + 28;

// Layered left-to-right layout. The x position of each task is its longest-path
// dependency depth (so prerequisites sit left of dependents). Within each depth
// column, tasks are ordered top-to-bottom by the active sort comparator.
function layeredLayout(
  tasks: ReadonlyArray<TaskRow>,
  edges: ReadonlyArray<{ predecessor_id: string; successor_id: string }>,
  compare: (a: TaskRow, b: TaskRow) => number,
) {
  const ids = new Set(tasks.map((t) => t.id));
  const succs = new Map<string, string[]>();
  const indeg = new Map<string, number>();
  for (const t of tasks) {
    succs.set(t.id, []);
    indeg.set(t.id, 0);
  }
  for (const e of edges) {
    if (ids.has(e.predecessor_id) && ids.has(e.successor_id)) {
      succs.get(e.predecessor_id)!.push(e.successor_id);
      indeg.set(e.successor_id, (indeg.get(e.successor_id) ?? 0) + 1);
    }
  }

  // Longest-path layering via Kahn topological sweep.
  const rank = new Map<string, number>();
  const queue: string[] = [];
  for (const t of tasks) {
    if ((indeg.get(t.id) ?? 0) === 0) {
      rank.set(t.id, 0);
      queue.push(t.id);
    }
  }
  while (queue.length > 0) {
    const id = queue.shift()!;
    const r = rank.get(id) ?? 0;
    for (const s of succs.get(id) ?? []) {
      rank.set(s, Math.max(rank.get(s) ?? 0, r + 1));
      indeg.set(s, (indeg.get(s) ?? 0) - 1);
      if ((indeg.get(s) ?? 0) === 0) queue.push(s);
    }
  }
  for (const t of tasks) if (!rank.has(t.id)) rank.set(t.id, 0); // cycle fallback

  const byRank = new Map<number, TaskRow[]>();
  for (const t of tasks) {
    const r = rank.get(t.id)!;
    const arr = byRank.get(r) ?? [];
    arr.push(t);
    byRank.set(r, arr);
  }

  const positions = new Map<string, { x: number; y: number }>();
  for (const [r, arr] of byRank) {
    arr.sort(compare);
    arr.forEach((t, i) => {
      positions.set(t.id, { x: r * COL_GAP, y: i * ROW_GAP });
    });
  }
  return positions;
}

function ancestors(rootId: string, edges: ReadonlyArray<{ predecessor_id: string; successor_id: string }>) {
  const out = new Set<string>();
  const stack = [rootId];
  while (stack.length > 0) {
    const id = stack.pop()!;
    for (const e of edges) {
      if (e.successor_id === id && !out.has(e.predecessor_id)) {
        out.add(e.predecessor_id);
        stack.push(e.predecessor_id);
      }
    }
  }
  return out;
}

function descendants(rootId: string, edges: ReadonlyArray<{ predecessor_id: string; successor_id: string }>) {
  const out = new Set<string>();
  const stack = [rootId];
  while (stack.length > 0) {
    const id = stack.pop()!;
    for (const e of edges) {
      if (e.predecessor_id === id && !out.has(e.successor_id)) {
        out.add(e.successor_id);
        stack.push(e.successor_id);
      }
    }
  }
  return out;
}

// Transitive reduction for display: drop any direct edge u→v when v is already
// reachable from u through a longer path (u→…→v).
function transitiveReduction<E extends { predecessor_id: string; successor_id: string }>(
  edges: ReadonlyArray<E>,
): E[] {
  const succ = new Map<string, string[]>();
  for (const e of edges) {
    const arr = succ.get(e.predecessor_id) ?? [];
    arr.push(e.successor_id);
    succ.set(e.predecessor_id, arr);
  }

  const cache = new Map<string, Set<string>>();
  function desc(id: string): Set<string> {
    const hit = cache.get(id);
    if (hit) return hit;
    const out = new Set<string>();
    cache.set(id, out);
    for (const s of succ.get(id) ?? []) {
      if (!out.has(s)) {
        out.add(s);
        for (const x of desc(s)) out.add(x);
      }
    }
    return out;
  }

  return edges.filter((e) => {
    for (const w of succ.get(e.predecessor_id) ?? []) {
      if (w !== e.successor_id && desc(w).has(e.successor_id)) return false;
    }
    return true;
  });
}

export interface GraphViewClientProps {
  teamSlug?: string | null;
}

export function GraphViewClient(props: GraphViewClientProps) {
  return (
    <ReactFlowProvider>
      <GraphInner teamSlug={props.teamSlug ?? null} />
    </ReactFlowProvider>
  );
}

function GraphInner({ teamSlug }: { teamSlug: string | null }) {
  const tasks = usePmStore((s) => s.tasks);
  const subteams = usePmStore((s) => s.subteams);
  const subsystems = usePmStore((s) => s.subsystems);
  const users = usePmStore((s) => s.users);
  const deps = usePmStore((s) => s.dependencies);
  const projectId = usePmStore((s) => s.projectId);
  const addTask = usePmStore((s) => s.addTask);
  const addDependency = usePmStore((s) => s.addDependency);
  const removeDependency = usePmStore((s) => s.removeDependency);

  const currentTeam = teamSlug ? subteams.find((s) => s.slug === teamSlug) ?? null : null;

  // Shared filters (Search / Status / Owner / Due + Subteam & Type chips +
  // Dim/Hide), scoped like the other views. The graph keeps its own layout sort
  // separately (local state); the TaskSort in the store is preserved untouched.
  const scope = scopeKey(teamSlug);
  const { filters, sort: tableSort } = useScopeFilters(scope);
  const setScope = useFilterStore((s) => s.set);
  const patchFilters = useCallback(
    (patch: Partial<TaskFilters>) =>
      setScope(scope, { filters: { ...filters, ...patch }, sort: tableSort }),
    [setScope, scope, filters, tableSort],
  );
  const clearFilters = useCallback(
    () => setScope(scope, { filters: EMPTY_FILTERS, sort: tableSort }),
    [setScope, scope, tableSort],
  );

  const filtersActive =
    filters.status.length > 0 ||
    filters.subteamIds.length > 0 ||
    filters.types.length > 0 ||
    filters.ownerIds.length > 0 ||
    filters.dueFrom !== null ||
    filters.dueTo !== null ||
    filters.search.length > 0;

  const scopedRows = useMemo(() => {
    if (!currentTeam) {
      return tasks.map((task) => ({
        task,
        relation: "owned" as CrossTeamRelation,
        bridgeTaskIds: [] as string[],
      }));
    }
    return scopeTasksToSubteam(tasks, deps, currentTeam.id);
  }, [tasks, deps, currentTeam]);

  const visibleTasks = useMemo(() => scopedRows.map((r) => r.task), [scopedRows]);

  const relationByTaskId = useMemo(() => {
    const m = new Map<string, CrossTeamRelation>();
    for (const r of scopedRows) m.set(r.task.id, r.relation);
    return m;
  }, [scopedRows]);

  const [selected, setSelected] = useState<string | null>(null);
  const [highlightCritical, setHighlightCritical] = useState(false);
  const [manualPositions, setManualPositions] = useState<Map<string, { x: number; y: number }>>(new Map());
  const [sort, setSort] = useState<GraphSort>("dependency");
  const [dialogOpen, setDialogOpen] = useState(false);

  const anyScopeActive = hasScopeFilters(filters);

  // Hard filters (status/owner/due/search) always remove a node; scope filters
  // (subteam/type) dim-or-hide per the Dim/Hide toggle.
  const hardFiltered = useMemo(
    () => applyHardFilters(visibleTasks, filters),
    [visibleTasks, filters],
  );
  const effectiveTasks = useMemo(() => {
    if (filters.showMode === "hide" && anyScopeActive) {
      return hardFiltered.filter((t) => taskMatchesScopeFilters(t, filters));
    }
    return hardFiltered;
  }, [hardFiltered, filters, anyScopeActive]);

  // Tasks matching the scope filters — used to decide which nodes to dim.
  const scopeInScope = useMemo(() => {
    const set = new Set<string>();
    for (const t of effectiveTasks) {
      if (taskMatchesScopeFilters(t, filters)) set.add(t.id);
    }
    return set;
  }, [effectiveTasks, filters]);

  const effectiveIds = useMemo(() => new Set(effectiveTasks.map((t) => t.id)), [effectiveTasks]);

  const effectiveDeps = useMemo(
    () => deps.filter((d) => effectiveIds.has(d.predecessor_id) && effectiveIds.has(d.successor_id)),
    [deps, effectiveIds],
  );

  const reducedDeps = useMemo(() => transitiveReduction(effectiveDeps), [effectiveDeps]);

  const critical = useMemo(() => computeCriticalPath(tasks, deps), [tasks, deps]);

  const autoPositions = useMemo(
    () => layeredLayout(effectiveTasks, effectiveDeps, sortComparator(sort, critical)),
    [effectiveTasks, effectiveDeps, sort, critical],
  );

  useEffect(() => {
    const ids = new Set(effectiveTasks.map((t) => t.id));
    setManualPositions((prev) => {
      let changed = false;
      const next = new Map(prev);
      for (const id of next.keys()) {
        if (!ids.has(id)) {
          next.delete(id);
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [effectiveTasks]);

  const chain = useMemo(() => {
    if (!selected) return null;
    const a = ancestors(selected, effectiveDeps);
    const d = descendants(selected, effectiveDeps);
    a.add(selected);
    d.forEach((x) => a.add(x));
    return a;
  }, [selected, effectiveDeps]);

  const nodes: TaskNodeType[] = useMemo(
    () =>
      effectiveTasks.map((t) => {
        const pos = manualPositions.get(t.id) ?? autoPositions.get(t.id) ?? { x: 0, y: 0 };
        const inChain = chain === null ? false : chain.has(t.id);

        let dimmed = false;
        if (chain !== null && !inChain) dimmed = true;
        if (filters.showMode === "dim" && anyScopeActive && !scopeInScope.has(t.id)) dimmed = true;

        return {
          id: t.id,
          type: "task" as const,
          position: pos,
          data: {
            task: t,
            isCritical: critical.has(t.id),
            inSelectedChain: inChain,
            dimmed,
            highlightCritical,
            relation: relationByTaskId.get(t.id) ?? "owned",
          },
          draggable: true,
          selectable: true,
        };
      }),
    [effectiveTasks, manualPositions, autoPositions, critical, chain, highlightCritical, relationByTaskId, anyScopeActive, filters.showMode, scopeInScope],
  );

  const edges: Edge[] = useMemo(
    () =>
      reducedDeps.map((d) => {
        const pred = effectiveTasks.find((t) => t.id === d.predecessor_id);
        const succ = effectiveTasks.find((t) => t.id === d.successor_id);
        const crossTeam = pred && succ && pred.subteam_id !== succ.subteam_id;
        const inChain = chain !== null && chain.has(d.predecessor_id) && chain.has(d.successor_id);
        const onCritical = critical.has(d.predecessor_id) && critical.has(d.successor_id);

        const dimmedByChain = chain !== null && !inChain;
        const dimmedByFilter =
          filters.showMode === "dim" && anyScopeActive &&
          (!scopeInScope.has(d.predecessor_id) || !scopeInScope.has(d.successor_id));

        const dimmed = dimmedByChain || dimmedByFilter;

        let stroke = "#5A5F66";
        if (highlightCritical && onCritical) stroke = "#FFC627";
        else if (inChain) stroke = "#FFC627";
        else if (crossTeam) stroke = "#FB923C";

        const strokeWidth = inChain || (highlightCritical && onCritical) ? 2.5 : crossTeam ? 1.75 : 1.25;

        return {
          id: `${d.predecessor_id}-${d.successor_id}`,
          source: d.predecessor_id,
          target: d.successor_id,
          type: "smoothstep",
          label: d.lag_days > 0 ? `+${d.lag_days}d` : undefined,
          labelBgPadding: [4, 2],
          labelBgBorderRadius: 3,
          labelBgStyle: { fill: "#16171B", stroke: "#2A2C32" },
          labelStyle: { fill: "#9097A0", fontSize: 9, fontWeight: 500 },
          style: { stroke, strokeWidth, opacity: dimmed ? 0.1 : 1 },
          markerEnd: { type: MarkerType.ArrowClosed, color: stroke, width: 18, height: 18 },
          animated: inChain,
        };
      }),
    [reducedDeps, effectiveTasks, chain, critical, highlightCritical, anyScopeActive, filters.showMode, scopeInScope],
  );

  const translateExtent = useMemo<[[number, number], [number, number]]>(() => {
    if (nodes.length === 0) {
      return [
        [-200, -200],
        [200, 200],
      ];
    }
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const n of nodes) {
      minX = Math.min(minX, n.position.x);
      minY = Math.min(minY, n.position.y);
      maxX = Math.max(maxX, n.position.x + NODE_WIDTH);
      maxY = Math.max(maxY, n.position.y + NODE_HEIGHT);
    }
    const PAD = 120;
    return [
      [minX - PAD, minY - PAD],
      [maxX + PAD, maxY + PAD],
    ];
  }, [nodes]);

  const onConnect = useCallback(
    (c: Connection) => {
      if (!c.source || !c.target) return;
      addDependency({
        predecessor_id: c.source,
        successor_id: c.target,
        dep_type: "FS",
        lag_days: 0,
      });
    },
    [addDependency],
  );

  const onNodesChange = useCallback((changes: NodeChange[]) => {
    setManualPositions((prev) => {
      let next = prev;
      let mutated = false;
      for (const change of changes) {
        if (change.type === "position" && change.position) {
          if (!mutated) {
            next = new Map(prev);
            mutated = true;
          }
          next.set(change.id, { x: change.position.x, y: change.position.y });
        }
      }
      return mutated ? next : prev;
    });
  }, []);

  const onEdgesChange = useCallback(
    (changes: EdgeChange[]) => {
      for (const c of changes) {
        if (c.type === "remove") {
          const [predId, succId] = c.id.split("-");
          if (predId && succId) removeDependency(predId, succId);
        }
      }
    },
    [removeDependency],
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      <ViewHeader
        title={currentTeam ? `${currentTeam.name} · Graph` : "Dependency graph"}
        description={
          selected
            ? "Click background to clear the highlighted chain"
            : "Two-finger swipe to pan · ctrl + scroll (or pinch) to zoom · drag between handles to author dependencies"
        }
        actions={
          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-1.5 text-xs font-normal text-helios-dim">
              Sort
              <Select
                size="sm"
                value={sort}
                ariaLabel="Sort"
                className="min-w-[130px]"
                onChange={(v) => {
                  setSort(v as GraphSort);
                  setManualPositions(new Map());
                }}
                options={(Object.keys(SORT_LABEL) as GraphSort[]).map((k) => ({
                  value: k,
                  label: SORT_LABEL[k],
                }))}
              />
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-normal text-helios-dim">
              <input
                type="checkbox"
                checked={highlightCritical}
                onChange={(e) => setHighlightCritical(e.target.checked)}
                className="size-3 accent-asu-gold"
              />
              Highlight critical path
            </label>
            {manualPositions.size > 0 ? (
              <button
                type="button"
                onClick={() => setManualPositions(new Map())}
                className="inline-flex items-center gap-1 rounded border border-helios-line bg-transparent px-2 py-1 text-xs font-normal text-helios-dim hover:bg-helios-base hover:text-helios-text"
              >
                <IconRefresh size={12} strokeWidth={1.5} />
                Reset positions
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setDialogOpen(true)}
              className="inline-flex items-center gap-1.5 rounded bg-asu-maroon px-3 py-1.5 text-sm font-medium text-white hover:bg-asu-maroon/90"
            >
              <IconPlus size={16} strokeWidth={1.5} />
              New task
            </button>
          </div>
        }
      />

      <TaskFilterBar
        filters={filters}
        subteams={subteams}
        users={users}
        active={filtersActive}
        scopedToTeam={currentTeam !== null}
        onPatch={patchFilters}
        onClear={clearFilters}
      />

      <div className="relative min-h-0 flex-1">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          onConnect={onConnect}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onNodeClick={(_e, n) => {
            setSelected(n.id);
          }}
          onPaneClick={() => setSelected(null)}
          fitView
          fitViewOptions={{ padding: 0.2 }}
          translateExtent={translateExtent}
          proOptions={{ hideAttribution: true }}
          deleteKeyCode={["Backspace", "Delete"]}
          panOnScroll
          panOnScrollMode={PanOnScrollMode.Free}
          zoomOnScroll={false}
          zoomOnPinch
          panOnDrag
          style={{ backgroundColor: "#0E0E10" }}
          defaultEdgeOptions={{ type: "smoothstep" }}
        >
          <Background color="#23252B" gap={20} />
          <Controls position="bottom-right" />
          <MiniMap
            pannable
            zoomable
            nodeColor={(n) => {
              const d = (n.data as TaskNodeData | undefined)?.task;
              return d ? STATUS_DOT[d.status] : "#9097A0";
            }}
            maskColor="rgba(14,14,16,0.7)"
            style={{ backgroundColor: "#16171B", border: "1px solid #2A2C32" }}
          />

          <Panel position="top-right" className="!m-3">
            <Legend />
          </Panel>
        </ReactFlow>
      </div>

      <CreateTaskDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onCreate={(task) => {
          const teamPatched =
            currentTeam && !task.subteam_ids.includes(currentTeam.id)
              ? { ...task, subteam_ids: [currentTeam.id, ...task.subteam_ids] }
              : task;
          addTask(teamPatched);
        }}
        projectId={projectId}
        subteams={subteams}
        subsystems={subsystems}
        users={users}
        defaultSubteamId={currentTeam?.id ?? null}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Floating legend (inside the graph viewport)
// ---------------------------------------------------------------------------

function Legend() {
  return (
    <div className="flex w-48 flex-col gap-2 rounded-md border border-helios-line bg-helios-panel/95 px-3 py-2.5 text-[11px] font-normal text-helios-dim shadow-lg backdrop-blur-sm">
      <p className="text-[10px] font-medium uppercase tracking-widest text-helios-text">Legend</p>

      <div className="flex items-center gap-2">
        <span aria-hidden className="block h-px w-6 shrink-0 bg-helios-dim" />
        <span>Within-team edge</span>
      </div>
      <div className="flex items-center gap-2">
        <span aria-hidden className="block h-[1.5px] w-6 shrink-0 bg-orange-400" />
        <span>Cross-team edge</span>
      </div>
      <div className="flex items-center gap-2">
        <span aria-hidden className="block h-[2px] w-6 shrink-0 bg-asu-gold" />
        <span>Selected chain / critical</span>
      </div>

      <div className="my-1 border-t border-helios-line" />

      <div className="flex items-center gap-2">
        <span aria-hidden className="block size-3 shrink-0 rounded border-2 border-helios-line" style={{ borderLeftWidth: 4, borderLeftColor: "#A78BFA" }} />
        <span>Owned task</span>
      </div>
      <div className="flex items-center gap-2">
        <span aria-hidden className="block size-3 shrink-0 rounded border-2 border-helios-line opacity-70" style={{ borderLeftWidth: 4, borderLeftColor: "#FB923C" }} />
        <span>Cross-team task</span>
      </div>
      <div className="flex items-center gap-2">
        <span aria-hidden className="block size-3 shrink-0 rounded border-2 border-asu-gold" />
        <span>On critical path</span>
      </div>

      <div className="my-1 border-t border-helios-line" />

      <StatusLegend className="!text-[11px]" />
    </div>
  );
}
