import { useState, useRef, useEffect } from "react";
import {
  useWhatsAppMessages,
  useIntegrations,
  sendWhatsApp,
  sendWhatsAppTemplate,
  getWhatsAppTemplates,
} from "@/hooks/useIntegrations";
import type { WhatsAppMessage } from "@/hooks/useIntegrations";

/* ═══════════════════════════════════════════
   WHATSAPP TAB — محادثة WhatsApp Business
   ═══════════════════════════════════════════ */

interface WhatsAppTabProps {
  clientId: string;
  phone: string;
  clientName: string;
}

const QUICK_TEMPLATES = [
  {
    id: "welcome",
    label: "ترحيب",
    icon: "ri-hand-heart-line",
    text: "مرحباً {name}، شكراً لتواصلك معنا. سيتم التواصل معك في أقرب وقت.",
  },
  {
    id: "docs_required",
    label: "طلب مستندات",
    icon: "ri-file-list-3-line",
    text: "مرحباً {name}، نحتاج منك إرسال المستندات التالية لاستكمال طلبك: 1) الهوية الوطنية 2) كشف الراتب 3) كشف الحساب البنكي.",
  },
  {
    id: "offer_ready",
    label: "عرض جاهز",
    icon: "ri-gift-line",
    text: "مرحباً {name}، يسعدنا إبلاغك بأن عرض التمويل الخاص بك جاهز. يرجى التواصل معنا لمراجعة التفاصيل.",
  },
  {
    id: "approved",
    label: "موافقة",
    icon: "ri-checkbox-circle-line",
    text: "تهانينا {name}! تمت الموافقة على طلب التمويل الخاص بك. سيتواصل معك أحد موظفينا لإتمام الإجراءات.",
  },
  {
    id: "reminder",
    label: "تذكير",
    icon: "ri-alarm-line",
    text: "مرحباً {name}، هذا تذكير بموعدك معنا. نرجو التأكيد أو التواصل معنا لإعادة الجدولة.",
  },
  {
    id: "followup",
    label: "متابعة",
    icon: "ri-refresh-line",
    text: "مرحباً {name}، نتابع معك بخصوص طلبك. هل تحتاج أي مساعدة إضافية؟",
  },
];

