import { useState, useCallback } from "react";
import { useIntegrations, sendClientToCRM, initiateCall, sendSMS, sendWhatsApp, testAccountingConnection, testGoogleCalendarConnection } from "@/hooks/useIntegrations";
import type { IntegrationConfig } from "@/hooks/useIntegrations";

/* ═══════════════════════════════════════════
   INTEGRATIONS TAB — إدارة التكاملات
   CRM + Call Center + Webhook + SMS
   ═══════════════════════════════════════════ */

const INTEGRATION_TYPES = [
  { id: "crm", label: "CRM", icon: "ri-customer-service-2-line", desc: "ربط مع أنظمة إدارة علاقات العملاء" },
  { id: "call_center", label: "كول سنتر", icon: "ri-phone-line", desc: "ربط مع أنظمة الاتصال والمكالمات" },
  { id: "whatsapp", label: "WhatsApp Business", icon: "ri-whatsapp-line", desc: "إرسال رسائل تلقائية عبر WhatsApp Business API" },
  { id: "accounting", label: "المحاسبة", icon: "ri-calculator-line", desc: "ربط مع أنظمة المحاسبة (QuickBooks, Xero, Zoho Books, Odoo)" },
  { id: "google_calendar", label: "Google Calendar", icon: "ri-calendar-event-line", desc: "جدولة الاجتماعات مع العملاء وإنشاء Google Meet تلقائياً" },
  { id: "webhook", label: "Webhook", icon: "ri-webhook-line", desc: "إرسال/استقبال بيانات عبر Webhook" },
  { id: "sms", label: "SMS", icon: "ri-message-3-line", desc: "إرسال رسائل نصية للعملاء" },
];

const CRM_PROVIDERS = [
  { value: "salesforce", label: "Salesforce", icon: "ri-cloud-line" },
  { value: "hubspot", label: "HubSpot", icon: "ri-briefcase-line" },
  { value: "zoho", label: "Zoho CRM", icon: "ri-zcool-line" },
  { value: "webhook", label: "Webhook عام", icon: "ri-webhook-line" },
];

const CALL_CENTER_PROVIDERS = [
  { value: "twilio", label: "Twilio", icon: "ri-global-line" },
  { value: "unifonic", label: "Unifonic (سعودي)", icon: "ri-message-3-line" },
  { value: "taqnyat", label: "Taqnyat (سعودي)", icon: "ri-message-2-line" },
  { value: "3cx", label: "3CX", icon: "ri-customer-service-line" },
  { value: "avaya", label: "Avaya", icon: "ri-headphone-line" },
  { value: "genesys", label: "Genesys Cloud", icon: "ri-cloud-line" },
  { value: "generic_sip", label: "Generic SIP/WebRTC", icon: "ri-wifi-line" },
];

const SMS_PROVIDERS = [
  { value: "twilio", label: "Twilio SMS", icon: "ri-global-line" },
  { value: "unifonic", label: "Unifonic SMS", icon: "ri-message-3-line" },
  { value: "taqnyat", label: "Taqnyat SMS", icon: "ri-message-2-line" },
];

const WHATSAPP_PROVIDERS = [
  { value: "meta", label: "Meta (Cloud API)", icon: "ri-meta-line" },
  { value: "twilio_whatsapp", label: "Twilio WhatsApp", icon: "ri-global-line" },
  { value: "unifonic_whatsapp", label: "Unifonic WhatsApp", icon: "ri-message-3-line" },
  { value: "infobip", label: "Infobip", icon: "ri-chat-3-line" },
];

const ACCOUNTING_PROVIDERS = [
  { value: "quickbooks", label: "QuickBooks Online", icon: "ri-file-list-3-line" },
  { value: "xero", label: "Xero", icon: "ri-bar-chart-box-line" },
  { value: "zoho_books", label: "Zoho Books", icon: "ri-book-2-line" },
  { value: "odoo", label: "Odoo Accounting", icon: "ri-apps-line" },
  { value: "wave", label: "Wave", icon: "ri-line-chart-line" },
];

