import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";

export interface OperationalReports {
  byPeriod: { period: string; count: number }[];
  byCity: { city: string; count: number }[];
  byEmployerType: { type: string; count: number }[];
  byServiceType: { service: string; count: number }[];
  stageStatus: { stage: string; count: number }[];
  rejectionReasons: { reason: string; count: number }[];
}

export interface FinancialReports {
  totalPayments: number;
  pendingAmounts: number;
  totalExpenses: number;
  totalProfit: number;
  byMonth: { month: string; payments: number; expenses: number; profit: number }[];
}

export interface SpecialStatusStats {
  rejected: number;
  cancelled: number;
  completed: number;
  defaulted: number;
  partial_default: number;
}

const MONTH_NAMES = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

const STAGE_LABELS: Record<string, string> = {
  new_request: "طلب جديد",
  under_study: "تحت الدراسة",
  awaiting_approval: "بانتظار موافقة العميل",
  final_review: "مراجعة نهائية",
  signing: "توقيع العقود",
  execution: "تنفيذ",
  collection: "التحصيل",
  archived: "أرشفة",
};

export function useReportsData() {
  const [operational, setOperational] = useState<OperationalReports>({
    byPeriod: [], byCity: [], byEmployerType: [], byServiceType: [], stageStatus: [], rejectionReasons: [],
  });
  const [financial, setFinancial] = useState<FinancialReports>({
    totalPayments: 0, pendingAmounts: 0, totalExpenses: 0, totalProfit: 0, byMonth: [],
  });
  const [specialStatusStats, setSpecialStatusStats] = useState<SpecialStatusStats>({
    rejected: 0, cancelled: 0, completed: 0, defaulted: 0, partial_default: 0,
  });
  const [isLoading, setIsLoading] = useState(true);

  const fetchReports = useCallback(async () => {
    setIsLoading(true);
    try {
      const { data: clients, error } = await supabase
        .from("clients")
        .select("id, city, employer_type, service_type, stage, special_status, rejection_reason, submitted_at, financial");

      if (error || !clients) throw error;

      // ─── تشغيلية ───
      // حسب الفترة (آخر 4 أشهر)
      const now = new Date();
      const byPeriod = Array.from({ length: 4 }, (_, i) => {
        const d = new Date(now.getFullYear(), now.getMonth() - (3 - i), 1);
        const start = d.toISOString();
        const end = new Date(d.getFullYear(), d.getMonth() + 1, 1).toISOString();
        return {
          period: `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`,
          count: clients.filter((c) => c.submitted_at >= start && c.submitted_at < end).length,
        };
      });

      // حسب المدينة
      const cityMap: Record<string, number> = {};
      clients.forEach((c) => { cityMap[c.city] = (cityMap[c.city] ?? 0) + 1; });
      const byCity = Object.entries(cityMap)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([city, count]) => ({ city, count }));

      // حسب جهة العمل
      const empMap: Record<string, number> = {};
      clients.forEach((c) => { empMap[c.employer_type] = (empMap[c.employer_type] ?? 0) + 1; });
      const byEmployerType = Object.entries(empMap)
        .sort((a, b) => b[1] - a[1])
        .map(([type, count]) => ({ type, count }));

      // حسب نوع الخدمة
      const svcMap: Record<string, number> = {};
      clients.forEach((c) => { svcMap[c.service_type] = (svcMap[c.service_type] ?? 0) + 1; });
      const byServiceType = Object.entries(svcMap)
        .sort((a, b) => b[1] - a[1])
        .map(([service, count]) => ({ service, count }));

      // حالات المراحل
      const stageMap: Record<string, number> = {};
      clients.forEach((c) => {
        if (!c.special_status) {
          stageMap[c.stage] = (stageMap[c.stage] ?? 0) + 1;
        }
      });
      const stageStatus = Object.entries(stageMap).map(([stage, count]) => ({
        stage: STAGE_LABELS[stage] ?? stage,
        count,
      }));

      // أسباب الرفض
      const rejMap: Record<string, number> = {};
      clients
        .filter((c) => c.special_status === "rejected" && c.rejection_reason)
        .forEach((c) => {
          const reason = c.rejection_reason as string;
          rejMap[reason] = (rejMap[reason] ?? 0) + 1;
        });
      const rejectionReasons = Object.entries(rejMap)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([reason, count]) => ({ reason, count }));

      setOperational({ byPeriod, byCity, byEmployerType, byServiceType, stageStatus, rejectionReasons });

      // ─── مالية ───
      let totalPayments = 0;
      let pendingAmounts = 0;
      let totalExpenses = 0;

      const monthlyMap: Record<string, { payments: number; expenses: number }> = {};

      clients.forEach((c) => {
        const fin = c.financial as {
          payments?: { amount: number; date: string }[];
          expenses?: { amount: number; date: string }[];
          paymentSchedule?: { amount: number; status: string }[];
        } | null;

        if (!fin) return;

        (fin.payments ?? []).forEach((p) => {
          totalPayments += p.amount ?? 0;
          const d = new Date(p.date);
          const key = `${d.getFullYear()}-${d.getMonth()}`;
          if (!monthlyMap[key]) monthlyMap[key] = { payments: 0, expenses: 0 };
          monthlyMap[key].payments += p.amount ?? 0;
        });

        (fin.expenses ?? []).forEach((e) => {
          totalExpenses += e.amount ?? 0;
          const d = new Date(e.date);
          const key = `${d.getFullYear()}-${d.getMonth()}`;
          if (!monthlyMap[key]) monthlyMap[key] = { payments: 0, expenses: 0 };
          monthlyMap[key].expenses += e.amount ?? 0;
        });

        (fin.paymentSchedule ?? [])
          .filter((p) => p.status !== "مدفوع")
          .forEach((p) => { pendingAmounts += p.amount ?? 0; });
      });

      const totalProfit = totalPayments - totalExpenses;

      // آخر 4 أشهر
      const byMonth = Array.from({ length: 4 }, (_, i) => {
        const d = new Date(now.getFullYear(), now.getMonth() - (3 - i), 1);
        const key = `${d.getFullYear()}-${d.getMonth()}`;
        const m = monthlyMap[key] ?? { payments: 0, expenses: 0 };
        return {
          month: MONTH_NAMES[d.getMonth()],
          payments: m.payments,
          expenses: m.expenses,
          profit: m.payments - m.expenses,
        };
      });

      setFinancial({ totalPayments, pendingAmounts, totalExpenses, totalProfit, byMonth });

      // ─── حالات خاصة ───
      setSpecialStatusStats({
        rejected: clients.filter((c) => c.special_status === "rejected").length,
        cancelled: clients.filter((c) => c.special_status === "cancelled").length,
        completed: clients.filter((c) => c.special_status === "completed").length,
        defaulted: clients.filter((c) => c.special_status === "defaulted").length,
        partial_default: clients.filter((c) => c.special_status === "partial_default").length,
      });

    } catch {
      // keep defaults
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  return { operational, financial, specialStatusStats, isLoading, refresh: fetchReports };
}
