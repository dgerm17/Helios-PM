"use client";

import type { Block, BlockType } from "@helios/pm-ui";
import { IconArrowLeft, IconChartDots3, IconCube, IconPhoto } from "@tabler/icons-react";
import { Fragment } from "react";
import { ViewHeader } from "../components/ViewHeader";
import { usePmStore } from "../lib/pmStore";
import { usePmNav } from "../lib/navContext";
import { pageLocation } from "../lib/nav";

export interface PageViewClientProps {
  pageId: string;
  teamSlug?: string | null;
}

export function PageViewClient({ pageId, teamSlug = null }: PageViewClientProps) {
  const { navigate } = usePmNav();
  const hydrated = usePmStore((s) => s.hydrated);
  const page = usePmStore((s) => s.pages.find((p) => p.id === pageId));
  const blocks = usePmStore((s) =>
    s.blocks
      .filter((b) => b.page_id === pageId)
      .sort((a, b) => a.order_key.localeCompare(b.order_key)),
  );
  const updateBlock = usePmStore((s) => s.updateBlock);

  const goBack = () => navigate(pageLocation(null, teamSlug));

  if (!hydrated) {
    return <ViewHeader title="Loading page…" description="Hydrating from server data." />;
  }
  if (!page) {
    return (
      <>
        <ViewHeader
          title="Page not found"
          description={`No page with id ${pageId}.`}
          actions={
            <button
              type="button"
              onClick={goBack}
              className="inline-flex items-center gap-1.5 rounded border border-helios-line bg-transparent px-2.5 py-1 text-xs font-normal text-helios-dim hover:bg-helios-base hover:text-helios-text"
            >
              <IconArrowLeft size={12} strokeWidth={1.5} />
              All pages
            </button>
          }
        />
      </>
    );
  }

  return (
    <>
      <ViewHeader
        title={page.title}
        description={page.type.replaceAll("_", " ")}
        actions={
          <button
            type="button"
            onClick={goBack}
            className="inline-flex items-center gap-1.5 rounded border border-helios-line bg-transparent px-2.5 py-1 text-xs font-normal text-helios-dim hover:bg-helios-base hover:text-helios-text"
          >
            <IconArrowLeft size={12} strokeWidth={1.5} />
            All pages
          </button>
        }
      />

      <article className="mx-auto max-w-3xl px-6 py-8">
        <RenderBlocks
          blocks={blocks}
          onToggleTodo={(id, checked) =>
            updateBlock(id, { props: { ...blocks.find((b) => b.id === id)!.props, checked } })
          }
        />
      </article>
    </>
  );
}

function RenderBlocks({
  blocks,
  onToggleTodo,
}: {
  blocks: ReadonlyArray<Block>;
  onToggleTodo: (id: string, checked: boolean) => void;
}) {
  const groups: Array<{ kind: "list"; items: Block[] } | { kind: "block"; block: Block }> = [];
  for (const b of blocks) {
    if (b.type === "list_item") {
      const last = groups[groups.length - 1];
      if (last && last.kind === "list") last.items.push(b);
      else groups.push({ kind: "list", items: [b] });
    } else {
      groups.push({ kind: "block", block: b });
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {groups.map((g, i) =>
        g.kind === "list" ? (
          <ul key={`list-${i}`} className="ml-6 list-disc text-sm font-normal text-helios-text marker:text-helios-dim">
            {g.items.map((b) => (
              <li key={b.id} className="py-0.5">
                {readText(b)}
              </li>
            ))}
          </ul>
        ) : (
          <BlockRenderer key={g.block.id} block={g.block} onToggleTodo={onToggleTodo} />
        ),
      )}
    </div>
  );
}

function BlockRenderer({
  block,
  onToggleTodo,
}: {
  block: Block;
  onToggleTodo: (id: string, checked: boolean) => void;
}) {
  switch (block.type as BlockType) {
    case "h1":
      return <h1 className="mt-2 text-2xl font-medium text-helios-text">{readText(block)}</h1>;
    case "h2":
      return <h2 className="mt-2 text-xl font-medium text-helios-text">{readText(block)}</h2>;
    case "h3":
      return <h3 className="mt-1 text-base font-medium text-helios-text">{readText(block)}</h3>;
    case "text":
      return <p className="text-sm font-normal leading-relaxed text-helios-text">{readText(block)}</p>;
    case "todo": {
      const checked = block.props.checked === true;
      return (
        <label className="flex items-start gap-2 text-sm font-normal text-helios-text">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => onToggleTodo(block.id, e.target.checked)}
            className="mt-1 size-3.5 accent-asu-gold"
          />
          <span className={checked ? "text-helios-dim line-through" : ""}>
            {readText(block)}
          </span>
        </label>
      );
    }
    case "callout":
      return (
        <div className="flex gap-3 rounded-md border border-asu-gold/40 bg-asu-gold/5 p-3 text-sm font-normal text-helios-text">
          <span aria-hidden className="mt-1 size-1.5 shrink-0 rounded-full bg-asu-gold" />
          <span>{readText(block)}</span>
        </div>
      );
    case "divider":
      return <hr className="my-2 border-helios-line" />;
    case "code": {
      const code = typeof block.props.code === "string" ? block.props.code : "";
      const lang = typeof block.props.lang === "string" ? block.props.lang : "";
      return (
        <pre className="overflow-x-auto rounded-md border border-helios-line bg-helios-base/60 p-3 text-xs font-normal text-helios-text">
          {lang ? (
            <span className="block pb-1 text-[10px] font-medium uppercase tracking-widest text-helios-dim">
              {lang}
            </span>
          ) : null}
          <code className="font-mono">{code}</code>
        </pre>
      );
    }
    case "image":
      return <EmbedPlaceholder icon={<IconPhoto size={14} strokeWidth={1.5} />} label="Image" text={readText(block) || "(uploaded image)"} />;
    case "embed_view":
      return <EmbedPlaceholder icon={<IconChartDots3 size={14} strokeWidth={1.5} />} label="Embedded view" text={readText(block) || "Saved database view"} />;
    case "embed_part":
      return <EmbedPlaceholder icon={<IconCube size={14} strokeWidth={1.5} />} label="Vault part" text={readText(block) || "Part card"} />;
    case "list_item":
      return null;
    default:
      return null;
  }
}

function readText(b: Block): string {
  const t = b.props.text;
  return typeof t === "string" ? t : "";
}

function EmbedPlaceholder({
  icon,
  label,
  text,
}: {
  icon: React.ReactNode;
  label: string;
  text: string;
}) {
  return (
    <div className="rounded-md border border-helios-line bg-helios-panel p-3 text-sm font-normal text-helios-text">
      <div className="flex items-center gap-1.5 text-helios-dim">
        {icon}
        <span className="text-[10px] font-medium uppercase tracking-widest">{label}</span>
      </div>
      <p className="mt-1 text-xs text-helios-dim">{text}</p>
      <p className="mt-2 text-[10px] text-helios-dim">
        <Fragment>Renders fully once the backend serves the linked resource.</Fragment>
      </p>
    </div>
  );
}
