import { PageViewClient } from "./PageViewClient";

export default function PageRoute({ params }: { params: { pageId: string } }) {
  return <PageViewClient pageId={params.pageId} />;
}
