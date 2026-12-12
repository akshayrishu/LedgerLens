"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import {
  Download,
  Sparkles,
  Flag,
  ChevronDown,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowRight,
  GitCompare,
  X,
} from "lucide-react";
import ClientSelector from "@/components/ClientSelector";
import ReturnPeriodSelector from "@/components/ReturnPeriodSelector";
import { useReturnPeriod } from "@/lib/use-return-period";
import NoticeDrawer, {
  FollowUpItemDTO,
  NoticeDrawerTarget,
} from "./NoticeDrawer";

type FollowUpStatus = "PENDING" | "NOTICE_SENT" | "PAYMENT_HELD" | "RESOLVED";
type StatusFilter = "ALL" | FollowUpStatus;
type ViewMode = "INVOICE" | "VENDOR";

interface KpiSummary {
  totalCount: number;
  pendingCount: number;
  noticeSentCount: number;
  paymentHeldCount: number;
  resolvedCount: number;
  totalItcAtRisk: number;
}

interface VendorGroupRow {
  kind: "VENDOR";
  key: string;
  supplierName: string;
  gstin: string;
  items: FollowUpItemDTO[];
  totalItcAtRisk: number;
  followUpStatus: FollowUpStatus;
  resolutionNote: string | null;
  lastContactedAt: string | null;
  vendorEmail: string | null;
  vendorPhone: string | null;
}

interface InvoiceRow {
  kind: "INVOICE";
  key: string;
  item: FollowUpItemDTO;
}

type TableRow = InvoiceRow | VendorGroupRow;

const STATUS_META: Record<
  FollowUpStatus,
  { label: string; dotClass: string; pillClass: string }
> = {
  PENDING: {
    label: "Pending Action",
    dotClass: "bg-amber-500",
    pillClass: "bg-amber-50/70 border-amber-200/80 text-amber-900",
  },
  NOTICE_SENT: {
    label: "Notice Sent",
    dotClass: "bg-blue-500",
    pillClass: "bg-blue-50/70 border-blue-200/80 text-blue-900",
  },
  PAYMENT_HELD: {
    label: "Payment Held",
    dotClass: "bg-slate-600",
    pillClass: "bg-slate-100 border-slate-300/80 text-slate-800",
  },
  RESOLVED: {
    label: "Resolved",
    dotClass: "bg-emerald-500",
    pillClass: "bg-emerald-50/70 border-emerald-200/80 text-emerald-900",
  },
};

const QUICK_CLOSURE_REASONS = [
  "Amended in GSTR-1",
  "Credit Note Issued",
  "Book Entry Fixed",
  "ITC Reversed",
] as const;

function formatINR(val?: number | null): string {
  if (val === null || val === undefined) return "₹0";
  return "₹" + Math.round(val).toLocaleString("en-IN");
}

function formatShortDate(iso?: string | null): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
    });
  } catch {
    return "";
  }
}

function deriveGroupStatus(items: FollowUpItemDTO[]): FollowUpStatus {
  const statuses = new Set(items.map((i) => i.followUpStatus));
  if (statuses.has("PAYMENT_HELD")) return "PAYMENT_HELD";
  if (statuses.has("PENDING")) return "PENDING";
  if (statuses.has("NOTICE_SENT")) return "NOTICE_SENT";
  return "RESOLVED";
}

