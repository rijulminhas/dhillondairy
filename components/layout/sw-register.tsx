"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

/** Registers the service worker (production only) and prompts when a new version is waiting. */
export function ServiceWorkerRegister() {
  const t = useTranslations("pwa");

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    let refreshing = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    });

    navigator.serviceWorker.register("/sw.js").then((reg) => {
      const promptUpdate = (worker: ServiceWorker) =>
        toast(t("updateAvailable"), {
          duration: Infinity,
          action: { label: t("reload"), onClick: () => worker.postMessage({ type: "SKIP_WAITING" }) },
        });
      if (reg.waiting && navigator.serviceWorker.controller) promptUpdate(reg.waiting);
      reg.addEventListener("updatefound", () => {
        const w = reg.installing;
        w?.addEventListener("statechange", () => {
          if (w.state === "installed" && navigator.serviceWorker.controller) promptUpdate(w);
        });
      });
    });
  }, [t]);

  return null;
}
