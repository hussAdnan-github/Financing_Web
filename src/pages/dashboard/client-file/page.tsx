import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import DashboardLayout from "@/pages/dashboard/components/DashboardLayout";
import ClientHeader from "./components/ClientHeader";
import BasicInfoTab from "./components/BasicInfoTab";
import FinancingOfferTab from "./components/FinancingOfferTab";
import ExecutionTab from "./components/ExecutionTab";
import CollectionTab from "./components/CollectionTab";
import AttachmentsTab from "./components/AttachmentsTab";
import CallLogTab from "./components/CallLogTab";
import WhatsAppTab from "./components/WhatsAppTab";
import AccountingTab from "./components/AccountingTab";
import CalendarTab from "./components/CalendarTab";
import { useClients } from "@/hooks/useClients";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/useToast";
import { type Client, type ClientStage, stageLabels } from "@/mocks/dashboardData";

interface Tab {
  id: string;
  label: string;
  icon: string;
  stages: ClientStage[];
}

const allTabs: Tab[] = [
  {
    id: "basic",
    label: "البيانات الأساسية",
    icon: "ri-user-line",
    stages: ["new_request", "under_study", "awaiting_approval", "final_review", "signing", "execution", "collection", "archived"],
  },
  {
    id: "financing",
    label: "عرض التمويل والعقود",
    icon: "ri-calculator-line",
    stages: ["under_study", "awaiting_approval", "final_review", "signing", "execution", "collection", "archived"],
  },
  {
    id: "execution",
    label: "مرفقات السداد",
    icon: "ri-money-dollar-circle-line",
    stages: ["execution", "collection", "archived"],
  },
  {
    id: "collection",
    label: "التحصيل",
    icon: "ri-funds-line",
    stages: ["collection", "archived"],
  },
  {
    id: "call_log",
    label: "سجل المكالمات",
    icon: "ri-phone-line",
    stages: ["new_request", "under_study", "awaiting_approval", "final_review", "signing", "execution", "collection", "archived"],
  },
  {
    id: "whatsapp",
    label: "WhatsApp",
    icon: "ri-whatsapp-line",
    stages: ["new_request", "under_study", "awaiting_approval", "final_review", "signing", "execution", "collection", "archived"],
  },
  {
    id: "accounting",
    label: "المحاسبة",
    icon: "ri-calculator-line",
    stages: ["under_study", "awaiting_approval", "final_review", "signing", "execution", "collection", "archived"],
  },
  {
    id: "calendar",
    label: "الاجتماعات",
    icon: "ri-calendar-event-line",
    stages: ["new_request", "under_study", "awaiting_approval", "final_review", "signing", "execution", "collection", "archived"],
  },
  {
    id: "attachments",
    label: "المرفقات والسجل",
    icon: "ri-attachment-line",
    stages: ["new_request", "under_study", "awaiting_approval", "final_review", "signing", "execution", "collection", "archived"],
  },
];

