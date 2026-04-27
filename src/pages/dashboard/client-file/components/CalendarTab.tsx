import { useState } from "react";
import {
  useCalendarMeetings,
  useIntegrations,
  createCalendarMeeting,
  cancelCalendarMeeting,
  updateMeetingStatus,
  type CalendarMeeting,
} from "@/hooks/useIntegrations";

interface CalendarTabProps {
  clientId: string;
  clientName: string;
  clientEmail?: string;
  clientPhone?: string;
}

const MEETING_TYPES = [
  { value: "meeting", label: "اجتماع عام", icon: "ri-team-line", color: "text-sky-600 bg-sky-50 dark:bg-sky-900/20 dark:text-sky-400" },
  { value: "call", label: "مكالمة هاتفية", icon: "ri-phone-line", color: "text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20 dark:text-emerald-400" },
  { value: "follow_up", label: "متابعة", icon: "ri-refresh-line", color: "text-amber-600 bg-amber-50 dark:bg-amber-900/20 dark:text-amber-400" },
  { value: "presentation", label: "عرض تقديمي", icon: "ri-presentation-line", color: "text-violet-600 bg-violet-50 dark:bg-violet-900/20 dark:text-violet-400" },
  { value: "signing", label: "توقيع عقد", icon: "ri-file-edit-line", color: "text-rose-600 bg-rose-50 dark:bg-rose-900/20 dark:text-rose-400" },
  { value: "other", label: "أخرى", icon: "ri-calendar-event-line", color: "text-gray-600 bg-gray-100 dark:bg-gray-800 dark:text-gray-400" },
];

