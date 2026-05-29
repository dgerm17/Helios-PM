import { GraphViewClient } from "@/app/graph/GraphViewClient";

export default function TeamGraphPage({ params }: { params: { teamSlug: string } }) {
  return <GraphViewClient teamSlug={params.teamSlug} />;
}
