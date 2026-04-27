import { useState } from "react";
import { useCallLogs, useIntegrations, initiateCall, sendSMS } from "@/hooks/useIntegrations";

/* ═══════════════════════════════════════════
   CALL LOG TAB — سجل المكالمات والاتصال
   ═══════════════════════════════════════════ */

interface CallLogTabProps {
  clientId: string;
  phone: string;
}

export default function CallLogTab({ clientId, phone }: CallLogTabProps) {
  const { logs, loading } = useCallLogs(clientId);
  const { getActiveByType } = useIntegrations();

  const [showCallModal, setShowCallModal] = useState(false);
  const [showSMSModal, setShowSMSModal] = useState(false);
  const [smsMessage, setSmsMessage] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [actionResult, setActionResult] = useState<{ success: boolean; message: string } | null>(null);

  const callCenterConfigs = getActiveByType("call_center");
  const smsConfigs = getActiveByType("sms");

  const handleCall = async (integrationId: string) => {
    setActionLoading(true);
    setActionResult(null);
    const result = await initiateCall(integrationId, phone, clientId);
    setActionResult(result);
    setActionLoading(false);
  };

  const handleSendSMS = async (integrationId: string) => {
    if (!smsMessage.trim()) return;
    setActionLoading(true);
    setActionResult(null);
    const result = await sendSMS(integrationId, phone, smsMessage, clientId);
    setActionResult(result);
    setActionLoading(false);
    if (result.success) {
      setSmsMessage("");
      setShowSMSModal(false);
    }
  };

  const statusColors: Record<string, string> = {
    answered: "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800",
    missed: "bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-800",
    voicemail: "bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800",
    busy: "bg-gray-50 dark:bg-gray-800 text-gray-500 dark:text-gray-400 border-gray-200 dark:border-gray-700",
    failed: "bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 border-red-200 dark:border-red-800",
  };

  const statusLabels: Record<string, string> = {
    answered: "تم الرد",
    missed: "لم يرد",
    voicemail: "بريد صوتي",
    busy: "مشغول",
    failed: "فشل",
  };

  const directionLabels: Record<string, string> = {
    inbound: "واردة",
    outbound: "صادرة",
  };

  return (
    <div className="space-y-5">
      {/* Action Bar */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-gray-800 dark:text-gray-100">سجل المكالمات والاتصال</h3>
            <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
              {callCenterConfigs.length > 0
                ? "يمكنك الاتصال بالعميل مباشرة من النظام"
                : "أضف تكامل كول سنتر من الإعدادات للاتصال المباشر"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {callCenterConfigs.length > 0 && (
              <button
                onClick={() => setShowCallModal(true)}
                className="flex items-center gap-2 px-4 py-2 bg-green-500 text-white text-sm font-medium rounded-lg hover:bg-green-600 transition-colors cursor-pointer whitespace-nowrap"
              >
                <i className="ri-phone-line text-base"></i>
                اتصال
              </button>
            )}
            {smsConfigs.length > 0 && (
              <button
                onClick={() => setShowSMSModal(true)}
                className="flex items-center gap-2 px-4 py-2 bg-brand-500 text-white text-sm font-medium rounded-lg hover:bg-brand-600 transition-colors cursor-pointer whitespace-nowrap"
              >
                <i className="ri-message-3-line text-base"></i>
                رسالة نصية
              </button>
            )}
            <a
              href={`https://wa.me/966${phone.replace(/^0/, "")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 px-4 py-2 border border-green-200 dark:border-green-800 text-green-600 dark:text-green-400 text-sm font-medium rounded-lg hover:bg-green-50 dark:hover:bg-green-900/20 transition-colors cursor-pointer whitespace-nowrap"
            >
              <i className="ri-whatsapp-line text-base"></i>
              واتساب
            </a>
          </div>
        </div>

        {actionResult && (
          <div
            className={`mt-3 rounded-lg px-3 py-2 flex items-center gap-2 border ${
              actionResult.success
                ? "bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800"
                : "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800"
            }`}
          >
            <i className={`${actionResult.success ? "ri-check-line text-emerald-500" : "ri-error-warning-line text-red-500"}`}></i>
            <span className={`text-xs ${actionResult.success ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"}`}>
              {actionResult.message}
            </span>
          </div>
        )}
      </div>

      {/* Call Logs Table */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-gray-100 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-800/60 flex items-center justify-between">
          <h3 className="text-sm font-bold text-gray-800 dark:text-gray-100">سجل المكالمات</h3>
          <span className="text-xs text-gray-400 dark:text-gray-500">{logs.length} مكالمة</span>
        </div>

        {loading ? (
          <div className="px-5 py-10 text-center">
            <i className="ri-loader-4-line animate-spin text-gray-300 dark:text-gray-600 text-2xl"></i>
          </div>
        ) : logs.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <div className="w-12 h-12 flex items-center justify-center rounded-xl bg-gray-50 dark:bg-gray-800 mx-auto mb-3">
              <i className="ri-phone-line text-gray-300 dark:text-gray-600 text-xl"></i>
            </div>
            <p className="text-sm text-gray-400 dark:text-gray-500">لا توجد مكالمات مسجلة</p>
            <p className="text-xs text-gray-300 dark:text-gray-600 mt-1">المكالمات الواردة من الكول سنتر ستظهر هنا تلقائياً</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right">
              <thead>
                <tr className="border-b border-gray-100 dark:border-gray-800">
                  <th className="px-4 py-3 text-xs font-medium text-gray-500 dark:text-gray-400">الاتجاه</th>
                  <th className="px-4 py-3 text-xs font-medium text-gray-500 dark:text-gray-400">الرقم</th>
                  <th className="px-4 py-3 text-xs font-medium text-gray-500 dark:text-gray-400">الحالة</th>
                  <th className="px-4 py-3 text-xs font-medium text-gray-500 dark:text-gray-400">المدة</th>
                  <th className="px-4 py-3 text-xs font-medium text-gray-500 dark:text-gray-400">المزود</th>
                  <th className="px-4 py-3 text-xs font-medium text-gray-500 dark:text-gray-400">الموظف</th>
                  <th className="px-4 py-3 text-xs font-medium text-gray-500 dark:text-gray-400">التاريخ</th>
                  <th className="px-4 py-3 text-xs font-medium text-gray-500 dark:text-gray-400">تسجيل</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/30 transition-colors">
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${
                          log.direction === "inbound"
                            ? "bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400"
                            : "bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400"
                        }`}
                      >
                        <i className={`${log.direction === "inbound" ? "ri-arrow-left-down-line" : "ri-arrow-right-up-line"} text-xs`}></i>
                        {directionLabels[log.direction]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300 font-mono">{log.phone}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full border ${statusColors[log.status] ?? statusColors.failed}`}>
                        <i className={`${
                          log.status === "answered" ? "ri-check-line" :
                          log.status === "missed" ? "ri-close-line" :
                          log.status === "voicemail" ? "ri-voiceprint-line" :
                          log.status === "busy" ? "ri-time-line" :
                          "ri-error-warning-line"
                        } text-xs`}></i>
                        {statusLabels[log.status] ?? log.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                      {log.duration_seconds ? `${Math.floor(log.duration_seconds / 60)}:${String(log.duration_seconds % 60).padStart(2, "0")}` : "—"}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500 dark:text-gray-400">{log.call_center_provider ?? "—"}</td>
                    <td className="px-4 py-3 text-xs text-gray-500 dark:text-gray-400">{log.agent?.name ?? "—"}</td>
                    <td className="px-4 py-3 text-xs text-gray-500 dark:text-gray-400">
                      {new Date(log.started_at).toLocaleDateString("ar-SA", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                    </td>
                    <td className="px-4 py-3">
                      {log.recording_url ? (
                        <a
                          href={log.recording_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-brand-600 dark:text-brand-400 hover:underline cursor-pointer"
                        >
                          <i className="ri-play-circle-line"></i>
                          استمع
                        </a>
                      ) : (
                        <span className="text-xs text-gray-300 dark:text-gray-600">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Call Modal */}
      {showCallModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" dir="rtl">
          <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-sm overflow-hidden border border-gray-100 dark:border-gray-800">
            <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">اتصال بالعميل</h3>
              <button
                onClick={() => setShowCallModal(false)}
                className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer"
              >
                <i className="ri-close-line text-gray-500 dark:text-gray-400"></i>
              </button>
            </div>
            <div className="p-6 space-y-3">
              <p className="text-sm text-gray-600 dark:text-gray-400 text-center mb-4">
                اختر نظام الكول سنتر للاتصال بـ <span className="font-bold text-gray-800 dark:text-gray-100">{phone}</span>
              </p>
              {callCenterConfigs.map((config) => (
                <button
                  key={config.id}
                  onClick={() => handleCall(config.id)}
                  disabled={actionLoading}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-green-300 dark:hover:border-green-700 hover:bg-green-50 dark:hover:bg-green-900/10 transition-colors cursor-pointer disabled:opacity-50 text-right"
                >
                  <div className="w-10 h-10 rounded-lg bg-green-50 dark:bg-green-900/20 flex items-center justify-center flex-shrink-0">
                    <i className="ri-phone-line text-green-500 text-base"></i>
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-gray-800 dark:text-gray-100">{config.name}</p>
                    <p className="text-xs text-gray-400 dark:text-gray-500">{config.provider}</p>
                  </div>
                  <i className="ri-arrow-left-line text-gray-300 dark:text-gray-600"></i>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SMS Modal */}
      {showSMSModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" dir="rtl">
          <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-md overflow-hidden border border-gray-100 dark:border-gray-800">
            <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">إرسال رسالة نصية</h3>
              <button
                onClick={() => setShowSMSModal(false)}
                className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer"
              >
                <i className="ri-close-line text-gray-500 dark:text-gray-400"></i>
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">الرسالة</label>
                <textarea
                  value={smsMessage}
                  onChange={(e) => setSmsMessage(e.target.value)}
                  placeholder="اكتب رسالتك هنا..."
                  rows={4}
                  maxLength={500}
                  className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100 resize-none"
                />
                <p className="text-xs text-gray-400 dark:text-gray-500 text-left mt-1">{smsMessage.length}/500</p>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">اختر المزود</label>
                <div className="space-y-2">
                  {smsConfigs.map((config) => (
                    <button
                      key={config.id}
                      onClick={() => handleSendSMS(config.id)}
                      disabled={actionLoading || !smsMessage.trim()}
                      className="w-full flex items-center gap-3 px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-brand-300 dark:hover:border-brand-700 hover:bg-brand-50 dark:hover:bg-brand-900/10 transition-colors cursor-pointer disabled:opacity-50 text-right"
                    >
                      <div className="w-10 h-10 rounded-lg bg-brand-50 dark:bg-brand-900/20 flex items-center justify-center flex-shrink-0">
                        <i className="ri-message-3-line text-brand-500 text-base"></i>
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-semibold text-gray-800 dark:text-gray-100">{config.name}</p>
                        <p className="text-xs text-gray-400 dark:text-gray-500">{config.provider}</p>
                      </div>
                      <i className="ri-arrow-left-line text-gray-300 dark:text-gray-600"></i>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}