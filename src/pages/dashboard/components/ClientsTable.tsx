import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  stageLabels,
  stageColors,
  specialStatusLabels,
  specialStatusColors,
  type Client,
  type ClientStage,
  type ClientSpecialStatus,
} from "@/mocks/dashboardData";
import { useClients } from "@/hooks/useClients";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/useToast";
import NewClientModal from "@/pages/dashboard/clients/components/NewClientModal";

const stageOptions: { value: ClientStage | "all"; label: string }[] = [
  { value: "all", label: "جميع المراحل" },
  { value: "new_request", label: "طلب جديد" },
  { value: "under_study", label: "تحت الدراسة" },
  { value: "awaiting_approval", label: "بانتظار موافقة العميل" },
  { value: "final_review", label: "مراجعة نهائية" },
  { value: "signing", label: "توقيع العقود" },
  { value: "execution", label: "تنفيذ" },
  { value: "collection", label: "التحصيل" },
  { value: "archived", label: "أرشفة" },
];

const allStages: ClientStage[] = [
  "new_request",
  "under_study",
  "awaiting_approval",
  "final_review",
  "signing",
  "execution",
  "collection",
  "archived",
];

const specialStatusOptions: { value: ClientSpecialStatus | "all"; label: string }[] = [
  { value: "all", label: "كل الحالات" },
  { value: "rejected", label: "مرفوض" },
  { value: "cancelled", label: "ملغي" },
  { value: "completed", label: "منتهي" },
  { value: "defaulted", label: "متعثر" },
  { value: "partial_default", label: "متعثر جزئي" },
];

