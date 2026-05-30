"use client";

import type { Subsystem, Subteam } from "@helios/pm-ui";
import { IconX } from "@tabler/icons-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { SubteamMultiSelect } from "./SubteamMultiSelect";

// Same palette as SubteamDialog; subsystems usually inherit the subteam color
// (null) but may set a custom hue.
const SWATCHES = [
  "#34D399",
  "#10B981",
  "#F87171",
  "#A78BFA",
  "#22D3EE",
  "#FB923C",
  "#F472B6",
  "#FBBF24",
  "#60A5FA",
  "#8C1D40",
  "#FFC627",
] as const;

const inputClass =
  "w-full rounded border border-helios-line bg-helios-base px-2.5 py-1.5 text-sm text-helios-text " +
  "placeholder:text-helios-dim focus:border-asu-gold focus:outline-none disabled:opacity-60";

const selectClass = inputClass;

function defaultCode(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return words
      .slice(0, 3)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("");
  }
  return name.replace(/[^a-zA-Z0-9]/g, "").slice(0, 3).toUpperCase();
}

export interface SubsystemDialogProps {
  open: boolean;
  onClose: () => void;
  onSave: (subsystem: Subsystem) => void;
  /** When set, edits this subsystem; otherwise creates a new one. */
  subsystem?: Subsystem | null;
  /** Subteam to preselect for a NEW subsystem (the one its row was added from). */
  subteamId: string;
  /** The full subteam list (for the multi-select). */
  subteams: ReadonlyArray<Subteam>;
  /** All subsystems — used to offer a parent that shares a subteam, excluding
   *  the edited node and its descendants (cycle-safe). */
  subsystems: ReadonlyArray<Subsystem>;
}

