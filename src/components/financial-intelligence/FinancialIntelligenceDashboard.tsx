"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  FinancialIntelligenceData,
  DrillDownRecord,
} from "@/types/financial-intelligence";
import { SAMPLE_FINANCIAL_INTELLIGENCE } from "./sample-financial-data";
import { exportSummaryCsv, exportRecordsCsv } from "./export-utils";
import ReconciliationDonutChart from "./ReconciliationDonutChart";
import ReconciliationTrendsChart from "./ReconciliationTrendsChart";
import SupplierPerformanceChart from "./SupplierPerformanceChart";
import ItcAnalysisCard from "./ItcAnalysisCard";
import DiscrepancyCategoryChart from "./DiscrepancyCategoryChart";
import DrillDownModal from "./DrillDownModal";
import {
  BarChart3,
  Filter,
  Download,
  RefreshCw,
  X,
  Sparkles,
  PieChart,
  LineChart,
  Users,
  ShieldCheck,
  AlertTriangle,
  ArrowRight,
  UploadCloud,
} from "lucide-react";

interface FinancialIntelligenceDashboardProps {
  userFirm?: string | null;
  clientName?: string | null;
  externalPeriod?: string;
  onPeriodChange?: (period: string) => void;
  hasRealData?: boolean;
  isPreviewMode?: boolean;
  onEnablePreview?: () => void;
  onExitPreview?: () => void;
}

