import { CalendarViewClient } from "@/app/calendar/CalendarViewClient";

export default function TeamCalendarPage({ params }: { params: { teamSlug: string } }) {
  return <CalendarViewClient teamSlug={params.teamSlug} />;
}
