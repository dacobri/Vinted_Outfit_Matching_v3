"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * On first ever load, route the user to /welcome. Subsequent visits skip the
 * landing page. The visited flag persists in localStorage.
 */
export function FirstVisitRedirect() {
  const router = useRouter();
  useEffect(() => {
    try {
      const visited = window.localStorage.getItem("voma3:visited");
      if (!visited) {
        router.replace("/welcome");
      }
    } catch {
      /* storage blocked — just render the home page */
    }
  }, [router]);
  return null;
}