export default function FinancialIntelligenceDashboard({
  userFirm,
  clientName,
  externalPeriod,
  onPeriodChange,
  hasRealData = false,
  isPreviewMode = false,
  onEnablePreview,
  onExitPreview,
}: FinancialIntelligenceDashboardProps) {
  const [data, setData] = useState<FinancialIntelligenceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters State
  const [selectedPeriod, setSelectedPeriod] = useState<string>(externalPeriod || "ALL");
  const [selectedSupplierGstin, setSelectedSupplierGstin] =
    useState<string>("ALL");
  const [selectedStatus, setSelectedStatus] = useState<string>("ALL");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");

  // Sync with external Return Period selector
  useEffect(() => {
    if (externalPeriod) {
      setSelectedPeriod(externalPeriod);
    }
  }, [externalPeriod]);

  // Drill-Down Modal State
  const [drillDownModalOpen, setDrillDownModalOpen] = useState(false);
  const [drillDownTitle, setDrillDownTitle] = useState("Underlying Records");
  const [drillDownSubtitle, setDrillDownSubtitle] = useState<string>("");
  const [drillDownRecords, setDrillDownRecords] = useState<DrillDownRecord[]>([]);

  // Fetch real data from API
  async function loadData() {
    try {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams();
      if (clientName && clientName !== "ALL") {
        params.set("clientName", clientName);
      }
      const query = params.toString();
      const res = await fetch(
        `/api/dashboard/financial-intelligence${query ? `?${query}` : ""}`
      );
      if (!res.ok) {
        throw new Error("Failed to fetch analytics");
      }
      const json = await res.json();
      if (json.success && json.data) {
        setData(json.data);
      }
    } catch (err: any) {
      console.warn("Could not load financial intelligence:", err?.message);
      setError(err?.message || "Failed to load data");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!isPreviewMode) {
      loadData();
    } else {
      setLoading(false);
    }
  }, [isPreviewMode, clientName]);

  // Determine active dataset
  // If isPreviewMode is explicitly turned on by user, use SAMPLE_FINANCIAL_INTELLIGENCE
  // If user has real data, use real data
  // If new account with NO data and NOT in preview mode, don't invent data!
  const hasActualRuns = Boolean(
    hasRealData || (data && data.summary.totalInvoices > 0)
  );
  const isPopulated = hasActualRuns || isPreviewMode;

  const activeRawData = isPreviewMode
    ? SAMPLE_FINANCIAL_INTELLIGENCE
    : data || {
        summary: {
          totalInvoices: 0,
          matchedInvoices: 0,
          mismatchedInvoices: 0,
          missingInvoices: 0,
          booksOnlyInvoices: 0,
          flaggedInvoices: 0,
          matchRate: 0,
          totalPurchaseValue: 0,
          totalGstr2bValue: 0,
          claimableItc: 0,
          unresolvedItcRisk: 0,
          potentialEligibleItc: 0,
        },
        statusDistribution: [],
        monthlyTrends: [],
        supplierPerformance: [],
        itcAnalysis: {
          totalPurchaseItc: 0,
          gstr2bItc: 0,
          matchedClaimableItc: 0,
          unresolvedExposure: 0,
          estimatedBlockedItc: 0,
          periodComparison: {
            currentPeriod: "Oct 2026",
            previousPeriod: "Sep 2026",
            claimableCurrent: 0,
            claimablePrevious: 0,
            claimableChange: 0,
            claimableChangePct: 0,
            riskCurrent: 0,
            riskPrevious: 0,
            riskChange: 0,
            riskChangePct: 0,
            matchRateCurrent: 0,
            matchRatePrevious: 0,
            matchRateChange: 0,
            invoicesCurrent: 0,
            invoicesPrevious: 0,
            invoicesChange: 0,
          },
          monthlyTrends: [],
        },
        discrepancyCategories: [],
        drillDownRecords: [],
        filterOptions: {
          periods: [],
          suppliers: [],
          statuses: [],
          categories: [],
        },
      };

  // Compute dynamically filtered data
  const filteredData = useMemo(() => {
    let records = activeRawData.drillDownRecords;

    if (selectedPeriod !== "ALL") {
      records = records.filter((r) => r.period === selectedPeriod);
    }
    if (selectedSupplierGstin !== "ALL") {
      records = records.filter((r) => r.gstin === selectedSupplierGstin);
    }
    if (selectedStatus !== "ALL") {
      records = records.filter((r) => r.matchStatus === selectedStatus);
    }
    if (selectedCategory !== "ALL") {
      records = records.filter((r) => r.category === selectedCategory);
    }

    const total = records.length;
    const matched = records.filter((r) => r.matchStatus === "MATCHED");
    const mismatched = records.filter((r) => r.matchStatus === "VALUE_MISMATCH");
    const missing = records.filter((r) => r.matchStatus === "MISSING_IN_2B");
    const booksOnly = records.filter((r) => r.matchStatus === "IN_BOOKS_ONLY");
    const flagged = records.filter((r) => r.flaggedForFollowUp);

    const claimable = matched.reduce(
      (s, r) => s + (r.invoiceValue ?? r.gstr2bValue ?? 0),
      0
    );
    const risk = records
      .filter((r) => r.matchStatus !== "MATCHED")
      .reduce((s, r) => s + Math.abs(r.taxDifference || r.invoiceValue || 0), 0);

    const matchRate = total > 0 ? Math.round((matched.length / total) * 100) : 0;

    // Recalculate status distribution
    const statusDistribution = [
      {
        status: "MATCHED" as const,
        label: "Matched",
        count: matched.length,
        percentage: total > 0 ? Math.round((matched.length / total) * 100) : 0,
        value: claimable,
        color: "#10b981",
      },
      {
        status: "VALUE_MISMATCH" as const,
        label: "Value Mismatch",
        count: mismatched.length,
        percentage: total > 0 ? Math.round((mismatched.length / total) * 100) : 0,
        value: mismatched.reduce((s, r) => s + (r.taxDifference || 0), 0),
        color: "#f59e0b",
      },
      {
        status: "MISSING_IN_2B" as const,
        label: "Missing in 2B",
        count: missing.length,
        percentage: total > 0 ? Math.round((missing.length / total) * 100) : 0,
        value: missing.reduce((s, r) => s + (r.gstr2bValue || 0), 0),
        color: "#f43f5e",
      },
      {
        status: "IN_BOOKS_ONLY" as const,
        label: "In Books Only",
        count: booksOnly.length,
        percentage: total > 0 ? Math.round((booksOnly.length / total) * 100) : 0,
        value: booksOnly.reduce((s, r) => s + (r.invoiceValue || 0), 0),
        color: "#6366f1",
      },
    ];

    // Recalculate supplier performance
    const suppMap = new Map<string, any>();
    records.forEach((r) => {
      const key = r.gstin || r.supplierName;
      const isM = r.matchStatus === "MATCHED";
      const isMis = r.matchStatus === "VALUE_MISMATCH";
      const isMissing =
        r.matchStatus === "MISSING_IN_2B" || r.matchStatus === "IN_BOOKS_ONLY";
      const diff = Math.abs(r.taxDifference || 0);

      const existing = suppMap.get(key);
      if (existing) {
        existing.totalInvoices += 1;
        if (isM) existing.matchedCount += 1;
        if (isMis) existing.mismatchCount += 1;
        if (isMissing) existing.missingCount += 1;
        existing.totalValue += r.invoiceValue || 0;
        existing.gstr2bValue += r.gstr2bValue || 0;
        existing.taxDifference += diff;
        existing.matchRate = Math.round(
          (existing.matchedCount / existing.totalInvoices) * 100
        );
      } else {
        suppMap.set(key, {
          gstin: r.gstin,
          supplierName: r.supplierName,
          totalInvoices: 1,
          matchedCount: isM ? 1 : 0,
          mismatchCount: isMis ? 1 : 0,
          missingCount: isMissing ? 1 : 0,
          totalValue: r.invoiceValue || 0,
          gstr2bValue: r.gstr2bValue || 0,
          taxDifference: diff,
          matchRate: isM ? 100 : 0,
          riskScore: diff,
        });
      }
    });

    const supplierPerformance = Array.from(suppMap.values()).sort(
      (a, b) => b.totalInvoices - a.totalInvoices
    );

    // Recalculate category breakdown
    const catMap = new Map<string, any>();
    records
      .filter((r) => r.matchStatus !== "MATCHED")
      .forEach((r) => {
        const cat = r.category || "UNCLASSIFIED";
        const label = r.categoryLabel || "Unclassified Anomaly";
        const diff = Math.abs(r.taxDifference || 0);

        const ex = catMap.get(cat);
        if (ex) {
          ex.count += 1;
          ex.totalDifference += diff;
        } else {
          const sampleCat = SAMPLE_FINANCIAL_INTELLIGENCE.discrepancyCategories.find(
            (c) => c.category === cat
          );
          catMap.set(cat, {
            category: cat,
            label,
            count: 1,
            totalDifference: diff,
            percentage: 0,
            color: sampleCat?.color || "#f59e0b",
            severity: sampleCat?.severity || "MEDIUM",
          });
        }
      });

    const nonMatchedTotal = records.filter(
      (r) => r.matchStatus !== "MATCHED"
    ).length;

    const discrepancyCategories = Array.from(catMap.values())
      .map((c) => ({
        ...c,
        percentage:
          nonMatchedTotal > 0
            ? Math.round((c.count / nonMatchedTotal) * 100)
            : 0,
      }))
      .sort((a, b) => b.count - a.count);

    return {
      summary: {
        totalInvoices: total,
        matchedInvoices: matched.length,
        mismatchedInvoices: mismatched.length,
        missingInvoices: missing.length,
        booksOnlyInvoices: booksOnly.length,
        flaggedInvoices: flagged.length,
        matchRate,
        totalPurchaseValue: records.reduce((s, r) => s + (r.invoiceValue || 0), 0),
        totalGstr2bValue: records.reduce((s, r) => s + (r.gstr2bValue || 0), 0),
        claimableItc: claimable,
        unresolvedItcRisk: risk,
        potentialEligibleItc: claimable,
      },
      statusDistribution,
      monthlyTrends: activeRawData.monthlyTrends,
      supplierPerformance,
      itcAnalysis: {
        ...activeRawData.itcAnalysis,
        totalPurchaseItc: records.reduce((s, r) => s + (r.invoiceValue || 0), 0),
        gstr2bItc: records.reduce((s, r) => s + (r.gstr2bValue || 0), 0),
        matchedClaimableItc: claimable,
        unresolvedExposure: risk,
      },
      discrepancyCategories,
      drillDownRecords: records,
      filterOptions: activeRawData.filterOptions,
    };
  }, [
    activeRawData,
    selectedPeriod,
    selectedSupplierGstin,
    selectedStatus,
    selectedCategory,
  ]);

  const hasActiveFilters =
    selectedPeriod !== "ALL" ||
    selectedSupplierGstin !== "ALL" ||
    selectedStatus !== "ALL" ||
    selectedCategory !== "ALL";

  function clearFilters() {
    setSelectedPeriod("ALL");
    setSelectedSupplierGstin("ALL");
    setSelectedStatus("ALL");
    setSelectedCategory("ALL");
  }

  // Drill-down triggers
  function handleDrillDownStatus(status: string, label: string) {
    const subset = filteredData.drillDownRecords.filter((r) =>
      status === "ALL" ? true : r.matchStatus === status
    );
    setDrillDownTitle(`Status Drill-Down: ${label}`);
    setDrillDownSubtitle(
      `Viewing ${subset.length} invoice records matching "${label}" status`
    );
    setDrillDownRecords(subset);
    setDrillDownModalOpen(true);
  }

  function handleDrillDownPeriod(period: string) {
    setSelectedPeriod(period);
    const subset = activeRawData.drillDownRecords.filter(
      (r) => r.period === period
    );
    setDrillDownTitle(`Period Drill-Down: ${period}`);
    setDrillDownSubtitle(`All invoices processed for filing period ${period}`);
    setDrillDownRecords(subset);
    setDrillDownModalOpen(true);
  }

  function handleDrillDownSupplier(gstin: string, name: string) {
    const subset = filteredData.drillDownRecords.filter(
      (r) => r.gstin === gstin
    );
    setDrillDownTitle(`Supplier Breakdown: ${name}`);
    setDrillDownSubtitle(`GSTIN: ${gstin} • ${subset.length} invoices on file`);
    setDrillDownRecords(subset);
    setDrillDownModalOpen(true);
  }

  function handleDrillDownCategory(category: string, label: string) {
    const subset = filteredData.drillDownRecords.filter(
      (r) => r.category === category
    );
    setDrillDownTitle(`Discrepancy Category: ${label}`);
    setDrillDownSubtitle(
      `${subset.length} invoices flagged with ${label} across current audit batch`
    );
    setDrillDownRecords(subset);
    setDrillDownModalOpen(true);
  }

  // ───────────────────────────────────────────────────────────────────────────
  // STATE 1: NEW ACCOUNT WITH NO RECONCILIATION DATA YET
  // ───────────────────────────────────────────────────────────────────────────
  if (!isPopulated) {
    return (
      <section className="mt-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-t border-slate-200/90 pt-8">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
                <BarChart3 className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-bold tracking-tight text-slate-900">
                    Interactive Financial Intelligence
                  </h2>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-slate-200 bg-slate-50 text-slate-600 text-[11px] font-medium">
                    Awaiting Reconciliation Run
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5 font-normal">
                  Visual graphs and multi-dimensional analytics activate automatically once your first invoice batch is matched.
                </p>
              </div>
            </div>
          </div>

          {onEnablePreview && (
            <button
              onClick={onEnablePreview}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-medium rounded-lg shadow-2xs transition-colors cursor-pointer self-start lg:self-auto"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>Explore Sample Analytics Preview →</span>
            </button>
          )}
        </div>

        {/* Empty State Banner Card */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-8 shadow-2xs text-center">
          <div className="max-w-md mx-auto">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-3 shadow-2xs">
              <BarChart3 className="w-6 h-6 stroke-[1.8]" />
            </div>
            <h3 className="text-base font-bold text-slate-900">
              Visual analytics ready to activate
            </h3>
            <p className="text-xs text-slate-500 mt-2 leading-relaxed">
              No reconciliation runs exist for this account yet. Upload your purchase register and import GSTR-2B above to unlock real-time financial charts, supplier reliability metrics, and ITC flow analysis.
            </p>

            <div className="flex items-center justify-center gap-3 mt-6">
              <Link
                href="/dashboard/reconciliation"
                className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium px-4 py-2 rounded-lg transition-colors shadow-2xs inline-flex items-center gap-1.5"
              >
                <UploadCloud className="w-3.5 h-3.5" />
                <span>Go to Reconciliation</span>
              </Link>

              {onEnablePreview && (
                <button
                  onClick={onEnablePreview}
                  className="bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium px-4 py-2 rounded-lg transition-colors shadow-2xs cursor-pointer"
                >
                  Load Sample Preview
                </button>
              )}
            </div>
          </div>

          {/* 5 Blueprint Previews */}
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3 mt-8 pt-8 border-t border-slate-100 text-left">
            <div className="p-3 rounded-xl border border-slate-100 bg-slate-50/50">
              <div className="flex items-center gap-1.5 text-emerald-600 text-xs font-semibold mb-1">
                <PieChart className="w-3.5 h-3.5" />
                <span>Status Overview</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-tight">
                Interactive donut chart of matched, mismatched & missing invoices.
              </p>
            </div>

            <div className="p-3 rounded-xl border border-slate-100 bg-slate-50/50">
              <div className="flex items-center gap-1.5 text-slate-700 text-xs font-semibold mb-1">
                <LineChart className="w-3.5 h-3.5" />
                <span>Monthly Trends</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-tight">
                Multi-period line graph comparing filing compliance over time.
              </p>
            </div>

            <div className="p-3 rounded-xl border border-slate-100 bg-slate-50/50">
              <div className="flex items-center gap-1.5 text-indigo-600 text-xs font-semibold mb-1">
                <Users className="w-3.5 h-3.5" />
                <span>Vendor Compliance</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-tight">
                Supplier risk ranking and match rate breakdown per GSTIN.
              </p>
            </div>

            <div className="p-3 rounded-xl border border-slate-100 bg-slate-50/50">
              <div className="flex items-center gap-1.5 text-emerald-700 text-xs font-semibold mb-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>ITC Exposure Flow</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-tight">
                Confirmed claimable credit vs blocked credit under Rule 36(4).
              </p>
            </div>

            <div className="p-3 rounded-xl border border-slate-100 bg-slate-50/50">
              <div className="flex items-center gap-1.5 text-rose-600 text-xs font-semibold mb-1">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Anomaly Categories</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-tight">
                Root cause distribution: SGST, CGST, taxable values, & missing 2B.
              </p>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // ───────────────────────────────────────────────────────────────────────────
  // STATE 2: POPULATED (REAL RECONCILIATION RUNS OR SAMPLE PREVIEW ACTIVE)
  // ───────────────────────────────────────────────────────────────────────────
  return (
    <section className="mt-8 space-y-6">
      {/* Sample Preview Active Warning Banner */}
      {isPreviewMode && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
            <span>
              <strong>Sample Simulation Preview Active</strong> — Showing simulated multi-period data to demonstrate interactive graphs and drill-downs. This is not your account&apos;s real data.
            </span>
          </div>

          {onExitPreview && (
            <button
              onClick={onExitPreview}
              className="bg-white hover:bg-amber-100/60 border border-amber-300 text-amber-900 font-medium px-3 py-1.5 rounded-lg shadow-2xs transition-colors cursor-pointer shrink-0"
            >
              Exit Sample Preview
            </button>
          )}
        </div>
      )}

      {/* Section Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-t border-slate-200/90 pt-8">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shadow-xs">
              <BarChart3 className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold tracking-tight text-slate-900">
                  Interactive Financial Intelligence
                </h2>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-emerald-200 bg-emerald-50 text-emerald-800 text-[11px] font-semibold">
                  <Sparkles className="w-3 h-3 text-emerald-600" />
                  Live Visual Analytics
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5 font-normal">
                Multi-dimensional analysis of reconciliation rates, supplier exposure, ITC flow, and anomaly categories
              </p>
            </div>
          </div>
        </div>

        {/* Quick Action Export Buttons */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={() =>
              exportSummaryCsv(
                filteredData,
                selectedPeriod !== "ALL" ? selectedPeriod : "All_Periods"
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-lg shadow-2xs transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-slate-600" />
            <span>Export Summary (.csv)</span>
          </button>

          <button
            onClick={() =>
              exportRecordsCsv(
                filteredData.drillDownRecords,
                `Filtered_${selectedPeriod}`
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-lg shadow-2xs transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-slate-300" />
            <span>Export Invoices ({filteredData.drillDownRecords.length})</span>
          </button>

          <button
            onClick={loadData}
            title="Refresh Data"
            className="p-1.5 border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 rounded-lg shadow-2xs transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Dynamic Filter Bar */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-2xs space-y-3">
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 font-semibold text-slate-800">
            <Filter className="w-3.5 h-3.5 text-slate-500" />
            <span>Interactive Chart Filters</span>
            {hasActiveFilters && (
              <span className="text-[10px] bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-full font-mono font-medium">
                Active Filter Applied
              </span>
            )}
          </div>

          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              className="text-[11px] text-rose-600 hover:text-rose-800 font-medium flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3 h-3" />
              Reset All Filters
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* 1. Period Selector */}
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Filing Period / Month
            </label>
            <select
              value={selectedPeriod}
              onChange={(e) => {
                const val = e.target.value;
                setSelectedPeriod(val);
                if (val !== "ALL" && onPeriodChange) {
                  onPeriodChange(val);
                }
              }}
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 cursor-pointer"
            >
              <option value="ALL">All Filing Periods</option>
              {selectedPeriod !== "ALL" &&
                !filteredData.filterOptions.periods.includes(selectedPeriod) && (
                  <option value={selectedPeriod}>{selectedPeriod}</option>
                )}
              {filteredData.filterOptions.periods.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          {/* 2. Supplier Selector */}
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Filter by Vendor / Supplier
            </label>
            <select
              value={selectedSupplierGstin}
              onChange={(e) => setSelectedSupplierGstin(e.target.value)}
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 cursor-pointer"
            >
              <option value="ALL">All Suppliers ({filteredData.filterOptions.suppliers.length})</option>
              {filteredData.filterOptions.suppliers.map((s) => (
                <option key={s.gstin} value={s.gstin}>
                  {s.name} ({s.gstin})
                </option>
              ))}
            </select>
          </div>

          {/* 3. Status Selector */}
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Reconciliation Match Status
            </label>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 cursor-pointer"
            >
              <option value="ALL">All Match Statuses</option>
              <option value="MATCHED">Matched Only</option>
              <option value="VALUE_MISMATCH">Value Mismatches</option>
              <option value="MISSING_IN_2B">Missing in GSTR-2B</option>
              <option value="IN_BOOKS_ONLY">In Books Only</option>
            </select>
          </div>

          {/* 4. Discrepancy Category Selector */}
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Discrepancy Category
            </label>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 cursor-pointer"
            >
              <option value="ALL">All Discrepancy Types</option>
              {filteredData.filterOptions.categories
                .filter((c) => c.value !== "ALL")
                .map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
            </select>
          </div>
        </div>
      </div>

      {/* Grid Row 1: Donut (Reconciliation Overview) + Line/Area Chart (Monthly Trends) */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        <div className="lg:col-span-2">
          <ReconciliationDonutChart
            data={filteredData.statusDistribution}
            totalInvoices={filteredData.summary.totalInvoices}
            matchRate={filteredData.summary.matchRate}
            onDrillDown={handleDrillDownStatus}
          />
        </div>
        <div className="lg:col-span-3">
          <ReconciliationTrendsChart
            data={filteredData.monthlyTrends}
            onSelectPeriod={handleDrillDownPeriod}
          />
        </div>
      </div>

      {/* Grid Row 2: ITC Analysis & Exposure Flow */}
      <ItcAnalysisCard
        data={filteredData.itcAnalysis}
        onDrillDown={handleDrillDownStatus}
      />

      {/* Grid Row 3: Supplier Performance Bar Chart + Discrepancy Category Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <SupplierPerformanceChart
          data={filteredData.supplierPerformance}
          onSelectSupplier={handleDrillDownSupplier}
        />
        <DiscrepancyCategoryChart
          data={filteredData.discrepancyCategories}
          onSelectCategory={handleDrillDownCategory}
        />
      </div>

      {/* Drill-Down Modal */}
      <DrillDownModal
        isOpen={drillDownModalOpen}
        onClose={() => setDrillDownModalOpen(false)}
        title={drillDownTitle}
        subtitle={drillDownSubtitle}
        records={drillDownRecords}
      />
    </section>
  );
}
