"use client";

import React, { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import {
  TrendingUp,
  Upload,
  Check,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import FinancialIntelligenceDashboard from "@/components/financial-intelligence/FinancialIntelligenceDashboard";
import ReturnPeriodSelector from "@/components/ReturnPeriodSelector";
import ClientSelector from "@/components/ClientSelector";
import { useReturnPeriod } from "@/lib/use-return-period";

export interface SerializedReconciliationItem {
  id: string;
  runId: string;
  supplierName: string;
  gstin: string;
  invoiceNumber: string | null;
  invoiceValue: number | null;
  gstr2bValue: number | null;
  taxDifference: number;
  matchStatus: string;
  flaggedForFollowUp: boolean;
  confirmedCategoryId?: string | null;
  confirmedCategoryName?: string | null;
  createdAt: string;
}

export interface SerializedReconciliationRun {
  id: string;
  userId: string;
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
  items: SerializedReconciliationItem[];
  createdAt: string;
}

interface DashboardClientProps {
  userFirm?: string | null;
  latestRun: SerializedReconciliationRun | null;
  invoiceCount: number;
  gstr2bCount: number;
}

// Sample fallback data strictly used for "Load sample batch" preview mode
const SAMPLE_ITEMS: SerializedReconciliationItem[] = [
  {
    id: "sample-1",
    runId: "sample-run",
    supplierName: "Apex Traders",
    gstin: "27AABCA1234F1Z5",
    invoiceNumber: "INV-89412",
    invoiceValue: 350000,
    gstr2bValue: 350000,
    taxDifference: 0,
    matchStatus: "MATCHED",
    flaggedForFollowUp: false,
    createdAt: new Date().toISOString(),
  },
  {
    id: "sample-2",
    runId: "sample-run",
    supplierName: "Sterling Solutions",
    gstin: "27AABCS5678G1Z2",
    invoiceNumber: "INV-77401",
    invoiceValue: 125000,
    gstr2bValue: 124000,
    taxDifference: 1000,
    matchStatus: "VALUE_MISMATCH",
    flaggedForFollowUp: false,
    createdAt: new Date().toISOString(),
  },
  {
    id: "sample-3",
    runId: "sample-run",
    supplierName: "Vikas Enterprises",
    gstin: "07AABCV9012H1Z8",
    invoiceNumber: "INV-66102",
    invoiceValue: 480000,
    gstr2bValue: null,
    taxDifference: 86400,
    matchStatus: "IN_BOOKS_ONLY",
    flaggedForFollowUp: false,
    createdAt: new Date().toISOString(),
  },
  {
    id: "sample-4",
    runId: "sample-run",
    supplierName: "Zenith Logistics",
    gstin: "29AABCZ3456K1Z1",
    invoiceNumber: "INV-44120",
    invoiceValue: 210000,
    gstr2bValue: null,
    taxDifference: 37800,
    matchStatus: "MISSING_IN_2B",
    flaggedForFollowUp: false,
    createdAt: new Date().toISOString(),
  },
];

export default function DashboardClient({
  userFirm,
  latestRun,
  invoiceCount,
  gstr2bCount,
}: DashboardClientProps) {
  const defaultClient = latestRun?.clientName || userFirm || "Alpha CA Firm";
  const defaultPeriod = latestRun?.returnPeriod || "Oct 2026";

  const {
    selectedClient,
    setSelectedClient,
    selectedPeriod,
    setSelectedPeriod,
    clients,
    periods,
    loading: periodsLoading,
    error: periodsError,
    refreshPeriods,
  } = useReturnPeriod({
    initialClient: defaultClient,
    initialPeriod: defaultPeriod,
  });

  const [activeRun, setActiveRun] = useState<SerializedReconciliationRun | null>(latestRun);
  const [activeInvoiceCount, setActiveInvoiceCount] = useState<number>(invoiceCount);
  const [activeGstr2bCount, setActiveGstr2bCount] = useState<number>(gstr2bCount);

  // Local sample preview mode state
  const [isPreviewMode, setIsPreviewMode] = useState<boolean>(false);
  const [activeFilter, setActiveFilter] = useState<"all" | "invoice" | "gstr2b">("all");
  const [selectedQueueCategory, setSelectedQueueCategory] = useState<string>("ALL");

  // Fetch period- & client-filtered dashboard data when selection changes
  useEffect(() => {
    if (isPreviewMode) return;
    let cancelled = false;

    async function loadPeriodDashboard() {
      try {
        const params = new URLSearchParams();
        if (selectedPeriod) params.set("returnPeriod", selectedPeriod);
        if (selectedClient) params.set("clientName", selectedClient);

        const res = await fetch(`/api/dashboard?${params.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled) return;
        setActiveRun(data.latestRun ?? null);
        setActiveInvoiceCount(data.invoiceCount ?? 0);
        setActiveGstr2bCount(data.gstr2bCount ?? 0);
      } catch (err) {
        console.warn("Failed to load period dashboard:", err);
      }
    }

    loadPeriodDashboard();
    return () => {
      cancelled = true;
    };
  }, [selectedPeriod, selectedClient, isPreviewMode]);

  // Determine if user has real run data for the active period
  const hasRealData = Boolean(
    activeRun && activeRun.items && activeRun.items.length > 0
  );

  // Effective state: populated if real data exists OR preview is active
  const isPopulated = hasRealData || isPreviewMode;

  // Active items for calculations and tables
  const activeItems = useMemo(() => {
    if (isPreviewMode) return SAMPLE_ITEMS;
    return activeRun?.items || [];
  }, [isPreviewMode, activeRun]);

  // Compute live KPIs
  const {
    totalCount,
    matchedCount,
    totalClaimableItc,
    creditAtRisk,
    affectedSuppliersCount,
    unresolvedCount,
    matchRate,
    atRiskSuppliers,
    totalRisk,
  } = useMemo(() => {
    const total = activeItems.length;
    const matched = activeItems.filter((i) => i.matchStatus === "MATCHED");
    const nonMatched = activeItems.filter((i) => i.matchStatus !== "MATCHED");

    // 1. Total Claimable ITC: sum of matched invoice values (or gstr2b values)
    const claimable = matched.reduce(
      (sum, item) => sum + (item.invoiceValue ?? item.gstr2bValue ?? 0),
      0
    );

    // 2. Credit at Risk: sum of taxDifference across all non-matched items
    const risk = nonMatched.reduce(
      (sum, item) => sum + Math.abs(item.taxDifference || item.invoiceValue || 0),
      0
    );

    // Unique affected suppliers
    const affectedSuppliers = new Set(
      nonMatched.map((i) => i.gstin || i.supplierName)
    ).size;

    // 3. Unresolved count
    const unresolved = nonMatched.length;
    const rate = total > 0 ? Math.round((matched.length / total) * 100) : 0;

    // Supplier Risk aggregation for right card
    const supplierMap = new Map<
      string,
      { name: string; gstin: string; risk: number }
    >();
    for (const item of nonMatched) {
      const key = item.gstin || item.supplierName;
      const diff = Math.abs(item.taxDifference || item.invoiceValue || 0);
      const existing = supplierMap.get(key);
      if (existing) {
        existing.risk += diff;
      } else {
        supplierMap.set(key, {
          name: item.supplierName,
          gstin: item.gstin,
          risk: diff,
        });
      }
    }

    const sortedAtRisk = Array.from(supplierMap.values())
      .filter((s) => s.risk > 0)
      .sort((a, b) => b.risk - a.risk);

    const sumRisk = sortedAtRisk.reduce((acc, curr) => acc + curr.risk, 0);

    return {
      totalCount: total,
      matchedCount: matched.length,
      totalClaimableItc: claimable,
      creditAtRisk: risk,
      affectedSuppliersCount: affectedSuppliers,
      unresolvedCount: unresolved,
      matchRate: rate,
      atRiskSuppliers: sortedAtRisk,
      totalRisk: sumRisk,
    };
  }, [activeItems]);

  const queueCategoryOptions = useMemo(() => {
    return Array.from(
      new Set(
        activeItems
          .map((i) => i.confirmedCategoryName)
          .filter((c): c is string => Boolean(c))
      )
    ).sort();
  }, [activeItems]);

  // Filtered/Sorted Queue items
  const displayedQueueItems = useMemo(() => {
    let itemsCopy = [...activeItems];
    if (selectedQueueCategory === "UNCLASSIFIED") {
      itemsCopy = itemsCopy.filter((i) => !i.confirmedCategoryName);
    } else if (selectedQueueCategory !== "ALL") {
      itemsCopy = itemsCopy.filter(
        (i) => i.confirmedCategoryName === selectedQueueCategory
      );
    }
    if (activeFilter === "invoice") {
      itemsCopy.sort((a, b) => (b.invoiceValue || 0) - (a.invoiceValue || 0));
    } else if (activeFilter === "gstr2b") {
      itemsCopy.sort((a, b) => (b.gstr2bValue || 0) - (a.gstr2bValue || 0));
    }
    return itemsCopy.slice(0, 8); // show up to top 8 rows in dashboard widget
  }, [activeItems, activeFilter, selectedQueueCategory]);

  const clientName = selectedClient || userFirm || "Alpha CA Firm";

  const returnPeriod = selectedPeriod || "Oct 2026";

  const runSubtitle = isPopulated
    ? `${returnPeriod} Batch #${
        activeRun?.id ? activeRun.id.slice(-4).toUpperCase() : "104"
      } • ${hasRealData && !isPreviewMode ? "Latest Run" : "Sample Preview"}`
    : `${returnPeriod} • No reconciliation run yet`;

  return (
    <div className="p-8 max-w-7xl w-full mx-auto space-y-6">
      {/* Top Header */}
      <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Financial Reconciliation Hub
            </h1>
            {isPreviewMode && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-amber-300 bg-amber-50 text-amber-900 text-xs font-medium">
                Sample Preview Active
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-1 font-normal">
            {runSubtitle}
          </p>

          {/* Dropdown / Filter Pills */}
          <div className="flex items-center gap-2.5 mt-3.5 flex-wrap">
            <ClientSelector
              selectedClient={clientName}
              clients={clients}
              onSelectClient={setSelectedClient}
              variant="dashboard"
            />

            <ReturnPeriodSelector
              selectedPeriod={returnPeriod}
              periods={periods}
              onSelectPeriod={setSelectedPeriod}
              loading={periodsLoading}
              error={periodsError}
              onRetry={refreshPeriods}
              variant="dashboard"
            />

            {isPreviewMode && (
              <button
                onClick={() => setIsPreviewMode(false)}
                className="bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer shadow-2xs"
              >
                Exit Sample Preview
              </button>
            )}
          </div>
        </div>

        {/* Top Right Action Buttons */}
        <div className="flex items-center gap-2.5 self-start md:self-auto">
          <Link
            href="/dashboard/intake"
            className="bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-lg px-3.5 py-1.5 text-xs font-medium flex items-center gap-1.5 shadow-2xs transition-colors"
          >
            <Upload className="w-3.5 h-3.5 stroke-[1.8]" />
            <span>Batch Upload</span>
          </Link>

          <Link
            href="/dashboard/reconciliation"
            className="bg-slate-900 hover:bg-slate-800 text-white rounded-lg px-3.5 py-1.5 text-xs font-medium shadow-2xs transition-colors"
          >
            Upload & Reconcile
          </Link>
        </div>
      </header>

      {/* Top KPI Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* KPI Card 1: TOTAL CLAIMABLE ITC */}
        <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              TOTAL CLAIMABLE ITC
            </span>
            {isPopulated && totalCount > 0 && (
              <span className="text-xs font-medium text-emerald-600 flex items-center gap-0.5">
                <TrendingUp className="w-3 h-3" />
                {matchRate}%
              </span>
            )}
          </div>
          <div className="text-3xl font-bold text-slate-900 tracking-tight tabular-nums mt-3">
            {isPopulated
              ? `₹${Math.round(totalClaimableItc).toLocaleString("en-IN")}`
              : "₹0"}
          </div>
          <p className="text-xs text-slate-400 mt-2">
            {isPopulated
              ? `${matchedCount} of ${totalCount} invoices matched`
              : "No data yet"}
          </p>
        </div>

        {/* KPI Card 2: CREDIT AT RISK */}
        <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              CREDIT AT RISK
            </span>
          </div>
          <div className="text-3xl font-bold text-slate-900 tracking-tight tabular-nums mt-3">
            {isPopulated
              ? `₹${Math.round(creditAtRisk).toLocaleString("en-IN")}`
              : "₹0"}
          </div>
          <p className="text-xs text-slate-400 mt-2">
            {isPopulated
              ? `${affectedSuppliersCount} supplier${
                  affectedSuppliersCount === 1 ? "" : "s"
                } affected`
              : "0 suppliers affected"}
          </p>
        </div>

        {/* KPI Card 3: UNRESOLVED INVOICES */}
        <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              UNRESOLVED INVOICES
            </span>
          </div>
          <div className="text-3xl font-bold text-slate-900 tracking-tight tabular-nums mt-3">
            {isPopulated ? unresolvedCount : 0}
          </div>
          <div className="mt-2.5">
            {isPopulated ? (
              unresolvedCount > 0 ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 px-2.5 py-0.5 rounded-full shadow-2xs">
                  Requires Attention
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 px-2.5 py-0.5 rounded-full shadow-2xs">
                  All Clear
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                </span>
              )
            ) : (
              <span className="inline-flex items-center text-xs font-medium text-slate-600 bg-slate-100/80 border border-slate-200 px-2.5 py-0.5 rounded-full">
                Awaiting upload
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Bento Grid */}
      {!isPopulated ? (
        /* STATE 1: EMPTY STATE */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Left Card: Upload Zone */}
          <div className="lg:col-span-2 bg-white border border-slate-200/90 rounded-xl p-8 shadow-2xs min-h-[380px] flex items-center justify-center">
            <div className="w-full h-full border-2 border-dashed border-slate-200 bg-slate-50/50 rounded-xl p-8 md:p-12 flex flex-col items-center justify-center text-center">
              <div className="w-12 h-12 rounded-full border border-slate-200 bg-white flex items-center justify-center text-slate-500 mb-3 shadow-2xs">
                <Upload className="w-5 h-5 stroke-[1.8]" />
              </div>
              <h3 className="text-base font-semibold text-slate-900 mt-2">
                {activeInvoiceCount > 0 || activeGstr2bCount > 0
                  ? `Reconciliation not yet performed for ${returnPeriod}`
                  : "Start your first reconciliation"}
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-2 leading-relaxed">
                {activeInvoiceCount > 0 && activeGstr2bCount > 0
                  ? `Purchase Register (${activeInvoiceCount} batch${activeInvoiceCount === 1 ? "" : "es"}) and GSTR-2B (${activeGstr2bCount} file${activeGstr2bCount === 1 ? "" : "s"}) are ready for ${returnPeriod}. Run reconciliation to view ITC metrics.`
                  : activeInvoiceCount > 0
                  ? `Purchase Register is available for ${returnPeriod} (${activeInvoiceCount} upload${activeInvoiceCount === 1 ? "" : "s"}), but GSTR-2B has not been imported yet.`
                  : activeGstr2bCount > 0
                  ? `GSTR-2B is imported for ${returnPeriod} (${activeGstr2bCount} file${activeGstr2bCount === 1 ? "" : "s"}), but Purchase Register invoices have not been uploaded yet.`
                  : "Upload purchase invoices (PDF, JPG, PNG, or ZIP) and import your GSTR-2B JSON or PDF to match records and track ITC at risk."}
              </p>
              <div className="flex items-center gap-3 mt-6">
                {activeInvoiceCount > 0 && activeGstr2bCount > 0 ? (
                  <Link
                    href="/dashboard/reconciliation"
                    className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium px-4 py-2 rounded-lg transition-colors shadow-2xs"
                  >
                    Run Reconciliation
                  </Link>
                ) : (
                  <>
                    <Link
                      href="/dashboard/intake"
                      className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium px-4 py-2 rounded-lg transition-colors shadow-2xs"
                    >
                      Upload Invoices
                    </Link>
                    <Link
                      href="/dashboard/gstr-2b"
                      className="bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium px-4 py-2 rounded-lg transition-colors shadow-2xs"
                    >
                      Import GSTR-2B
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right Card: Quick Setup */}
          <div className="lg:col-span-1 bg-white border border-slate-200/90 rounded-xl p-6 shadow-2xs flex flex-col justify-between min-h-[380px]">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Quick Setup</h3>
              <p className="text-xs text-slate-500 mt-0.5">3 steps to reconcile</p>

              {/* 3 Step Vertical Checklist */}
              <div className="mt-8 space-y-6">
                {/* Step 1: Add client GSTIN */}
                <div className="flex items-start">
                  <div className="relative flex flex-col items-center">
                    <div className="w-5 h-5 rounded-full border border-slate-900 bg-slate-900 text-white flex items-center justify-center shrink-0 z-10">
                      <Check className="w-3 h-3 stroke-[2.5]" />
                    </div>
                    <div className="w-[1px] bg-slate-200 h-10 mt-1" />
                  </div>
                  <div className="ml-3.5 mt-0.5">
                    <span className="text-xs font-medium text-slate-900">
                      1. Add client GSTIN
                    </span>
                    <span className="block text-[11px] text-slate-400 mt-0.5">
                      Default profile active
                    </span>
                  </div>
                </div>

                {/* Step 2: Upload purchase invoices */}
                <div className="flex items-start">
                  <div className="relative flex flex-col items-center">
                    {activeInvoiceCount > 0 ? (
                      <div className="w-5 h-5 rounded-full border border-slate-900 bg-slate-900 text-white flex items-center justify-center shrink-0 z-10">
                        <Check className="w-3 h-3 stroke-[2.5]" />
                      </div>
                    ) : (
                      <div className="w-5 h-5 rounded-full border border-slate-300 bg-white flex items-center justify-center shrink-0 z-10" />
                    )}
                    <div className="w-[1px] bg-slate-200 h-10 mt-1" />
                  </div>
                  <div className="ml-3.5 mt-0.5">
                    <Link
                      href="/dashboard/intake"
                      className="text-xs font-medium text-slate-700 hover:text-slate-900 transition-colors flex items-center gap-1.5"
                    >
                      <span>2. Upload purchase invoices</span>
                      <ArrowRight className="w-3 h-3 text-slate-400" />
                    </Link>
                    <span className="block text-[11px] text-slate-400 mt-0.5">
                      {activeInvoiceCount > 0
                        ? `${activeInvoiceCount} invoice${activeInvoiceCount === 1 ? "" : "s"} uploaded`
                        : "PDF, scans, and ZIPs"}
                    </span>
                  </div>
                </div>

                {/* Step 3: Import GSTR-2B */}
                <div className="flex items-start">
                  <div className="relative flex flex-col items-center">
                    {activeGstr2bCount > 0 ? (
                      <div className="w-5 h-5 rounded-full border border-slate-900 bg-slate-900 text-white flex items-center justify-center shrink-0 z-10">
                        <Check className="w-3 h-3 stroke-[2.5]" />
                      </div>
                    ) : (
                      <div className="w-5 h-5 rounded-full border border-slate-300 bg-white flex items-center justify-center shrink-0 z-10" />
                    )}
                  </div>
                  <div className="ml-3.5 mt-0.5">
                    <Link
                      href="/dashboard/gstr-2b"
                      className="text-xs font-medium text-slate-700 hover:text-slate-900 transition-colors flex items-center gap-1.5"
                    >
                      <span>3. Import GSTR-2B JSON/PDF</span>
                      <ArrowRight className="w-3 h-3 text-slate-400" />
                    </Link>
                    <span className="block text-[11px] text-slate-400 mt-0.5">
                      {activeGstr2bCount > 0
                        ? `${activeGstr2bCount} portal file${activeGstr2bCount === 1 ? "" : "s"} imported`
                        : "Portal JSON or PDF export"}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-6 border-t border-slate-100">
              <button
                onClick={() => setIsPreviewMode(true)}
                className="text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors flex items-center gap-1 cursor-pointer"
              >
                Need test data?{" "}
                <span className="underline decoration-slate-300 underline-offset-2">
                  Load sample batch →
                </span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* STATE 2: POPULATED STATE (REAL NEONDB RUN OR PREVIEW) */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Left Card: Reconciliation Queue */}
          <div className="lg:col-span-2 bg-white border border-slate-200/90 rounded-xl p-6 shadow-2xs min-h-[380px] flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    Reconciliation Queue
                  </h3>
                  <p className="text-xs text-slate-400 font-normal mt-0.5">
                    {hasRealData && !isPreviewMode
                      ? "Real NeonDB invoice matching items"
                      : "Sample simulation records"}
                  </p>
                </div>
                <span className="text-xs text-slate-400 font-medium">
                  Auto-matched daily
                </span>
              </div>

              {/* Filter Tabs */}
              <div className="flex items-center gap-1.5 mt-4 mb-4 flex-wrap">
                <button
                  onClick={() => setActiveFilter("all")}
                  className={`px-2.5 py-1 text-xs rounded-md font-medium transition-colors cursor-pointer ${
                    activeFilter === "all"
                      ? "bg-slate-100 border border-slate-300/80 text-slate-900 shadow-2xs"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  All Filter
                </button>
                <button
                  onClick={() => setActiveFilter("invoice")}
                  className={`px-2.5 py-1 text-xs rounded-md font-medium transition-colors cursor-pointer ${
                    activeFilter === "invoice"
                      ? "bg-slate-100 border border-slate-300/80 text-slate-900 shadow-2xs"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  Invoice Value ↓
                </button>
                <button
                  onClick={() => setActiveFilter("gstr2b")}
                  className={`px-2.5 py-1 text-xs rounded-md font-medium transition-colors cursor-pointer ${
                    activeFilter === "gstr2b"
                      ? "bg-slate-100 border border-slate-300/80 text-slate-900 shadow-2xs"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  GSTR-2B Value ↓
                </button>
                <select
                  value={selectedQueueCategory}
                  onChange={(e) => setSelectedQueueCategory(e.target.value)}
                  className="ml-auto px-2.5 py-1 text-xs rounded-md font-medium border border-slate-200 bg-white text-slate-700 focus:outline-none focus:border-slate-400 cursor-pointer"
                >
                  <option value="ALL">All Categories</option>
                  {queueCategoryOptions.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                  <option value="UNCLASSIFIED">Unclassified</option>
                </select>
              </div>

              {/* Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-400 font-medium">
                      <th className="pb-2.5 font-medium">Supplier</th>
                      <th className="pb-2.5 font-medium">Category</th>
                      <th className="pb-2.5 font-medium">Invoice Value</th>
                      <th className="pb-2.5 font-medium">GSTR-2B Value</th>
                      <th className="pb-2.5 font-medium">Match Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {displayedQueueItems.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="py-6 text-center text-slate-400 text-xs"
                        >
                          No reconciliation records found in this run.
                        </td>
                      </tr>
                    ) : (
                      displayedQueueItems.map((item) => {
                        const statusDotColor =
                          item.matchStatus === "MATCHED"
                            ? "bg-emerald-500"
                            : item.matchStatus === "VALUE_MISMATCH" ||
                              item.matchStatus === "IN_BOOKS_ONLY"
                            ? "bg-amber-500"
                            : "bg-rose-500";

                        const statusLabel =
                          item.matchStatus === "MATCHED"
                            ? "Matched"
                            : item.matchStatus === "VALUE_MISMATCH"
                            ? "Value Mismatch"
                            : item.matchStatus === "IN_BOOKS_ONLY"
                            ? "In Books Only"
                            : item.matchStatus === "MISSING_IN_2B"
                            ? "Missing in 2B"
                            : item.matchStatus;

                        return (
                          <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                            <td className="py-3.5 pr-2">
                              <div className="font-medium text-slate-900">
                                {item.supplierName}
                              </div>
                              {item.invoiceNumber && (
                                <div className="text-[11px] text-slate-400 mt-0.5">
                                  #{item.invoiceNumber}
                                </div>
                              )}
                            </td>
                            <td className="py-3.5 pr-2">
                              {item.confirmedCategoryName ? (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-medium">
                                  {item.confirmedCategoryName}
                                </span>
                              ) : (
                                <span className="text-[11px] text-slate-400">
                                  Unclassified
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 text-slate-700 font-medium tabular-nums">
                              {item.invoiceValue != null
                                ? `₹${Math.round(item.invoiceValue).toLocaleString("en-IN")}`
                                : "—"}
                            </td>
                            <td className="py-3.5 text-slate-700 font-medium tabular-nums">
                              {item.gstr2bValue != null
                                ? `₹${Math.round(item.gstr2bValue).toLocaleString("en-IN")}`
                                : "—"}
                            </td>
                            <td className="py-3.5">
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-slate-200 bg-white text-slate-700 text-xs font-medium shadow-2xs">
                                {statusLabel}
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${statusDotColor}`}
                                />
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="pt-4 flex items-center justify-between text-xs text-slate-400 border-t border-slate-100 mt-3">
              <span>
                Showing {displayedQueueItems.length} of {activeItems.length}{" "}
                reconciliation records
              </span>
              <div className="flex items-center gap-3">
                {isPreviewMode ? (
                  <button
                    onClick={() => setIsPreviewMode(false)}
                    className="text-[11px] text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                  >
                    Reset to empty state
                  </button>
                ) : (
                  <Link
                    href="/dashboard/reconciliation"
                    className="text-xs font-medium text-slate-700 hover:text-slate-900 transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <span>View full reconciliation</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                )}
              </div>
            </div>
          </div>

          {/* Right Card: Credit Risk Analysis */}
          <div className="lg:col-span-1 bg-white border border-slate-200/90 rounded-xl p-6 shadow-2xs min-h-[380px] flex flex-col justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Credit Risk Analysis
              </h3>
              <p className="text-xs font-semibold text-slate-800 mt-3">
                Supplier Risk Status
              </p>

              {/* Progress Bars or Empty State */}
              {atRiskSuppliers.length === 0 ? (
                <div className="py-14 flex flex-col items-center justify-center text-center">
                  <div className="w-10 h-10 rounded-full border border-slate-200 bg-white flex items-center justify-center text-emerald-600 mb-2.5 shadow-2xs">
                    <ShieldCheck className="w-5 h-5 stroke-[2]" />
                  </div>
                  <p className="text-xs font-semibold text-slate-900">
                    No credit at risk
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1 max-w-[210px] leading-relaxed">
                    All invoices in this batch are matched with GSTR-2B records.
                  </p>
                </div>
              ) : (
                <div className="space-y-4 mt-4">
                  {atRiskSuppliers.slice(0, 4).map((s) => {
                    const pct =
                      totalRisk > 0
                        ? Math.max(1, Math.round((s.risk / totalRisk) * 100))
                        : 0;
                    return (
                      <div key={s.gstin || s.name}>
                        <div className="flex items-center justify-between text-xs font-medium">
                          <span
                            className="text-slate-700 truncate max-w-[190px]"
                            title={s.name}
                          >
                            {s.name} — ₹{Math.round(s.risk).toLocaleString("en-IN")}
                          </span>
                          <span className="text-slate-500 tabular-nums ml-2">
                            {pct}%
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 overflow-hidden mt-1.5">
                          <div
                            className="bg-slate-800 h-full rounded-full transition-all duration-300"
                            style={{ width: `${Math.min(100, Math.max(6, pct))}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="pt-6 border-t border-slate-100 flex items-center justify-end">
              <Link
                href="/dashboard/reconciliation"
                className="text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors flex items-center gap-1 cursor-pointer"
              >
                <span>View detailed risk report</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Financial Intelligence Dashboard */}
      <FinancialIntelligenceDashboard
        userFirm={userFirm}
        clientName={clientName}
        externalPeriod={periods.length > 0 ? returnPeriod : undefined}
        onPeriodChange={setSelectedPeriod}
        hasRealData={hasRealData}
        isPreviewMode={isPreviewMode}
        onEnablePreview={() => setIsPreviewMode(true)}
        onExitPreview={() => setIsPreviewMode(false)}
      />
    </div>
  );
}
