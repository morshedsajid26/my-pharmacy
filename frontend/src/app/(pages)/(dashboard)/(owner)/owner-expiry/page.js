"use client";

import { useState, useMemo } from "react";
import {
  CalendarClock,
  AlertOctagon,
  AlertTriangle,
  Clock,
  Search,
  RotateCcw,
  Trash2,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { Modal } from "@/components/Modal";
import { Table } from "@/components/Table";
import { useExpiryReport } from "@/hooks/owner/useMedicines";
import { useAuth } from "@/context/AuthContext";

const formatExpiryDate = (dateVal) => {
  if (!dateVal) return "No Date";
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return "Invalid";
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
};

export default function ExpiryManagementPage() {
  const { user } = useAuth();
  const isStaff = String(user?.role || "").toLowerCase() === "staff";
  const { report, isLoading, refetch, clearBatch, isClearing } = useExpiryReport();

  const [activeTab, setActiveTab] = useState("expired");
  const [searchTerm, setSearchTerm] = useState("");
  const [actionModal, setActionModal] = useState({
    isOpen: false,
    batch: null,
    action: "RETURNED",
    quantity: "",
    note: "",
  });

  const { expired = [], critical30 = [], warning90 = [], summary = {} } = report || {};

  const activeRows = useMemo(() => {
    const base =
      activeTab === "expired"
        ? expired
        : activeTab === "critical"
        ? critical30
        : warning90;
    const q = searchTerm.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (r) =>
        (r.name || "").toLowerCase().includes(q) ||
        (r.company || "").toLowerCase().includes(q) ||
        (r.batchNo || "").toLowerCase().includes(q)
    );
  }, [activeTab, expired, critical30, warning90, searchTerm]);

  const openClearModal = (batch, action) => {
    setActionModal({
      isOpen: true,
      batch,
      action,
      quantity: String(batch.quantity || 1),
      note: "",
    });
  };

  const expiryTableHeads = useMemo(
    () => [
      {
        key: "name",
        Title: "Medicine",
        width: isStaff ? "26%" : "22%",
        render: (row) => (
          <div>
            <p className="font-bold text-slate-900">{row.name}</p>
            <span className="text-[10px] text-slate-400 uppercase font-semibold">
              {row.category}
              {row.batchNo ? ` • ${row.batchNo}` : ""}
            </span>
          </div>
        ),
      },
      {
        key: "company",
        Title: "Company",
        width: isStaff ? "20%" : "16%",
        render: (row) => (
          <span className="text-slate-600 font-medium">{row.company || "-"}</span>
        ),
      },
      {
        key: "sellingPrice",
        Title: "MRP",
        width: "10%",
        render: (row) => (
          <span className="font-mono font-bold text-slate-800 whitespace-nowrap">
            ৳{Number(row.sellingPrice || 0).toFixed(2)}
          </span>
        ),
      },
      {
        key: "daysLeft",
        Title: "Expiry Date",
        width: isStaff ? "18%" : "16%",
        render: (row) => (
          <div>
            <p className="font-semibold text-slate-800 whitespace-nowrap">
              {formatExpiryDate(row.expiryDate)}
            </p>
            <span
              className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${
                row.daysLeft < 0
                  ? "bg-rose-50 text-rose-700 border border-rose-200"
                  : row.daysLeft <= 30
                  ? "bg-amber-50 text-amber-700 border border-amber-200"
                  : "bg-medical-blue-50 text-medical-blue-700 border border-medical-blue-200"
              }`}
            >
              {row.daysLeft < 0
                ? `Expired ${Math.abs(row.daysLeft)}d ago`
                : row.daysLeft === 0
                ? "Expires Today"
                : `${row.daysLeft}d left`}
            </span>
          </div>
        ),
      },
      {
        key: "quantity",
        Title: "Qty",
        width: "10%",
        render: (row) => (
          <span className="font-mono font-bold text-slate-900 whitespace-nowrap">
            {row.quantity} pcs
          </span>
        ),
      },
      {
        key: "costValue",
        Title: "Cost Value",
        width: "10%",
        render: (row) => (
          <span className="font-mono font-bold text-rose-600 whitespace-nowrap">
            ৳{Number(row.costValue || 0).toFixed(2)}
          </span>
        ),
      },
      ...(!isStaff
        ? [
            {
              key: "actions",
              Title: "Actions",
              align: "right",
              width: "16%",
              sortable: false,
              render: (row) => (
                <div className="inline-flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => openClearModal(row, "RETURNED")}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-medical-blue-50 hover:bg-medical-blue-100 text-medical-blue-700 border border-medical-blue-200 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                    title="Return to supplier"
                  >
                    <RotateCcw size={12} />
                    <span>Supplier Return</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openClearModal(row, "WRITE_OFF")}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                    title="Write off expired loss"
                  >
                    <Trash2 size={12} />
                    <span>Write-off</span>
                  </button>
                </div>
              ),
            },
          ]
        : []),
    ],
    [isStaff]
  );

  const handleConfirmClear = async () => {
    if (!actionModal.batch) return;
    const qty = parseInt(actionModal.quantity, 10);
    if (!Number.isInteger(qty) || qty <= 0 || qty > actionModal.batch.quantity) return;

    try {
      await clearBatch({
        batchId: actionModal.batch.batchId,
        action: actionModal.action,
        quantity: qty,
        note: actionModal.note.trim() || undefined,
      });
      setActionModal({ isOpen: false, batch: null, action: "RETURNED", quantity: "", note: "" });
    } catch {
      // Handled in hook
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200/80">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200/70 flex items-center justify-center text-rose-600">
            <CalendarClock size={22} />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Expiry &amp; Batch Monitor
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Track expired, critical (≤30 days), and near-expiry (31–90 days) medicine batches in one place
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          onClick={() => refetch()}
          className="gap-2 text-xs font-bold self-start sm:self-auto"
        >
          <RefreshCw size={14} className={isLoading ? "animate-spin" : ""} />
          <span>Refresh</span>
        </Button>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => setActiveTab("expired")}
          className={`text-left bg-white rounded-xl border p-5 transition-all cursor-pointer ${
            activeTab === "expired"
              ? "border-rose-400 ring-2 ring-rose-500/15"
              : "border-slate-200 hover:border-rose-200"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Expired Batches</span>
            <div className="w-8 h-8 rounded-lg bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600">
              <AlertOctagon size={16} />
            </div>
          </div>
          <h3 className="text-2xl font-bold font-mono text-rose-600 mt-2">
            {summary.expiredCount || 0} batches
          </h3>
          <p className="text-[11px] text-slate-500 mt-1">
            {summary.expiredUnits || 0} pcs • Cost Loss Value:{" "}
            <strong className="text-rose-700 font-mono">
              ৳{Number(summary.expiredLossValue || 0).toFixed(2)}
            </strong>
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("critical")}
          className={`text-left bg-white rounded-xl border p-5 transition-all cursor-pointer ${
            activeTab === "critical"
              ? "border-amber-400 ring-2 ring-amber-500/15"
              : "border-slate-200 hover:border-amber-200"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Critical (≤ 30 Days)</span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
              <AlertTriangle size={16} />
            </div>
          </div>
          <h3 className="text-2xl font-bold font-mono text-amber-600 mt-2">
            {summary.critical30Count || 0} batches
          </h3>
          <p className="text-[11px] text-slate-500 mt-1">
            {summary.critical30Units || 0} pcs — return/exchange with supplier soon
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("warning")}
          className={`text-left bg-white rounded-xl border p-5 transition-all cursor-pointer ${
            activeTab === "warning"
              ? "border-medical-blue-400 ring-2 ring-medical-blue-500/15"
              : "border-slate-200 hover:border-medical-blue-200"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Warning (31–90 Days)</span>
            <div className="w-8 h-8 rounded-lg bg-medical-blue-50 border border-medical-blue-200 flex items-center justify-center text-medical-blue-600">
              <Clock size={16} />
            </div>
          </div>
          <h3 className="text-2xl font-bold font-mono text-medical-blue-600 mt-2">
            {summary.warning90Count || 0} batches
          </h3>
          <p className="text-[11px] text-slate-500 mt-1">
            {summary.warning90Units || 0} pcs — prioritize selling first (FEFO)
          </p>
        </button>
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="inline-flex bg-slate-100 p-1 rounded-xl gap-1 self-start">
            {[
              { id: "expired", label: `Expired (${expired.length})` },
              { id: "critical", label: `≤ 30 Days (${critical30.length})` },
              { id: "warning", label: `31–90 Days (${warning90.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  activeTab === tab.id
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search medicine or company..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-medical-blue-500 focus:bg-white transition-colors"
            />
          </div>
        </div>

        <Table
          TableHeads={expiryTableHeads}
          TableRows={activeRows}
          isLoading={isLoading}
          pageSize={15}
          emptyMessage="No medicine batches found in this category."
          tableClass="w-full min-w-[780px]"
        />
      </Card>

      <Modal
        isOpen={actionModal.isOpen}
        onClose={() =>
          setActionModal({ isOpen: false, batch: null, action: "RETURNED", quantity: "", note: "" })
        }
        title={
          actionModal.action === "WRITE_OFF"
            ? "Write-off Expired Stock Loss"
            : "Mark Returned to Supplier"
        }
        footer={
          <div className="flex justify-end gap-2 w-full">
            <Button
              variant="outline"
              onClick={() =>
                setActionModal({
                  isOpen: false,
                  batch: null,
                  action: "RETURNED",
                  quantity: "",
                  note: "",
                })
              }
            >
              Cancel
            </Button>
            <Button
              disabled={
                isClearing ||
                !actionModal.batch ||
                parseInt(actionModal.quantity, 10) <= 0 ||
                parseInt(actionModal.quantity, 10) > actionModal.batch.quantity
              }
              onClick={handleConfirmClear}
              className={
                actionModal.action === "WRITE_OFF"
                  ? "bg-rose-600 hover:bg-rose-700 text-white gap-2"
                  : "bg-medical-blue-600 hover:bg-medical-blue-700 text-white gap-2"
              }
            >
              {isClearing ? <Loader2 size={14} className="animate-spin" /> : null}
              <span>
                {actionModal.action === "WRITE_OFF" ? "Confirm Write-off" : "Confirm Return"}
              </span>
            </Button>
          </div>
        }
      >
        {actionModal.batch && (
          <div className="space-y-4 text-xs text-slate-600">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1">
              <p className="font-bold text-slate-900 text-sm">{actionModal.batch.name}</p>
              <p>
                Expiry: <strong>{formatExpiryDate(actionModal.batch.expiryDate)}</strong> • Available:{" "}
                <strong>{actionModal.batch.quantity} pcs</strong> • Unit Cost:{" "}
                <strong>৳{Number(actionModal.batch.purchasePrice || 0).toFixed(2)}</strong>
              </p>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Quantity to Clear (pcs) *
              </label>
              <input
                type="number"
                min={1}
                max={actionModal.batch.quantity}
                value={actionModal.quantity}
                onChange={(e) => setActionModal({ ...actionModal, quantity: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono font-bold text-slate-900 outline-none focus:border-medical-blue-500"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Note (Optional)</label>
              <input
                type="text"
                placeholder={
                  actionModal.action === "WRITE_OFF"
                    ? "e.g. Damaged / expired stock discarded"
                    : "e.g. Returned to Square MIO for replacement"
                }
                value={actionModal.note}
                onChange={(e) => setActionModal({ ...actionModal, note: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-slate-800 outline-none focus:border-medical-blue-500"
              />
            </div>

            {actionModal.action === "WRITE_OFF" && (
              <p className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-2.5">
                Loss value of{" "}
                <strong>
                  ৳
                  {(
                    Math.max(0, parseInt(actionModal.quantity || 0, 10)) *
                    Number(actionModal.batch.purchasePrice || 0)
                  ).toFixed(2)}
                </strong>{" "}
                will be recorded as <strong>Expired Medicine Loss</strong> expense (deducted from Net Profit without affecting physical Cash Drawer).
              </p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
