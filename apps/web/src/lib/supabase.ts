import { createBrowserClient } from "@supabase/ssr";

// Browser-side Supabase client. Inert until env vars are populated — see
// .env.example. Server-side / RSC client and auth helpers land in a follow-up
// once the Vault rework provides a stable schema to authenticate against.
export function getBrowserClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      "Supabase env vars not set. Populate NEXT_PUBLIC_SUPABASE_URL and " +
        "NEXT_PUBLIC_SUPABASE_ANON_KEY in apps/web/.env.local once the backend is ready.",
    );
  }

  return createBrowserClient(url, anonKey);
}
