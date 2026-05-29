import { TableViewClient } from "@/app/table/TableViewClient";

export default function TeamTablePage({ params }: { params: { teamSlug: string } }) {
  return <TableViewClient teamSlug={params.teamSlug} />;
}
