import { useState, useEffect, useCallback } from "react";
import DashboardLayout from "@/pages/dashboard/components/DashboardLayout";
import { supabase } from "@/lib/supabase";

/* ═══════════════════════════════════════════
   CUSTOM REPORTS PAGE — التقارير المخصصة
   ═══════════════════════════════════════════ */

interface CustomReport {
  id: string;
  name: string;
  description: string | null;
  report_type: "table" | "bar_chart" | "summary";
  filters: Record<string, unknown>;
  columns: string[];
  sort_by: string | null;
  sort_order: string;
  date_range: string;
  is_shared: boolean;
  last_run_at: string | null;
  created_at: string;
}

interface ReportResult {
  columns: string[];
  rows: Record<string, unknown>[];
  total: number;
  summary?: Record<string, unknown>;
}

const AVAILABLE_COLUMNS = [
  { key: "id", label: "رقم الملف" },
  { key: "full_name", label: "اسم العميل" },
  { key: "phone", label: "رقم الجوال" },
  { key: "national_id", label: "رقم الهوية" },
  { key: "stage", label: "المرحلة" },
  { key: "service_type", label: "نوع الخدمة" },
  { key: "employer_type", label: "جهة العمل" },
  { key: "city", label: "المدينة" },
  { key: "salary", label: "الراتب" },
  { key: "financing_amount", label: "مبلغ التمويل" },
  { key: "bank", label: "البنك" },
  { key: "assigned_to", label: "الموظف المسؤول" },
  { key: "is_urgent", label: "عاجل" },
  { key: "is_vip", label: "VIP" },
  { key: "created_at", label: "تاريخ التسجيل" },
  { key: "updated_at", label: "آخر تحديث" },
];

const STAGE_LABELS: Record<string, string> = {
  new_request: "طلب جديد",
  under_study: "قيد الدراسة",
  awaiting_approval: "بانتظار الاعتماد",
  final_review: "المراجعة النهائية",
  signing: "التوقيع",
  execution: "التنفيذ",
  collection: "التحصيل",
  archived: "مؤرشف",
};

const DATE_RANGES = [
  { value: "today", label: "اليوم" },
  { value: "this_week", label: "هذا الأسبوع" },
  { value: "this_month", label: "هذا الشهر" },
  { value: "last_month", label: "الشهر الماضي" },
  { value: "last_3_months", label: "آخر 3 أشهر" },
  { value: "last_6_months", label: "آخر 6 أشهر" },
  { value: "this_year", label: "هذا العام" },
  { value: "all_time", label: "كل الوقت" },
];

const REPORT_TYPES = [
  { value: "table", label: "جدول بيانات", icon: "ri-table-line" },
  { value: "bar_chart", label: "رسم بياني", icon: "ri-bar-chart-2-line" },
  { value: "summary", label: "ملخص إحصائي", icon: "ri-pie-chart-line" },
];

function getDateFilter(range: string): { from: string; to: string } {
  const now = new Date();
  const to = now.toISOString();
  let from = new Date(0).toISOString();

  switch (range) {
    case "today":
      from = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
      break;
    case "this_week": {
      const day = now.getDay();
      from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - day).toISOString();
      break;
    }
    case "this_month":
      from = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
      break;
    case "last_month":
      from = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString();
      break;
    case "last_3_months":
      from = new Date(now.getFullYear(), now.getMonth() - 3, 1).toISOString();
      break;
    case "last_6_months":
      from = new Date(now.getFullYear(), now.getMonth() - 6, 1).toISOString();
      break;
    case "this_year":
      from = new Date(now.getFullYear(), 0, 1).toISOString();
      break;
    default:
      from = new Date(0).toISOString();
  }

  return { from, to };
}

function BarChartViz({ data, labelKey, valueKey }: { data: Record<string, unknown>[]; labelKey: string; valueKey: string }) {
  const max = Math.max(...data.map((d) => Number(d[valueKey]) || 0));
  return (
    <div className="space-y-2.5">
      {data.map((item, i) => {
        const pct = max > 0 ? (Number(item[valueKey]) / max) * 100 : 0;
        return (
          <div key={i} className="flex items-center gap-3">
            <span className="text-xs text-gray-600 dark:text-gray-400 w-32 text-right flex-shrink-0 truncate">{String(item[labelKey])}</span>
            <div className="flex-1 h-6 bg-gray-100 dark:bg-gray-800 rounded-lg overflow-hidden">
              <div
                className="h-full bg-brand-400 rounded-lg transition-all duration-700 flex items-center justify-end pr-2"
                style={{ width: `${pct}%` }}
              >
                {pct > 15 && <span className="text-[10px] text-white font-bold">{String(item[valueKey])}</span>}
              </div>
            </div>
            {pct <= 15 && <span className="text-xs font-semibold text-gray-700 dark:text-gray-300 w-8 text-left flex-shrink-0">{String(item[valueKey])}</span>}
          </div>
        );
      })}
    </div>
  );
}

