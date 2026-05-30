"use client";

import type { Subteam } from "@helios/pm-ui";

// Multi-select subteam chips. A task/subsystem can belong to several subteams;
// the FIRST selected id is the primary (drives the primary color). Shared by the
// task dialogs and the subsystem dialog.
export function SubteamMultiSelect({
  subteams,
  value,
  onChange,
  ariaLabel = "Subteams",
}: {
  subteams: ReadonlyArray<Subteam>;
  value: ReadonlyArray<string>;
  onChange: (ids: string[]) => void;
  ariaLabel?: string;
}) {
  function toggle(id: string) {
    if (value.includes(id)) onChange(value.filter((x) => x !== id));
    else onChange([...value, id]);
  }

  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={ariaLabel}>
      {subteams.map((s) => {
        const active = value.includes(s.id);
        const isPrimary = value[0] === s.id;
        return (
          <button
            key={s.id}
            type="button"
            onClick={() => toggle(s.id)}
            aria-pressed={active}
            title={s.name + (isPrimary ? " (primary)" : "")}
            className={
              "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-normal transition-colors " +
              (active
                ? "border-helios-text/40 bg-helios-base text-helios-text"
                : "border-helios-line bg-transparent text-helios-dim hover:text-helios-text")
            }
          >
            <span
              aria-hidden
              className="size-2 rounded-full"
              style={{ backgroundColor: s.color ?? "#6B7280" }}
            />
            {s.code}
            {isPrimary ? (
              <span className="text-[8px] font-medium uppercase tracking-wide text-asu-gold">
                primary
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
