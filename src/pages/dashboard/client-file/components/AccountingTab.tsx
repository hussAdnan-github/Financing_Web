import { useState, useCallback } from "react";
import {
  useAccountingTransactions,
  useIntegrations,
  syncClientToAccounting,
  createAccountingInvoice,
  createAccountingPayment,
  type AccountingTransaction,
} from "@/hooks/useIntegrations";

/* ═══════════════════════════════════════════
   ACCOUNTING TAB — تبويب المحاسبة
   QuickBooks / Xero / Zoho Books / Odoo / Wave
   ═══════════════════════════════════════════ */

interface AccountingTabProps {
  clientId: string;
  clientName: string;
}

type ModalMode = "invoice" | "payment" | "sync" | null;

const PROVIDER_LABELS: Record<string, string> = {
  quickbooks: "QuickBooks",
  xero: "Xero",
  zoho_books: "Zoho Books",
  odoo: "Odoo",
  wave: "Wave",
};

const PROVIDER_ICONS: Record<string, string> = {
  quickbooks: "ri-file-list-3-line",
  xero: "ri-bar-chart-box-line",
  zoho_books: "ri-book-2-line",
  odoo: "ri-apps-line",
  wave: "ri-line-chart-line",
};

const TYPE_LABELS: Record<string, string> = {
  invoice: "فاتورة",
  payment: "دفعة",
  credit_note: "إشعار دائن",
  expense: "مصروف",
  refund: "استرداد",
};

const TYPE_ICONS: Record<string, string> = {
  invoice: "ri-file-text-line",
  payment: "ri-money-dollar-circle-line",
  credit_note: "ri-file-reduce-line",
  expense: "ri-shopping-cart-line",
  refund: "ri-refund-2-line",
};

const STATUS_STYLES: Record<string, string> = {
  synced: "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400",
  pending: "bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400",
  failed: "bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400",
  cancelled: "bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400",
};

const STATUS_LABELS: Record<string, string> = {
  synced: "مُزامن",
  pending: "معلق",
  failed: "فشل",
  cancelled: "ملغي",
};

