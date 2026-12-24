"use client";

import Script from "next/script";
import { useEffect } from "react";
import {
  cleanUmamiPayload,
  PRODUCTION_DOMAIN,
  UMAMI_URL,
  UMAMI_WEBSITE_ID,
} from "@/lib/analytics";
import { captureAttribution } from "@/lib/attribution";

// Défini au chargement du module, donc avant l'injection du script Umami :
// aucun envoi ne peut partir sans être nettoyé.
if (typeof window !== "undefined") {
  window.aifBeforeSend = (_type, payload) =>
    cleanUmamiPayload(payload, window.location.origin);
}

export function Analytics() {
  useEffect(captureAttribution, []);

  return (
    <Script
      src={`${UMAMI_URL}/script.js`}
      strategy="afterInteractive"
      data-website-id={UMAMI_WEBSITE_ID}
      data-domains={PRODUCTION_DOMAIN}
      data-before-send="aifBeforeSend"
    />
  );
}
