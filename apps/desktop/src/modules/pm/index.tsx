import { PmApp } from "@helios/pm-app";

// The PM module renders the shared <PmApp/> natively inside the Helios shell.
// Uncontrolled mode: PmApp keeps its own in-memory navigation (no router), so
// switching desktop tabs and back preserves the open view. Runs on the seed
// store — backend wiring is a later phase.
export function PmModule() {
  return (
    <div className="h-full w-full">
      <PmApp />
    </div>
  );
}
