"use client";

import type { Page, PageType } from "@helios/pm-ui";
import {
  IconFileText,
  IconMessageDots,
  IconNotes,
  IconRuler,
  IconSparkles,
} from "@tabler/icons-react";
import type { ComponentType } from "react";
import { ViewHeader } from "../components/ViewHeader";
import { usePmStore } from "../lib/pmStore";
import { usePmNav } from "../lib/navContext";
import { pageLocation } from "../lib/nav";

const PAGE_ICON: Record<PageType, ComponentType<{ size?: number; strokeWidth?: number }>> = {
  doc: IconFileText,
  design_review: IconRuler,
  post_mortem: IconSparkles,
  meeting_notes: IconMessageDots,
  generic: IconNotes,
};

const PAGE_TYPE_LABEL: Record<PageType, string> = {
  doc: "Doc",
  design_review: "Design review",
  post_mortem: "Post-mortem",
  meeting_notes: "Meeting notes",
  generic: "Generic",
};

export interface PageListClientProps {
  teamSlug?: string | null;
}

export function PageListClient({ teamSlug = null }: PageListClientProps) {
  const { navigate } = usePmNav();
  const allPages = usePmStore((s) => s.pages);
  const blocks = usePmStore((s) => s.blocks);
  const subteams = usePmStore((s) => s.subteams);

  const currentTeam = teamSlug ? subteams.find((s) => s.slug === teamSlug) ?? null : null;

  const pages = currentTeam
    ? allPages.filter((p) => p.subteam_id === currentTeam.id)
    : allPages;

  const ordered = [...pages].sort((a, b) => a.order_key.localeCompare(b.order_key));

  return (
    <>
      <ViewHeader
        title={currentTeam ? `${currentTeam.name} · Pages` : "Pages"}
        description={
          currentTeam
            ? `${pages.length} subteam page${pages.length === 1 ? "" : "s"}`
            : `${pages.length} page${pages.length === 1 ? "" : "s"} · long-form docs, design reviews, post-mortems`
        }
      />

      <div className="px-6 py-6">
        {pages.length === 0 ? (
          <div className="rounded-md border border-helios-line bg-helios-panel p-8 text-center text-helios-dim">
            No pages here yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {ordered.map((p) => {
              const Icon = PAGE_ICON[p.type];
              const team = p.subteam_id ? subteams.find((s) => s.id === p.subteam_id) : null;
              const snippet = firstTextSnippet(p, blocks);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => navigate(pageLocation(p.id, teamSlug))}
                  className="group rounded-md border border-helios-line bg-helios-panel p-4 text-left transition-colors hover:border-helios-text/30"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-helios-dim">
                      <Icon size={14} strokeWidth={1.5} />
                      <span className="text-[10px] font-medium uppercase tracking-widest">
                        {PAGE_TYPE_LABEL[p.type]}
                      </span>
                    </div>
                    {team ? (
                      <span
                        className="inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-widest"
                        style={{ color: team.color ?? "#9097A0" }}
                      >
                        <span aria-hidden className="size-2 rounded-full" style={{ backgroundColor: team.color ?? "#6B7280" }} />
                        {team.code}
                      </span>
                    ) : null}
                  </div>
                  <h2 className="mt-2 text-sm font-medium text-helios-text group-hover:text-asu-gold">
                    {p.title}
                  </h2>
                  {snippet ? (
                    <p className="mt-1 line-clamp-3 text-xs font-normal text-helios-dim">
                      {snippet}
                    </p>
                  ) : null}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}

function firstTextSnippet(
  page: Page,
  blocks: ReadonlyArray<{ page_id: string; type: string; props: Record<string, unknown> }>,
): string | null {
  for (const b of blocks) {
    if (b.page_id !== page.id) continue;
    if (b.type === "text" || b.type === "callout") {
      const t = b.props.text;
      if (typeof t === "string" && t.length > 0) return t;
    }
  }
  return null;
}
