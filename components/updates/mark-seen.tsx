"use client";

import { useEffect } from "react";
import { useMarkUpdatesSeen } from "@/lib/nav-dots";

/**
 * Opening the updates page clears Settings' dot. Renders nothing. An
 * effect is right here: it writes on a visit, it does not read a value
 * into state.
 */
export function MarkUpdatesSeen() {
  const markSeen = useMarkUpdatesSeen();
  useEffect(() => {
    markSeen();
  }, [markSeen]);
  return null;
}
