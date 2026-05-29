import { ActivityFeedClient } from "@/app/activity/ActivityFeedClient";

export default function TeamActivityPage({ params }: { params: { teamSlug: string } }) {
  return <ActivityFeedClient teamSlug={params.teamSlug} />;
}
