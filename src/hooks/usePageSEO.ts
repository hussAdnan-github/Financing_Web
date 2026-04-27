import { useEffect } from "react";

/* ═══════════════════════════════════════════
   DYNAMIC SEO HOOK
   يحدّث meta tags ديناميكياً حسب الصفحة
   ═══════════════════════════════════════════ */

interface SEOConfig {
  title: string;
  description: string;
  keywords?: string;
  ogImage?: string;
  ogType?: string;
  canonical?: string;
  noIndex?: boolean;
  schema?: Record<string, unknown>;
}

const DEFAULT_OG_IMAGE = "https://your-domain.com/og-image.jpg";
const DEFAULT_CANONICAL = "https://your-domain.com";

function updateMetaTag(name: string, content: string, property = false) {
  const attr = property ? "property" : "name";
  let tag = document.querySelector(`meta[${attr}="${name}"]`);
  if (!tag) {
    tag = document.createElement("meta");
    tag.setAttribute(attr, name);
    document.head.appendChild(tag);
  }
  tag.setAttribute("content", content);
}

function updateLinkTag(rel: string, href: string) {
  let tag = document.querySelector(`link[rel="${rel}"]`);
  if (!tag) {
    tag = document.createElement("link");
    tag.setAttribute("rel", rel);
    document.head.appendChild(tag);
  }
  tag.setAttribute("href", href);
}

function updateTitle(title: string) {
  document.title = title;
}

function updateRobots(noIndex: boolean) {
  const content = noIndex ? "noindex, nofollow" : "index, follow";
  updateMetaTag("robots", content);
  updateMetaTag("googlebot", content);
}

function injectSchema(schema: Record<string, unknown>) {
  const id = "dynamic-schema-ld";
  let script = document.getElementById(id);
  if (!script) {
    script = document.createElement("script");
    script.id = id;
    script.type = "application/ld+json";
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(schema);
}

function removeSchema() {
  const script = document.getElementById("dynamic-schema-ld");
  if (script) script.remove();
}

export function usePageSEO(config: SEOConfig) {
  useEffect(() => {
    /* ─── Title ─── */
    updateTitle(config.title);

    /* ─── Meta Description ─── */
    updateMetaTag("description", config.description);

    /* ─── Keywords ─── */
    if (config.keywords) {
      updateMetaTag("keywords", config.keywords);
    }

    /* ─── Robots ─── */
    updateRobots(config.noIndex ?? false);

    /* ─── Canonical ─── */
    updateLinkTag("canonical", config.canonical || `${DEFAULT_CANONICAL}${window.location.pathname}`);

    /* ─── Open Graph ─── */
    updateMetaTag("og:title", config.title, true);
    updateMetaTag("og:description", config.description, true);
    updateMetaTag("og:url", config.canonical || window.location.href, true);
    updateMetaTag("og:image", config.ogImage || DEFAULT_OG_IMAGE, true);
    updateMetaTag("og:type", config.ogType || "website", true);

    /* ─── Twitter Cards ─── */
    updateMetaTag("twitter:title", config.title);
    updateMetaTag("twitter:description", config.description);
    updateMetaTag("twitter:image", config.ogImage || DEFAULT_OG_IMAGE);

    /* ─── Schema.org ─── */
    if (config.schema) {
      injectSchema(config.schema);
    } else {
      removeSchema();
    }

    /* ─── Cleanup on unmount ─── */
    return () => {
      removeSchema();
    };
  }, [
    config.title,
    config.description,
    config.keywords,
    config.ogImage,
    config.ogType,
    config.canonical,
    config.noIndex,
    config.schema,
  ]);
}

/* ═══════════════════════════════════════════
   PRE-DEFINED SEO CONFIGS
   ═══════════════════════════════════════════ */

export const SEOConfigs = {
  home: (): SEOConfig => ({
    title: "حلول تمويلية متكاملة | قروض شخصية وعقارية في السعودية",
    description:
      "نقدم أفضل الحلول التمويلية في المملكة العربية السعودية — قروض شخصية، تمويل عقاري ومركبات بموافقة سريعة وإجراءات مبسطة.",
    keywords:
      "قروض شخصية، تمويل عقاري، قروض السعودية، تمويل المركبات، تمويل الأعمال، سداد المتعثرات، حلول تمويلية",
    ogType: "website",
  }),

  website: (): SEOConfig => ({
    title: "خدماتنا التمويلية | شركة التمويل المتكامل",
    description:
      "اكتشف مجموعتنا المتكاملة من الخدمات التمويلية — قروض شخصية، تمويل عقاري، تمويل مركبات، وإعادة التمويل في السعودية.",
    keywords:
      "خدمات تمويلية، تمويل شخصي، تمويل عقاري، تمويل مركبات، إعادة تمويل، السعودية",
    ogType: "website",
  }),

  about: (): SEOConfig => ({
    title: "من نحن | شركة التمويل المتكامل — خبرة 10+ سنوات",
    description:
      "تعرف على شركة التمويل المتكامل — رائدة الحلول التمويلية في السعودية منذ 2014. مرخصة من ساما وموثوقة من آلاف العملاء.",
    keywords:
      "من نحن، شركة تمويل، تمويل السعودية، ترخيص ساما، حلول تمويلية، تمويل متكامل",
    ogType: "website",
  }),

  privacy: (): SEOConfig => ({
    title: "سياسة الخصوصية | شركة التمويل المتكامل",
    description:
      "نلتزم بحماية خصوصيتك وأمان بياناتك الشخصية. اقرأ سياسة الخصوصية الخاصة بنا لفهم كيفية جمع واستخدام وحماية معلوماتك.",
    keywords: "سياسة الخصوصية، حماية البيانات، GDPR، نظام حماية البيانات السعودي",
    ogType: "article",
  }),

  login: (): SEOConfig => ({
    title: "تسجيل الدخول | نظام إدارة العملاء",
    description: "تسجيل الدخول إلى نظام إدارة العملاء والتمويل — بوابة الموظفين والمشرفين.",
    keywords: "تسجيل دخول، نظام إدارة، بوابة الموظفين",
    noIndex: true,
  }),

  dashboard: (pageName: string): SEOConfig => ({
    title: `${pageName} | لوحة التحكم — نظام إدارة العملاء`,
    description: `الوصول إلى ${pageName} في نظام إدارة العملاء والتمويل المتكامل.`,
    noIndex: true,
  }),

  notFound: (): SEOConfig => ({
    title: "الصفحة غير موجودة | 404",
    description: "عذراً، الصفحة التي تبحث عنها غير موجودة. تصفح موقعنا للعثور على ما تحتاجه.",
    noIndex: true,
  }),
};