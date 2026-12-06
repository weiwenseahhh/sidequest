"use client";

import { useEffect, useState } from "react";
import { today } from "../rules/dates";

/** Today's date on this device; moves on at midnight and when the app comes back to the front. */
export function useToday() {
  const [value, setValue] = useState(() => today());
  useEffect(() => {
    const update = () => setValue(today());
    const timer = setInterval(update, 60_000);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  return value;
}
