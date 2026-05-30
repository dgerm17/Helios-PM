"use client";

import { useEffect } from "react";
import { usePmBackendUserId } from "../lib/backend";
import { usePmOrg } from "../lib/org";
import { usePmStore } from "../lib/pmStore";

// Bridges live Vault org (subteams + users) into the PM store when a Supabase
// connection is present. Renders nothing. Offline it's a no-op, so the seed org
// stands. Mounted once inside <PmApp/>.
//
// NOTE: existing in-memory seed TASKS reference synthetic seed subteam ids, so
// after a live swap they group under "All subteams" until PM tasks are backed
// by the DB (out of scope for this slice). Newly created tasks reference real
// live subteam/user ids.
export function PmOrgSync() {
  const { subteams, users, enabled, loading, error } = usePmOrg();
  const backendUserId = usePmBackendUserId();
  const setLiveOrg = usePmStore((s) => s.setLiveOrg);

  useEffect(() => {
    if (!enabled || loading || error) return;
    if (subteams.length === 0) return; // nothing live to apply
    setLiveOrg({ subteams, users, currentUserId: backendUserId });
  }, [enabled, loading, error, subteams, users, backendUserId, setLiveOrg]);

  return null;
}