export function SubsystemDialog({
  open,
  onClose,
  onSave,
  subsystem = null,
  subteamId,
  subteams,
  subsystems,
}: SubsystemDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [subteamIds, setSubteamIds] = useState<string[]>([]);
  const [parentId, setParentId] = useState<string>("");
  // null = inherit subteam color.
  const [color, setColor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isEdit = subsystem !== null;

  useEffect(() => {
    if (open) {
      setName(subsystem?.name ?? "");
      setCode(subsystem?.code ?? "");
      setSubteamIds(subsystem?.subteam_ids ?? (subteamId ? [subteamId] : []));
      setParentId(subsystem?.parent_subsystem_id ?? "");
      setColor(subsystem?.color ?? null);
      setError(null);
    }
  }, [open, subsystem, subteamId]);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (open && !node.open) node.showModal();
    if (!open && node.open) node.close();
  }, [open]);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const handler = () => onClose();
    node.addEventListener("close", handler);
    return () => node.removeEventListener("close", handler);
  }, [onClose]);

  // Eligible parents: share at least one subteam, not the node itself, not a
  // descendant of it (which would create a cycle).
  const parentOptions = useMemo(() => {
    const inTeam = subsystems.filter((s) =>
      s.subteam_ids.some((id) => subteamIds.includes(id)),
    );
    if (!subsystem) return inTeam;
    const descendants = new Set<string>([subsystem.id]);
    let added = true;
    while (added) {
      added = false;
      for (const s of inTeam) {
        if (
          s.parent_subsystem_id &&
          descendants.has(s.parent_subsystem_id) &&
          !descendants.has(s.id)
        ) {
          descendants.add(s.id);
          added = true;
        }
      }
    }
    return inTeam.filter((s) => !descendants.has(s.id));
  }, [subsystems, subteamIds, subsystem]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Name is required.");
      return;
    }
    if (subteamIds.length === 0) {
      setError("Pick at least one subteam.");
      return;
    }
    // Drop a stale parent if it no longer shares a subteam with this subsystem.
    const parentValid = parentId
      ? parentOptions.some((s) => s.id === parentId)
      : false;
    const saved: Subsystem = {
      id: subsystem?.id ?? crypto.randomUUID(),
      subteam_ids: subteamIds,
      parent_subsystem_id: parentValid ? parentId : null,
      name: trimmedName,
      code: code.trim() || defaultCode(trimmedName),
      color,
    };
    onSave(saved);
    onClose();
  }

  return (
    <dialog
      ref={ref}
      className="w-full max-w-md rounded-md border border-helios-line bg-helios-panel p-0 text-helios-text backdrop:bg-black/60"
      aria-labelledby="subsystem-dialog-title"
    >
      <form onSubmit={handleSubmit} className="flex flex-col">
        <header className="flex items-center justify-between border-b border-helios-line px-5 py-4">
          <h2 id="subsystem-dialog-title" className="text-base font-medium">
            {isEdit ? "Edit subsystem" : "New subsystem"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-helios-dim hover:bg-helios-base hover:text-helios-text"
            aria-label="Close"
          >
            <IconX size={16} strokeWidth={1.5} />
          </button>
        </header>

        <div className="flex flex-col gap-4 px-5 py-5">
          <div className="grid grid-cols-[1fr_auto] gap-4">
            <label htmlFor="subsystem-name" className="flex flex-col gap-1.5">
              <span className="text-xs font-medium uppercase tracking-wide text-helios-dim">
                Name
              </span>
              <input
                id="subsystem-name"
                type="text"
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Front upright"
                className={inputClass}
              />
            </label>
            <label htmlFor="subsystem-code" className="flex w-28 flex-col gap-1.5">
              <span className="text-xs font-medium uppercase tracking-wide text-helios-dim">
                Code
              </span>
              <input
                id="subsystem-code"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="SUS-FU"
                className={inputClass}
              />
            </label>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium uppercase tracking-wide text-helios-dim">
              Subteams
            </span>
            <SubteamMultiSelect
              subteams={subteams}
              value={subteamIds}
              onChange={setSubteamIds}
            />
            <span className="text-[10px] text-helios-dim">
              Pick multiple for a cross-team subsystem (e.g. Outboards).
            </span>
          </div>

          <label htmlFor="subsystem-parent" className="flex flex-col gap-1.5">
            <span className="text-xs font-medium uppercase tracking-wide text-helios-dim">
              Parent subsystem
            </span>
            <select
              id="subsystem-parent"
              value={parentId}
              onChange={(e) => setParentId(e.target.value)}
              className={selectClass}
            >
              <option value="">— None (top level)</option>
              {parentOptions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium uppercase tracking-wide text-helios-dim">
              Color
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setColor(null)}
                className={
                  "rounded border px-2 py-0.5 text-xs transition-colors " +
                  (color === null
                    ? "border-asu-gold text-helios-text"
                    : "border-helios-line text-helios-dim hover:text-helios-text")
                }
              >
                Inherit
              </button>
              {SWATCHES.map((c) => {
                const active = (color ?? "").toLowerCase() === c.toLowerCase();
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    aria-label={`Use ${c}`}
                    className={
                      "size-6 rounded-full border transition-transform " +
                      (active
                        ? "border-helios-text ring-2 ring-asu-gold"
                        : "border-helios-line hover:scale-110")
                    }
                    style={{ backgroundColor: c }}
                  />
                );
              })}
              <input
                type="color"
                value={color ?? "#60A5FA"}
                onChange={(e) => setColor(e.target.value)}
                aria-label="Custom color"
                className="size-6 cursor-pointer rounded border border-helios-line bg-transparent p-0"
              />
            </div>
          </div>

          {error ? <p className="text-xs text-red-400">{error}</p> : null}
        </div>

        <footer className="flex justify-end gap-2 border-t border-helios-line bg-helios-base/30 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-helios-line bg-transparent px-3 py-1.5 text-sm font-normal text-helios-text hover:bg-helios-base"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded bg-asu-maroon px-3 py-1.5 text-sm font-medium text-white hover:bg-asu-maroon/90"
          >
            {isEdit ? "Save changes" : "Create subsystem"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
