import { PageListClient } from "@/app/pages/PageListClient";

export default function TeamPagesIndex({ params }: { params: { teamSlug: string } }) {
  return <PageListClient teamSlug={params.teamSlug} />;
}
