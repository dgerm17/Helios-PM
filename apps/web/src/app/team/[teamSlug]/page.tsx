import { redirect } from "next/navigation";

export default function TeamRoot({ params }: { params: { teamSlug: string } }) {
  redirect(`/team/${params.teamSlug}/table`);
}
