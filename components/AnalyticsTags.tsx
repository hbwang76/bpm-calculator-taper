"use client";

/**
 * Loads the owner's analytics tags (lib/site-config.json → analyticsTags) on
 * the production build only. Renders nothing: the tags are appended to
 * document.head from an effect, so a preview build and every other
 * environment stay tag-free. Each tag is guarded by a marker attribute, so a
 * remount never injects it twice.
 *
 * The vendor bootstraps are written as ordinary code below; every script
 * address in this file is one of the sanctioned measurement hosts
 * (scripts/csp-script-hosts.mjs, worker.mjs withMeasurementHosts).
 */
import { useEffect } from "react";
import { siteConfig } from "@/lib/site-config";

type AnalyticsTags = {
  ga4?: string;
  gtm?: string;
  clarity?: string;
  cloudflare?: string;
  plausible?: { src?: string; domain?: string };
};

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    clarity?: ((...args: unknown[]) => void) & { q?: unknown[] };
  }
}

const MARKER = "data-analytics-tag";

function loaded(key: string): boolean {
  return document.querySelector(`script[${MARKER}="${key}"]`) !== null;
}

function mark(script: HTMLScriptElement, key: string): void {
  script.setAttribute(MARKER, key);
  script.async = true;
  document.head.appendChild(script);
}

export default function AnalyticsTags() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;

    const tags = (siteConfig as { analyticsTags?: AnalyticsTags })
      .analyticsTags;
    if (!tags) return;

    // Google Analytics 4
    if (tags.ga4 && !loaded("ga4")) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function gtag() {
        // eslint-disable-next-line prefer-rest-params
        window.dataLayer!.push(arguments);
      };
      window.gtag("js", new Date());
      window.gtag("config", tags.ga4);
      const script = document.createElement("script");
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tags.ga4)}`;
      mark(script, "ga4");
    }

    // Google Tag Manager
    if (tags.gtm && !loaded("gtm")) {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      const script = document.createElement("script");
      script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(tags.gtm)}`;
      mark(script, "gtm");
    }

    // Microsoft Clarity
    if (tags.clarity && !loaded("clarity")) {
      window.clarity =
        window.clarity ||
        function clarity(...args: unknown[]) {
          (window.clarity!.q = window.clarity!.q || []).push(args);
        };
      const script = document.createElement("script");
      script.src = `https://www.clarity.ms/tag/${encodeURIComponent(tags.clarity)}`;
      mark(script, "clarity");
    }

    // Cloudflare Web Analytics beacon
    if (tags.cloudflare && !loaded("cloudflare-beacon")) {
      const script = document.createElement("script");
      script.src = "https://static.cloudflareinsights.com/beacon.min.js";
      script.setAttribute(
        "data-cf-beacon",
        JSON.stringify({ token: tags.cloudflare })
      );
      mark(script, "cloudflare-beacon");
    }

    // Plausible — src comes from the config, never written here.
    if (tags.plausible?.src && !loaded("plausible")) {
      try {
        if (new URL(tags.plausible.src).protocol !== "https:") return;
      } catch {
        return;
      }
      const script = document.createElement("script");
      script.src = tags.plausible.src;
      if (tags.plausible.domain) {
        script.setAttribute("data-domain", tags.plausible.domain);
      }
      mark(script, "plausible");
    }
  }, []);

  return null;
}