export default function AccountingTab({ clientId, clientName }: AccountingTabProps) {
  const { transactions, loading, fetchTransactions } = useAccountingTransactions(clientId);
  const { configs } = useIntegrations();

  const accountingConfigs = configs.filter(
    (c) => c.integration_type === "accounting" && c.is_active
  );

  const [modalMode, setModalMode] = useState<ModalMode>(null);
  const [selectedIntegrationId, setSelectedIntegrationId] = useState(
    accountingConfigs[0]?.id ?? ""
  );
  const [actionLoading, setActionLoading] = useState(false);
  const [actionResult, setActionResult] = useState<{ success: boolean; message: string } | null>(null);

  // Invoice form
  const [invoiceAmount, setInvoiceAmount] = useState("");
  const [invoiceDescription, setInvoiceDescription] = useState(`خدمة تمويل — ${clientName}`);
  const [invoiceDueDate, setInvoiceDueDate] = useState(
    new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0]
  );
  const [invoiceCustomerId, setInvoiceCustomerId] = useState("");

  // Payment form
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentCustomerId, setPaymentCustomerId] = useState("");
  const [paymentInvoiceId, setPaymentInvoiceId] = useState("");

  const resetForms = useCallback(() => {
    setInvoiceAmount("");
    setInvoiceDescription(`خدمة تمويل — ${clientName}`);
    setInvoiceDueDate(new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0]);
    setInvoiceCustomerId("");
    setPaymentAmount("");
    setPaymentCustomerId("");
    setPaymentInvoiceId("");
    setActionResult(null);
  }, [clientName]);

  const handleSync = async () => {
    if (!selectedIntegrationId) return;
    setActionLoading(true);
    setActionResult(null);
    const result = await syncClientToAccounting(selectedIntegrationId, clientId);
    setActionResult(result);
    setActionLoading(false);
    if (result.success) {
      await fetchTransactions();
      setTimeout(() => setModalMode(null), 1500);
    }
  };

  const handleCreateInvoice = async () => {
    if (!selectedIntegrationId || !invoiceAmount) return;
    setActionLoading(true);
    setActionResult(null);
    const result = await createAccountingInvoice(
      selectedIntegrationId,
      clientId,
      parseFloat(invoiceAmount),
      invoiceDescription,
      invoiceDueDate,
      invoiceCustomerId || undefined
    );
    setActionResult(result);
    setActionLoading(false);
    if (result.success) {
      await fetchTransactions();
      setTimeout(() => { setModalMode(null); resetForms(); }, 1500);
    }
  };

  const handleCreatePayment = async () => {
    if (!selectedIntegrationId || !paymentAmount) return;
    setActionLoading(true);
    setActionResult(null);
    const result = await createAccountingPayment(
      selectedIntegrationId,
      clientId,
      parseFloat(paymentAmount),
      paymentCustomerId || undefined,
      paymentInvoiceId || undefined
    );
    setActionResult(result);
    setActionLoading(false);
    if (result.success) {
      await fetchTransactions();
      setTimeout(() => { setModalMode(null); resetForms(); }, 1500);
    }
  };

  const totalSynced = transactions.filter((t) => t.status === "synced").length;
  const totalAmount = transactions
    .filter((t) => t.status === "synced" && t.transaction_type === "invoice")
    .reduce((sum, t) => sum + t.amount, 0);
  const totalPaid = transactions
    .filter((t) => t.status === "synced" && t.transaction_type === "payment")
    .reduce((sum, t) => sum + t.amount, 0);

  return (
    <div className="space-y-4" dir="rtl">
      {/* No integrations warning */}
      {accountingConfigs.length === 0 && (
        <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl p-5 flex items-start gap-3">
          <div className="w-8 h-8 flex items-center justify-center flex-shrink-0">
            <i className="ri-error-warning-line text-amber-500 text-lg"></i>
          </div>
          <div>
            <p className="text-sm font-semibold text-amber-700 dark:text-amber-400">لا يوجد تكامل محاسبي مفعّل</p>
            <p className="text-xs text-amber-600 dark:text-amber-500 mt-1">
              روح لـ <strong>الإعدادات → التكاملات → المحاسبة</strong> وأضف تكامل مع QuickBooks أو Xero أو غيرهم.
            </p>
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-4 text-center">
          <p className="text-2xl font-bold text-gray-800 dark:text-gray-100">{totalSynced}</p>
          <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">معاملات مُزامنة</p>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-4 text-center">
          <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {totalAmount.toLocaleString("ar-SA")}
          </p>
          <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">إجمالي الفواتير (ر.س)</p>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-4 text-center">
          <p className="text-2xl font-bold text-brand-600 dark:text-brand-400">
            {totalPaid.toLocaleString("ar-SA")}
          </p>
          <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">إجمالي المدفوعات (ر.س)</p>
        </div>
      </div>

      {/* Actions */}
      {accountingConfigs.length > 0 && (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-gray-800 dark:text-gray-100">إجراءات المحاسبة</h3>
            {accountingConfigs.length > 1 && (
              <select
                value={selectedIntegrationId}
                onChange={(e) => setSelectedIntegrationId(e.target.value)}
                className="text-xs border border-gray-200 dark:border-gray-700 rounded-lg px-2 py-1.5 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 cursor-pointer focus:outline-none"
              >
                {accountingConfigs.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({PROVIDER_LABELS[c.provider] ?? c.provider})
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => { resetForms(); setModalMode("sync"); }}
              className="flex flex-col items-center gap-2 p-3 rounded-xl border border-gray-100 dark:border-gray-800 hover:border-brand-300 hover:bg-brand-50 dark:hover:bg-brand-900/20 transition-all cursor-pointer group"
            >
              <div className="w-9 h-9 flex items-center justify-center rounded-lg bg-brand-50 dark:bg-brand-900/20 group-hover:bg-brand-100 dark:group-hover:bg-brand-900/30">
                <i className="ri-refresh-line text-brand-500 text-base"></i>
              </div>
              <span className="text-xs font-medium text-gray-700 dark:text-gray-300">مزامنة العميل</span>
            </button>
            <button
              onClick={() => { resetForms(); setModalMode("invoice"); }}
              className="flex flex-col items-center gap-2 p-3 rounded-xl border border-gray-100 dark:border-gray-800 hover:border-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-all cursor-pointer group"
            >
              <div className="w-9 h-9 flex items-center justify-center rounded-lg bg-emerald-50 dark:bg-emerald-900/20 group-hover:bg-emerald-100 dark:group-hover:bg-emerald-900/30">
                <i className="ri-file-text-line text-emerald-500 text-base"></i>
              </div>
              <span className="text-xs font-medium text-gray-700 dark:text-gray-300">إنشاء فاتورة</span>
            </button>
            <button
              onClick={() => { resetForms(); setModalMode("payment"); }}
              className="flex flex-col items-center gap-2 p-3 rounded-xl border border-gray-100 dark:border-gray-800 hover:border-amber-300 hover:bg-amber-50 dark:hover:bg-amber-900/20 transition-all cursor-pointer group"
            >
              <div className="w-9 h-9 flex items-center justify-center rounded-lg bg-amber-50 dark:bg-amber-900/20 group-hover:bg-amber-100 dark:group-hover:bg-amber-900/30">
                <i className="ri-money-dollar-circle-line text-amber-500 text-base"></i>
              </div>
              <span className="text-xs font-medium text-gray-700 dark:text-gray-300">تسجيل دفعة</span>
            </button>
          </div>
        </div>
      )}

      {/* Transactions List */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-100 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-800/60">
          <h3 className="text-sm font-bold text-gray-800 dark:text-gray-100">سجل المعاملات المحاسبية</h3>
          <button
            onClick={fetchTransactions}
            className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer transition-colors"
            title="تحديث"
          >
            <i className={`ri-refresh-line text-gray-400 text-sm ${loading ? "animate-spin" : ""}`}></i>
          </button>
        </div>

        {loading ? (
          <div className="py-12 flex items-center justify-center">
            <div className="w-6 h-6 border-2 border-brand-500 border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : transactions.length === 0 ? (
          <div className="py-12 text-center">
            <div className="w-12 h-12 flex items-center justify-center rounded-xl bg-gray-50 dark:bg-gray-800 mx-auto mb-3">
              <i className="ri-calculator-line text-gray-300 dark:text-gray-600 text-xl"></i>
            </div>
            <p className="text-sm text-gray-400 dark:text-gray-500">لا توجد معاملات محاسبية</p>
            <p className="text-xs text-gray-300 dark:text-gray-600 mt-1">ابدأ بمزامنة العميل أو إنشاء فاتورة</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-50 dark:divide-gray-800">
            {transactions.map((txn) => (
              <TransactionRow key={txn.id} txn={txn} />
            ))}
          </div>
        )}
      </div>

      {/* Modals */}
      {modalMode && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" dir="rtl">
          <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-md overflow-hidden border border-gray-100 dark:border-gray-800">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">
                {modalMode === "sync" && "مزامنة العميل مع نظام المحاسبة"}
                {modalMode === "invoice" && "إنشاء فاتورة جديدة"}
                {modalMode === "payment" && "تسجيل دفعة"}
              </h3>
              <button
                onClick={() => { setModalMode(null); resetForms(); }}
                className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer"
              >
                <i className="ri-close-line text-gray-500 dark:text-gray-400"></i>
              </button>
            </div>

            <div className="p-6 space-y-4">
              {/* Integration selector */}
              {accountingConfigs.length > 1 && (
                <div>
                  <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">نظام المحاسبة</label>
                  <select
                    value={selectedIntegrationId}
                    onChange={(e) => setSelectedIntegrationId(e.target.value)}
                    className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100 cursor-pointer"
                  >
                    {accountingConfigs.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({PROVIDER_LABELS[c.provider] ?? c.provider})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Sync mode */}
              {modalMode === "sync" && (
                <div className="bg-brand-50 dark:bg-brand-900/20 rounded-xl p-4 text-center">
                  <div className="w-12 h-12 flex items-center justify-center rounded-xl bg-brand-100 dark:bg-brand-900/30 mx-auto mb-3">
                    <i className="ri-refresh-line text-brand-500 text-xl"></i>
                  </div>
                  <p className="text-sm font-semibold text-gray-800 dark:text-gray-100 mb-1">مزامنة {clientName}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    سيتم إنشاء العميل في نظام المحاسبة وإنشاء فاتورة تلقائياً إذا كان هناك مبلغ تمويل مسجّل.
                  </p>
                </div>
              )}

              {/* Invoice form */}
              {modalMode === "invoice" && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">المبلغ (ر.س)</label>
                    <input
                      type="number"
                      value={invoiceAmount}
                      onChange={(e) => setInvoiceAmount(e.target.value)}
                      placeholder="0.00"
                      min="0"
                      step="0.01"
                      className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">الوصف</label>
                    <input
                      type="text"
                      value={invoiceDescription}
                      onChange={(e) => setInvoiceDescription(e.target.value)}
                      className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">تاريخ الاستحقاق</label>
                    <input
                      type="date"
                      value={invoiceDueDate}
                      onChange={(e) => setInvoiceDueDate(e.target.value)}
                      className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">
                      Customer ID <span className="text-gray-300 font-normal">(اختياري — من نظام المحاسبة)</span>
                    </label>
                    <input
                      type="text"
                      value={invoiceCustomerId}
                      onChange={(e) => setInvoiceCustomerId(e.target.value)}
                      placeholder="123"
                      className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100"
                      dir="ltr"
                    />
                  </div>
                </>
              )}

              {/* Payment form */}
              {modalMode === "payment" && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">المبلغ (ر.س)</label>
                    <input
                      type="number"
                      value={paymentAmount}
                      onChange={(e) => setPaymentAmount(e.target.value)}
                      placeholder="0.00"
                      min="0"
                      step="0.01"
                      className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">
                      Customer ID <span className="text-gray-300 font-normal">(اختياري)</span>
                    </label>
                    <input
                      type="text"
                      value={paymentCustomerId}
                      onChange={(e) => setPaymentCustomerId(e.target.value)}
                      placeholder="123"
                      className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100"
                      dir="ltr"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">
                      Invoice ID <span className="text-gray-300 font-normal">(اختياري — لربط الدفعة بفاتورة)</span>
                    </label>
                    <input
                      type="text"
                      value={paymentInvoiceId}
                      onChange={(e) => setPaymentInvoiceId(e.target.value)}
                      placeholder="INV-001"
                      className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-400 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100"
                      dir="ltr"
                    />
                  </div>
                </>
              )}

              {/* Result */}
              {actionResult && (
                <div
                  className={`rounded-xl px-4 py-3 flex items-center gap-2 border ${
                    actionResult.success
                      ? "bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800"
                      : "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800"
                  }`}
                >
                  <i className={`${actionResult.success ? "ri-check-line text-emerald-500" : "ri-error-warning-line text-red-500"}`}></i>
                  <span className={`text-sm ${actionResult.success ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"}`}>
                    {actionResult.message}
                  </span>
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-gray-100 dark:border-gray-800 flex gap-3">
              <button
                onClick={() => { setModalMode(null); resetForms(); }}
                className="px-4 py-2.5 rounded-lg border border-gray-200 dark:border-gray-700 text-sm font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer whitespace-nowrap"
              >
                إلغاء
              </button>
              <button
                onClick={
                  modalMode === "sync"
                    ? handleSync
                    : modalMode === "invoice"
                    ? handleCreateInvoice
                    : handleCreatePayment
                }
                disabled={
                  actionLoading ||
                  !selectedIntegrationId ||
                  (modalMode === "invoice" && !invoiceAmount) ||
                  (modalMode === "payment" && !paymentAmount)
                }
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-brand-500 text-white text-sm font-medium hover:bg-brand-600 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap transition-colors"
              >
                {actionLoading ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  <>
                    <i className={`${modalMode === "sync" ? "ri-refresh-line" : modalMode === "invoice" ? "ri-file-add-line" : "ri-money-dollar-circle-line"}`}></i>
                    {modalMode === "sync" ? "مزامنة الآن" : modalMode === "invoice" ? "إنشاء الفاتورة" : "تسجيل الدفعة"}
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

/* ─── Transaction Row ─── */
function TransactionRow({ txn }: { txn: AccountingTransaction }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="px-5 py-3.5 hover:bg-gray-50/50 dark:hover:bg-gray-800/30 transition-colors">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-gray-50 dark:bg-gray-800 flex items-center justify-center flex-shrink-0">
            <i className={`${TYPE_ICONS[txn.transaction_type] ?? "ri-file-line"} text-gray-500 dark:text-gray-400 text-sm`}></i>
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-semibold text-gray-800 dark:text-gray-100">
                {TYPE_LABELS[txn.transaction_type] ?? txn.transaction_type}
              </span>
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${STATUS_STYLES[txn.status] ?? ""}`}>
                {STATUS_LABELS[txn.status] ?? txn.status}
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 font-medium">
                {PROVIDER_LABELS[txn.provider] ?? txn.provider}
              </span>
            </div>
            <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
              {txn.description ?? "—"} · {new Date(txn.created_at).toLocaleDateString("ar-SA")}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-left">
            <p className="text-sm font-bold text-gray-800 dark:text-gray-100">
              {txn.amount.toLocaleString("ar-SA")} <span className="text-xs font-normal text-gray-400">{txn.currency}</span>
            </p>
            {txn.external_id && (
              <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-0.5" dir="ltr">
                #{txn.external_id}
              </p>
            )}
          </div>
          <div className="flex items-center gap-1">
            {txn.external_url && (
              <a
                href={txn.external_url}
                target="_blank"
                rel="noopener noreferrer"
                className="w-7 h-7 flex items-center justify-center rounded-lg text-gray-400 hover:text-brand-500 hover:bg-brand-50 dark:hover:bg-brand-900/20 transition-colors cursor-pointer"
                title="فتح في نظام المحاسبة"
              >
                <i className="ri-external-link-line text-xs"></i>
              </a>
            )}
            <button
              onClick={() => setExpanded(!expanded)}
              className="w-7 h-7 flex items-center justify-center rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
            >
              <i className={expanded ? "ri-arrow-up-s-line text-xs" : "ri-arrow-down-s-line text-xs"}></i>
            </button>
          </div>
        </div>
      </div>

      {expanded && (
        <div className="mt-3 pt-3 border-t border-gray-50 dark:border-gray-800 grid grid-cols-2 gap-2 text-xs">
          {txn.due_date && (
            <div>
              <span className="text-gray-400 dark:text-gray-500">تاريخ الاستحقاق: </span>
              <span className="text-gray-700 dark:text-gray-300">{new Date(txn.due_date).toLocaleDateString("ar-SA")}</span>
            </div>
          )}
          {txn.paid_at && (
            <div>
              <span className="text-gray-400 dark:text-gray-500">تاريخ الدفع: </span>
              <span className="text-gray-700 dark:text-gray-300">{new Date(txn.paid_at).toLocaleDateString("ar-SA")}</span>
            </div>
          )}
          {txn.sync_error && (
            <div className="col-span-2">
              <span className="text-red-400">خطأ: </span>
              <span className="text-red-600 dark:text-red-400">{txn.sync_error}</span>
            </div>
          )}
          {txn.external_id && (
            <div>
              <span className="text-gray-400 dark:text-gray-500">External ID: </span>
              <span className="text-gray-700 dark:text-gray-300 font-mono" dir="ltr">{txn.external_id}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}