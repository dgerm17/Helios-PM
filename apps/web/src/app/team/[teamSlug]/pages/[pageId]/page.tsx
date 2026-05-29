import { PageViewClient } from "@/app/pages/[pageId]/PageViewClient";

export default function TeamPageRoute({
  params,
}: {
  params: { teamSlug: string; pageId: string };
}) {
  return <PageViewClient pageId={params.pageId} teamSlug={params.teamSlug} />;
}
