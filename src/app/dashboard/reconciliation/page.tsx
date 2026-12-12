"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  GitCompare,
  UploadCloud,
  FileText,
  FileSpreadsheet,
  FileCode,
  CheckSquare,
  Square,
  ArrowRight,
  Download,
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  RefreshCw,
  Bookmark,
  BookmarkCheck,
  Zap,
  Tag,
} from "lucide-react";
import ReturnPeriodSelector from "@/components/ReturnPeriodSelector";
import ClientSelector from "@/components/ClientSelector";
import { useReturnPeriod } from "@/lib/use-return-period";
import CategoryModal from "@/components/categories/CategoryModal";
import ManageCategoriesModal from "@/components/categories/ManageCategoriesModal";
import { InvoiceCategoryDTO } from "@/types/categories";

interface InvoiceRecord {
  id: string;
  fileName: string;
  fileType?: string;
  fileSize?: string;
  fileHash?: string;
  status: string;
  metadata?: string;
  clientName?: string;
  returnPeriod?: string;
  createdAt: string;
}

interface Gstr2bRecord {
  id: string;
  fileName: string;
  status: string;
  rowCount: number;
  totalCgst: number;
  totalSgst: number;
  totalIgst: number;
  summaryNote?: string;
  clientName?: string;
  returnPeriod?: string;
  createdAt: string;
}

interface ReconciliationItem {
  id: string;
  supplierName: string;
  gstin: string;
  invoiceNumber?: string | null;
  invoiceValue?: number | null;
  gstr2bValue?: number | null;
  taxDifference: number;
  matchStatus: string;
  flaggedForFollowUp: boolean;
  confirmedCategoryId?: string | null;
  confirmedCategoryName?: string | null;
  invoiceUploadId?: string | null;
}

interface ReconciliationRun {
  id: string;
  clientName: string;
  returnPeriod: string;
  gstr2bImportId: string;
  invoiceUploadIds: string[];
  matchedCount: number;
  mismatchCount: number;
  missingCount: number;
  booksOnlyCount: number;
  matchedValue: number;
  mismatchValue: number;
  missingValue: number;
  booksOnlyValue: number;
  createdAt: string;
  items: ReconciliationItem[];
}