function StatusDropdown({
  rowKey,
  currentStatus,
  isOpen,
  onToggleOpen,
  onClose,
  onSelectStatus,
  onConfirmResolve,
}: {
  rowKey: string;
  currentStatus: FollowUpStatus;
  isOpen: boolean;
  onToggleOpen: (key: string) => void;
  onClose: () => void;
  onSelectStatus: (status: FollowUpStatus) => void;
  onConfirmResolve: (reason: string) => void;
}) {
  const [pickingReason, setPickingReason] = useState(false);
  const [customReason, setCustomReason] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) {
      setPickingReason(false);
      setCustomReason("");
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    function onClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        onClose();
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, [isOpen, onClose]);

  const meta = STATUS_META[currentStatus] || STATUS_META.PENDING;

  return (
    <div className="relative inline-block text-left" ref={containerRef}>
      <button
        type="button"
        onClick={() => onToggleOpen(rowKey)}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-medium shadow-2xs transition-colors cursor-pointer ${meta.pillClass}`}
      >
        <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
        <span>{meta.label}</span>
        <ChevronDown className="w-3 h-3 opacity-60" />
      </button>

      {isOpen && (
        <div className="absolute left-0 mt-1.5 w-60 bg-white border border-slate-200 rounded-xl shadow-lg z-40 overflow-hidden">
          {!pickingReason ? (
            <div className="py-1 divide-y divide-slate-100">
              {(
                ["PENDING", "NOTICE_SENT", "PAYMENT_HELD", "RESOLVED"] as const
              ).map((statusKey) => {
                const option = STATUS_META[statusKey];
                const isSelected = currentStatus === statusKey;
                return (
                  <button
                    key={statusKey}
                    type="button"
                    onClick={() => {
                      if (statusKey === "RESOLVED") {
                        setPickingReason(true);
                      } else {
                        onSelectStatus(statusKey);
                        onClose();
                      }
                    }}
                    className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between hover:bg-slate-50 transition-colors cursor-pointer ${
                      isSelected ? "bg-slate-50 font-semibold text-slate-900" : "text-slate-700"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full ${option.dotClass}`}
                      />
                      <span>{option.label}</span>
                    </span>
                    {statusKey === "RESOLVED" && (
                      <span className="text-[10px] text-slate-400">
                        Select reason →
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Closure Reason
                </span>
                <button
                  type="button"
                  onClick={() => setPickingReason(false)}
                  className="text-[11px] text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  Back
                </button>
              </div>
              <div className="space-y-1">
                {QUICK_CLOSURE_REASONS.map((reason) => (
                  <button
                    key={reason}
                    type="button"
                    onClick={() => {
                      onConfirmResolve(reason);
                      onClose();
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-slate-700 hover:bg-emerald-50 hover:text-emerald-900 border border-slate-100 hover:border-emerald-200 transition-colors cursor-pointer"
                  >
                    {reason}
                  </button>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!customReason.trim()) return;
                  onConfirmResolve(customReason.trim());
                  onClose();
                }}
                className="flex items-center gap-1.5 pt-1 border-t border-slate-100"
              >
                <input
                  type="text"
                  value={customReason}
                  onChange={(e) => setCustomReason(e.target.value)}
                  placeholder="Other reason..."
                  className="flex-1 text-[11px] px-2 py-1 border border-slate-200 rounded-md focus:outline-none focus:border-slate-400"
                />
                <button
                  type="submit"
                  disabled={!customReason.trim()}
                  className="px-2 py-1 bg-slate-900 text-white rounded-md text-[11px] font-medium disabled:opacity-40 cursor-pointer"
                >
                  Save
                </button>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function FollowUpsClient() {
  const {
    selectedClient: clientName,
    setSelectedClient: setClientName,
    selectedPeriod: returnPeriod,
    setSelectedPeriod: setReturnPeriod,
    clients,
    periods,
    loading: periodsLoading,
    error: periodsError,
    refreshPeriods,
  } = useReturnPeriod({ allowCustomPeriod: true });

  const [items, setItems] = useState<FollowUpItemDTO[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);

  const [viewMode, setViewMode] = useState<ViewMode>("INVOICE");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [openDropdownKey, setOpenDropdownKey] = useState<string | null>(null);
  const [drawerTarget, setDrawerTarget] = useState<NoticeDrawerTarget | null>(
    null
  );

  function showToast(message: string, type: "success" | "error" = "success") {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3500);
  }

  function broadcastSidebarCount(count?: number) {
    window.dispatchEvent(
      new CustomEvent("follow-ups-updated", {
        detail: typeof count === "number" ? { count } : undefined,
      })
    );
  }

  async function loadFollowUps() {
    try {
      setLoading(true);
      setErrorMessage(null);
      const params = new URLSearchParams();
      if (clientName) params.set("clientName", clientName);
      if (returnPeriod) params.set("returnPeriod", returnPeriod);

      const res = await fetch(`/api/follow-ups?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();

      if (!res.ok) {
        setErrorMessage(data.error || "Failed to load flagged follow-ups");
        return;
      }

      setItems(data.items || []);
      if (typeof data.unresolvedCount === "number") {
        broadcastSidebarCount(data.unresolvedCount);
      }
    } catch (err: any) {
      setErrorMessage(err?.message || "Failed to load follow-ups");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadFollowUps();
  }, [clientName, returnPeriod]);

  // 4 Live KPI metrics derived from real NeonDB items
  const kpis: KpiSummary = useMemo(() => {
    const pendingCount = items.filter(
      (i) => i.followUpStatus === "PENDING"
    ).length;
    const noticeSentCount = items.filter(
      (i) => i.followUpStatus === "NOTICE_SENT"
    ).length;
    const paymentHeldCount = items.filter(
      (i) => i.followUpStatus === "PAYMENT_HELD"
    ).length;
    const resolvedCount = items.filter(
      (i) => i.followUpStatus === "RESOLVED"
    ).length;
    const totalItcAtRisk = items
      .filter((i) => i.followUpStatus !== "RESOLVED")
      .reduce((sum, i) => sum + Math.abs(i.taxDifference || 0), 0);

    return {
      totalCount: items.length,
      pendingCount,
      noticeSentCount,
      paymentHeldCount,
      resolvedCount,
      totalItcAtRisk,
    };
  }, [items]);

  // Build rows according to View Mode (By Invoice vs By Vendor)
  const allRows: TableRow[] = useMemo(() => {
    if (viewMode === "INVOICE") {
      return items.map((item) => ({
        kind: "INVOICE" as const,
        key: item.id,
        item,
      }));
    }

    const groupMap = new Map<string, VendorGroupRow>();
    for (const item of items) {
      const gstinKey = item.gstin.trim().toUpperCase();
      const existing = groupMap.get(gstinKey);
      if (!existing) {
        groupMap.set(gstinKey, {
          kind: "VENDOR",
          key: gstinKey,
          supplierName: item.supplierName,
          gstin: item.gstin,
          items: [item],
          totalItcAtRisk: Math.abs(item.taxDifference || 0),
          followUpStatus: item.followUpStatus,
          resolutionNote: item.resolutionNote,
          lastContactedAt: item.lastContactedAt,
          vendorEmail: item.vendorEmail,
          vendorPhone: item.vendorPhone,
        });
      } else {
        existing.items.push(item);
        existing.totalItcAtRisk += Math.abs(item.taxDifference || 0);
        existing.followUpStatus = deriveGroupStatus(existing.items);
        if (!existing.vendorEmail && item.vendorEmail) {
          existing.vendorEmail = item.vendorEmail;
        }
        if (!existing.vendorPhone && item.vendorPhone) {
          existing.vendorPhone = item.vendorPhone;
        }
        if (
          item.lastContactedAt &&
          (!existing.lastContactedAt ||
            item.lastContactedAt > existing.lastContactedAt)
        ) {
          existing.lastContactedAt = item.lastContactedAt;
        }
      }
    }

    return Array.from(groupMap.values()).sort(
      (a, b) => b.totalItcAtRisk - a.totalItcAtRisk
    );
  }, [items, viewMode]);

  const statusCounts = useMemo(() => {
    const getStatus = (r: TableRow) =>
      r.kind === "INVOICE" ? r.item.followUpStatus : r.followUpStatus;
    return {
      ALL: allRows.length,
      PENDING: allRows.filter((r) => getStatus(r) === "PENDING").length,
      NOTICE_SENT: allRows.filter((r) => getStatus(r) === "NOTICE_SENT").length,
      PAYMENT_HELD: allRows.filter((r) => getStatus(r) === "PAYMENT_HELD")
        .length,
      RESOLVED: allRows.filter((r) => getStatus(r) === "RESOLVED").length,
    };
  }, [allRows]);

  const filteredRows = useMemo(() => {
    if (statusFilter === "ALL") return allRows;
    return allRows.filter((r) => {
      const s = r.kind === "INVOICE" ? r.item.followUpStatus : r.followUpStatus;
      return s === statusFilter;
    });
  }, [allRows, statusFilter]);

  async function handleStatusUpdate(
    itemIds: string[],
    newStatus: FollowUpStatus,
    resolutionNote?: string
  ) {
    const prevItems = items;
    const idSet = new Set(itemIds);

    // Optimistic update
    setItems((curr) =>
      curr.map((it) =>
        idSet.has(it.id)
          ? {
              ...it,
              followUpStatus: newStatus,
              resolutionNote:
                newStatus === "RESOLVED"
                  ? resolutionNote || "Resolved"
                  : null,
              lastContactedAt:
                newStatus === "NOTICE_SENT"
                  ? new Date().toISOString()
                  : it.lastContactedAt,
            }
          : it
      )
    );

    try {
      const res = await fetch("/api/follow-ups", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemIds,
          followUpStatus: newStatus,
          resolutionNote: newStatus === "RESOLVED" ? resolutionNote : null,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setItems(prevItems);
        showToast(data.error || "Failed to update follow-up status", "error");
        return;
      }

      broadcastSidebarCount(data.unresolvedCount);
      showToast(
        newStatus === "RESOLVED"
          ? `Marked resolved (${resolutionNote})`
          : `Status updated to ${STATUS_META[newStatus].label}`
      );
    } catch {
      setItems(prevItems);
      showToast("Failed to update follow-up status", "error");
    }
  }

  async function handleUnflag(itemIds: string[]) {
    const prevItems = items;
    const idSet = new Set(itemIds);

    // Optimistic removal from queue
    setItems((curr) => curr.filter((it) => !idSet.has(it.id)));

    try {
      const res = await fetch("/api/reconciliation/flag", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemIds, flagged: false }),
      });
      const data = await res.json();

      if (!res.ok) {
        setItems(prevItems);
        showToast(data.error || "Failed to unflag item", "error");
        return;
      }

      broadcastSidebarCount(data.unresolvedCount);
      showToast("Removed from Follow-ups");
    } catch {
      setItems(prevItems);
      showToast("Failed to unflag item", "error");
    }
  }

  function handleExportHoldList() {
    const sourceItems =
      statusFilter === "ALL"
        ? items
        : items.filter((i) => i.followUpStatus === statusFilter);

    if (sourceItems.length === 0) return;

    const headers = [
      "Supplier Name",
      "GSTIN",
      "Invoice No.",
      "Client",
      "Return Period",
      "Match Status",
      "Books Value (INR)",
      "GSTR-2B Value (INR)",
      "ITC at Risk (INR)",
      "Follow-up Status",
      "Resolution Note",
      "Vendor Email",
      "Vendor Phone",
      "Last Contacted",
    ];

    const escapeCsv = (val: string | number | null | undefined) => {
      const s = val === null || val === undefined ? "" : String(val);
      return `"${s.replace(/"/g, '""')}"`;
    };

    const rows = sourceItems.map((item) => [
      escapeCsv(item.supplierName),
      escapeCsv(item.gstin),
      escapeCsv(item.invoiceNumber || ""),
      escapeCsv(item.clientName),
      escapeCsv(item.returnPeriod),
      escapeCsv(item.matchStatus),
      item.invoiceValue ?? "",
      item.gstr2bValue ?? "",
      item.taxDifference,
      escapeCsv(STATUS_META[item.followUpStatus]?.label || item.followUpStatus),
      escapeCsv(item.resolutionNote || ""),
      escapeCsv(item.vendorEmail || ""),
      escapeCsv(item.vendorPhone || ""),
      escapeCsv(item.lastContactedAt ? formatShortDate(item.lastContactedAt) : ""),
    ]);

    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute(
      "download",
      `LedgerLens_Hold_List_${returnPeriod.replace(/\s+/g, "_")}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function openDrawerForRow(row: TableRow) {
    if (row.kind === "INVOICE") {
      const it = row.item;
      setDrawerTarget({
        supplierName: it.supplierName,
        gstin: it.gstin,
        items: [it],
        totalItcAtRisk: Math.abs(it.taxDifference || 0),
        vendorEmail: it.vendorEmail,
        vendorPhone: it.vendorPhone,
      });
    } else {
      setDrawerTarget({
        supplierName: row.supplierName,
        gstin: row.gstin,
        items: row.items,
        totalItcAtRisk: row.totalItcAtRisk,
        vendorEmail: row.vendorEmail,
        vendorPhone: row.vendorPhone,
      });
    }
  }

  const filterTabs: Array<{ key: StatusFilter; label: string; count: number }> =
    [
      { key: "ALL", label: "All", count: statusCounts.ALL },
      { key: "PENDING", label: "Pending", count: statusCounts.PENDING },
      {
        key: "NOTICE_SENT",
        label: "Notice Sent",
        count: statusCounts.NOTICE_SENT,
      },
      {
        key: "PAYMENT_HELD",
        label: "Payment Held",
        count: statusCounts.PAYMENT_HELD,
      },
      { key: "RESOLVED", label: "Resolved", count: statusCounts.RESOLVED },
    ];

  return (
    <div className="flex-1 flex flex-col bg-slate-50 min-h-screen overflow-y-auto font-sans antialiased">
      {/* Header */}
      <header className="px-8 pt-7 pb-5 border-b border-slate-200/70 bg-white">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Vendor Follow-ups
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Manage flagged discrepancies, send automated supplier notices, and
            resolve pending ITC at risk.
          </p>

          <div className="flex items-center gap-3 mt-4 flex-wrap">
            <ClientSelector
              selectedClient={clientName}
              clients={clients}
              onSelectClient={setClientName}
              variant="subpage"
            />
            <ReturnPeriodSelector
              selectedPeriod={returnPeriod}
              periods={periods}
              onSelectPeriod={setReturnPeriod}
              loading={periodsLoading}
              error={periodsError}
              onRetry={refreshPeriods}
              variant="subpage"
              allowCustomPeriod
              showAllOption
            />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="p-8 max-w-7xl w-full mx-auto space-y-5">
        {errorMessage && (
          <div className="flex items-center justify-between p-4 bg-rose-50/80 border border-rose-200 rounded-xl text-rose-800 text-xs">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              className="text-rose-600 hover:text-rose-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* 4 Live KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
            <p className="text-xs font-medium text-slate-500">
              Pending Action:
            </p>
            <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
              {kpis.pendingCount}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
            <p className="text-xs font-medium text-slate-500">Notices Sent:</p>
            <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
              {kpis.noticeSentCount}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
            <p className="text-xs font-medium text-slate-500">Payment Held:</p>
            <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
              {kpis.paymentHeldCount}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
            <p className="text-xs font-medium text-slate-500">
              Total ITC at Risk:
            </p>
            <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
              {formatINR(kpis.totalItcAtRisk)}
            </p>
          </div>
        </div>

        {/* View Mode Toggle: By Invoice | By Vendor */}
        <div className="flex items-center justify-between">
          <div className="inline-flex items-center p-1 bg-white border border-slate-200 rounded-xl shadow-2xs">
            <button
              type="button"
              onClick={() => setViewMode("INVOICE")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                viewMode === "INVOICE"
                  ? "bg-slate-900 text-white shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              By Invoice
            </button>
            <button
              type="button"
              onClick={() => setViewMode("VENDOR")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                viewMode === "VENDOR"
                  ? "bg-slate-900 text-white shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              By Vendor
            </button>
          </div>
        </div>

        {/* Table Card */}
        <div className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-visible">
          {/* Filter Bar */}
          <div className="px-5 py-3.5 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              {filterTabs.map((tab) => {
                const active = statusFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setStatusFilter(tab.key)}
                    className={`px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer tabular-nums ${
                      active
                        ? "bg-slate-100 text-slate-900 font-semibold border border-slate-200/80"
                        : "text-slate-600 hover:text-slate-900 hover:bg-slate-50 font-medium"
                    }`}
                  >
                    {tab.label} ({tab.count})
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleExportHoldList}
              disabled={items.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 shadow-2xs transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>Export Hold List</span>
            </button>
          </div>

          {/* Data Table or Empty State */}
          {loading ? (
            <div className="py-16 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-slate-600" />
              <span>Loading flagged discrepancies...</span>
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 px-6 text-center max-w-md mx-auto space-y-3">
              <div className="w-10 h-10 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center mx-auto">
                <GitCompare className="w-5 h-5 text-slate-400" />
              </div>
              <h3 className="text-sm font-semibold text-slate-900">
                No discrepancies flagged yet
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Flag mismatched or missing invoices from Reconciliation to draft
                AI supplier notices, place payment holds, and track ITC recovery.
              </p>
              <div className="pt-1">
                <Link
                  href="/dashboard/reconciliation"
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg shadow-2xs transition-colors"
                >
                  <span>Go to Reconciliation</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="py-14 px-6 text-center space-y-2">
              <p className="text-xs font-medium text-slate-600">
                No follow-ups in &ldquo;
                {filterTabs.find((t) => t.key === statusFilter)?.label}
                &rdquo;.
              </p>
              <button
                type="button"
                onClick={() => setStatusFilter("ALL")}
                className="text-xs font-semibold text-slate-900 underline underline-offset-2 cursor-pointer"
              >
                Show all flagged items
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/70 border-b border-slate-200/80 text-slate-500 uppercase tracking-wider text-[11px] font-semibold">
                  <tr>
                    <th className="py-3.5 px-5">Supplier & GSTIN</th>
                    <th className="py-3.5 px-4">Invoice No.</th>
                    <th className="py-3.5 px-4 text-right">ITC at Risk (₹)</th>
                    <th className="py-3.5 px-4">Follow-up Status</th>
                    <th className="py-3.5 px-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRows.map((row) => {
                    const rowStatus =
                      row.kind === "INVOICE"
                        ? row.item.followUpStatus
                        : row.followUpStatus;
                    const rowIds =
                      row.kind === "INVOICE"
                        ? [row.item.id]
                        : row.items.map((i) => i.id);
                    const supplierName =
                      row.kind === "INVOICE"
                        ? row.item.supplierName
                        : row.supplierName;
                    const gstin =
                      row.kind === "INVOICE" ? row.item.gstin : row.gstin;
                    const itcAtRisk =
                      row.kind === "INVOICE"
                        ? Math.abs(row.item.taxDifference || 0)
                        : row.totalItcAtRisk;
                    const resolutionNote =
                      row.kind === "INVOICE"
                        ? row.item.resolutionNote
                        : row.items.every((i) => i.followUpStatus === "RESOLVED")
                        ? row.items[0]?.resolutionNote
                        : null;
                    const lastContactedAt =
                      row.kind === "INVOICE"
                        ? row.item.lastContactedAt
                        : row.lastContactedAt;

                    return (
                      <tr
                        key={row.key}
                        className="hover:bg-slate-50/60 transition-colors"
                      >
                        {/* SUPPLIER & GSTIN */}
                        <td className="py-3.5 px-5 min-w-[220px]">
                          <p className="font-semibold text-slate-900 leading-tight">
                            {supplierName}
                          </p>
                          <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                            {gstin}
                          </p>
                          {rowStatus === "RESOLVED" && resolutionNote && (
                            <p className="text-[10px] font-medium text-emerald-700 mt-1">
                              ✓ {resolutionNote}
                            </p>
                          )}
                          {lastContactedAt && rowStatus !== "RESOLVED" && (
                            <p className="text-[10px] text-slate-400 mt-0.5">
                              Last contacted {formatShortDate(lastContactedAt)}
                            </p>
                          )}
                        </td>

                        {/* INVOICE NO. */}
                        <td className="py-3.5 px-4 font-mono text-slate-700">
                          {row.kind === "INVOICE" ? (
                            <div>
                              <span className="font-medium text-slate-800">
                                {row.item.invoiceNumber || "—"}
                              </span>
                              <p className="text-[10px] font-sans text-slate-400 mt-0.5">
                                {row.item.returnPeriod} •{" "}
                                {row.item.matchStatus.replace(/_/g, " ")}
                              </p>
                            </div>
                          ) : (
                            <div>
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 text-[11px] font-sans font-semibold">
                                {row.items.length}{" "}
                                {row.items.length === 1 ? "invoice" : "invoices"}
                              </span>
                              <p className="text-[10px] text-slate-400 mt-1 truncate max-w-[200px]">
                                {row.items
                                  .map((i) => i.invoiceNumber || "N/A")
                                  .join(", ")}
                              </p>
                            </div>
                          )}
                        </td>

                        {/* ITC AT RISK (₹) */}
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                          {formatINR(itcAtRisk)}
                        </td>

                        {/* FOLLOW-UP STATUS */}
                        <td className="py-3.5 px-4">
                          <StatusDropdown
                            rowKey={row.key}
                            currentStatus={rowStatus}
                            isOpen={openDropdownKey === row.key}
                            onToggleOpen={(k) =>
                              setOpenDropdownKey((prev) =>
                                prev === k ? null : k
                              )
                            }
                            onClose={() => setOpenDropdownKey(null)}
                            onSelectStatus={(nextStatus) =>
                              handleStatusUpdate(rowIds, nextStatus)
                            }
                            onConfirmResolve={(reason) =>
                              handleStatusUpdate(rowIds, "RESOLVED", reason)
                            }
                          />
                        </td>

                        {/* ACTION */}
                        <td className="py-3.5 px-5 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openDrawerForRow(row)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-[11px] font-semibold shadow-2xs transition-colors cursor-pointer"
                            >
                              <span>Draft Notice</span>
                              <Sparkles className="w-3 h-3 text-slate-500" />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleUnflag(rowIds)}
                              title="Unflag and remove from Follow-ups"
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 text-slate-700 text-[11px] font-medium shadow-2xs transition-colors cursor-pointer"
                            >
                              <Flag className="w-3 h-3 fill-slate-700" />
                              <span>Flagged</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {/* AI Notice Slide-Over Drawer */}
      <NoticeDrawer
        target={drawerTarget}
        onClose={() => setDrawerTarget(null)}
        onNoticeSent={({
          itemIds,
          gstin,
          vendorEmail,
          vendorPhone,
          unresolvedCount,
          message,
        }) => {
          const idSet = new Set(itemIds);
          const normalizedGstin = gstin.trim().toUpperCase();
          setItems((curr) =>
            curr.map((it) => {
              const matchesItem = idSet.has(it.id);
              const matchesVendor =
                it.gstin.trim().toUpperCase() === normalizedGstin;
              return {
                ...it,
                ...(matchesItem
                  ? {
                      followUpStatus: "NOTICE_SENT",
                      resolutionNote: null,
                      lastContactedAt: new Date().toISOString(),
                    }
                  : {}),
                ...(matchesVendor && vendorEmail
                  ? { vendorEmail }
                  : {}),
                ...(matchesVendor && vendorPhone
                  ? { vendorPhone }
                  : {}),
              };
            })
          );
          broadcastSidebarCount(unresolvedCount);
          setDrawerTarget(null);
          showToast(message);
        }}
        onCopySuccess={(message) => {
          showToast(message);
        }}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 text-xs font-medium px-4 py-2.5 rounded-xl shadow-lg border ${
            toast.type === "error"
              ? "bg-rose-900 text-white border-rose-800"
              : "bg-slate-900 text-white border-slate-800"
          }`}
        >
          {toast.type === "error" ? (
            <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
