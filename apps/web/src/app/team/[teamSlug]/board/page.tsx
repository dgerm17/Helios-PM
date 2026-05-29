import { BoardViewClient } from "@/app/board/BoardViewClient";

export default function TeamBoardPage({ params }: { params: { teamSlug: string } }) {
  return <BoardViewClient teamSlug={params.teamSlug} />;
}
