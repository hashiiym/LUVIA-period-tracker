"use client";

import { useEffect } from "react";

/**
 * Registers Luvia's public-assets-only service worker in production browsers.
 * Never caches authenticated routes, API responses, or health records.
 */
export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (
      typeof window === "undefined" ||
      !("serviceWorker" in navigator) ||
      process.env.NODE_ENV !== "production"
    ) {
      return;
    }
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // Ignore registration failures in restricted/private browser modes.
    });
  }, []);

  return null;
}
