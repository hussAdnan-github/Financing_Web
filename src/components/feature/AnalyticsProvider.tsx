import { createContext, useContext, useCallback, useEffect } from "react";

/* ═══════════════════════════════════════════
   ANALYTICS CONFIG — استبدل الـ IDs
   ═══════════════════════════════════════════ */
const GA4_ID = "G-XXXXXXXXXX";
const FB_PIXEL_ID = "123456789012345";
const GTM_ID = "GTM-XXXXXX";

/* ═══════════════════════════════════════════
   TYPES
   ═══════════════════════════════════════════ */
interface AnalyticsContextType {
  trackPageView: (path: string, title?: string) => void;
  trackEvent: (name: string, params?: Record<string, unknown>) => void;
  trackFBEvent: (eventName: string, params?: Record<string, unknown>) => void;
  trackConversion: (eventName: string, value?: number, currency?: string) => void;
}

const AnalyticsContext = createContext<AnalyticsContextType | null>(null);

export function useAnalytics() {
  const ctx = useContext(AnalyticsContext);
  if (!ctx) {
    throw new Error("useAnalytics must be used within AnalyticsProvider");
  }
  return ctx;
}

/* ═══════════════════════════════════════════
   GA4 TRACKER
   ═══════════════════════════════════════════ */
function sendGA4PageView(path: string, title?: string) {
  if (typeof window === "undefined" || !(window as Record<string, unknown>).gtag) return;
  (window as Record<string, unknown>).gtag("event", "page_view", {
    page_path: path,
    page_title: title || document.title,
    page_location: window.location.href,
    send_to: GA4_ID,
  });
}

function sendGA4Event(name: string, params?: Record<string, unknown>) {
  if (typeof window === "undefined" || !(window as Record<string, unknown>).gtag) return;
  (window as Record<string, unknown>).gtag("event", name, {
    ...params,
    send_to: GA4_ID,
  });
}

/* ═══════════════════════════════════════════
   FACEBOOK PIXEL TRACKER
   ═══════════════════════════════════════════ */
function sendFBEvent(eventName: string, params?: Record<string, unknown>) {
  if (typeof window === "undefined" || !(window as Record<string, unknown>).fbq) return;
  (window as Record<string, unknown>).fbq("track", eventName, params);
}

function sendFBConversion(eventName: string, value?: number, currency = "SAR") {
  if (typeof window === "undefined" || !(window as Record<string, unknown>).fbq) return;
  const params: Record<string, unknown> = { currency };
  if (value !== undefined) params.value = value;
  (window as Record<string, unknown>).fbq("track", eventName, params);
}

/* ═══════════════════════════════════════════
   GTM DATA LAYER
   ═══════════════════════════════════════════ */
function pushGTMEvent(event: string, data?: Record<string, unknown>) {
  if (typeof window === "undefined" || !(window as Record<string, unknown>).dataLayer) return;
  (window as Record<string, unknown>).dataLayer.push({
    event,
    ...data,
  });
}

/* ═══════════════════════════════════════════
   PROVIDER
   ═══════════════════════════════════════════ */
export function AnalyticsProvider({ children }: { children: React.ReactNode }) {
  const trackPageView = useCallback((path: string, title?: string) => {
    sendGA4PageView(path, title);
    sendFBEvent("PageView");
    pushGTMEvent("pageview", { page_path: path, page_title: title });
  }, []);

  const trackEvent = useCallback((name: string, params?: Record<string, unknown>) => {
    sendGA4Event(name, params);
    pushGTMEvent("custom_event", { event_name: name, ...params });
  }, []);

  const trackFBEvent = useCallback((eventName: string, params?: Record<string, unknown>) => {
    sendFBEvent(eventName, params);
  }, []);

  const trackConversion = useCallback((eventName: string, value?: number, currency?: string) => {
    sendGA4Event(eventName, { value, currency: currency || "SAR" });
    sendFBConversion(eventName, value, currency);
  }, []);

  /* Track initial page view */
  useEffect(() => {
    trackPageView(window.location.pathname, document.title);
  }, [trackPageView]);

  return (
    <AnalyticsContext.Provider
      value={{ trackPageView, trackEvent, trackFBEvent, trackConversion }}
    >
      {children}
    </AnalyticsContext.Provider>
  );
}

/* ═══════════════════════════════════════════
   PRE-DEFINED EVENT HELPERS
   ═══════════════════════════════════════════ */
export const AnalyticsEvents = {
  /* ─── Landing Page ─── */
  LANDING_HERO_CTA: "landing_hero_cta",
  LANDING_FORM_START: "landing_form_start",
  LANDING_FORM_SUBMIT: "landing_form_submit",
  LANDING_WHATSAPP_CLICK: "landing_whatsapp_click",
  LANDING_SERVICE_CLICK: "landing_service_click",

  /* ─── Website ─── */
  WEBSITE_NAV_CLICK: "website_nav_click",
  WEBSITE_CONTACT_SUBMIT: "website_contact_submit",
  WEBSITE_SERVICE_INQUIRY: "website_service_inquiry",

  /* ─── Dashboard ─── */
  DASHBOARD_LOGIN: "dashboard_login",
  DASHBOARD_LOGOUT: "dashboard_logout",
  DASHBOARD_CLIENT_CREATE: "dashboard_client_create",
  DASHBOARD_CLIENT_UPDATE: "dashboard_client_update",
  DASHBOARD_CLIENT_STAGE_CHANGE: "dashboard_client_stage_change",
  DASHBOARD_EXPORT: "dashboard_export",

  /* ─── Conversions ─── */
  CONVERSION_LEAD: "conversion_lead",
  CONVERSION_APPLICATION: "conversion_application",
  CONVERSION_APPROVAL: "conversion_approval",
} as const;

/* ═══════════════════════════════════════════
   WINDOW TYPE DECLARATIONS
   ═══════════════════════════════════════════ */
declare global {
  interface Window {
    gtag: (...args: unknown[]) => void;
    fbq: (...args: unknown[]) => void;
    dataLayer: Record<string, unknown>[];
  }
}