export default function CustomReportsPage() {
  const [reports, setReports] = useState<CustomReport[]>([]);
  const [loading, setLoading] = useState(false);
  const [showBuilder, setShowBuilder] = useState(false);
  const [editingReport, setEditingReport] = useState<CustomReport | null>(null);
  const [runningReport, setRunningReport] = useState<CustomReport | null>(null);
  const [reportResult, setReportResult] = useState<ReportResult | null>(null);
  const [runLoading, setRunLoading] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; msg: string } | null>(null);

  // Builder form
  const [formName, setFormName] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formType, setFormType] = useState<"table" | "bar_chart" | "summary">("table");
  const [formDateRange, setFormDateRange] = useState("this_month");
  const [formColumns, setFormColumns] = useState<string[]>(["full_name", "stage", "service_type", "city", "created_at"]);
  const [formFilterStage, setFormFilterStage] = useState<string[]>([]);
  const [formFilterCity, setFormFilterCity] = useState("");
  const [formFilterService, setFormFilterService] = useState("");
  const [formFilterUrgent, setFormFilterUrgent] = useState<"" | "true" | "false">("");
  const [formFilterVip, setFormFilterVip] = useState<"" | "true" | "false">("");
  const [formSortBy, setFormSortBy] = useState("created_at");
  const [formSortOrder, setFormSortOrder] = useState("desc");
  const [formShared, setFormShared] = useState(false);
  const [saving, setSaving] = useState(false);

  const showToast = (type: "success" | "error", msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 4000);
  };

  const fetchReports = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("custom_reports")
      .select("*")
      .order("created_at", { ascending: false });
    if (!error) setReports(data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const resetForm = () => {
    setFormName("");
    setFormDesc("");
    setFormType("table");
    setFormDateRange("this_month");
    setFormColumns(["full_name", "stage", "service_type", "city", "created_at"]);
    setFormFilterStage([]);
    setFormFilterCity("");
    setFormFilterService("");
    setFormFilterUrgent("");
    setFormFilterVip("");
    setFormSortBy("created_at");
    setFormSortOrder("desc");
    setFormShared(false);
    setEditingReport(null);
  };

  const openEdit = (report: CustomReport) => {
    setEditingReport(report);
    setFormName(report.name);
    setFormDesc(report.description ?? "");
    setFormType(report.report_type);
    setFormDateRange(report.date_range);
    setFormColumns(report.columns);
    setFormFilterStage((report.filters.stage as string[]) ?? []);
    setFormFilterCity((report.filters.city as string) ?? "");
    setFormFilterService((report.filters.service_type as string) ?? "");
    setFormFilterUrgent((report.filters.is_urgent as "" | "true" | "false") ?? "");
    setFormFilterVip((report.filters.is_vip as "" | "true" | "false") ?? "");
    setFormSortBy(report.sort_by ?? "created_at");
    setFormSortOrder(report.sort_order);
    setFormShared(report.is_shared);
    setShowBuilder(true);
  };

  const handleSave = async () => {
    if (!formName.trim()) return;
    setSaving(true);

    const payload = {
      name: formName,
      description: formDesc || null,
      report_type: formType,
      date_range: formDateRange,
      columns: formColumns,
      filters: {
        ...(formFilterStage.length > 0 && { stage: formFilterStage }),
        ...(formFilterCity && { city: formFilterCity }),
        ...(formFilterService && { service_type: formFilterService }),
        ...(formFilterUrgent && { is_urgent: formFilterUrgent }),
        ...(formFilterVip && { is_vip: formFilterVip }),
      },
      sort_by: formSortBy,
      sort_order: formSortOrder,
      is_shared: formShared,
    };

    if (editingReport) {
      const { error } = await supabase
        .from("custom_reports")
        .update({ ...payload, updated_at: new Date().toISOString() })
        .eq("id", editingReport.id);
      if (error) {
        showToast("error", error.message);
      } else {
        showToast("success", "✅ تم تحديث التقرير");
        fetchReports();
      }
    } else {
      const { error } = await supabase.from("custom_reports").insert(payload);
      if (error) {
        showToast("error", error.message);
      } else {
        showToast("success", "✅ تم إنشاء التقرير");
        fetchReports();
      }
    }

    setSaving(false);
    setShowBuilder(false);
    resetForm();
  };

  const handleDelete = async (id: string) => {
    if (!confirm("هل تريد حذف هذا التقرير؟")) return;
    const { error } = await supabase.from("custom_reports").delete().eq("id", id);
    if (!error) {
      setReports((prev) => prev.filter((r) => r.id !== id));
      showToast("success", "تم حذف التقرير");
    }
  };

  const handleRun = async (report: CustomReport) => {
    setRunningReport(report);
    setRunLoading(true);
    setReportResult(null);

    try {
      const { from, to } = getDateFilter(report.date_range);
      let query = supabase.from("clients").select("*");

      // Date filter
      if (report.date_range !== "all_time") {
        query = query.gte("created_at", from).lte("created_at", to);
      }

      // Stage filter
      const stages = report.filters.stage as string[] | undefined;
      if (stages && stages.length > 0) {
        query = query.in("stage", stages);
      }

      // City filter
      if (report.filters.city) {
        query = query.ilike("city", `%${report.filters.city}%`);
      }

      // Service type filter
      if (report.filters.service_type) {
        query = query.ilike("service_type", `%${report.filters.service_type}%`);
      }

      // Urgent filter
      if (report.filters.is_urgent === "true") query = query.eq("is_urgent", true);
      if (report.filters.is_urgent === "false") query = query.eq("is_urgent", false);

      // VIP filter
      if (report.filters.is_vip === "true") query = query.eq("is_vip", true);
      if (report.filters.is_vip === "false") query = query.eq("is_vip", false);

      // Sort
      if (report.sort_by) {
        query = query.order(report.sort_by, { ascending: report.sort_order === "asc" });
      }

      query = query.limit(500);

      const { data, error } = await query;
      if (error) throw new Error(error.message);

      const rows = (data ?? []).map((row) => {
        const result: Record<string, unknown> = {};
        report.columns.forEach((col) => {
          if (col === "stage") {
            result[col] = STAGE_LABELS[row[col] as string] ?? row[col];
          } else if (col === "is_urgent" || col === "is_vip") {
            result[col] = row[col] ? "نعم" : "لا";
          } else if (col === "created_at" || col === "updated_at") {
            result[col] = row[col] ? new Date(row[col] as string).toLocaleDateString("ar-SA") : "-";
          } else {
            result[col] = row[col] ?? "-";
          }
        });
        return result;
      });

      // Summary stats
      const summary: Record<string, unknown> = {
        total: rows.length,
        by_stage: Object.entries(
          (data ?? []).reduce((acc: Record<string, number>, r) => {
            const s = STAGE_LABELS[r.stage as string] ?? r.stage;
            acc[s] = (acc[s] || 0) + 1;
            return acc;
          }, {})
        ).map(([stage, count]) => ({ stage, count })),
        by_city: Object.entries(
          (data ?? []).reduce((acc: Record<string, number>, r) => {
            if (r.city) acc[r.city as string] = (acc[r.city as string] || 0) + 1;
            return acc;
          }, {})
        )
          .sort((a, b) => (b[1] as number) - (a[1] as number))
          .slice(0, 8)
          .map(([city, count]) => ({ city, count })),
        urgent_count: (data ?? []).filter((r) => r.is_urgent).length,
        vip_count: (data ?? []).filter((r) => r.is_vip).length,
      };

      setReportResult({ columns: report.columns, rows, total: rows.length, summary });

      // Update last_run_at
      await supabase
        .from("custom_reports")
        .update({ last_run_at: new Date().toISOString() })
        .eq("id", report.id);

      setReports((prev) =>
        prev.map((r) => (r.id === report.id ? { ...r, last_run_at: new Date().toISOString() } : r))
      );
    } catch (err) {
      showToast("error", (err as Error).message);
      setRunningReport(null);
    }

    setRunLoading(false);
  };

  const toggleColumn = (col: string) => {
    setFormColumns((prev) =>
      prev.includes(col) ? prev.filter((c) => c !== col) : [...prev, col]
    );
  };

  const toggleStageFilter = (stage: string) => {
    setFormFilterStage((prev) =>
      prev.includes(stage) ? prev.filter((s) => s !== stage) : [...prev, stage]
    );
  };

  const exportCSV = () => {
    if (!reportResult) return;
    const headers = reportResult.columns.map(
      (c) => AVAILABLE_COLUMNS.find((a) => a.key === c)?.label ?? c
    );
    const rows = reportResult.rows.map((r) =>
      reportResult.columns.map((c) => String(r[c] ?? "")).join(",")
    );
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${runningReport?.name ?? "report"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <DashboardLayout title="التقارير المخصصة">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed top-5 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-xl text-sm font-medium flex items-center gap-2 ${
            toast.type === "success" ? "bg-emerald-500 text-white" : "bg-red-500 text-white"
          }`}
        >
          <i className={toast.type === "success" ? "ri-check-line" : "ri-error-warning-line"}></i>
          {toast.msg}
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">التقارير المخصصة</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">أنشئ تقارير مخصصة بمعاييرك الخاصة وصدّرها</p>
        </div>
        <button
          onClick={() => { resetForm(); setShowBuilder(true); }}
          className="flex items-center gap-2 px-4 py-2.5 bg-brand-500 text-white text-sm font-medium rounded-lg hover:bg-brand-600 transition-colors cursor-pointer whitespace-nowrap"
        >
          <i className="ri-add-line"></i>
          تقرير جديد
        </button>
      </div>

      {/* Reports Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-6 h-6 border-2 border-brand-400 border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : reports.length === 0 ? (
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 py-20 text-center">
          <div className="w-16 h-16 flex items-center justify-center bg-gray-50 dark:bg-gray-800 rounded-2xl mx-auto mb-4">
            <i className="ri-file-chart-line text-3xl text-gray-300 dark:text-gray-600"></i>
          </div>
          <p className="text-gray-500 dark:text-gray-400 font-medium">لا توجد تقارير مخصصة</p>
          <p className="text-sm text-gray-400 dark:text-gray-500 mt-1 mb-5">أنشئ تقريرك الأول بمعاييرك الخاصة</p>
          <button
            onClick={() => { resetForm(); setShowBuilder(true); }}
            className="px-5 py-2.5 bg-brand-500 text-white text-sm font-medium rounded-lg hover:bg-brand-600 transition-colors cursor-pointer"
          >
            إنشاء تقرير
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {reports.map((report) => {
            const typeInfo = REPORT_TYPES.find((t) => t.value === report.report_type) ?? REPORT_TYPES[0];
            return (
              <div
                key={report.id}
                className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden hover:border-brand-200 dark:hover:border-brand-800 transition-all"
              >
                <div className="p-5">
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-lg bg-brand-50 dark:bg-brand-900/20 flex items-center justify-center flex-shrink-0">
                        <i className={`${typeInfo.icon} text-brand-500 text-sm`}></i>
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-gray-800 dark:text-gray-100">{report.name}</h3>
                        <p className="text-xs text-gray-400 dark:text-gray-500">{typeInfo.label}</p>
                      </div>
                    </div>
                    {report.is_shared && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-sky-50 dark:bg-sky-900/20 text-sky-600 dark:text-sky-400 font-medium flex-shrink-0">
                        مشترك
                      </span>
                    )}
                  </div>

                  {report.description && (
                    <p className="text-xs text-gray-500 dark:text-gray-400 mb-3 line-clamp-2">{report.description}</p>
                  )}

                  <div className="flex flex-wrap gap-1.5 mb-3">
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400">
                      {DATE_RANGES.find((d) => d.value === report.date_range)?.label ?? report.date_range}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400">
                      {report.columns.length} عمود
                    </span>
                    {Object.keys(report.filters).length > 0 && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400">
                        {Object.keys(report.filters).length} فلتر
                      </span>
                    )}
                  </div>

                  {report.last_run_at && (
                    <p className="text-[10px] text-gray-400 dark:text-gray-500 mb-3">
                      آخر تشغيل: {new Date(report.last_run_at).toLocaleString("ar-SA")}
                    </p>
                  )}
                </div>

                <div className="px-5 pb-4 flex items-center gap-2">
                  <button
                    onClick={() => handleRun(report)}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-brand-500 text-white text-xs font-medium hover:bg-brand-600 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <i className="ri-play-line"></i>
                    تشغيل
                  </button>
                  <button
                    onClick={() => openEdit(report)}
                    className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
                    title="تعديل"
                  >
                    <i className="ri-pencil-line text-sm"></i>
                  </button>
                  <button
                    onClick={() => handleDelete(report.id)}
                    className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors cursor-pointer"
                    title="حذف"
                  >
                    <i className="ri-delete-bin-line text-sm"></i>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Report Results Modal */}
      {runningReport && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" dir="rtl">
          <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-5xl overflow-hidden border border-gray-100 dark:border-gray-800 flex flex-col" style={{ maxHeight: "90vh" }}>
            <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between flex-shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 flex items-center justify-center bg-brand-50 dark:bg-brand-900/20 rounded-lg">
                  <i className="ri-file-chart-line text-brand-500 text-sm"></i>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">{runningReport.name}</h3>
                  {reportResult && (
                    <p className="text-xs text-gray-400 dark:text-gray-500">{reportResult.total} نتيجة</p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {reportResult && (
                  <button
                    onClick={exportCSV}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 text-xs font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer whitespace-nowrap"
                  >
                    <i className="ri-download-line"></i>
                    تصدير CSV
                  </button>
                )}
                <button
                  onClick={() => { setRunningReport(null); setReportResult(null); }}
                  className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer"
                >
                  <i className="ri-close-line text-gray-500 dark:text-gray-400"></i>
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {runLoading ? (
                <div className="flex flex-col items-center justify-center py-20">
                  <div className="w-8 h-8 border-2 border-brand-400 border-t-transparent rounded-full animate-spin mb-3"></div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">جاري تشغيل التقرير...</p>
                </div>
              ) : reportResult ? (
                <div className="space-y-6">
                  {/* Summary stats */}
                  {reportResult.summary && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="bg-brand-50 dark:bg-brand-900/20 rounded-xl p-4 text-center">
                        <p className="text-2xl font-bold text-brand-600 dark:text-brand-400">{reportResult.total}</p>
                        <p className="text-xs text-brand-500 dark:text-brand-500 mt-0.5">إجمالي النتائج</p>
                      </div>
                      <div className="bg-amber-50 dark:bg-amber-900/20 rounded-xl p-4 text-center">
                        <p className="text-2xl font-bold text-amber-600 dark:text-amber-400">{reportResult.summary.urgent_count as number}</p>
                        <p className="text-xs text-amber-500 dark:text-amber-500 mt-0.5">حالات عاجلة</p>
                      </div>
                      <div className="bg-violet-50 dark:bg-violet-900/20 rounded-xl p-4 text-center">
                        <p className="text-2xl font-bold text-violet-600 dark:text-violet-400">{reportResult.summary.vip_count as number}</p>
                        <p className="text-xs text-violet-500 dark:text-violet-500 mt-0.5">عملاء VIP</p>
                      </div>
                      <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-4 text-center">
                        <p className="text-2xl font-bold text-gray-700 dark:text-gray-300">
                          {(reportResult.summary.by_stage as { stage: string; count: number }[]).length}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">مراحل مختلفة</p>
                      </div>
                    </div>
                  )}

                  {/* Bar chart view */}
                  {runningReport.report_type === "bar_chart" && reportResult.summary && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
                        <h4 className="text-sm font-bold text-gray-800 dark:text-gray-100 mb-4">توزيع حسب المرحلة</h4>
                        <BarChartViz
                          data={reportResult.summary.by_stage as Record<string, unknown>[]}
                          labelKey="stage"
                          valueKey="count"
                        />
                      </div>
                      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
                        <h4 className="text-sm font-bold text-gray-800 dark:text-gray-100 mb-4">توزيع حسب المدينة</h4>
                        <BarChartViz
                          data={reportResult.summary.by_city as Record<string, unknown>[]}
                          labelKey="city"
                          valueKey="count"
                        />
                      </div>
                    </div>
                  )}

                  {/* Summary view */}
                  {runningReport.report_type === "summary" && reportResult.summary && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
                        <h4 className="text-sm font-bold text-gray-800 dark:text-gray-100 mb-4">توزيع حسب المرحلة</h4>
                        <div className="space-y-2">
                          {(reportResult.summary.by_stage as { stage: string; count: number }[]).map((s, i) => (
                            <div key={i} className="flex items-center justify-between py-2 border-b border-gray-50 dark:border-gray-800 last:border-0">
                              <span className="text-xs text-gray-600 dark:text-gray-400">{s.stage}</span>
                              <div className="flex items-center gap-2">
                                <div className="w-24 h-1.5 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-brand-400 rounded-full"
                                    style={{ width: `${(s.count / reportResult.total) * 100}%` }}
                                  ></div>
                                </div>
                                <span className="text-xs font-semibold text-gray-700 dark:text-gray-300 w-6 text-left">{s.count}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
                        <h4 className="text-sm font-bold text-gray-800 dark:text-gray-100 mb-4">أعلى المدن</h4>
                        <div className="space-y-2">
                          {(reportResult.summary.by_city as { city: string; count: number }[]).map((c, i) => (
                            <div key={i} className="flex items-center justify-between py-2 border-b border-gray-50 dark:border-gray-800 last:border-0">
                              <span className="text-xs text-gray-600 dark:text-gray-400">{c.city}</span>
                              <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">{c.count}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Table view */}
                  {(runningReport.report_type === "table" || runningReport.report_type !== "summary") && reportResult.rows.length > 0 && (
                    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="bg-gray-50 dark:bg-gray-800 border-b border-gray-100 dark:border-gray-700">
                              {reportResult.columns.map((col) => (
                                <th key={col} className="text-right px-4 py-3 text-xs font-semibold text-gray-600 dark:text-gray-400 whitespace-nowrap">
                                  {AVAILABLE_COLUMNS.find((a) => a.key === col)?.label ?? col}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                            {reportResult.rows.slice(0, 100).map((row, i) => (
                              <tr key={i} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/30 transition-colors">
                                {reportResult.columns.map((col) => (
                                  <td key={col} className="px-4 py-3 text-xs text-gray-700 dark:text-gray-300 whitespace-nowrap">
                                    {String(row[col] ?? "-")}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        {reportResult.rows.length > 100 && (
                          <div className="px-4 py-3 text-center text-xs text-gray-400 dark:text-gray-500 border-t border-gray-100 dark:border-gray-800">
                            يُعرض أول 100 صف من {reportResult.total} — صدّر CSV لعرض الكل
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {/* Builder Modal */}
      {showBuilder && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" dir="rtl">
          <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-2xl overflow-hidden border border-gray-100 dark:border-gray-800 flex flex-col" style={{ maxHeight: "90vh" }}>
            <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between flex-shrink-0">
              <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">
                {editingReport ? "تعديل التقرير" : "إنشاء تقرير مخصص"}
              </h3>
              <button
                onClick={() => { setShowBuilder(false); resetForm(); }}
                className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer"
              >
                <i className="ri-close-line text-gray-500 dark:text-gray-400"></i>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {/* Name */}
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">اسم التقرير *</label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="مثال: تقرير العملاء الجدد هذا الشهر"
                  className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100"
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">
                  وصف <span className="text-gray-300">(اختياري)</span>
                </label>
                <input
                  type="text"
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="وصف مختصر للتقرير"
                  className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100"
                />
              </div>

              {/* Report Type */}
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">نوع التقرير</label>
                <div className="grid grid-cols-3 gap-2">
                  {REPORT_TYPES.map((t) => (
                    <button
                      key={t.value}
                      onClick={() => setFormType(t.value as "table" | "bar_chart" | "summary")}
                      className={`flex items-center gap-2 px-3 py-2.5 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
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

              {/* Date Range */}
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">الفترة الزمنية</label>
                <select
                  value={formDateRange}
                  onChange={(e) => setFormDateRange(e.target.value)}
                  className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100 cursor-pointer"
                >
                  {DATE_RANGES.map((d) => (
                    <option key={d.value} value={d.value}>{d.label}</option>
                  ))}
                </select>
              </div>

              {/* Columns */}
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-2">الأعمدة المعروضة</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {AVAILABLE_COLUMNS.map((col) => (
                    <label
                      key={col.key}
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs cursor-pointer transition-all ${
                        formColumns.includes(col.key)
                          ? "border-brand-400 bg-brand-50 dark:bg-brand-900/20 text-brand-600 dark:text-brand-400"
                          : "border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-gray-300 dark:hover:border-gray-600"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={formColumns.includes(col.key)}
                        onChange={() => toggleColumn(col.key)}
                        className="hidden"
                      />
                      <i className={`${formColumns.includes(col.key) ? "ri-checkbox-circle-fill text-brand-500" : "ri-checkbox-blank-circle-line text-gray-300"} text-sm`}></i>
                      {col.label}
                    </label>
                  ))}
                </div>
              </div>

              {/* Filters */}
              <div className="space-y-3">
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400">الفلاتر</label>

                {/* Stage filter */}
                <div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mb-1.5">المرحلة</p>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(STAGE_LABELS).map(([key, label]) => (
                      <button
                        key={key}
                        onClick={() => toggleStageFilter(key)}
                        className={`text-xs px-2.5 py-1 rounded-full border transition-all cursor-pointer ${
                          formFilterStage.includes(key)
                            ? "border-brand-400 bg-brand-50 dark:bg-brand-900/20 text-brand-600 dark:text-brand-400"
                            : "border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:border-gray-300 dark:hover:border-gray-600"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">المدينة</label>
                    <input
                      type="text"
                      value={formFilterCity}
                      onChange={(e) => setFormFilterCity(e.target.value)}
                      placeholder="مثال: الرياض"
                      className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">نوع الخدمة</label>
                    <input
                      type="text"
                      value={formFilterService}
                      onChange={(e) => setFormFilterService(e.target.value)}
                      placeholder="مثال: تمويل شخصي"
                      className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">الحالة العاجلة</label>
                    <select
                      value={formFilterUrgent}
                      onChange={(e) => setFormFilterUrgent(e.target.value as "" | "true" | "false")}
                      className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100 cursor-pointer"
                    >
                      <option value="">الكل</option>
                      <option value="true">عاجل فقط</option>
                      <option value="false">غير عاجل</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">VIP</label>
                    <select
                      value={formFilterVip}
                      onChange={(e) => setFormFilterVip(e.target.value as "" | "true" | "false")}
                      className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100 cursor-pointer"
                    >
                      <option value="">الكل</option>
                      <option value="true">VIP فقط</option>
                      <option value="false">غير VIP</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Sort */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">ترتيب حسب</label>
                  <select
                    value={formSortBy}
                    onChange={(e) => setFormSortBy(e.target.value)}
                    className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100 cursor-pointer"
                  >
                    {AVAILABLE_COLUMNS.map((c) => (
                      <option key={c.key} value={c.key}>{c.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">اتجاه الترتيب</label>
                  <select
                    value={formSortOrder}
                    onChange={(e) => setFormSortOrder(e.target.value)}
                    className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100 cursor-pointer"
                  >
                    <option value="desc">تنازلي (الأحدث أولاً)</option>
                    <option value="asc">تصاعدي (الأقدم أولاً)</option>
                  </select>
                </div>
              </div>

              {/* Shared toggle */}
              <div className="flex items-center justify-between py-2 bg-gray-50 dark:bg-gray-800 rounded-lg px-3">
                <div>
                  <p className="text-xs font-medium text-gray-700 dark:text-gray-300">مشاركة مع الفريق</p>
                  <p className="text-[10px] text-gray-400 dark:text-gray-500">يمكن لجميع المستخدمين رؤية هذا التقرير</p>
                </div>
                <button
                  onClick={() => setFormShared(!formShared)}
                  className={`relative w-10 h-5 rounded-full transition-all flex-shrink-0 cursor-pointer ${
                    formShared ? "bg-brand-500" : "bg-gray-200 dark:bg-gray-700"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all ${
                      formShared ? "right-0.5" : "left-0.5"
                    }`}
                  ></span>
                </button>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-gray-100 dark:border-gray-800 flex gap-3 flex-shrink-0">
              <button
                onClick={() => { setShowBuilder(false); resetForm(); }}
                className="px-4 py-2.5 rounded-lg border border-gray-200 dark:border-gray-700 text-sm font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer whitespace-nowrap"
              >
                إلغاء
              </button>
              <button
                onClick={handleSave}
                disabled={saving || !formName.trim() || formColumns.length === 0}
                className="flex-1 px-4 py-2.5 rounded-lg bg-brand-500 text-white text-sm font-medium hover:bg-brand-600 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap transition-colors"
              >
                {saving ? "جاري الحفظ..." : editingReport ? "حفظ التعديلات" : "إنشاء التقرير"}
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
