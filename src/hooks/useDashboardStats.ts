import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { type ClientStage, type ClientSpecialStatus } from "@/mocks/dashboardData";

export interface DashboardStats {
  totalClients: number;
  newToday: number;
  pendingApproval: number;
  activeFiles: number;
  totalRevenue: number;
  pendingPayments: number;
  totalProfit: number;
  rejectedThisMonth: number;
}

export interface StageCount {
  stage: ClientStage;
  count: number;
}

export interface SpecialStatusStats {
  rejected: number;
  cancelled: number;
  completed: number;
  defaulted: number;
  partial_default: number;
}

export interface RecentClient {
  id: string;
  fullName: string;
  phone: string;
  serviceType: string;
  city: string;
  stage: ClientStage;
  submittedAt: string;
}

const defaultStats: DashboardStats = {
  totalClients: 0,
  newToday: 0,
  pendingApproval: 0,
  activeFiles: 0,
  totalRevenue: 0,
  pendingPayments: 0,
  totalProfit: 0,
  rejectedThisMonth: 0,
};

export function useDashboardStats() {
  const [stats, setStats] = useState<DashboardStats>(defaultStats);
  const [stageDistribution, setStageDistribution] = useState<StageCount[]>([]);
  const [specialStatusStats, setSpecialStatusStats] = useState<SpecialStatusStats>({
    rejected: 0, cancelled: 0, completed: 0, defaulted: 0, partial_default: 0,
  });
  const [recentClients, setRecentClients] = useState<RecentClient[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchStats = useCallback(async () => {
    setIsLoading(true);
    try {
      // جلب كل العملاء دفعة واحدة
      const { data: clients, error } = await supabase
        .from("clients")
        .select("id, full_name, phone, service_type, city, stage, special_status, submitted_at, financial, salary_amount");

      if (error || !clients) throw error;

      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

      // إحصائيات عامة
      const totalClients = clients.length;
      const newToday = clients.filter((c) => c.submitted_at >= todayStart).length;
      const pendingApproval = clients.filter((c) => c.stage === "final_review" && !c.special_status).length;
      const activeStages: ClientStage[] = ["new_request", "under_study", "awaiting_approval", "final_review", "signing", "execution", "collection"];
      const activeFiles = clients.filter((c) => activeStages.includes(c.stage as ClientStage) && !c.special_status).length;

      // إحصائيات مالية من حقل financial
      let totalRevenue = 0;
      let pendingPayments = 0;
      let totalProfit = 0;

      clients.forEach((c) => {
        const fin = c.financial as {
          agreementValue?: number;
          payments?: { amount: number }[];
          expenses?: { amount: number }[];
          paymentSchedule?: { amount: number; status: string }[];
        } | null;

        if (!fin) return;

        const paid = (fin.payments ?? []).reduce((s: number, p: { amount: number }) => s + (p.amount ?? 0), 0);
        const expenses = (fin.expenses ?? []).reduce((s: number, e: { amount: number }) => s + (e.amount ?? 0), 0);
        const pending = (fin.paymentSchedule ?? [])
          .filter((p: { status: string }) => p.status !== "مدفوع")
          .reduce((s: number, p: { amount: number }) => s + (p.amount ?? 0), 0);

        totalRevenue += paid;
        pendingPayments += pending;
        totalProfit += paid - expenses;
      });

      // الحالات الخاصة
      const rejectedThisMonth = clients.filter(
        (c) => c.special_status === "rejected" && c.submitted_at >= monthStart
      ).length;

      setStats({
        totalClients,
        newToday,
        pendingApproval,
        activeFiles,
        totalRevenue,
        pendingPayments,
        totalProfit,
        rejectedThisMonth,
      });

      // توزيع المراحل
      const stages: ClientStage[] = ["new_request", "under_study", "awaiting_approval", "final_review", "signing", "execution", "collection", "archived"];
      const stageCounts = stages.map((stage) => ({
        stage,
        count: clients.filter((c) => c.stage === stage && !c.special_status).length,
      }));
      setStageDistribution(stageCounts);

      // الحالات الخاصة
      const specialStatuses: ClientSpecialStatus[] = ["rejected", "cancelled", "completed", "defaulted", "partial_default"];
      const specialCounts = specialStatuses.reduce((acc, status) => {
        acc[status] = clients.filter((c) => c.special_status === status).length;
        return acc;
      }, {} as SpecialStatusStats);
      setSpecialStatusStats(specialCounts);

      // آخر 5 عملاء
      const recent = [...clients]
        .sort((a, b) => new Date(b.submitted_at).getTime() - new Date(a.submitted_at).getTime())
        .slice(0, 5)
        .map((c) => ({
          id: c.id,
          fullName: c.full_name,
          phone: c.phone,
          serviceType: c.service_type,
          city: c.city,
          stage: c.stage as ClientStage,
          submittedAt: c.submitted_at,
        }));
      setRecentClients(recent);

    } catch {
      // fallback — keep defaults
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();

    // Realtime — تحديث عند أي تغيير في العملاء
    const channel = supabase
      .channel("dashboard_stats")
      .on("postgres_changes", { event: "*", schema: "public", table: "clients" }, () => {
        fetchStats();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchStats]);

  return {
    stats,
    stageDistribution,
    specialStatusStats,
    recentClients,
    isLoading,
    refresh: fetchStats,
  };
}