/** Dropdown لتغيير المرحلة مباشرة من القائمة */
function StageDropdown({
  client,
  onStageChange,
}: {
  client: Client;
  onStageChange: (clientId: string, stage: ClientStage) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const handleSelect = async (stage: ClientStage) => {
    if (stage === client.stage) { setOpen(false); return; }
    setLoading(true);
    setOpen(false);
    await onStageChange(client.id, stage);
    setLoading(false);
  };

  return (
    <div ref={ref} className="relative" onClick={(e) => e.stopPropagation()}>
      <button
        onClick={() => setOpen((v) => !v)}
        disabled={loading}
        className={`flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-medium whitespace-nowrap transition-all cursor-pointer border ${stageColors[client.stage]} ${loading ? "opacity-60" : "hover:opacity-80"}`}
        title="انقر لتغيير المرحلة"
      >
        {loading ? (
          <span className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin inline-block"></span>
        ) : (
          <i className="ri-arrow-down-s-line text-xs"></i>
        )}
        {stageLabels[client.stage]}
      </button>

      {open && (
        <div className="absolute top-full mt-1 right-0 z-50 bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-700 rounded-xl overflow-hidden min-w-[180px]"
          style={{ boxShadow: "0 4px 20px rgba(0,0,0,0.10)" }}
        >
          <div className="px-3 py-2 border-b border-gray-50 dark:border-gray-800">
            <p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wide">تغيير المرحلة</p>
          </div>
          {allStages.map((stage) => (
            <button
              key={stage}
              onClick={() => handleSelect(stage)}
              className={`w-full flex items-center gap-2 px-3 py-2 text-xs text-right transition-colors cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800 ${
                stage === client.stage ? "bg-gray-50 dark:bg-gray-800 font-bold" : ""
              }`}
            >
              {stage === client.stage && (
                <i className="ri-check-line text-brand-500 text-xs flex-shrink-0"></i>
              )}
              {stage !== client.stage && <span className="w-3 flex-shrink-0"></span>}
              <span className={`px-2 py-0.5 rounded-full ${stageColors[stage]}`}>
                {stageLabels[stage]}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const PAGE_SIZE = 20;

export default function ClientsTable() {
  const navigate = useNavigate();
  const { clients, isLoading, updateStage, createClientFromLanding } = useClients();
  const { user } = useAuth();
  const { success, error: toastError } = useToast();

  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState<ClientStage | "all">("all");
  const [serviceFilter, setServiceFilter] = useState("all");
  const [specialFilter, setSpecialFilter] = useState<ClientSpecialStatus | "all">("all");
  const [showSpecialOnly, setShowSpecialOnly] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [page, setPage] = useState(1);

  const handleAddClient = async (client: Client) => {
    try {
      await createClientFromLanding({
        fullName: client.fullName,
        phone: client.phone,
        whatsapp: client.whatsapp,
        city: client.city,
        employerType: client.employerType,
        employerName: client.employerName,
        serviceType: client.serviceType,
        salaryTransfer: client.salaryTransfer,
        salaryBank: client.salaryBank,
        source: client.source,
      });
      success("تم إضافة العميل", `تم إنشاء ملف ${client.fullName} بنجاح`);
    } catch {
      toastError("خطأ", "لم يتم حفظ العميل");
    }
  };

  const handleStageChange = async (clientId: string, stage: ClientStage) => {
    const c = clients.find((x) => x.id === clientId);
    if (!c) return;
    try {
      await updateStage(
        clientId,
        stage,
        user?.name ?? "المشرف",
        user?.role ?? "supervisor",
        `تم تغيير المرحلة من ${stageLabels[c.stage]} إلى ${stageLabels[stage]}`
      );
      success("تم تغيير المرحلة", `${c.fullName} — ${stageLabels[stage]}`);
    } catch {
      toastError("خطأ", "لم يتم حفظ تغيير المرحلة");
    }
  };

  const filtered = clients.filter((c) => {
    const matchSearch =
      c.fullName.includes(search) ||
      c.phone.includes(search) ||
      c.id.includes(search);
    const matchStage = stageFilter === "all" || c.stage === stageFilter;
    const matchService = serviceFilter === "all" || c.serviceType === serviceFilter;
    const matchSpecial = !showSpecialOnly
      ? true
      : specialFilter === "all"
      ? !!c.specialStatus
      : c.specialStatus === specialFilter;
    return matchSearch && matchStage && matchService && matchSpecial;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const serviceTypes = Array.from(new Set(clients.map((c) => c.serviceType)));

  // Reset page on filter change
  const handleSearch = (v: string) => { setSearch(v); setPage(1); };
  const handleStageFilter = (v: ClientStage | "all") => { setStageFilter(v); setPage(1); };
  const handleServiceFilter = (v: string) => { setServiceFilter(v); setPage(1); };

  return (
    <div>
      {/* Filters */}
      <div className="flex flex-col gap-3 mb-5">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <i className="ri-search-line absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm"></i>
            <input
              type="text"
              placeholder="بحث بالاسم أو الجوال أو رقم الملف..."
              value={search}
              onChange={(e) => handleSearch(e.target.value)}
              className="w-full pr-9 pl-4 py-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-lg focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500"
            />
          </div>
          <select
            value={stageFilter}
            onChange={(e) => handleStageFilter(e.target.value as ClientStage | "all")}
            className="px-3 py-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-lg focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100 cursor-pointer"
          >
            {stageOptions.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
          <select
            value={serviceFilter}
            onChange={(e) => handleServiceFilter(e.target.value)}
            className="px-3 py-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-lg focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100 cursor-pointer"
          >
            <option value="all">جميع الخدمات</option>
            {serviceTypes.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-brand-500 text-white text-sm font-medium rounded-lg hover:bg-brand-600 transition-colors cursor-pointer whitespace-nowrap"
          >
            <i className="ri-user-add-line"></i>
            إضافة عميل جديد
          </button>
        </div>

        {/* Special Status Filter */}
        <div className="flex items-center gap-3 flex-wrap">
          <button
            onClick={() => setShowSpecialOnly(!showSpecialOnly)}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-all cursor-pointer whitespace-nowrap ${
              showSpecialOnly
                ? "bg-gray-800 dark:bg-gray-200 text-white dark:text-gray-900 border-gray-800 dark:border-gray-200"
                : "bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600"
            }`}
          >
            <i className="ri-filter-3-line text-sm"></i>
            الحالات الخاصة
          </button>
          {showSpecialOnly && (
            <div className="flex gap-2 flex-wrap">
              {specialStatusOptions.map((o) => (
                <button
                  key={o.value}
                  onClick={() => setSpecialFilter(o.value)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-all cursor-pointer whitespace-nowrap ${
                    specialFilter === o.value
                      ? "bg-gray-700 dark:bg-gray-200 text-white dark:text-gray-900 border-gray-700 dark:border-gray-200"
                      : "bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600"
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-16">
            <div className="w-10 h-10 border-4 border-brand-200 border-t-brand-500 rounded-full animate-spin mb-3"></div>
            <p className="text-sm text-gray-400 dark:text-gray-500">جاري تحميل البيانات...</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 dark:bg-gray-800 border-b border-gray-100 dark:border-gray-700">
                    <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap">رقم الملف</th>
                    <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap">العميل</th>
                    <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap">الخدمة</th>
                    <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap">المدينة</th>
                    <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap">المرحلة</th>
                    <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap">المسؤول</th>
                    <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap">تاريخ الطلب</th>
                    <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                  {paginated.map((client) => (
                    <tr
                      key={client.id}
                      className="hover:bg-gray-50/60 dark:hover:bg-gray-800/60 transition-colors cursor-pointer"
                      onClick={() => navigate(`/dashboard/clients/${client.id}`)}
                    >
                      <td className="px-4 py-3.5">
                        <span className="font-mono text-xs text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded">{client.id}</span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div>
                          <p className="font-semibold text-gray-800 dark:text-gray-100 text-sm">{client.fullName}</p>
                          <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">{client.phone}</p>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="text-xs text-gray-600 dark:text-gray-400">{client.serviceType}</span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="text-xs text-gray-600 dark:text-gray-400">{client.city}</span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col gap-1">
                          {/* Stage Dropdown */}
                          <StageDropdown client={client} onStageChange={handleStageChange} />
                          {client.specialStatus && (
                            <span className={`text-xs px-2.5 py-1 rounded-full font-medium whitespace-nowrap ${specialStatusColors[client.specialStatus]}`}>
                              {specialStatusLabels[client.specialStatus]}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="text-xs text-gray-600 dark:text-gray-400">{client.assignedTo || "—"}</span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="text-xs text-gray-500 dark:text-gray-400">
                          {new Date(client.submittedAt).toLocaleDateString("ar-SA", { day: "numeric", month: "short", year: "numeric" })}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                          <a
                            href={`https://wa.me/966${client.phone.replace(/^0/, "")}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-7 h-7 flex items-center justify-center rounded-lg bg-green-50 dark:bg-green-900/30 text-green-600 dark:text-green-400 hover:bg-green-100 dark:hover:bg-green-900/50 transition-colors cursor-pointer"
                            title="واتساب"
                          >
                            <i className="ri-whatsapp-line text-sm"></i>
                          </a>
                          <button
                            className="w-7 h-7 flex items-center justify-center rounded-lg bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors cursor-pointer"
                            title="فتح الملف"
                            onClick={() => navigate(`/dashboard/clients/${client.id}`)}
                          >
                            <i className="ri-eye-line text-sm"></i>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {paginated.length === 0 && (
                    <tr>
                      <td colSpan={8} className="px-4 py-12 text-center text-gray-400 dark:text-gray-600 text-sm">
                        <i className="ri-search-line text-2xl block mb-2"></i>
                        لا توجد نتائج مطابقة
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="px-4 py-3 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between">
              <span className="text-xs text-gray-500 dark:text-gray-400">
                إجمالي النتائج: {filtered.length} ملف
                {filtered.length > PAGE_SIZE && ` — صفحة ${page} من ${totalPages}`}
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="w-7 h-7 flex items-center justify-center rounded border border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <i className="ri-arrow-right-s-line text-sm"></i>
                </button>
                <span className="text-xs text-gray-600 dark:text-gray-400 px-2">{page} / {totalPages}</span>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="w-7 h-7 flex items-center justify-center rounded border border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <i className="ri-arrow-left-s-line text-sm"></i>
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <NewClientModal
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
        onAdd={handleAddClient}
      />
    </div>
  );
}
