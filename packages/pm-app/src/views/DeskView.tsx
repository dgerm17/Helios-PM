"use client";

import type { DrawingReview, TaskRow } from "@helios/pm-ui";
import { taskOutline } from "@helios/pm-ui";
import {
  IconCircleCheck,
  IconFileOff,
  IconFileText,
  IconX,
} from "@tabler/icons-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ViewHeader } from "../components/ViewHeader";
import { selectBuildRecord, usePmStore } from "../lib/pmStore";
import {
  useVaultFiles,
  resolveFileStatus,
  type VaultFileIndex,
  type VaultFileStatus,
} from "../lib/vault";

export function DeskViewClient() {
  const tasks = usePmStore((s) => s.tasks);
  const buildRecords = usePmStore((s) => s.buildRecords);
  const selectTask = usePmStore((s) => s.selectTask);
  const reviewDrawing = usePmStore((s) => s.reviewDrawing);
  const addComment = usePmStore((s) => s.addComment);
  const currentUserId = usePmStore((s) => s.currentUserId);

  // Live Vault (PDM) file state, resolved against each task's linked filename.
  const { index: vaultIndex, enabled: vaultEnabled, loading: vaultLoading } = useVaultFiles();

  // Subscribe to buildRecords so cards re-render when reviews change.
  void buildRecords;

  const partTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.type === "part")
        .sort((a, b) => a.title.localeCompare(b.title)),
    [tasks],
  );

  const [failTask, setFailTask] = useState<TaskRow | null>(null);

  return (
    <>
      <ViewHeader
        title="The desk"
        description={`Manufacturing drawings for ${partTasks.length} part tasks · pass or fail each drawing`}
      />

      <div className="px-6 py-6">
        {partTasks.length === 0 ? (
          <div className="rounded border border-dashed border-helios-line/60 p-8 text-center text-sm text-helios-dim">
            No part tasks in this project yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {partTasks.map((task) => (
              <DeskCard
                key={task.id}
                task={task}
                vaultIndex={vaultIndex}
                vaultEnabled={vaultEnabled}
                vaultLoading={vaultLoading}
                onOpen={() => selectTask(task.id)}
                onPass={() => reviewDrawing(task.id, "pass")}
                onFail={() => setFailTask(task)}
              />
            ))}
          </div>
        )}
      </div>

      <FailDrawingDialog
        task={failTask}
        onClose={() => setFailTask(null)}
        onSubmit={(body) => {
          if (!failTask) return;
          addComment({
            id: crypto.randomUUID(),
            task_id: failTask.id,
            author_id: currentUserId || null,
            body: body.trim(),
            created_at: new Date().toISOString(),
            kind: "drawing_review",
          });
          reviewDrawing(failTask.id, "fail");
          setFailTask(null);
        }}
      />
    </>
  );
}

function DeskCard({
  task,
  vaultIndex,
  vaultEnabled,
  vaultLoading,
  onOpen,
  onPass,
  onFail,
}: {
  task: TaskRow;
  vaultIndex: VaultFileIndex;
  vaultEnabled: boolean;
  vaultLoading: boolean;
  onOpen: () => void;
  onPass: () => void;
  onFail: () => void;
}) {
  // Drawing review stays in the PM store; file presence/version comes live from
  // the Vault, resolved by the task's linked filename (filename convention).
  const record = usePmStore((s) => selectBuildRecord(s, task.id));
  const outline = taskOutline(task);
  const review: DrawingReview = record?.drawing_review ?? "not_submitted";
  const partStatus = resolveFileStatus(task.part_file_name, vaultIndex);
  const drawingStatus = resolveFileStatus(task.drawing_file_name, vaultIndex);

  return (
    <article
      className="flex flex-col rounded border border-helios-line bg-helios-base px-3 py-2.5 text-sm"
      style={{ borderLeftWidth: 3, borderLeftColor: outline.borderColor }}
    >
      <button
        type="button"
        onClick={onOpen}
        className="text-left font-normal text-helios-text hover:text-asu-gold"
      >
        {task.title}
      </button>

      <div className="mt-1 flex items-center gap-1.5 text-xs text-helios-dim">
        <span
          aria-hidden
          className="size-2 rounded-full"
          style={{ backgroundColor: task.subteam.color ?? "#6B7280" }}
        />
        {task.subteam.name}
      </div>

      <div className="mt-3 flex flex-col gap-1.5">
        <ArtifactRow
          label="Part file"
          name={task.part_file_name}
          status={partStatus}
          enabled={vaultEnabled}
          loading={vaultLoading}
        />
        <ArtifactRow
          label="Drawing (pdf)"
          name={task.drawing_file_name}
          status={drawingStatus}
          enabled={vaultEnabled}
          loading={vaultLoading}
          review={review}
        />
      </div>

      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={onPass}
          className={
            "flex-1 rounded border px-2 py-1 text-xs font-medium transition-colors " +
            (review === "pass"
              ? "border-emerald-400/60 bg-emerald-400/10 text-emerald-300"
              : "border-helios-line bg-transparent text-helios-text hover:bg-helios-panel")
          }
        >
          Pass
        </button>
        <button
          type="button"
          onClick={onFail}
          className={
            "flex-1 rounded border px-2 py-1 text-xs font-medium transition-colors " +
            (review === "fail"
              ? "border-red-400/60 bg-red-400/10 text-red-300"
              : "border-helios-line bg-transparent text-helios-text hover:bg-helios-panel")
          }
        >
          Fail
        </button>
      </div>
    </article>
  );
}

