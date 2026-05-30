"use client";

import { PmApp, locationToPath, pathToLocation, type PmLocation } from "@helios/pm-app";
import type { Route } from "next";
import { usePathname, useRouter } from "next/navigation";

// Web adapter: drive PmApp from the browser URL so deep links and the back
// button keep working. PmApp owns all rendering and in-app state; this only
// maps location <-> pathname.
export function PmWeb() {
  const pathname = usePathname();
  const router = useRouter();
  const location = pathToLocation(pathname);

  function onNavigate(loc: PmLocation) {
    router.push(locationToPath(loc) as Route);
  }

  return <PmApp location={location} onNavigate={onNavigate} />;
}