const STATUS_MAP: Record<string, { label: string; color: string }> = {
  scheduled: { label: "مجدول", color: "bg-sky-50 text-sky-700 dark:bg-sky-900/20 dark:text-sky-400" },
  confirmed: { label: "مؤكد", color: "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400" },
  cancelled: { label: "ملغي", color: "bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-400" },
  completed: { label: "مكتمل", color: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400" },
  no_show: { label: "لم يحضر", color: "bg-orange-50 text-orange-700 dark:bg-orange-900/20 dark:text-orange-400" },
};

function getMeetingType(type: string) {
  return MEETING_TYPES.find((t) => t.value === type) ?? MEETING_TYPES[5];
}

function formatDateTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString("ar-SA", {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDuration(start: string, end: string) {
  const diff = (new Date(end).getTime() - new Date(start).getTime()) / 60000;
  if (diff < 60) return `${diff} دقيقة`;
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  return m > 0 ? `${h} ساعة ${m} دقيقة` : `${h} ساعة`;
}

export default function CalendarTab({ clientId, clientName, clientEmail }: CalendarTabProps) {
  const { meetings, loading, fetchMeetings, setMeetings } = useCalendarMeetings(clientId);
  const { getActiveByType } = useIntegrations();
  const calendarIntegrations = getActiveByType("google_calendar");

  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; msg: string } | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>("all");

  // Form state
  const [formTitle, setFormTitle] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formType, setFormType] = useState("meeting");
  const [formDate, setFormDate] = useState("");
  const [formStartTime, setFormStartTime] = useState("10:00");
  const [formEndTime, setFormEndTime] = useState("11:00");
  const [formLocation, setFormLocation] = useState("");
  const [formAttendees, setFormAttendees] = useState(clientEmail ?? "");
  const [formAddMeet, setFormAddMeet] = useState(true);
  const [formIntegrationId, setFormIntegrationId] = useState(calendarIntegrations[0]?.id ?? "");

  const showToast = (type: "success" | "error", msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 4000);
  };

  const resetForm = () => {
    setFormTitle("");
    setFormDesc("");
    setFormType("meeting");
    setFormDate("");
    setFormStartTime("10:00");
    setFormEndTime("11:00");
    setFormLocation("");
    setFormAttendees(clientEmail ?? "");
    setFormAddMeet(true);
    setFormIntegrationId(calendarIntegrations[0]?.id ?? "");
  };

  const handleCreate = async () => {
    if (!formTitle.trim() || !formDate) return;
    setSaving(true);

    const startISO = `${formDate}T${formStartTime}:00`;
    const endISO = `${formDate}T${formEndTime}:00`;
    const attendees = formAttendees
      .split(",")
      .map((e) => e.trim())
      .filter(Boolean);

    if (formIntegrationId) {
      const result = await createCalendarMeeting(formIntegrationId, clientId, {
        title: formTitle,
        description: formDesc || undefined,
        start_time: startISO,
        end_time: endISO,
        location: formLocation || undefined,
        attendees,
        meeting_type: formType,
        add_meet_link: formAddMeet,
      });

      if (result.success) {
        showToast("success", result.message);
        fetchMeetings();
      } else {
        showToast("error", result.message);
      }
    } else {
      // Save locally without Google Calendar
      const { supabase } = await import("@/lib/supabase");
      const { error } = await supabase.from("calendar_meetings").insert({
        client_id: clientId,
        title: formTitle,
        description: formDesc || null,
        start_time: startISO,
        end_time: endISO,
        location: formLocation || null,
        meeting_type: formType,
        status: "scheduled",
        attendees,
      });
      if (!error) {
        showToast("success", "✅ تم حفظ الاجتماع محلياً");
        fetchMeetings();
      } else {
        showToast("error", error.message);
      }
    }

    setSaving(false);
    setShowModal(false);
    resetForm();
  };

  const handleCancel = async (meeting: CalendarMeeting) => {
    if (!confirm("هل تريد إلغاء هذا الاجتماع؟")) return;

    if (meeting.google_event_id && meeting.integration_id) {
      const result = await cancelCalendarMeeting(
        meeting.integration_id,
        meeting.google_event_id,
        meeting.id
      );
      showToast(result.success ? "success" : "error", result.message);
    } else {
      const { supabase } = await import("@/lib/supabase");
      await supabase.from("calendar_meetings").update({ status: "cancelled" }).eq("id", meeting.id);
      showToast("success", "تم إلغاء الاجتماع");
    }
    setMeetings((prev) =>
      prev.map((m) => (m.id === meeting.id ? { ...m, status: "cancelled" } : m))
    );
  };

  const handleStatusChange = async (meeting: CalendarMeeting, status: string) => {
    const integId = meeting.integration_id ?? calendarIntegrations[0]?.id ?? "";
    if (integId) {
      await updateMeetingStatus(integId, meeting.id, status);
    } else {
      const { supabase } = await import("@/lib/supabase");
      await supabase.from("calendar_meetings").update({ status }).eq("id", meeting.id);
    }
    setMeetings((prev) =>
      prev.map((m) =>
        m.id === meeting.id ? { ...m, status: status as CalendarMeeting["status"] } : m
      )
    );
    showToast("success", "تم تحديث الحالة");
  };

  const filtered = filterStatus === "all"
    ? meetings
    : meetings.filter((m) => m.status === filterStatus);

  const upcoming = meetings.filter(
    (m) => new Date(m.start_time) >= new Date() && m.status !== "cancelled"
  ).length;

  const completed = meetings.filter((m) => m.status === "completed").length;

  return (
    <div className="space-y-4" dir="rtl">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed top-5 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-xl text-sm font-medium flex items-center gap-2 ${
            toast.type === "success"
              ? "bg-emerald-500 text-white"
              : "bg-red-500 text-white"
          }`}
        >
          <i className={toast.type === "success" ? "ri-check-line" : "ri-error-warning-line"}></i>
          {toast.msg}
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-sky-50 dark:bg-sky-900/20 rounded-xl p-4 text-center">
          <p className="text-2xl font-bold text-sky-600 dark:text-sky-400">{upcoming}</p>
          <p className="text-xs text-sky-500 dark:text-sky-500 mt-0.5">اجتماعات قادمة</p>
        </div>
        <div className="bg-emerald-50 dark:bg-emerald-900/20 rounded-xl p-4 text-center">
          <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{completed}</p>
          <p className="text-xs text-emerald-500 dark:text-emerald-500 mt-0.5">مكتملة</p>
        </div>
        <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-4 text-center">
          <p className="text-2xl font-bold text-gray-700 dark:text-gray-300">{meetings.length}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">إجمالي الاجتماعات</p>
        </div>
      </div>

      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="text-xs border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-1.5 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:outline-none cursor-pointer"
          >
            <option value="all">جميع الاجتماعات</option>
            <option value="scheduled">مجدول</option>
            <option value="confirmed">مؤكد</option>
            <option value="completed">مكتمل</option>
            <option value="cancelled">ملغي</option>
            <option value="no_show">لم يحضر</option>
          </select>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-brand-500 text-white text-sm font-medium rounded-lg hover:bg-brand-600 transition-colors cursor-pointer whitespace-nowrap"
        >
          <i className="ri-calendar-2-line"></i>
          جدولة اجتماع
        </button>
      </div>

      {/* No integration warning */}
      {calendarIntegrations.length === 0 && (
        <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl p-4 flex items-start gap-3">
          <div className="w-8 h-8 flex items-center justify-center bg-amber-100 dark:bg-amber-900/40 rounded-lg flex-shrink-0">
            <i className="ri-information-line text-amber-600 dark:text-amber-400 text-sm"></i>
          </div>
          <div>
            <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">Google Calendar غير مفعّل</p>
            <p className="text-xs text-amber-600 dark:text-amber-400 mt-0.5">
              يمكنك جدولة الاجتماعات محلياً، أو روح للإعدادات → التكاملات → Google Calendar لربط حسابك.
            </p>
          </div>
        </div>
      )}

      {/* Meetings List */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="w-6 h-6 border-2 border-brand-400 border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 py-12 text-center">
          <div className="w-14 h-14 flex items-center justify-center bg-gray-50 dark:bg-gray-800 rounded-xl mx-auto mb-3">
            <i className="ri-calendar-event-line text-2xl text-gray-300 dark:text-gray-600"></i>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400">لا توجد اجتماعات</p>
          <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">اضغط "جدولة اجتماع" لإضافة اجتماع جديد</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((meeting) => {
            const typeInfo = getMeetingType(meeting.meeting_type);
            const statusInfo = STATUS_MAP[meeting.status] ?? STATUS_MAP.scheduled;
            const isExpanded = expandedId === meeting.id;
            const isPast = new Date(meeting.start_time) < new Date();

            return (
              <div
                key={meeting.id}
                className={`bg-white dark:bg-gray-900 rounded-xl border overflow-hidden transition-all ${
                  meeting.status === "cancelled"
                    ? "border-gray-100 dark:border-gray-800 opacity-60"
                    : isPast && meeting.status === "scheduled"
                    ? "border-orange-200 dark:border-orange-800"
                    : "border-gray-100 dark:border-gray-800"
                }`}
              >
                <div
                  className="px-4 py-3.5 flex items-start gap-3 cursor-pointer hover:bg-gray-50/50 dark:hover:bg-gray-800/30 transition-colors"
                  onClick={() => setExpandedId(isExpanded ? null : meeting.id)}
                >
                  {/* Type icon */}
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${typeInfo.color}`}>
                    <i className={`${typeInfo.icon} text-sm`}></i>
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold text-gray-800 dark:text-gray-100 truncate">{meeting.title}</p>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${statusInfo.color}`}>
                        {statusInfo.label}
                      </span>
                      {meeting.google_meet_link && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400">
                          Google Meet
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 mt-1 flex-wrap">
                      <span className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1">
                        <i className="ri-calendar-line text-[10px]"></i>
                        {formatDateTime(meeting.start_time)}
                      </span>
                      <span className="text-xs text-gray-400 dark:text-gray-500">
                        {formatDuration(meeting.start_time, meeting.end_time)}
                      </span>
                      {meeting.location && (
                        <span className="text-xs text-gray-400 dark:text-gray-500 flex items-center gap-1">
                          <i className="ri-map-pin-line text-[10px]"></i>
                          {meeting.location}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 flex-shrink-0">
                    {meeting.google_meet_link && meeting.status !== "cancelled" && (
                      <a
                        href={meeting.google_meet_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="w-8 h-8 flex items-center justify-center rounded-lg text-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-colors"
                        title="انضم للاجتماع"
                      >
                        <i className="ri-video-chat-line text-sm"></i>
                      </a>
                    )}
                    {meeting.google_calendar_link && (
                      <a
                        href={meeting.google_calendar_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="w-8 h-8 flex items-center justify-center rounded-lg text-sky-500 hover:bg-sky-50 dark:hover:bg-sky-900/20 transition-colors"
                        title="فتح في Google Calendar"
                      >
                        <i className="ri-external-link-line text-sm"></i>
                      </a>
                    )}
                    {isExpanded ? <i className="ri-arrow-up-s-line text-gray-400 text-sm"></i> : <i className="ri-arrow-down-s-line text-gray-400 text-sm"></i>}
                  </div>
                </div>

                {/* Expanded details */}
                {isExpanded && (
                  <div className="px-4 pb-4 border-t border-gray-50 dark:border-gray-800 pt-3 space-y-3">
                    {meeting.description && (
                      <p className="text-xs text-gray-600 dark:text-gray-400">{meeting.description}</p>
                    )}

                    {meeting.attendees && meeting.attendees.length > 0 && (
                      <div>
                        <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">المدعوون:</p>
                        <div className="flex flex-wrap gap-1.5">
                          {meeting.attendees.map((email, i) => (
                            <span key={i} className="text-xs bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 px-2 py-0.5 rounded-full">
                              {email}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {meeting.notes && (
                      <p className="text-xs text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-gray-800 rounded-lg p-2">
                        {meeting.notes}
                      </p>
                    )}

                    {/* Actions */}
                    {meeting.status !== "cancelled" && (
                      <div className="flex items-center gap-2 pt-1">
                        {meeting.status === "scheduled" && (
                          <button
                            onClick={() => handleStatusChange(meeting, "confirmed")}
                            className="text-xs px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <i className="ri-check-line ml-1"></i>
                            تأكيد
                          </button>
                        )}
                        {(meeting.status === "scheduled" || meeting.status === "confirmed") && (
                          <button
                            onClick={() => handleStatusChange(meeting, "completed")}
                            className="text-xs px-3 py-1.5 rounded-lg bg-sky-50 dark:bg-sky-900/20 text-sky-700 dark:text-sky-400 hover:bg-sky-100 dark:hover:bg-sky-900/40 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <i className="ri-checkbox-circle-line ml-1"></i>
                            مكتمل
                          </button>
                        )}
                        {(meeting.status === "scheduled" || meeting.status === "confirmed") && (
                          <button
                            onClick={() => handleStatusChange(meeting, "no_show")}
                            className="text-xs px-3 py-1.5 rounded-lg bg-orange-50 dark:bg-orange-900/20 text-orange-700 dark:text-orange-400 hover:bg-orange-100 dark:hover:bg-orange-900/40 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <i className="ri-user-unfollow-line ml-1"></i>
                            لم يحضر
                          </button>
                        )}
                        <button
                          onClick={() => handleCancel(meeting)}
                          className="text-xs px-3 py-1.5 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <i className="ri-close-circle-line ml-1"></i>
                          إلغاء
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create Meeting Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" dir="rtl">
          <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-lg overflow-hidden border border-gray-100 dark:border-gray-800">
            <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 flex items-center justify-center bg-sky-50 dark:bg-sky-900/20 rounded-lg">
                  <i className="ri-calendar-2-line text-sky-500 text-sm"></i>
                </div>
                <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">جدولة اجتماع جديد</h3>
              </div>
              <button
                onClick={() => { setShowModal(false); resetForm(); }}
                className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer"
              >
                <i className="ri-close-line text-gray-500 dark:text-gray-400"></i>
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
              {/* Integration selector */}
              {calendarIntegrations.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">تكامل Google Calendar</label>
                  <select
                    value={formIntegrationId}
                    onChange={(e) => setFormIntegrationId(e.target.value)}
                    className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100 cursor-pointer"
                  >
                    <option value="">بدون Google Calendar (محلي فقط)</option>
                    {calendarIntegrations.map((i) => (
                      <option key={i.id} value={i.id}>{i.name}</option>
                    ))}
                  </select>
                </div>
              )}

              {/* Title */}
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">عنوان الاجتماع *</label>
                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder={`اجتماع مع ${clientName}`}
                  className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100"
                />
              </div>

              {/* Type */}
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">نوع الاجتماع</label>
                <div className="grid grid-cols-3 gap-2">
                  {MEETING_TYPES.map((t) => (
                    <button
                      key={t.value}
                      onClick={() => setFormType(t.value)}
                      className={`flex items-center gap-1.5 px-2 py-2 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
                        formType === t.value
                          ? "border-brand-400 bg-brand-50 dark:bg-brand-900/20 text-brand-600 dark:text-brand-400"
                          : "border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-gray-300 dark:hover:border-gray-600"
                      }`}
                    >
                      <i className={`${t.icon} text-sm`}></i>
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Date */}
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">التاريخ *</label>
                <input
                  type="date"
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                  min={new Date().toISOString().split("T")[0]}
                  className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100 cursor-pointer"
                />
              </div>

              {/* Time */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">وقت البداية</label>
                  <input
                    type="time"
                    value={formStartTime}
                    onChange={(e) => setFormStartTime(e.target.value)}
                    className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100 cursor-pointer"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">وقت النهاية</label>
                  <input
                    type="time"
                    value={formEndTime}
                    onChange={(e) => setFormEndTime(e.target.value)}
                    className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100 cursor-pointer"
                  />
                </div>
              </div>

              {/* Location */}
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">
                  الموقع <span className="text-gray-300">(اختياري)</span>
                </label>
                <input
                  type="text"
                  value={formLocation}
                  onChange={(e) => setFormLocation(e.target.value)}
                  placeholder="مثال: مكتب الرياض، أو رابط Zoom"
                  className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100"
                />
              </div>

              {/* Attendees */}
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">
                  المدعوون <span className="text-gray-300">(بريد إلكتروني، مفصول بفاصلة)</span>
                </label>
                <input
                  type="text"
                  value={formAttendees}
                  onChange={(e) => setFormAttendees(e.target.value)}
                  placeholder="client@example.com, manager@company.com"
                  className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100"
                  dir="ltr"
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">
                  وصف / ملاحظات <span className="text-gray-300">(اختياري)</span>
                </label>
                <textarea
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  rows={3}
                  maxLength={500}
                  placeholder="تفاصيل الاجتماع أو جدول الأعمال..."
                  className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100 resize-none"
                />
              </div>

              {/* Google Meet toggle */}
              {formIntegrationId && (
                <div className="flex items-center justify-between py-2 bg-emerald-50 dark:bg-emerald-900/20 rounded-lg px-3">
                  <div className="flex items-center gap-2">
                    <i className="ri-video-chat-line text-emerald-500 text-sm"></i>
                    <div>
                      <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">إضافة رابط Google Meet</p>
                      <p className="text-[10px] text-emerald-600 dark:text-emerald-500">سيتم إنشاء رابط اجتماع تلقائياً</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setFormAddMeet(!formAddMeet)}
                    className={`relative w-10 h-5 rounded-full transition-all flex-shrink-0 cursor-pointer ${
                      formAddMeet ? "bg-emerald-500" : "bg-gray-200 dark:bg-gray-700"
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all ${
                        formAddMeet ? "right-0.5" : "left-0.5"
                      }`}
                    ></span>
                  </button>
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-gray-100 dark:border-gray-800 flex gap-3">
              <button
                onClick={() => { setShowModal(false); resetForm(); }}
                className="px-4 py-2.5 rounded-lg border border-gray-200 dark:border-gray-700 text-sm font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer whitespace-nowrap"
              >
                إلغاء
              </button>
              <button
                onClick={handleCreate}
                disabled={saving || !formTitle.trim() || !formDate}
                className="flex-1 px-4 py-2.5 rounded-lg bg-brand-500 text-white text-sm font-medium hover:bg-brand-600 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap transition-colors flex items-center justify-center gap-2"
              >
                {saving ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    جاري الإنشاء...
                  </>
                ) : (
                  <>
                    <i className="ri-calendar-check-line"></i>
                    {formIntegrationId ? "إنشاء في Google Calendar" : "حفظ الاجتماع"}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