function ArtifactRow({
  label,
  name,
  status,
  enabled,
  loading,
  review,
}: {
  label: string;
  /** The filename the task links to (filename convention), or null. */
  name: string | null;
  /** Live Vault status when the file is present, else null. */
  status: VaultFileStatus | null;
  enabled: boolean;
  loading: boolean;
  review?: DrawingReview;
}) {
  const linked = !!name && name.trim().length > 0;
  const present = status !== null;
  return (
    <div className="flex items-center justify-between gap-2 text-xs">
      <span className="inline-flex min-w-0 items-center gap-1.5">
        {present ? (
          <IconFileText size={14} strokeWidth={1.5} className="shrink-0 text-helios-text" />
        ) : (
          <IconFileOff size={14} strokeWidth={1.5} className="shrink-0 text-helios-dim" />
        )}
        <span className={present ? "truncate text-helios-text" : "truncate text-helios-dim"}>
          {linked ? name : `No ${label.toLowerCase()}`}
        </span>
        {linked && present && status.version_num != null ? (
          <span className="shrink-0 text-helios-dim">v{status.version_num}</span>
        ) : null}
        {linked && present && status.locked_by ? (
          <span className="shrink-0 text-amber-300/80" title="File is locked in the Vault">
            locked
          </span>
        ) : null}
        {linked && !present ? (
          <span className="shrink-0 text-helios-dim">
            {!enabled ? "· offline" : loading ? "· checking…" : "· not in vault"}
          </span>
        ) : null}
      </span>
      {review !== undefined ? <ReviewBadge review={review} /> : null}
    </div>
  );
}

function ReviewBadge({ review }: { review: DrawingReview }) {
  if (review === "pass") {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 text-emerald-300">
        <IconCircleCheck size={14} strokeWidth={1.5} />
        Pass
      </span>
    );
  }
  if (review === "fail") {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 text-red-300">
        <IconX size={14} strokeWidth={1.5} />
        Fail
      </span>
    );
  }
  return (
    <span className="inline-flex shrink-0 items-center gap-1 text-helios-dim">
      <span aria-hidden className="size-2 rounded-full bg-helios-dim/50" />
      {review === "pending" ? "Pending" : "Not submitted"}
    </span>
  );
}

function FailDrawingDialog({
  task,
  onClose,
  onSubmit,
}: {
  task: TaskRow | null;
  onClose: () => void;
  onSubmit: (body: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [body, setBody] = useState("");
  const [touched, setTouched] = useState(false);
  const open = task !== null;

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (open && !node.open) node.showModal();
    if (!open && node.open) node.close();
    if (open) {
      setBody("");
      setTouched(false);
    }
  }, [open]);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const handler = () => onClose();
    node.addEventListener("close", handler);
    return () => node.removeEventListener("close", handler);
  }, [onClose]);

  const invalid = body.trim().length === 0;

  return (
    <dialog
      ref={ref}
      className="w-full max-w-md rounded-md border border-helios-line bg-helios-panel p-0 text-helios-text backdrop:bg-black/60"
      aria-labelledby="fail-drawing-title"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setTouched(true);
          if (invalid) return;
          onSubmit(body);
        }}
        className="flex flex-col"
      >
        <header className="flex items-center justify-between border-b border-helios-line px-5 py-4">
          <h2 id="fail-drawing-title" className="text-base font-medium">
            Fail drawing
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

        <div className="flex flex-col gap-3 px-5 py-5">
          <p className="text-sm text-helios-dim">
            {task ? task.title : ""}
          </p>
          <label htmlFor="fail-comment" className="flex flex-col gap-1.5">
            <span className="text-xs font-medium uppercase tracking-wide text-helios-dim">
              Reason for failing
            </span>
            <textarea
              id="fail-comment"
              autoFocus
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Describe what needs to change before this drawing can pass…"
              className="w-full resize-y rounded border border-helios-line bg-helios-base px-2.5 py-1.5 text-sm text-helios-text placeholder:text-helios-dim focus:border-asu-gold focus:outline-none"
            />
            {touched && invalid ? (
              <span className="text-xs text-red-400">A comment is required to fail a drawing.</span>
            ) : (
              <span className="text-xs text-helios-dim">
                This comment will appear on the task&apos;s detail page.
              </span>
            )}
          </label>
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
            Fail drawing
          </button>
        </footer>
      </form>
    </dialog>
  );
}
