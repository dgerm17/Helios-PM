import { GanttViewClient } from "@/app/gantt/GanttViewClient";

export default function TeamGanttPage({ params }: { params: { teamSlug: string } }) {
  return <GanttViewClient teamSlug={params.teamSlug} />;
}