export default function ReconciliationPage() {
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [autoReconciling, setAutoReconciling] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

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

  // NeonDB records
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [gstr2bList, setGstr2bList] = useState<Gstr2bRecord[]>([]);
  const [currentRun, setCurrentRun] = useState<ReconciliationRun | null>(null);

  // Selection states
  const [selectedInvoiceIds, setSelectedInvoiceIds] = useState<string[]>([]);
  const [selectedGstr2bId, setSelectedGstr2bId] = useState<string | null>(null);

  // Filter tab: "ALL" | "MATCHED" | "MISMATCH" | "MISSING"
  const [filterTab, setFilterTab] = useState<"ALL" | "MATCHED" | "MISMATCH" | "MISSING">("ALL");

  // Category filter & management
  const [categories, setCategories] = useState<InvoiceCategoryDTO[]>([]);
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>("ALL");
  const [manageModalOpen, setManageModalOpen] = useState(false);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<InvoiceCategoryDTO | null>(null);

  // Fetch data from NeonDB via /api/reconciliation
  async function loadData() {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (returnPeriod) params.set("returnPeriod", returnPeriod);
      if (clientName) params.set("clientName", clientName);
      const res = await fetch(`/api/reconciliation?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        const err = await res.json();
        setErrorMessage(err.error || "Failed to load reconciliation data");
        return;
      }
      const data = await res.json();
      const currentInvoices = data.invoiceUploads || [];
      const currentGstr2b = data.gstr2bImports || [];
      setInvoices(currentInvoices);
      setGstr2bList(currentGstr2b);

      const validInvoiceIds = new Set<string>(
        currentInvoices
          .filter((i: InvoiceRecord) => i.status !== "FAILED")
          .map((i: InvoiceRecord) => i.id)
      );
      const validGstr2bIds = new Set<string>(
        currentGstr2b
          .filter((g: Gstr2bRecord) => g.status !== "FAILED")
          .map((g: Gstr2bRecord) => g.id)
      );

      if (data.latestRun) {
        setCurrentRun(data.latestRun);
        // Only keep IDs that actually exist in current active invoices
        const validRunInvoiceIds = (data.latestRun.invoiceUploadIds || []).filter(
          (id: string) => validInvoiceIds.has(id)
        );

        if (validRunInvoiceIds.length > 0) {
          setSelectedInvoiceIds(validRunInvoiceIds);
        } else {
          setSelectedInvoiceIds(Array.from(validInvoiceIds));
        }

        if (data.latestRun.gstr2bImportId && validGstr2bIds.has(data.latestRun.gstr2bImportId)) {
          setSelectedGstr2bId(data.latestRun.gstr2bImportId);
        } else {
          const firstValid = currentGstr2b.find((g: Gstr2bRecord) => g.status !== "FAILED");
          setSelectedGstr2bId(firstValid ? firstValid.id : null);
        }
      } else {
        setCurrentRun(null);
        // If no prior run but files exist, default select all parsed invoices and latest gstr-2b
        setSelectedInvoiceIds(Array.from(validInvoiceIds));
        const firstValid = currentGstr2b.find((g: Gstr2bRecord) => g.status !== "FAILED");
        setSelectedGstr2bId(firstValid ? firstValid.id : null);
      }
    } catch (err: any) {
      console.error("Error loading reconciliation:", err);
      setErrorMessage(err?.message || "Failed to load reconciliation data");
    } finally {
      setLoading(false);
    }
  }

  async function loadCategories() {
    try {
      const params = new URLSearchParams({
        clientName,
        returnPeriod,
        includeArchived: "true",
      });
      const res = await fetch(`/api/categories?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setCategories(data.categories || []);
      }
    } catch (err) {
      console.warn("Failed to load categories:", err);
    }
  }

  useEffect(() => {
    loadData();
    loadCategories();
  }, [returnPeriod, clientName]);

  // Format currency with Indian locale
  function formatINR(val?: number | null) {
    if (val === undefined || val === null) return "—";
    return "₹" + Math.round(val).toLocaleString("en-IN");
  }

  // Toggle invoice checkbox
  function toggleInvoiceSelection(id: string) {
    setSelectedInvoiceIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  // Toggle Select All invoices
  const eligibleInvoices = useMemo(
    () => invoices.filter((i) => i.status !== "FAILED"),
    [invoices]
  );

  const activeSelectedInvoiceIds = useMemo(() => {
    const eligibleSet = new Set(eligibleInvoices.map((i) => i.id));
    return selectedInvoiceIds.filter((id) => eligibleSet.has(id));
  }, [selectedInvoiceIds, eligibleInvoices]);

  const isAllInvoicesSelected =
    eligibleInvoices.length > 0 &&
    eligibleInvoices.every((i) => activeSelectedInvoiceIds.includes(i.id));

  function toggleSelectAllInvoices() {
    if (isAllInvoicesSelected) {
      setSelectedInvoiceIds([]);
    } else {
      setSelectedInvoiceIds(eligibleInvoices.map((i) => i.id));
    }
  }

  // Reset selection
  function handleResetSelection() {
    setSelectedInvoiceIds([]);
    setSelectedGstr2bId(null);
  }

  // Run Reconciliation
  async function handleRunReconciliation() {
    if (activeSelectedInvoiceIds.length === 0) {
      setErrorMessage("Please select at least one purchase invoice to reconcile.");
      return;
    }
    if (!selectedGstr2bId) {
      setErrorMessage("Please select a GSTR-2B portal file to reconcile against.");
      return;
    }

    setRunning(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const res = await fetch("/api/reconciliation/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceIds: activeSelectedInvoiceIds,
          gstr2bId: selectedGstr2bId,
          clientName,
          returnPeriod,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        setErrorMessage(err.error || "Reconciliation matching failed");
        return;
      }

      const data = await res.json();
      setCurrentRun(data.run);
      setSuccessMessage(
        `Reconciliation complete: ${data.run.matchedCount} matched, ${data.run.mismatchCount} mismatches, ${data.run.missingCount + (data.run.booksOnlyCount || 0)} missing.`
      );
    } catch (err: any) {
      console.error("Reconciliation error:", err);
      setErrorMessage(err?.message || "Reconciliation failed");
    } finally {
      setRunning(false);
    }
  }

  // Auto-Reconcile handler
  async function handleAutoReconcile() {
    const validInvoices = invoices.filter((i) => i.status !== "FAILED");
    const validGstr2b = gstr2bList.filter((g) => g.status !== "FAILED");

    if (validInvoices.length === 0) {
      setErrorMessage("No valid purchase invoices found. Upload invoices first.");
      return;
    }
    if (validGstr2b.length === 0) {
      setErrorMessage("No valid GSTR-2B portal imports found. Upload GSTR-2B first.");
      return;
    }

    const invIds = validInvoices.map((i) => i.id);
    const gstrId = validGstr2b[0].id;

    setSelectedInvoiceIds(invIds);
    setSelectedGstr2bId(gstrId);
    setAutoReconciling(true);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/reconciliation/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceIds: invIds,
          gstr2bId: gstrId,
          clientName,
          returnPeriod,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        setErrorMessage(err.error || "Auto-reconcile failed");
        return;
      }

      const data = await res.json();
      setCurrentRun(data.run);
      setSuccessMessage(
        `Auto-reconciliation finished! Evaluated ${data.run.items?.length || 0} line items.`
      );
    } catch (err: any) {
      console.error("Auto-reconcile error:", err);
      setErrorMessage(err?.message || "Auto-reconcile failed");
    } finally {
      setAutoReconciling(false);
    }
  }

  function showToast(msg: string) {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3000);
  }

  // Toggle follow up flag on an item
  async function toggleFollowUp(itemId: string, currentFlag: boolean) {
    const nextFlag = !currentFlag;
    try {
      // Optimistic update
      if (currentRun) {
        setCurrentRun({
          ...currentRun,
          items: currentRun.items.map((item) =>
            item.id === itemId
              ? { ...item, flaggedForFollowUp: nextFlag }
              : item
          ),
        });
      }

      const res = await fetch("/api/reconciliation/flag", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId, flagged: nextFlag }),
      });

      if (!res.ok) {
        // Revert on failure
        loadData();
        setErrorMessage("Failed to update follow-up flag");
        return;
      }

      const data = await res.json();
      showToast(nextFlag ? "Added to Follow-ups" : "Removed from Follow-ups");
      window.dispatchEvent(
        new CustomEvent("follow-ups-updated", {
          detail: { count: data.unresolvedCount },
        })
      );
    } catch (err) {
      console.error("Error toggling follow up:", err);
      loadData();
      setErrorMessage("Failed to update follow-up flag");
    }
  }

  // Category-filtered items (authoritative human-confirmed categories only)
  const items = currentRun?.items || [];
  const categoryFilteredItems = useMemo(() => {
    if (selectedCategoryFilter === "ALL") return items;
    if (selectedCategoryFilter === "UNCLASSIFIED") {
      return items.filter((i) => !i.confirmedCategoryId);
    }
    return items.filter((i) => i.confirmedCategoryId === selectedCategoryFilter);
  }, [items, selectedCategoryFilter]);

  // Category-wise reconciliation summary (uses actual reconciliation records)
  const categorySummary = useMemo(() => {
    const matched = categoryFilteredItems.filter((i) => i.matchStatus === "MATCHED").length;
    const mismatch = categoryFilteredItems.filter((i) => i.matchStatus === "VALUE_MISMATCH").length;
    const missing = categoryFilteredItems.filter(
      (i) => i.matchStatus === "MISSING_IN_2B" || i.matchStatus === "IN_BOOKS_ONLY"
    ).length;
    const purchaseValue = categoryFilteredItems.reduce(
      (s, i) => s + (i.invoiceValue || 0),
      0
    );
    const gstr2bValue = categoryFilteredItems.reduce(
      (s, i) => s + (i.gstr2bValue || 0),
      0
    );
    const taxDiff = categoryFilteredItems.reduce(
      (s, i) => s + (i.taxDifference || 0),
      0
    );
    return {
      total: categoryFilteredItems.length,
      matched,
      mismatch,
      missing,
      purchaseValue,
      gstr2bValue,
      taxDiff,
    };
  }, [categoryFilteredItems]);

  // Combined Category + Status filtered items
  const filteredItems = useMemo(() => {
    if (filterTab === "MATCHED") {
      return categoryFilteredItems.filter((i) => i.matchStatus === "MATCHED");
    }
    if (filterTab === "MISMATCH") {
      return categoryFilteredItems.filter((i) => i.matchStatus === "VALUE_MISMATCH");
    }
    if (filterTab === "MISSING") {
      return categoryFilteredItems.filter(
        (i) => i.matchStatus === "MISSING_IN_2B" || i.matchStatus === "IN_BOOKS_ONLY"
      );
    }
    return categoryFilteredItems;
  }, [categoryFilteredItems, filterTab]);

  // Export CSV
  function handleExportCsv() {
    if (!currentRun || items.length === 0) return;

    const headers = [
      "Supplier Name",
      "GSTIN",
      "Invoice Number",
      "Invoice Value (INR)",
      "GSTR-2B Value (INR)",
      "Tax Difference (INR)",
      "Match Status",
      "Flagged For Follow-up",
    ];

    const rows = filteredItems.map((item) => [
      `"${item.supplierName.replace(/"/g, '""')}"`,
      `"${item.gstin}"`,
      `"${item.invoiceNumber || ""}"`,
      item.invoiceValue ?? "",
      item.gstr2bValue ?? "",
      item.taxDifference,
      item.matchStatus,
      item.flaggedForFollowUp ? "YES" : "NO",
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `LedgerLens_Reconciliation_${returnPeriod.replace(/\s+/g, "_")}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  // Format creation date
  function formatDate(dStr?: string) {
    if (!dStr) return "14 Oct 2026";
    try {
      const d = new Date(dStr);
      return d.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    } catch {
      return "Oct 2026";
    }
  }

  return (
    <div className="flex-1 flex flex-col bg-slate-50 min-h-screen overflow-y-auto font-sans antialiased">
      {/* Top Header */}
      <header className="px-8 pt-8 pb-6 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200/60 bg-white">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Invoice-to-GSTR-2B Reconciliation
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {returnPeriod} Batch #104 • Execute matching and resolve discrepancies manually
          </p>
          <div className="flex items-center gap-3 mt-4">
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
            />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleAutoReconcile}
            disabled={autoReconciling || running || invoices.length === 0 || gstr2bList.length === 0}
            className="inline-flex items-center gap-2 border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-medium px-4 py-2 rounded-lg transition-colors shadow-2xs disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {autoReconciling ? (
              <Loader2 className="w-4 h-4 animate-spin text-slate-700" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5 text-slate-600" />
            )}
            <span>Auto-Reconcile</span>
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="p-8 max-w-7xl w-full mx-auto space-y-6">
        {/* Messages */}
        {errorMessage && (
          <div className="flex items-center justify-between p-4 bg-rose-50/80 border border-rose-200 rounded-xl text-rose-800 text-xs">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <button
              onClick={() => setErrorMessage(null)}
              className="text-rose-600 hover:text-rose-800 cursor-pointer"
            >
              ×
            </button>
          </div>
        )}

        {successMessage && (
          <div className="flex items-center justify-between p-4 bg-emerald-50/80 border border-emerald-200 rounded-xl text-emerald-800 text-xs">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              <span>{successMessage}</span>
            </div>
            <button
              onClick={() => setSuccessMessage(null)}
              className="text-emerald-600 hover:text-emerald-800 cursor-pointer"
            >
              ×
            </button>
          </div>
        )}

        {/* 1. Split Selection Cards (grid-cols-1 lg:grid-cols-2) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Left Card: Purchase Invoices */}
          <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs overflow-hidden flex flex-col">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div className="flex items-center gap-2">
                <CheckSquare className="w-4 h-4 text-slate-900" />
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-900">
                  Purchase Invoices
                </span>
                <span className="text-[11px] text-slate-400 font-mono">
                  ({activeSelectedInvoiceIds.length}/{eligibleInvoices.length})
                </span>
              </div>
              <button
                type="button"
                onClick={toggleSelectAllInvoices}
                className="inline-flex items-center gap-1.5 text-xs text-slate-600 hover:text-slate-900 font-medium cursor-pointer"
              >
                {isAllInvoicesSelected ? (
                  <CheckSquare className="w-3.5 h-3.5 text-slate-900" />
                ) : (
                  <Square className="w-3.5 h-3.5 text-slate-400" />
                )}
                <span>Select All</span>
              </button>
            </div>

            <div className="p-3 divide-y divide-slate-100 flex-1 max-h-72 overflow-y-auto">
              {invoices.length === 0 ? (
                <div className="py-10 text-center px-4">
                  <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2 stroke-[1.5]" />
                  <p className="text-xs font-medium text-slate-700">No purchase invoices found</p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Upload purchase invoices to begin reconciliation
                  </p>
                  <Link
                    href="/dashboard/intake"
                    className="mt-3 inline-block text-xs font-medium text-slate-900 underline hover:text-slate-700"
                  >
                    Go to Invoice Intake →
                  </Link>
                </div>
              ) : (
                invoices.map((inv) => {
                  const isSelected = selectedInvoiceIds.includes(inv.id);
                  const isFailed = inv.status === "FAILED";

                  return (
                    <div
                      key={inv.id}
                      onClick={() => !isFailed && toggleInvoiceSelection(inv.id)}
                      className={`py-2.5 px-3 rounded-lg flex items-center justify-between gap-3 text-xs transition-colors ${
                        isFailed
                          ? "opacity-50 cursor-not-allowed bg-slate-50/50"
                          : isSelected
                          ? "bg-slate-50 hover:bg-slate-100/70 cursor-pointer"
                          : "hover:bg-slate-50/70 cursor-pointer"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4 text-slate-900 flex-shrink-0" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-300 flex-shrink-0" />
                        )}
                        <span className="font-medium text-slate-900 truncate">
                          {inv.fileName}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 flex-shrink-0">
                        <span className="text-[11px] text-slate-400 font-mono">
                          {formatDate(inv.createdAt)}
                        </span>
                        {inv.status === "PARSED" && (
                          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border border-slate-200 bg-white text-slate-700 text-[10px] font-medium shadow-2xs">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            <span>Parsed & Validated</span>
                          </div>
                        )}
                        {inv.status === "LOW_CONFIDENCE" && (
                          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border border-slate-200 bg-white text-slate-700 text-[10px] font-medium shadow-2xs">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                            <span>Parsed & Validated</span>
                          </div>
                        )}
                        {inv.status === "FAILED" && (
                          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border border-slate-200 bg-white text-slate-700 text-[10px] font-medium shadow-2xs">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                            <span>Validation failed</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Card: GSTR-2B Portal Files */}
          <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs overflow-hidden flex flex-col">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div className="flex items-center gap-2">
                <FileCode className="w-4 h-4 text-slate-900" />
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-900">
                  GSTR-2B Portal Files
                </span>
                <span className="text-[11px] text-slate-400 font-mono">
                  ({gstr2bList.length} files)
                </span>
              </div>
              <span className="text-[11px] text-slate-400 font-mono">
                Single selection
              </span>
            </div>

            <div className="p-3 divide-y divide-slate-100 flex-1 max-h-72 overflow-y-auto">
              {gstr2bList.length === 0 ? (
                <div className="py-10 text-center px-4">
                  <UploadCloud className="w-8 h-8 text-slate-300 mx-auto mb-2 stroke-[1.5]" />
                  <p className="text-xs font-medium text-slate-700">No GSTR-2B portal files</p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Import GSTR-2B JSON or PDF to reconcile with purchase records
                  </p>
                  <Link
                    href="/dashboard/gstr-2b"
                    className="mt-3 inline-block text-xs font-medium text-slate-900 underline hover:text-slate-700"
                  >
                    Go to GSTR-2B Upload →
                  </Link>
                </div>
              ) : (
                gstr2bList.map((gstr) => {
                  const isSelected = selectedGstr2bId === gstr.id;
                  const isFailed = gstr.status === "FAILED";

                  return (
                    <div
                      key={gstr.id}
                      onClick={() => !isFailed && setSelectedGstr2bId(gstr.id)}
                      className={`py-3 px-3 rounded-lg flex items-center justify-between gap-3 text-xs transition-colors ${
                        isFailed
                          ? "opacity-50 cursor-not-allowed bg-slate-50/50"
                          : isSelected
                          ? "bg-slate-50 hover:bg-slate-100/70 cursor-pointer"
                          : "hover:bg-slate-50/70 cursor-pointer"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {/* Radio circle button */}
                        <div
                          className={`w-4 h-4 rounded-full border flex items-center justify-center flex-shrink-0 ${
                            isSelected
                              ? "border-slate-900 bg-slate-900"
                              : "border-slate-300 bg-white"
                          }`}
                        >
                          {isSelected && (
                            <div className="w-1.5 h-1.5 rounded-full bg-white" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900 truncate">
                            {gstr.fileName}
                          </p>
                          <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                            {gstr.returnPeriod || "Oct 2026"} • {gstr.rowCount} rows
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0">
                        {gstr.status === "VALIDATED" && (
                          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border border-slate-200 bg-white text-slate-700 text-[10px] font-medium shadow-2xs">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            <span>Validated</span>
                          </div>
                        )}
                        {gstr.status === "RECONCILED" && (
                          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border border-slate-200 bg-white text-slate-700 text-[10px] font-medium shadow-2xs">
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-500" />
                            <span>Reconciliation Complete</span>
                          </div>
                        )}
                        {gstr.status === "PARTIAL" && (
                          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border border-slate-200 bg-white text-slate-700 text-[10px] font-medium shadow-2xs">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                            <span>Partial Import</span>
                          </div>
                        )}
                        {gstr.status === "FAILED" && (
                          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border border-slate-200 bg-white text-slate-700 text-[10px] font-medium shadow-2xs">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                            <span>Failed Validation</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* 2. Middle Pairing & Action Bar */}
        <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="text-xs sm:text-sm font-medium text-slate-700 flex items-center gap-2">
            <span className="text-slate-900 font-semibold font-mono">
              {activeSelectedInvoiceIds.length} {activeSelectedInvoiceIds.length === 1 ? "Invoice" : "Invoices"} selected
            </span>
            <span className="text-slate-400">↔</span>
            <span className="text-slate-900 font-semibold font-mono">
              {selectedGstr2bId ? "1 GSTR-2B file" : "0 GSTR-2B files"} selected
            </span>
          </div>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={handleResetSelection}
              disabled={activeSelectedInvoiceIds.length === 0 && !selectedGstr2bId}
              className="text-xs font-medium text-slate-500 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              Reset Selection
            </button>

            <button
              type="button"
              onClick={handleRunReconciliation}
              disabled={running || activeSelectedInvoiceIds.length === 0 || !selectedGstr2bId}
              className="bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-medium px-5 py-2.5 rounded-lg shadow-sm transition-colors inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {running ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                  <span>Matching Records...</span>
                </>
              ) : (
                <>
                  <span>Run Reconciliation</span>
                  <ArrowRight className="w-4 h-4 text-slate-300" />
                </>
              )}
            </button>
          </div>
        </div>

        {/* 3. Bottom Results Card */}
        <div className="bg-white rounded-xl border border-slate-200/90 shadow-sm overflow-hidden">
          {/* Header Controls: Filters + Summary strip + Export button */}
          <div className="p-5 border-b border-slate-200/80 flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-slate-50/30">
            {/* Filter Tabs + Category Filter */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setFilterTab("ALL")}
                className={`text-xs font-medium px-3.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  filterTab === "ALL"
                    ? "bg-white text-slate-900 border border-slate-200 shadow-2xs font-semibold"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/60"
                }`}
              >
                All ({categorySummary.total})
              </button>
              <button
                type="button"
                onClick={() => setFilterTab("MATCHED")}
                className={`text-xs font-medium px-3.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  filterTab === "MATCHED"
                    ? "bg-white text-slate-900 border border-slate-200 shadow-2xs font-semibold"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/60"
                }`}
              >
                Matched ({categorySummary.matched})
              </button>
              <button
                type="button"
                onClick={() => setFilterTab("MISMATCH")}
                className={`text-xs font-medium px-3.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  filterTab === "MISMATCH"
                    ? "bg-white text-slate-900 border border-slate-200 shadow-2xs font-semibold"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/60"
                }`}
              >
                Mismatch ({categorySummary.mismatch})
              </button>
              <button
                type="button"
                onClick={() => setFilterTab("MISSING")}
                className={`text-xs font-medium px-3.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  filterTab === "MISSING"
                    ? "bg-white text-slate-900 border border-slate-200 shadow-2xs font-semibold"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/60"
                }`}
              >
                Missing ({categorySummary.missing})
              </button>

              {/* Category Filter */}
              <div className="flex items-center gap-1.5 pl-2 ml-1 border-l border-slate-200">
                <Tag className="w-3.5 h-3.5 text-slate-400" />
                <select
                  value={selectedCategoryFilter}
                  onChange={(e) => setSelectedCategoryFilter(e.target.value)}
                  className="text-xs font-medium border border-slate-200 bg-white text-slate-800 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-slate-800 cursor-pointer"
                >
                  <option value="ALL">All Categories</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                  <option value="UNCLASSIFIED">Unclassified</option>
                </select>
                <button
                  type="button"
                  onClick={() => setManageModalOpen(true)}
                  className="text-[11px] font-medium text-slate-600 hover:text-slate-900 px-2 py-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Manage
                </button>
              </div>
            </div>

            {/* Right side: 3-column KPI summary strip + Export CSV */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              {/* 3-Column Summary Strip */}
              <div className="flex items-center gap-4 px-3 py-1.5 bg-white border border-slate-200 rounded-lg shadow-2xs divide-x divide-slate-200">
                {/* Matched */}
                <div className="pr-4">
                  <div className="text-[11px] text-slate-500 font-medium">Matched</div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-xs font-bold text-slate-900 font-mono">
                      {currentRun?.matchedCount || 0}
                    </span>
                    <span className="text-[11px] text-slate-600 font-mono tabular-nums">
                      {formatINR(currentRun?.matchedValue || 0)}
                    </span>
                  </div>
                </div>

                {/* Value Mismatch */}
                <div className="px-4">
                  <div className="text-[11px] text-slate-500 font-medium">Value Mismatch</div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-xs font-bold text-slate-900 font-mono">
                      {currentRun?.mismatchCount || 0}
                    </span>
                    <span className="text-[11px] text-slate-600 font-mono tabular-nums">
                      {formatINR(currentRun?.mismatchValue || 0)}
                    </span>
                  </div>
                </div>

                {/* Missing in 2B */}
                <div className="pl-4">
                  <div className="text-[11px] text-slate-500 font-medium">Missing in 2B</div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-xs font-bold text-slate-900 font-mono">
                      {(currentRun?.missingCount || 0) + (currentRun?.booksOnlyCount || 0)}
                    </span>
                    <span className="text-[11px] text-slate-600 font-mono tabular-nums">
                      {formatINR((currentRun?.missingValue || 0) + (currentRun?.booksOnlyValue || 0))}
                    </span>
                  </div>
                </div>
              </div>

              {/* Export CSV button */}
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={!currentRun || items.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-lg shadow-2xs transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shrink-0"
              >
                <Download className="w-3.5 h-3.5 text-slate-600" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          {/* Category-Wise Reconciliation Summary Strip (shown when a category is selected) */}
          {selectedCategoryFilter !== "ALL" && currentRun && (
            <div className="px-5 py-3 bg-slate-50/80 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-4 text-xs">
              <div className="flex items-center gap-2">
                <Tag className="w-3.5 h-3.5 text-slate-600" />
                <span className="font-semibold text-slate-900">
                  {selectedCategoryFilter === "UNCLASSIFIED"
                    ? "Unclassified"
                    : categories.find((c) => c.id === selectedCategoryFilter)?.name || "Category"}
                </span>
                <span className="text-slate-500">
                  ({categorySummary.total} invoice{categorySummary.total === 1 ? "" : "s"}: {categorySummary.matched} matched, {categorySummary.mismatch} mismatch, {categorySummary.missing} missing)
                </span>
              </div>
              <div className="flex items-center gap-5 font-mono text-[11px]">
                <span className="text-slate-600">
                  Purchase: <strong className="text-slate-900">{formatINR(categorySummary.purchaseValue)}</strong>
                </span>
                <span className="text-slate-600">
                  GSTR-2B: <strong className="text-slate-900">{formatINR(categorySummary.gstr2bValue)}</strong>
                </span>
                <span className="text-slate-600">
                  Tax Diff: <strong className="text-rose-700">{formatINR(categorySummary.taxDiff)}</strong>
                </span>
              </div>
            </div>
          )}

          {/* Results Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/70 border-b border-slate-200/80 text-slate-500 uppercase tracking-wider text-[11px] font-semibold">
                <tr>
                  <th className="py-3.5 px-5">Supplier & GSTIN</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4 text-right">Invoice Value (₹)</th>
                  <th className="py-3.5 px-4 text-right">GSTR-2B Value (₹)</th>
                  <th className="py-3.5 px-4 text-right">Tax Difference (₹)</th>
                  <th className="py-3.5 px-5 text-center">Match Status</th>
                  <th className="py-3.5 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredItems.map((item) => {
                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/60 transition-colors group"
                    >
                      {/* Supplier & GSTIN */}
                      <td className="py-3.5 px-5 min-w-[220px]">
                        <p className="font-medium text-slate-900 leading-tight">
                          {item.supplierName}
                        </p>
                        <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                          {item.gstin}
                        </p>
                      </td>

                      {/* Confirmed Category */}
                      <td className="py-3.5 px-4">
                        {item.confirmedCategoryName ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-medium">
                            {item.confirmedCategoryName}
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400">
                            Unclassified
                          </span>
                        )}
                      </td>

                      {/* Invoice Value */}
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-900">
                        {item.invoiceValue !== null && item.invoiceValue !== undefined
                          ? formatINR(item.invoiceValue)
                          : "—"}
                      </td>

                      {/* GSTR-2B Value */}
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-900">
                        {item.gstr2bValue !== null && item.gstr2bValue !== undefined
                          ? formatINR(item.gstr2bValue)
                          : "—"}
                      </td>

                      {/* Tax Difference */}
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-900 font-medium">
                        {formatINR(item.taxDifference)}
                      </td>

                      {/* Match Status - Monochrome bordered pill with tiny semantic dot */}
                      <td className="py-3.5 px-5 text-center">
                        {item.matchStatus === "MATCHED" && (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-slate-200 bg-white text-slate-700 text-[11px] font-medium shadow-2xs">
                            <span>Matched</span>
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          </div>
                        )}
                        {item.matchStatus === "VALUE_MISMATCH" && (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-slate-200 bg-white text-slate-700 text-[11px] font-medium shadow-2xs">
                            <span>Value Mismatch</span>
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                          </div>
                        )}
                        {item.matchStatus === "IN_BOOKS_ONLY" && (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-slate-200 bg-white text-slate-700 text-[11px] font-medium shadow-2xs">
                            <span>In Books Only</span>
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                          </div>
                        )}
                        {item.matchStatus === "MISSING_IN_2B" && (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-slate-200 bg-white text-slate-700 text-[11px] font-medium shadow-2xs">
                            <span>Missing in 2B</span>
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                          </div>
                        )}
                      </td>

                      {/* Action */}
                      <td className="py-3.5 px-5 text-right">
                        {item.matchStatus === "MATCHED" ? (
                          <span className="text-slate-300 font-mono text-xs">—</span>
                        ) : (
                          <div className="inline-flex items-center gap-3">
                            <Link
                              href={`/dashboard/reconciliation/${item.id}`}
                              className="text-[11px] font-medium text-indigo-600 hover:text-indigo-800 inline-flex items-center gap-1 transition-colors"
                            >
                              <Zap className="w-3 h-3" />
                              <span>Explain</span>
                            </Link>
                            <button
                              type="button"
                              onClick={() => toggleFollowUp(item.id, item.flaggedForFollowUp)}
                              className={`text-[11px] font-medium transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                                item.flaggedForFollowUp
                                  ? "text-amber-700 hover:text-amber-800"
                                  : "text-slate-600 hover:text-slate-900"
                              }`}
                            >
                              {item.flaggedForFollowUp ? (
                                <>
                                  <BookmarkCheck className="w-3.5 h-3.5 text-amber-600" />
                                  <span>Flagged</span>
                                </>
                              ) : (
                                <>
                                  <Bookmark className="w-3.5 h-3.5 text-slate-400" />
                                  <span>Flag</span>
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}

                {/* Empty State */}
                {filteredItems.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-14 text-center">
                      {loading ? (
                        <div className="flex items-center justify-center gap-2 text-slate-400">
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Loading reconciliation engine...</span>
                        </div>
                      ) : items.length === 0 ? (
                        <div className="space-y-2">
                          <GitCompare className="w-8 h-8 text-slate-300 mx-auto stroke-[1.5]" />
                          <p className="text-xs font-medium text-slate-700">
                            No reconciliation run executed yet
                          </p>
                          <p className="text-[11px] text-slate-400 max-w-sm mx-auto">
                            Select purchase invoices and a GSTR-2B file above, then click &ldquo;Run Reconciliation&rdquo; to match records.
                          </p>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-400">
                          No items match the selected &ldquo;{filterTab}&rdquo; filter.
                        </p>
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      <CategoryModal
        isOpen={categoryModalOpen}
        onClose={() => {
          setCategoryModalOpen(false);
          setEditingCategory(null);
        }}
        onSaved={() => {
          loadCategories();
          loadData();
        }}
        clientName={clientName}
        editingCategory={editingCategory}
      />

      <ManageCategoriesModal
        isOpen={manageModalOpen}
        onClose={() => setManageModalOpen(false)}
        clientName={clientName}
        categories={categories}
        onRefresh={() => {
          loadCategories();
          loadData();
        }}
        onOpenCreate={() => {
          setEditingCategory(null);
          setCategoryModalOpen(true);
        }}
        onOpenEdit={(cat) => {
          setEditingCategory(cat);
          setCategoryModalOpen(true);
        }}
      />

      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 bg-slate-900 text-white text-xs font-medium px-4 py-2.5 rounded-xl shadow-lg border border-slate-800">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
          <Link
            href="/dashboard/follow-ups"
            className="ml-1 text-emerald-300 hover:text-emerald-200 underline underline-offset-2"
          >
            View
          </Link>
        </div>
      )}
    </div>
  );
}
