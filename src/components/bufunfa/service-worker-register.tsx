"use client";

import { useEffect } from "react";

/** Registra o service worker do PWA (só no build de produção, para não atrapalhar o modo dev). */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
      // sem service worker o app continua funcionando normalmente
    });
  }, []);
  return null;
}
