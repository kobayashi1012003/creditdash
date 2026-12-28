import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { localDate, nextCheck } from "@/lib/credits/autofill";

/**
 * Now, renewed when the local date changes: just after midnight, and on
 * returning to the app, which may have been in the background for days.
 */
export function useToday(): Date {
  const [today, setToday] = useState(() => new Date());

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const check = () => {
      const now = new Date();
      setToday((was) => (localDate(was) === localDate(now) ? was : now));
      clearTimeout(timer);
      timer = setTimeout(check, Math.max(1000, nextCheck(now).getTime() - now.getTime()));
    };
    check();
    const sub = AppState.addEventListener("change", (s) => s === "active" && check());
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, []);

  return today;
}
