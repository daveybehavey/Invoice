import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { getStoredAuthSession, getStoredOwnerId, getStoredSessionToken } from "./localStore";

export type GrowthLoopEventName =
  | "signup"
  | "invoice_sent"
  | "footer_click"
  | "referral_visit"
  | "checkout_start";

export type ViralFooterSurface = "invoice_sheet" | "client_portal" | "portal_banner";

export const VIRAL_FOOTER_TAGLINE = "Sent with NoteBill — free invoicing for trades";

const REFERRAL_SESSION_STORAGE_KEY = "notebill_growth_referral_visit_v1";

/**
 * Builds the UTM-tagged destination URL for NoteBill's free-tier viral footer.
 * External invoice surfaces link to https://notebill.app; in-app portal CTAs
 * can opt into a relative path to stay fast inside React Router while keeping
 * full UTM attribution intact.
 */
export function buildViralFooterUrl(
  surface: ViralFooterSurface,
  options: { documentType?: "invoice" | "estimate"; relativePath?: string } = {}
): string {
  const params = new URLSearchParams({
    utm_source: "notebill_footer",
    utm_medium: "viral_footer",
    utm_campaign: "sent_with_notebill",
    utm_content: options.documentType ? `${surface}_${options.documentType}` : surface
  });
  if (options.relativePath) {
    const cleanPath = options.relativePath.startsWith("/")
      ? options.relativePath
      : `/${options.relativePath}`;
    return `${cleanPath}?${params.toString()}`;
  }
  return `https://notebill.app/?${params.toString()}`;
}

/**
 * Privacy-friendly referral arrival detector (URL query params only, zero cookies,
 * zero PII). Returns a concise sanitized source label when a visitor arrives via
 * NoteBill's viral footer or a referral query parameter.
 */
export function detectReferralSource(search: string): string | null {
  if (!search || search === "?") {
    return null;
  }
  const params = new URLSearchParams(search);
  const utmSource = params.get("utm_source")?.trim().toLowerCase() || "";
  const utmMedium = params.get("utm_medium")?.trim().toLowerCase() || "";
  const utmCampaign = params.get("utm_campaign")?.trim().toLowerCase() || "";
  const utmContent = params.get("utm_content")?.trim().toLowerCase() || "";
  const ref = params.get("ref")?.trim().toLowerCase() || "";

  const isReferral =
    utmSource === "notebill_footer" ||
    utmMedium === "viral_footer" ||
    utmMedium === "referral" ||
    utmCampaign === "sent_with_notebill" ||
    Boolean(ref);

  if (!isReferral) {
    return null;
  }

  const rawTag = [utmSource || (ref ? `ref_${ref}` : "referral"), utmContent]
    .filter(Boolean)
    .join(":");
  const sanitized = rawTag.replace(/[^a-z0-9:_-]/g, "").slice(0, 64);
  return sanitized || "referral";
}

/**
 * Privacy-friendly, first-party growth event logger.
 * Sends only the event name, a short non-PII source label, and the local
 * opaque client/session identifier (which the server SHA-256 hashes before storage).
 */
export function trackGrowthEvent(event: GrowthLoopEventName, source = "web_v3"): void {
  if (typeof window === "undefined" || typeof fetch !== "function") {
    return;
  }
  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json"
    };
    const token = getStoredSessionToken();
    const session = getStoredAuthSession();
    if (token) {
      headers.authorization = `Bearer ${token}`;
    }
    headers["x-invoice-user-id"] = session?.userId || getStoredOwnerId();

    void fetch("/api/telemetry/revenue-signals", {
      method: "POST",
      headers,
      credentials: "include",
      keepalive: true,
      body: JSON.stringify({ event, source: source.slice(0, 80) })
    }).catch(() => undefined);
  } catch {
    // Telemetry must never interrupt invoice or portal workflows.
  }
}

/**
 * Mounted once at the router root to capture privacy-friendly `referral_visit`
 * arrivals (deduped once per browser tab session via sessionStorage).
 */
export function GrowthReferralTracker() {
  const location = useLocation();

  useEffect(() => {
    const referralSource = detectReferralSource(location.search);
    if (!referralSource) {
      return;
    }
    try {
      if (window.sessionStorage.getItem(REFERRAL_SESSION_STORAGE_KEY) === referralSource) {
        return;
      }
      window.sessionStorage.setItem(REFERRAL_SESSION_STORAGE_KEY, referralSource);
    } catch {
      // Private browsing / restricted storage: still emit once for this render.
    }
    trackGrowthEvent("referral_visit", `ref_${referralSource}`);
  }, [location.search]);

  return null;
}