export default function ClientFilePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("basic");
  const [client, setClient] = useState<Client | null>(null);
  const [pageLoading, setPageLoading] = useState(true);
  const { getClientById, fetchClientById, isLoading, updateStage, updateClient } = useClients();
  const { user } = useAuth();
  const { success, error: toastError } = useToast();

  useEffect(() => {
    let mounted = true;
    const loadClient = async () => {
      if (!id) return;
      setPageLoading(true);

      // 1) أولاً: من mockClients فوراً (sync)
      const immediate = getClientById(id);
      if (immediate) {
        if (mounted) {
          setClient(immediate);
          setPageLoading(false);
        }
        return;
      }

      // 2) لو ما لقيناه في القائمة، نجيب من Supabase
      const remote = await fetchClientById(id);
      if (mounted) {
        setClient(remote);
        setPageLoading(false);
      }
    };
    loadClient();
    return () => { mounted = false; };
  }, [id, getClientById, fetchClientById]);

  if (pageLoading) {
    return (
      <DashboardLayout title="ملف العميل">
        <div className="flex flex-col items-center justify-center py-20">
          <div className="w-12 h-12 border-4 border-brand-200 border-t-brand-500 rounded-full animate-spin mb-4"></div>
          <p className="text-gray-500 dark:text-gray-400">جاري تحميل بيانات الملف...</p>
        </div>
      </DashboardLayout>
    );
  }

  if (!client) {
    return (
      <DashboardLayout title="ملف العميل">
        <div className="flex flex-col items-center justify-center py-20">
          <div className="w-16 h-16 flex items-center justify-center mb-4">
            <i className="ri-folder-open-line text-4xl text-gray-200 dark:text-gray-700"></i>
          </div>
          <p className="text-gray-500 dark:text-gray-400 mb-4">لم يتم العثور على الملف</p>
          <button
            onClick={() => navigate("/dashboard/clients")}
            className="px-4 py-2 bg-brand-500 text-white text-sm rounded-lg cursor-pointer"
          >
            العودة للقائمة
          </button>
        </div>
      </DashboardLayout>
    );
  }

  const visibleTabs = allTabs.filter((t) => t.stages.includes(client.stage));

  // Ensure active tab is valid for current stage
  const validActiveTab = visibleTabs.find(t => t.id === activeTab) ? activeTab : visibleTabs[0]?.id ?? "basic";

  const handleStageChange = async (stage: ClientStage) => {
    if (!client) return;
    try {
      await updateStage(
        client.id,
        stage,
        user?.name ?? "المشرف",
        user?.role ?? "supervisor",
        `تم رفع الملف من ${stageLabels[client.stage]} إلى ${stageLabels[stage]}`
      );
      success(
        `تم رفع الملف بنجاح`,
        `${client.fullName} — ${stageLabels[stage]}`
      );
    } catch {
      toastError("حدث خطأ", "لم يتم حفظ تغيير المرحلة");
    }
  };

  const handleReject = async (reason: string) => {
    if (!client) return;
    try {
      await updateClient(client.id, {
        specialStatus: "rejected",
        rejectionReason: reason,
        specialStatusDate: new Date().toISOString(),
        actionLogs: [
          ...client.actionLogs,
          {
            id: `${client.id}-reject-${Date.now()}`,
            action: "رفض الملف",
            performedBy: user?.name ?? "المشرف",
            role: user?.role ?? "supervisor",
            timestamp: new Date().toISOString(),
            note: reason,
          },
        ],
      });
      toastError(`تم رفض ملف ${client.fullName}`, reason);
    } catch {
      toastError("حدث خطأ", "لم يتم حفظ الرفض");
    }
  };

  return (
    <DashboardLayout title={`ملف العميل — ${client.fullName}`}>
      {/* Client Header */}
      <ClientHeader client={client} onStageChange={handleStageChange} onReject={handleReject} />

      {/* Tabs */}
      <div className="flex items-center gap-1 bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-1 mb-5 overflow-x-auto">
        {visibleTabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all cursor-pointer whitespace-nowrap flex-shrink-0 ${
              validActiveTab === tab.id
                ? "bg-brand-500 text-white"
                : "text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 hover:text-gray-800 dark:hover:text-gray-200"
            }`}
          >
            <div className="w-4 h-4 flex items-center justify-center">
              <i className={`${tab.icon} text-sm`}></i>
            </div>
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {validActiveTab === "basic" && <BasicInfoTab client={client} />}
      {validActiveTab === "financing" && <FinancingOfferTab client={client} />}
      {validActiveTab === "execution" && <ExecutionTab client={client} />}
      {validActiveTab === "collection" && <CollectionTab client={client} />}
      {validActiveTab === "call_log" && <CallLogTab clientId={client.id} phone={client.phone} />}
      {validActiveTab === "whatsapp" && <WhatsAppTab clientId={client.id} phone={client.phone} clientName={client.fullName} />}
      {validActiveTab === "accounting" && <AccountingTab clientId={client.id} clientName={client.fullName} />}
      {validActiveTab === "calendar" && <CalendarTab clientId={client.id} clientName={client.fullName} />}
      {validActiveTab === "attachments" && <AttachmentsTab client={client} />}
    </DashboardLayout>
  );
}