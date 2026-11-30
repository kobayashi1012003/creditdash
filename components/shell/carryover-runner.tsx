"use client";

import { useEffect } from "react";
import { runCarryOver, useIsLoading } from "@/lib/data";

/**
 * Once the data has loaded, carries records from retired credits to the
 * ones that replaced them (runCarryOver in lib/data). Every plan, every
 * load; it writes only when something is waiting to be carried. Renders
 * nothing and loads nothing extra.
 */
export function CarryOverRunner() {
  const isLoading = useIsLoading();
  useEffect(() => {
    if (!isLoading) void runCarryOver();
  }, [isLoading]);
  return null;
}
