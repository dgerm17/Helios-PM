import { PmWeb } from "@/components/PmWeb";

// Single optional catch-all route: every PM path renders the same PmApp,
// driven by the URL via PmWeb. Deep links and the back button keep working.
export default function PmCatchAll() {
  return <PmWeb />;
}