export default function WhatsAppTab({ clientId, phone, clientName }: WhatsAppTabProps) {
  const { messages, loading } = useWhatsAppMessages(clientId);
  const { getActiveByType } = useIntegrations();

  const [inputMessage, setInputMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sendResult, setSendResult] = useState<{ success: boolean; message: string } | null>(null);
  const [showTemplates, setShowTemplates] = useState(false);
  const [showApiTemplates, setShowApiTemplates] = useState(false);
  const [apiTemplates, setApiTemplates] = useState<unknown[]>([]);
  const [apiTemplatesLoading, setApiTemplatesLoading] = useState(false);
  const [activeView, setActiveView] = useState<"chat" | "templates">("chat");

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const waConfigs = getActiveByType("whatsapp");
  const activeConfig = waConfigs[0];

  useEffect(() => {
    if (activeView === "chat") {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, activeView]);

  const handleSend = async () => {
    if (!inputMessage.trim() || !activeConfig) return;
    setSending(true);
    setSendResult(null);
    const result = await sendWhatsApp(activeConfig.id, phone, inputMessage, clientId);
    setSendResult(result);
    if (result.success) setInputMessage("");
    setSending(false);
  };

  const handleQuickTemplate = (template: (typeof QUICK_TEMPLATES)[0]) => {
    const text = template.text.replace("{name}", clientName);
    setInputMessage(text);
    setShowTemplates(false);
  };

  const handleLoadApiTemplates = async () => {
    if (!activeConfig) return;
    setApiTemplatesLoading(true);
    const result = await getWhatsAppTemplates(activeConfig.id);
    if (result.success) setApiTemplates(result.templates ?? []);
    setApiTemplatesLoading(false);
    setShowApiTemplates(true);
  };

  const handleSendApiTemplate = async (templateName: string, language: string) => {
    if (!activeConfig) return;
    setSending(true);
    const result = await sendWhatsAppTemplate(
      activeConfig.id,
      phone,
      templateName,
      language,
      [clientName],
      clientId
    );
    setSendResult(result);
    setSending(false);
  };

  const statusIcon = (status: WhatsAppMessage["status"]) => {
    switch (status) {
      case "sent": return <i className="ri-check-line text-gray-400 text-xs"></i>;
      case "delivered": return <i className="ri-check-double-line text-gray-400 text-xs"></i>;
      case "read": return <i className="ri-check-double-line text-emerald-500 text-xs"></i>;
      case "failed": return <i className="ri-error-warning-line text-red-400 text-xs"></i>;
      default: return <i className="ri-time-line text-gray-300 text-xs"></i>;
    }
  };

  const msgTypeIcon = (type: string) => {
    switch (type) {
      case "image": return "ri-image-line";
      case "document": return "ri-file-line";
      case "audio": return "ri-mic-line";
      case "video": return "ri-video-line";
      case "template": return "ri-layout-line";
      default: return "ri-message-3-line";
    }
  };

  if (!activeConfig) {
    return (
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-10 text-center">
        <div className="w-16 h-16 flex items-center justify-center rounded-2xl bg-green-50 dark:bg-green-900/20 mx-auto mb-4">
          <i className="ri-whatsapp-line text-green-500 text-3xl"></i>
        </div>
        <h3 className="text-base font-bold text-gray-800 dark:text-gray-100 mb-2">
          WhatsApp Business غير مفعّل
        </h3>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-5 max-w-sm mx-auto">
          لإرسال رسائل WhatsApp تلقائية، يجب ربط حساب WhatsApp Business API من الإعدادات
        </p>
        <a
          href="/dashboard/settings"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-green-500 text-white text-sm font-medium rounded-lg hover:bg-green-600 transition-colors cursor-pointer"
        >
          <i className="ri-settings-3-line"></i>
          الذهاب للإعدادات
        </a>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-green-50 dark:bg-green-900/20 flex items-center justify-center">
              <i className="ri-whatsapp-line text-green-500 text-lg"></i>
            </div>
            <div>
              <h3 className="text-sm font-bold text-gray-800 dark:text-gray-100">
                WhatsApp Business
              </h3>
              <p className="text-xs text-gray-400 dark:text-gray-500">
                {activeConfig.name} — {phone}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveView("chat")}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                activeView === "chat"
                  ? "bg-green-500 text-white"
                  : "text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800"
              }`}
            >
              <i className="ri-chat-3-line ml-1"></i>
              المحادثة
            </button>
            <button
              onClick={() => setActiveView("templates")}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                activeView === "templates"
                  ? "bg-green-500 text-white"
                  : "text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800"
              }`}
            >
              <i className="ri-layout-line ml-1"></i>
              القوالب
            </button>
          </div>
        </div>
      </div>

      {sendResult && (
        <div
          className={`rounded-xl px-4 py-3 flex items-center gap-2 border ${
            sendResult.success
              ? "bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800"
              : "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800"
          }`}
        >
          <i className={`${sendResult.success ? "ri-check-line text-emerald-500" : "ri-error-warning-line text-red-500"}`}></i>
          <span className={`text-sm ${sendResult.success ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"}`}>
            {sendResult.message}
          </span>
          <button
            onClick={() => setSendResult(null)}
            className="mr-auto w-6 h-6 flex items-center justify-center rounded hover:bg-black/5 cursor-pointer"
          >
            <i className="ri-close-line text-gray-400"></i>
          </button>
        </div>
      )}

      {/* Chat View */}
      {activeView === "chat" && (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden flex flex-col" style={{ height: "520px" }}>
          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#f0f2f5] dark:bg-gray-950">
            {loading ? (
              <div className="flex items-center justify-center h-full">
                <i className="ri-loader-4-line animate-spin text-gray-400 text-2xl"></i>
              </div>
            ) : messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center">
                <div className="w-14 h-14 flex items-center justify-center rounded-2xl bg-white dark:bg-gray-800 mb-3">
                  <i className="ri-whatsapp-line text-green-400 text-2xl"></i>
                </div>
                <p className="text-sm text-gray-500 dark:text-gray-400">لا توجد رسائل بعد</p>
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">ابدأ المحادثة بإرسال رسالة</p>
              </div>
            ) : (
              <>
                {[...messages].reverse().map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.direction === "outbound" ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[75%] rounded-2xl px-4 py-2.5 ${
                        msg.direction === "outbound"
                          ? "bg-[#dcf8c6] dark:bg-green-800/60 rounded-tr-sm"
                          : "bg-white dark:bg-gray-800 rounded-tl-sm"
                      }`}
                    >
                      {msg.message_type !== "text" && (
                        <div className="flex items-center gap-1.5 mb-1">
                          <i className={`${msgTypeIcon(msg.message_type)} text-gray-400 text-xs`}></i>
                          <span className="text-xs text-gray-400 capitalize">{msg.message_type}</span>
                        </div>
                      )}
                      <p className="text-sm text-gray-800 dark:text-gray-100 leading-relaxed">
                        {msg.content ?? ""}
                      </p>
                      <div className={`flex items-center gap-1 mt-1 ${msg.direction === "outbound" ? "justify-end" : "justify-start"}`}>
                        <span className="text-[10px] text-gray-400 dark:text-gray-500">
                          {new Date(msg.sent_at).toLocaleTimeString("ar-SA", { hour: "2-digit", minute: "2-digit" })}
                        </span>
                        {msg.direction === "outbound" && statusIcon(msg.status)}
                      </div>
                    </div>
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </>
            )}
          </div>

          {/* Input Area */}
          <div className="border-t border-gray-100 dark:border-gray-800 p-3 bg-white dark:bg-gray-900">
            <div className="flex items-end gap-2">
              <div className="flex-1 relative">
                <textarea
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  placeholder="اكتب رسالة..."
                  rows={1}
                  maxLength={4096}
                  className="w-full border border-gray-200 dark:border-gray-700 rounded-2xl px-4 py-2.5 text-sm focus:outline-none focus:border-green-400 bg-gray-50 dark:bg-gray-800 text-gray-800 dark:text-gray-100 resize-none pr-10"
                  style={{ minHeight: "42px", maxHeight: "120px" }}
                />
                <button
                  onClick={() => setShowTemplates(!showTemplates)}
                  className="absolute left-3 bottom-2.5 w-6 h-6 flex items-center justify-center text-gray-400 hover:text-green-500 transition-colors cursor-pointer"
                  title="قوالب سريعة"
                >
                  <i className="ri-layout-line text-sm"></i>
                </button>
              </div>
              <button
                onClick={handleSend}
                disabled={sending || !inputMessage.trim()}
                className="w-10 h-10 flex items-center justify-center rounded-full bg-green-500 text-white hover:bg-green-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer flex-shrink-0"
              >
                {sending ? (
                  <i className="ri-loader-4-line animate-spin text-sm"></i>
                ) : (
                  <i className="ri-send-plane-fill text-sm"></i>
                )}
              </button>
            </div>

            {/* Quick Templates Dropdown */}
            {showTemplates && (
              <div className="mt-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden">
                <div className="px-3 py-2 border-b border-gray-100 dark:border-gray-700 flex items-center justify-between">
                  <span className="text-xs font-medium text-gray-600 dark:text-gray-400">قوالب سريعة</span>
                  <button
                    onClick={() => setShowTemplates(false)}
                    className="w-5 h-5 flex items-center justify-center rounded hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer"
                  >
                    <i className="ri-close-line text-gray-400 text-xs"></i>
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1 p-2">
                  {QUICK_TEMPLATES.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => handleQuickTemplate(t)}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors cursor-pointer text-right"
                    >
                      <div className="w-7 h-7 flex items-center justify-center rounded-lg bg-green-50 dark:bg-green-900/20 flex-shrink-0">
                        <i className={`${t.icon} text-green-500 text-xs`}></i>
                      </div>
                      <span className="text-xs font-medium text-gray-700 dark:text-gray-300">{t.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Templates View */}
      {activeView === "templates" && (
        <div className="space-y-4">
          {/* Quick Templates */}
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-gray-100 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-800/60">
              <h3 className="text-sm font-bold text-gray-800 dark:text-gray-100">قوالب سريعة</h3>
              <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">قوالب جاهزة للإرسال الفوري</p>
            </div>
            <div className="divide-y divide-gray-50 dark:divide-gray-800">
              {QUICK_TEMPLATES.map((t) => (
                <div key={t.id} className="px-5 py-4 flex items-start justify-between gap-4 hover:bg-gray-50/50 dark:hover:bg-gray-800/30 transition-colors">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-green-50 dark:bg-green-900/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <i className={`${t.icon} text-green-500 text-sm`}></i>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-gray-800 dark:text-gray-100 mb-1">{t.label}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed line-clamp-2">
                        {t.text.replace("{name}", clientName)}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={async () => {
                      setSending(true);
                      setSendResult(null);
                      const text = t.text.replace("{name}", clientName);
                      const result = await sendWhatsApp(activeConfig.id, phone, text, clientId);
                      setSendResult(result);
                      setSending(false);
                    }}
                    disabled={sending}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-green-500 text-white text-xs font-medium rounded-lg hover:bg-green-600 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap flex-shrink-0"
                  >
                    <i className="ri-send-plane-line text-xs"></i>
                    إرسال
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* API Templates (Meta only) */}
          {activeConfig.provider === "meta" && (
            <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-gray-100 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-800/60 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-gray-800 dark:text-gray-100">قوالب Meta المعتمدة</h3>
                  <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">القوالب المعتمدة من Meta Business Manager</p>
                </div>
                <button
                  onClick={handleLoadApiTemplates}
                  disabled={apiTemplatesLoading}
                  className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-200 dark:border-gray-700 text-xs font-medium text-gray-600 dark:text-gray-400 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {apiTemplatesLoading ? (
                    <i className="ri-loader-4-line animate-spin text-xs"></i>
                  ) : (
                    <i className="ri-refresh-line text-xs"></i>
                  )}
                  تحميل القوالب
                </button>
              </div>

              {showApiTemplates && (
                <div className="divide-y divide-gray-50 dark:divide-gray-800">
                  {apiTemplates.length === 0 ? (
                    <div className="px-5 py-8 text-center">
                      <p className="text-sm text-gray-400 dark:text-gray-500">لا توجد قوالب معتمدة</p>
                    </div>
                  ) : (
                    apiTemplates.map((tmpl: unknown) => {
                      const t = tmpl as Record<string, unknown>;
                      return (
                        <div key={t.id as string} className="px-5 py-4 flex items-center justify-between gap-4 hover:bg-gray-50/50 dark:hover:bg-gray-800/30 transition-colors">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <p className="text-sm font-semibold text-gray-800 dark:text-gray-100">{t.name as string}</p>
                              <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                                t.status === "APPROVED"
                                  ? "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400"
                                  : "bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400"
                              }`}>
                                {t.status as string}
                              </span>
                            </div>
                            <p className="text-xs text-gray-400 dark:text-gray-500">
                              {t.language as string} — {t.category as string}
                            </p>
                          </div>
                          {t.status === "APPROVED" && (
                            <button
                              onClick={() => handleSendApiTemplate(t.name as string, t.language as string)}
                              disabled={sending}
                              className="flex items-center gap-1.5 px-3 py-1.5 bg-green-500 text-white text-xs font-medium rounded-lg hover:bg-green-600 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap flex-shrink-0"
                            >
                              <i className="ri-send-plane-line text-xs"></i>
                              إرسال
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
