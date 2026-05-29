import { IconTrophy } from "@tabler/icons-react";
import { ViewHeader } from "@/components/ViewHeader";

export default function CompetePage() {
  return (
    <>
      <ViewHeader
        title="Compete"
        description="Competition planning and event logistics"
      />
      <div className="flex flex-col items-center justify-center gap-3 px-6 py-24 text-center">
        <IconTrophy size={40} strokeWidth={1.5} className="text-helios-dim" />
        <p className="text-base font-medium text-helios-text">Coming soon</p>
        <p className="max-w-sm text-sm text-helios-dim">
          The Compete workspace will bring together competition scheduling, event
          documents, and scrutineering checklists. It is not yet available.
        </p>
      </div>
    </>
  );
}