const GOOGLE_CALENDAR_PROVIDERS = [
  { value: "google_oauth", label: "Google OAuth 2.0", icon: "ri-google-line" },
  { value: "service_account", label: "Service Account", icon: "ri-server-line" },
];

export default function IntegrationsTab() {
  const {
    configs,
    loading,
    error,
    createConfig,
    updateConfig,
    deleteConfig,
    toggleActive,
  } = useIntegrations() as ReturnType<typeof useIntegrations>;

  const [showModal, setShowModal] = useState(false);
  const [modalType, setModalType] = useState<IntegrationConfig["integration_type"]>("crm");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [testLoading, setTestLoading] = useState(false);

  // Form state
  const [formName, setFormName] = useState("");
  const [formProvider, setFormProvider] = useState("");
  const [formApiUrl, setFormApiUrl] = useState("");
  const [formApiKey, setFormApiKey] = useState("");
  const [formApiSecret, setFormApiSecret] = useState("");
  const [formFromNumber, setFormFromNumber] = useState("");
  const [formWebhookUrl, setFormWebhookUrl] = useState("");
  const [formAccountSid, setFormAccountSid] = useState("");
  const [formAuthToken, setFormAuthToken] = useState("");
  const [formPhoneNumberId, setFormPhoneNumberId] = useState("");
  const [formBusinessAccountId, setFormBusinessAccountId] = useState("");
  const [formWebhookVerifyToken, setFormWebhookVerifyToken] = useState("");
  const [formIsActive, setFormIsActive] = useState(true);
  // Accounting-specific fields
  const [formRealmId, setFormRealmId] = useState("");
  const [formTenantId, setFormTenantId] = useState("");
  const [formOrganizationId, setFormOrganizationId] = useState("");
  const [formRefreshToken, setFormRefreshToken] = useState("");
  const [formClientId, setFormClientId] = useState("");
  const [formClientSecret, setFormClientSecret] = useState("");

  const resetForm = useCallback(() => {
    setFormName("");
    setFormProvider("");
    setFormApiUrl("");
    setFormApiKey("");
    setFormApiSecret("");
    setFormFromNumber("");
    setFormWebhookUrl("");
    setFormAccountSid("");
    setFormAuthToken("");
    setFormPhoneNumberId("");
    setFormBusinessAccountId("");
    setFormWebhookVerifyToken("");
    setFormIsActive(true);
    setFormRealmId("");
    setFormTenantId("");
    setFormOrganizationId("");
    setFormRefreshToken("");
    setFormClientId("");
    setFormClientSecret("");
    setEditingId(null);
    setTestResult(null);
  }, []);

  const openCreate = (type: IntegrationConfig["integration_type"]) => {
    resetForm();
    setModalType(type);
    setShowModal(true);
  };

  const openEdit = (config: IntegrationConfig) => {
    setEditingId(config.id);
    setModalType(config.integration_type);
    setFormName(config.name);
    setFormProvider(config.provider);
    setFormIsActive(config.is_active);
    const c = config.config;
    setFormApiUrl((c.api_url as string) ?? "");
    setFormApiKey((c.api_key as string) ?? "");
    setFormApiSecret((c.api_secret as string) ?? "");
    setFormFromNumber((c.from_number as string) ?? "");
    setFormWebhookUrl((c.webhook_url as string) ?? "");
    setFormAccountSid((c.account_sid as string) ?? "");
    setFormAuthToken((c.auth_token as string) ?? "");
    setFormPhoneNumberId((c.phone_number_id as string) ?? "");
    setFormBusinessAccountId((c.business_account_id as string) ?? "");
    setFormWebhookVerifyToken((c.webhook_verify_token as string) ?? "");
    setFormRealmId((c.realm_id as string) ?? "");
    setFormTenantId((c.tenant_id as string) ?? "");
    setFormOrganizationId((c.organization_id as string) ?? "");
    setFormRefreshToken((c.refresh_token as string) ?? "");
    setFormClientId((c.client_id as string) ?? "");
    setFormClientSecret((c.client_secret as string) ?? "");
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!formName.trim() || !formProvider.trim()) return;

    const configPayload: Record<string, unknown> = {};
    if (formApiUrl) configPayload.api_url = formApiUrl;
    if (formApiKey) configPayload.api_key = formApiKey;
    if (formApiSecret) configPayload.api_secret = formApiSecret;
    if (formFromNumber) configPayload.from_number = formFromNumber;
    if (formWebhookUrl) configPayload.webhook_url = formWebhookUrl;
    if (formAccountSid) configPayload.account_sid = formAccountSid;
    if (formAuthToken) configPayload.auth_token = formAuthToken;
    if (formPhoneNumberId) configPayload.phone_number_id = formPhoneNumberId;
    if (formBusinessAccountId) configPayload.business_account_id = formBusinessAccountId;
    if (formWebhookVerifyToken) configPayload.webhook_verify_token = formWebhookVerifyToken;
    if (formRealmId) configPayload.realm_id = formRealmId;
    if (formTenantId) configPayload.tenant_id = formTenantId;
    if (formOrganizationId) configPayload.organization_id = formOrganizationId;
    if (formRefreshToken) configPayload.refresh_token = formRefreshToken;
    if (formClientId) configPayload.client_id = formClientId;
    if (formClientSecret) configPayload.client_secret = formClientSecret;

    if (editingId) {
      await updateConfig(editingId, {
        name: formName,
        provider: formProvider,
        is_active: formIsActive,
        config: configPayload,
      });
    } else {
      await createConfig({
        integration_type: modalType,
        name: formName,
        provider: formProvider,
        is_active: formIsActive,
        config: configPayload,
      });
    }
    setShowModal(false);
    resetForm();
  };

  const handleTest = async (config: IntegrationConfig) => {
    setTestLoading(true);
    setTestResult(null);
    try {
      if (config.integration_type === "crm") {
        const result = await sendClientToCRM("test-client", "test", config.id);
        setTestResult(result);
      } else if (config.integration_type === "call_center") {
        const result = await initiateCall(config.id, "0500000000", "test-client");
        setTestResult(result);
      } else if (config.integration_type === "sms") {
        const result = await sendSMS(config.id, "0500000000", "رسالة تجريبية من النظام", "test-client");
        setTestResult(result);
      } else if (config.integration_type === "whatsapp") {
        const result = await sendWhatsApp(config.id, "0500000000", "رسالة تجريبية من نظام إدارة العملاء");
        setTestResult(result);
      } else if (config.integration_type === "accounting") {
        const result = await testAccountingConnection(config.id);
        setTestResult(result);
      } else if (config.integration_type === "google_calendar") {
        const result = await testGoogleCalendarConnection(config.id);
        setTestResult(result);
      } else {
        setTestResult({ success: true, message: "Webhook جاهز — يرجى إرسال طلب تجريبي" });
      }
    } catch (err) {
      setTestResult({ success: false, message: (err as Error).message });
    }
    setTestLoading(false);
  };

  const getProviderLabel = (type: string, provider: string) => {
    const list =
      type === "crm"
        ? CRM_PROVIDERS
        : type === "call_center"
        ? CALL_CENTER_PROVIDERS
        : type === "sms"
        ? SMS_PROVIDERS
        : type === "whatsapp"
        ? WHATSAPP_PROVIDERS
        : type === "accounting"
        ? ACCOUNTING_PROVIDERS
        : type === "google_calendar"
        ? GOOGLE_CALENDAR_PROVIDERS
        : [];
    return list.find((p) => p.value === provider)?.label ?? provider;
  };

  const getProviderIcon = (type: string, provider: string) => {
    const list =
      type === "crm"
        ? CRM_PROVIDERS
        : type === "call_center"
        ? CALL_CENTER_PROVIDERS
        : type === "sms"
        ? SMS_PROVIDERS
        : type === "whatsapp"
        ? WHATSAPP_PROVIDERS
        : type === "accounting"
        ? ACCOUNTING_PROVIDERS
        : type === "google_calendar"
        ? GOOGLE_CALENDAR_PROVIDERS
        : [];
    return list.find((p) => p.value === provider)?.icon ?? "ri-settings-line";
  };

  const filteredConfigs = (type: string) =>
    configs.filter((c) => c.integration_type === type);

  return (
    <div className="space-y-5">
      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl px-4 py-3 flex items-center gap-2">
          <i className="ri-error-warning-line text-red-500"></i>
          <span className="text-sm text-red-700 dark:text-red-400">{error}</span>
        </div>
      )}

      {testResult && (
        <div
          className={`rounded-xl px-4 py-3 flex items-center gap-2 border ${
            testResult.success
              ? "bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800"
              : "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800"
          }`}
        >
          <i
            className={`${testResult.success ? "ri-check-line text-emerald-500" : "ri-error-warning-line text-red-500"}`}
          ></i>
          <span
            className={`text-sm ${testResult.success ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"}`}
          >
            {testResult.message}
          </span>
          <button
            onClick={() => setTestResult(null)}
            className="mr-auto w-6 h-6 flex items-center justify-center rounded hover:bg-black/5 cursor-pointer"
          >
            <i className="ri-close-line text-gray-400"></i>
          </button>
        </div>
      )}

      {INTEGRATION_TYPES.map((type) => (
        <div
          key={type.id}
          className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-100 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-800/60">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-brand-50 dark:bg-brand-900/20 flex items-center justify-center">
                <i className={`${type.icon} text-brand-500 text-sm`}></i>
              </div>
              <div>
                <h3 className="text-sm font-bold text-gray-800 dark:text-gray-100">{type.label}</h3>
                <p className="text-xs text-gray-400 dark:text-gray-500">{type.desc}</p>
              </div>
            </div>
            <button
              onClick={() => openCreate(type.id as IntegrationConfig["integration_type"])}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-brand-500 text-white font-medium hover:bg-brand-600 cursor-pointer whitespace-nowrap transition-colors"
            >
              <i className="ri-add-line"></i>
              إضافة تكامل
            </button>
          </div>

          {/* List */}
          <div className="divide-y divide-gray-50 dark:divide-gray-800">
            {filteredConfigs(type.id).length === 0 ? (
              <div className="px-5 py-8 text-center">
                <div className="w-12 h-12 flex items-center justify-center rounded-xl bg-gray-50 dark:bg-gray-800 mx-auto mb-3">
                  <i className={`${type.icon} text-gray-300 dark:text-gray-600 text-xl`}></i>
                </div>
                <p className="text-sm text-gray-400 dark:text-gray-500">لا توجد تكاملات مضافة</p>
                <p className="text-xs text-gray-300 dark:text-gray-600 mt-1">اضغط "إضافة تكامل" لربط نظام جديد</p>
              </div>
            ) : (
              filteredConfigs(type.id).map((config) => (
                <div
                  key={config.id}
                  className="px-5 py-4 flex items-center justify-between hover:bg-gray-50/50 dark:hover:bg-gray-800/30 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-gray-50 dark:bg-gray-800 flex items-center justify-center flex-shrink-0">
                      <i className={`${getProviderIcon(type.id, config.provider)} text-gray-500 dark:text-gray-400 text-sm`}></i>
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-gray-800 dark:text-gray-100">{config.name}</p>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                            config.is_active
                              ? "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400"
                              : "bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400"
                          }`}
                        >
                          {config.is_active ? "مفعّل" : "معطّل"}
                        </span>
                      </div>
                      <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
                        {getProviderLabel(type.id, config.provider)} — {new Date(config.updated_at).toLocaleDateString("ar-SA")}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleTest(config)}
                      disabled={testLoading}
                      className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-400 hover:text-brand-500 hover:bg-brand-50 dark:hover:bg-brand-900/20 transition-colors cursor-pointer disabled:opacity-50"
                      title="اختبار الاتصال"
                    >
                      <i className="ri-flashlight-line text-sm"></i>
                    </button>
                    <button
                      onClick={() => toggleActive(config.id, !config.is_active)}
                      className={`relative w-10 h-5 rounded-full transition-all flex-shrink-0 cursor-pointer ${
                        config.is_active ? "bg-brand-500" : "bg-gray-200 dark:bg-gray-700"
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all ${
                          config.is_active ? "right-0.5" : "left-0.5"
                        }`}
                      ></span>
                    </button>
                    <button
                      onClick={() => openEdit(config)}
                      className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
                      title="تعديل"
                    >
                      <i className="ri-pencil-line text-sm"></i>
                    </button>
                    <button
                      onClick={() => {
                        if (confirm("هل أنت متأكد من حذف هذا التكامل؟")) {
                          deleteConfig(config.id);
                        }
                      }}
                      className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors cursor-pointer"
                      title="حذف"
                    >
                      <i className="ri-delete-bin-line text-sm"></i>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ))}

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" dir="rtl">
          <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-lg overflow-hidden border border-gray-100 dark:border-gray-800">
            <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">
                {editingId ? "تعديل تكامل" : "إضافة تكامل جديد"}
              </h3>
              <button
                onClick={() => {
                  setShowModal(false);
                  resetForm();
                }}
                className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer"
              >
                <i className="ri-close-line text-gray-500 dark:text-gray-400"></i>
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
              {/* Name */}
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">اسم التكامل</label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="مثال: Salesforce Production"
                  className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100"
                />
              </div>

              {/* Provider */}
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">المزود</label>
                <select
                  value={formProvider}
                  onChange={(e) => setFormProvider(e.target.value)}
                  className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100 cursor-pointer"
                >
                  <option value="">اختر المزود</option>
                  {(modalType === "crm"
                    ? CRM_PROVIDERS
                    : modalType === "call_center"
                    ? CALL_CENTER_PROVIDERS
                    : modalType === "sms"
                    ? SMS_PROVIDERS
                    : []
                  ).map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                  {modalType === "whatsapp" &&
                    WHATSAPP_PROVIDERS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  {modalType === "accounting" &&
                    ACCOUNTING_PROVIDERS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  {modalType === "google_calendar" &&
                    GOOGLE_CALENDAR_PROVIDERS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                </select>
              </div>

              {/* API URL */}
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">رابط API</label>
                <input
                  type="url"
                  value={formApiUrl}
                  onChange={(e) => setFormApiUrl(e.target.value)}
                  placeholder="https://api.example.com/v1/"
                  className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100"
                  dir="ltr"
                />
              </div>

              {/* API Key */}
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">API Key / Token</label>
                <input
                  type="password"
                  value={formApiKey}
                  onChange={(e) => setFormApiKey(e.target.value)}
                  placeholder="••••••••••••••••"
                  className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100"
                  dir="ltr"
                />
              </div>

              {/* API Secret (optional) */}
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">
                  API Secret <span className="text-gray-300">(اختياري)</span>
                </label>
                <input
                  type="password"
                  value={formApiSecret}
                  onChange={(e) => setFormApiSecret(e.target.value)}
                  placeholder="••••••••••••••••"
                  className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100"
                  dir="ltr"
                />
              </div>

              {/* Google Calendar-specific fields */}
              {modalType === "google_calendar" && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">
                      Calendar ID
                      <span className="text-gray-400 font-normal mr-1">(اتركه فارغاً لاستخدام التقويم الرئيسي)</span>
                    </label>
                    <input
                      type="text"
                      value={formRealmId}
                      onChange={(e) => setFormRealmId(e.target.value)}
                      placeholder="primary أو example@group.calendar.google.com"
                      className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100"
                      dir="ltr"
                    />
                  </div>
                  <div className="bg-sky-50 dark:bg-sky-900/20 border border-sky-200 dark:border-sky-800 rounded-lg p-3">
                    <p className="text-xs font-medium text-sky-700 dark:text-sky-400 mb-1">كيف تحصل على Access Token؟</p>
                    <ol className="text-xs text-sky-600 dark:text-sky-500 space-y-1 list-decimal list-inside">
                      <li>روح لـ Google Cloud Console → APIs &amp; Services</li>
                      <li>فعّل Google Calendar API</li>
                      <li>أنشئ OAuth 2.0 Client ID</li>
                      <li>استخدم OAuth Playground للحصول على Access Token</li>
                      <li>الصق الـ Access Token في حقل API Key أعلاه</li>
                    </ol>
                  </div>
                </>
              )}

              {/* Accounting-specific fields */}
              {modalType === "accounting" && (
                <>
                  {/* QuickBooks */}
                  {formProvider === "quickbooks" && (
                    <div>
                      <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">
                        Realm ID (Company ID)
                        <span className="text-gray-400 font-normal mr-1">(من QuickBooks Dashboard)</span>
                      </label>
                      <input
                        type="text"
                        value={formRealmId}
                        onChange={(e) => setFormRealmId(e.target.value)}
                        placeholder="123456789"
                        className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100"
                        dir="ltr"
                      />
                    </div>
                  )}
                  {/* Xero */}
                  {formProvider === "xero" && (
                    <div>
                      <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">
                        Tenant ID
                        <span className="text-gray-400 font-normal mr-1">(من Xero Developer Portal)</span>
                      </label>
                      <input
                        type="text"
                        value={formTenantId}
                        onChange={(e) => setFormTenantId(e.target.value)}
                        placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                        className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100"
                        dir="ltr"
                      />
                    </div>
                  )}
                  {/* Zoho Books */}
                  {formProvider === "zoho_books" && (
                    <div>
                      <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">
                        Organization ID
                        <span className="text-gray-400 font-normal mr-1">(من Zoho Books Settings)</span>
                      </label>
                      <input
                        type="text"
                        value={formOrganizationId}
                        onChange={(e) => setFormOrganizationId(e.target.value)}
                        placeholder="20081234567"
                        className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100"
                        dir="ltr"
                      />
                    </div>
                  )}
                  {/* OAuth fields for QB/Xero/Zoho */}
                  {(formProvider === "quickbooks" || formProvider === "xero" || formProvider === "zoho_books") && (
                    <>
                      <div>
                        <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">Client ID (OAuth)</label>
                        <input
                          type="text"
                          value={formClientId}
                          onChange={(e) => setFormClientId(e.target.value)}
                          placeholder="ABcDEfGhIjKlMnOpQrStUvWxYz"
                          className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100"
                          dir="ltr"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">Client Secret (OAuth)</label>
                        <input
                          type="password"
                          value={formClientSecret}
                          onChange={(e) => setFormClientSecret(e.target.value)}
                          placeholder="••••••••••••••••"
                          className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100"
                          dir="ltr"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">
                          Refresh Token
                          <span className="text-gray-400 font-normal mr-1">(للتجديد التلقائي)</span>
                        </label>
                        <input
                          type="password"
                          value={formRefreshToken}
                          onChange={(e) => setFormRefreshToken(e.target.value)}
                          placeholder="••••••••••••••••"
                          className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100"
                          dir="ltr"
                        />
                      </div>
                    </>
                  )}
                  <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-3">
                    <p className="text-xs font-medium text-amber-700 dark:text-amber-400 mb-1">ملاحظة مهمة</p>
                    <p className="text-xs text-amber-600 dark:text-amber-500">
                      Access Token يُستخدم كـ API Key في الحقل أعلاه. للحصول عليه:
                      {formProvider === "quickbooks" && " QuickBooks Developer Portal → My Apps → OAuth 2.0 Playground"}
                      {formProvider === "xero" && " Xero Developer Portal → My Apps → OAuth 2.0 → Generate Token"}
                      {formProvider === "zoho_books" && " Zoho API Console → Self Client → Generate Token"}
                      {formProvider === "odoo" && " Odoo Settings → Technical → API Keys"}
                      {formProvider === "wave" && " Wave Developer Portal → Applications → API Token"}
                    </p>
                  </div>
                </>
              )}

              {/* Meta-specific fields */}
              {formProvider === "meta" && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">
                      Phone Number ID
                      <span className="text-gray-400 font-normal mr-1">(من Meta Business Manager)</span>
                    </label>
                    <input
                      type="text"
                      value={formPhoneNumberId}
                      onChange={(e) => setFormPhoneNumberId(e.target.value)}
                      placeholder="123456789012345"
                      className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100"
                      dir="ltr"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">
                      WhatsApp Business Account ID (WABA ID)
                    </label>
                    <input
                      type="text"
                      value={formBusinessAccountId}
                      onChange={(e) => setFormBusinessAccountId(e.target.value)}
                      placeholder="987654321098765"
                      className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100"
                      dir="ltr"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">
                      Webhook Verify Token
                      <span className="text-gray-400 font-normal mr-1">(كلمة سر للتحقق من الـ Webhook)</span>
                    </label>
                    <input
                      type="text"
                      value={formWebhookVerifyToken}
                      onChange={(e) => setFormWebhookVerifyToken(e.target.value)}
                      placeholder="my_secret_verify_token"
                      className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100"
                      dir="ltr"
                    />
                  </div>
                  <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-3">
                    <p className="text-xs font-medium text-amber-700 dark:text-amber-400 mb-1">رابط الـ Webhook لـ Meta</p>
                    <p className="text-xs text-amber-600 dark:text-amber-500 font-mono break-all" dir="ltr">
                      https://kolwayjfixqjkmvnmhzk.supabase.co/functions/v1/whatsapp-business
                    </p>
                    <p className="text-xs text-amber-500 dark:text-amber-600 mt-1">أضف هذا الرابط في Meta Business Manager &gt; WhatsApp &gt; Configuration &gt; Webhook</p>
                  </div>
                </>
              )}

              {/* Twilio-specific fields */}
              {(formProvider === "twilio" || formProvider === "twilio_whatsapp") && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">Account SID</label>
                    <input
                      type="text"
                      value={formAccountSid}
                      onChange={(e) => setFormAccountSid(e.target.value)}
                      placeholder="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                      className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100"
                      dir="ltr"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">Auth Token</label>
                    <input
                      type="password"
                      value={formAuthToken}
                      onChange={(e) => setFormAuthToken(e.target.value)}
                      placeholder="••••••••••••••••"
                      className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100"
                      dir="ltr"
                    />
                  </div>
                </>
              )}

              {/* From Number */}
              {(modalType === "call_center" || modalType === "sms" || modalType === "whatsapp") && (
                <div>
                  <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">رقم المرسل / المتصل</label>
                  <input
                    type="text"
                    value={formFromNumber}
                    onChange={(e) => setFormFromNumber(e.target.value)}
                    placeholder="+9665xxxxxxxx"
                    className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100"
                    dir="ltr"
                  />
                </div>
              )}

              {/* Webhook URL */}
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">
                  Webhook URL <span className="text-gray-300">(لاستقبال الأحداث)</span>
                </label>
                <input
                  type="url"
                  value={formWebhookUrl}
                  onChange={(e) => setFormWebhookUrl(e.target.value)}
                  placeholder="https://your-domain.com/webhook/call-center"
                  className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100"
                  dir="ltr"
                />
              </div>

              {/* Active toggle */}
              <div className="flex items-center justify-between py-2">
                <div>
                  <p className="text-sm font-medium text-gray-700 dark:text-gray-300">تفعيل التكامل</p>
                  <p className="text-xs text-gray-400 dark:text-gray-500">عند التفعيل سيتم إرسال البيانات تلقائياً</p>
                </div>
                <button
                  onClick={() => setFormIsActive(!formIsActive)}
                  className={`relative w-10 h-5 rounded-full transition-all flex-shrink-0 cursor-pointer ${
                    formIsActive ? "bg-brand-500" : "bg-gray-200 dark:bg-gray-700"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all ${
                      formIsActive ? "right-0.5" : "left-0.5"
                    }`}
                  ></span>
                </button>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-gray-100 dark:border-gray-800 flex gap-3">
              <button
                onClick={() => {
                  setShowModal(false);
                  resetForm();
                }}
                className="px-4 py-2.5 rounded-lg border border-gray-200 dark:border-gray-700 text-sm font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer whitespace-nowrap"
              >
                إلغاء
              </button>
              <button
                onClick={handleSave}
                disabled={!formName.trim() || !formProvider.trim()}
                className="flex-1 px-4 py-2.5 rounded-lg bg-brand-500 text-white text-sm font-medium hover:bg-brand-600 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap transition-colors"
              >
                {editingId ? "حفظ التعديلات" : "إضافة التكامل"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}