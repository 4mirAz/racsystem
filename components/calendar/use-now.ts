"use client";

import { useEffect, useState } from "react";

// Masa semasa untuk garis merah dan slot lepas. Nilai awal dari server supaya render pertama sama.
export function useNow(initialIso: string, intervalMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date(initialIso));

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);

  return now;
}
