import { useCallback } from "react";
import { useAnalytics as useAnalyticsContext } from "@/components/feature/AnalyticsProvider";

/* ═══════════════════════════════════════════
   SIMPLIFIED ANALYTICS HOOK
   ═══════════════════════════════════════════ */

export function useAnalytics() {
  const ctx = useAnalyticsContext();

  const track = useCallback(
    (eventName: string, params?: Record<string, unknown>) => {
      ctx.trackEvent(eventName, params);
    },
    [ctx]
  );

  const trackFB = useCallback(
    (eventName: string, params?: Record<string, unknown>) => {
      ctx.trackFBEvent(eventName, params);
    },
    [ctx]
  );

  const trackConversion = useCallback(
    (eventName: string, value?: number, currency?: string) => {
      ctx.trackConversion(eventName, value, currency);
    },
    [ctx]
  );

  const trackLead = useCallback(
    (source: string, medium?: string) => {
      ctx.trackEvent("generate_lead", { source, medium });
      ctx.trackFBEvent("Lead", { content_name: source });
    },
    [ctx]
  );

  const trackFormSubmit = useCallback(
    (formName: string, success: boolean) => {
      ctx.trackEvent("form_submit", { form_name: formName, success });
      ctx.trackFBEvent("Contact", { content_name: formName, status: success ? "success" : "failed" });
    },
    [ctx]
  );

  const trackButtonClick = useCallback(
    (buttonName: string, location: string) => {
      ctx.trackEvent("button_click", { button_name: buttonName, location });
    },
    [ctx]
  );

  const trackWhatsApp = useCallback(
    (location: string) => {
      ctx.trackEvent("whatsapp_click", { location });
      ctx.trackFBEvent("Contact", { content_name: "whatsapp", location });
    },
    [ctx]
  );

  const trackServiceInquiry = useCallback(
    (serviceName: string) => {
      ctx.trackEvent("service_inquiry", { service_name: serviceName });
      ctx.trackFBEvent("ViewContent", { content_name: serviceName, content_type: "service" });
    },
    [ctx]
  );

  /* ─── Website-specific events ─── */

  const trackServiceTabSwitch = useCallback(
    (serviceName: string, index: number) => {
      ctx.trackEvent("service_tab_switch", { service_name: serviceName, tab_index: index });
      ctx.trackFBEvent("ViewContent", { content_name: serviceName, content_type: "service_tab" });
    },
    [ctx]
  );

  const trackFAQOpen = useCallback(
    (question: string, category: string) => {
      ctx.trackEvent("faq_open", { question, category });
    },
    [ctx]
  );

  const trackFAQCategorySwitch = useCallback(
    (category: string, index: number) => {
      ctx.trackEvent("faq_category_switch", { category, category_index: index });
    },
    [ctx]
  );

  const trackNavClick = useCallback(
    (linkLabel: string, href: string) => {
      ctx.trackEvent("nav_click", { link_label: linkLabel, href });
    },
    [ctx]
  );

  const trackSocialClick = useCallback(
    (platform: string, location: string) => {
      ctx.trackEvent("social_click", { platform, location });
      ctx.trackFBEvent("Contact", { content_name: platform, location });
    },
    [ctx]
  );

  const trackFooterLink = useCallback(
    (linkLabel: string, href: string) => {
      ctx.trackEvent("footer_link_click", { link_label: linkLabel, href });
    },
    [ctx]
  );

  const trackCTAClick = useCallback(
    (ctaName: string, location: string) => {
      ctx.trackEvent("cta_click", { cta_name: ctaName, location });
      ctx.trackFBEvent("InitiateCheckout", { content_name: ctaName, location });
    },
    [ctx]
  );

  const trackScrollToSection = useCallback(
    (sectionId: string) => {
      ctx.trackEvent("scroll_to_section", { section_id: sectionId });
    },
    [ctx]
  );

  return {
    track,
    trackFB,
    trackConversion,
    trackLead,
    trackFormSubmit,
    trackButtonClick,
    trackWhatsApp,
    trackServiceInquiry,
    trackServiceTabSwitch,
    trackFAQOpen,
    trackFAQCategorySwitch,
    trackNavClick,
    trackSocialClick,
    trackFooterLink,
    trackCTAClick,
    trackScrollToSection,
  };
}