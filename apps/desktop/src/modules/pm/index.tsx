import { PmApp } from "@helios/pm-app";
import { useSupabaseClientOrNull, useUser } from "@helios/auth";

// The PM module renders the shared <PmApp/> natively inside the Helios shell.
// Uncontrolled mode: PmApp keeps its own in-memory navigation (no router), so
// switching desktop tabs and back preserves the open view.
//
// PM mounts INSIDE <AuthShell>, so the shared Supabase client + signed-in user
// are available here and passed into PmApp. PM uses them to read the live Vault
// (pdm.*) tables for file links and shared subteams/users; when disconnected
// (no client) PM falls back to its in-memory seed.
export function PmModule() {
  const client = useSupabaseClientOrNull();
  const user = useUser();
  return (
    <div className="h-full w-full">
      <PmApp supabaseClient={client} currentUserId={user?.id ?? null} />
    </div>
  );
}
