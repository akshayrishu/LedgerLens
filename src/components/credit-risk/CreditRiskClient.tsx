"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Download,
  Loader2,
  AlertCircle,
  CheckCircle2,
  GitCompare,
  ArrowRight,
  X,
} from "lucide-react";
import ClientSelector from "@/components/ClientSelector";
import ReturnPeriodSelector from "@/components/ReturnPeriodSelector";
import { useReturnPeriod } from "@/lib/use-return-period";
import VendorRiskDrawer from "./VendorRiskDrawer";
import type {
  CreditRiskResponse,
  RiskTier,
  VendorRiskProfile,
} from "@/types/credit-risk";

type TierFilter = "ALL" | RiskTier;

function formatINR(val?: number | null): string {
  if (val === null || val === undefined) return "₹0";
  return "₹" + Math.round(val).toLocaleString("en-IN");
}

const TIER_STYLES: Record<
  RiskTier,
  { pill: string; dot: string }
> = {
  "High Risk": {
    pill: "bg-rose-50/90 border-rose-200/90 text-rose-800",
    dot: "bg-rose-500",
  },
  "Watch-list": {
    pill: "bg-amber-50/90 border-amber-200/90 text-amber-900",
    dot: "bg-amber-500",
  },
  Reliable: {
    pill: "bg-emerald-50/90 border-emerald-200/90 text-emerald-800",
    dot: "bg-emerald-500",
  },
};

const CONCENTRATION_COLORS = [
  { bar: "bg-slate-800", dot: "bg-slate-800" },
  { bar: "bg-slate-400", dot: "bg-slate-400" },
  { bar: "bg-slate-300", dot: "bg-slate-300" },
  { bar: "bg-slate-200", dot: "bg-slate-200" },
];

export default function CreditRiskClient() {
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

  const [data, setData] = useState<CreditRiskResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [tierFilter, setTierFilter] = useState<TierFilter>("ALL");
  const [selectedVendor, setSelectedVendor] =
    useState<VendorRiskProfile | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    showFollowUpsLink?: boolean;
  } | null>(null);

  function showToast(message: string, showFollowUpsLink = false) {
    setToast({ message, showFollowUpsLink });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4500);
  }

  async function loadCreditRisk() {
    try {
      setLoading(true);
      setErrorMessage(null);
      const params = new URLSearchParams();
      if (clientName) params.set("clientName", clientName);
      if (returnPeriod) params.set("returnPeriod", returnPeriod);

      const res = await fetch(`/api/credit-risk?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();

      if (!res.ok) {
        setErrorMessage(json.error || "Failed to load credit risk metrics");
        return;
      }

      setData(json);
    } catch (err: any) {
      setErrorMessage(err?.message || "Failed to load credit risk data");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCreditRisk();
  }, [clientName, returnPeriod]);

  const vendors = data?.vendors || [];
  const kpis = data?.kpis || {
    totalItcExposed: 0,
    highRiskVendors: 0,
    recommendedHold: 0,
    rule37aWatchlist: 0,
  };
  const concentration = data?.concentration || [];

  const tierCounts = useMemo(() => {
    return {
      ALL: vendors.length,
      "High Risk": vendors.filter((v) => v.riskTier === "High Risk").length,
      "Watch-list": vendors.filter((v) => v.riskTier === "Watch-list").length,
      Reliable: vendors.filter((v) => v.riskTier === "Reliable").length,
    };
  }, [vendors]);

  const filteredVendors = useMemo(() => {
    if (tierFilter === "ALL") return vendors;
    return vendors.filter((v) => v.riskTier === tierFilter);
  }, [vendors, tierFilter]);

  // Build monochrome concentration bar segments (top 3 + optional Others)
  const concentrationDisplay = useMemo(() => {
    if (concentration.length === 0 || kpis.totalItcExposed <= 0) {
      return {
        headline: "No active ITC exposure",
        segments: [] as Array<{
          label: string;
          sharePct: number;
          barClass: string;
          dotClass: string;
        }>,
      };
    }

    const topSegments = concentration.slice(0, 3);
    const segments = topSegments.map((seg, idx) => ({
      label: seg.supplierName,
      sharePct: seg.sharePct,
      barClass: CONCENTRATION_COLORS[idx].bar,
      dotClass: CONCENTRATION_COLORS[idx].dot,
    }));

    if (concentration.length > 3) {
      const topSum = topSegments.reduce((s, c) => s + c.sharePct, 0);
      const othersPct = Math.max(0, 100 - topSum);
      if (othersPct > 0) {
        segments.push({
          label: `Others (${concentration.length - 3})`,
          sharePct: othersPct,
          barClass: CONCENTRATION_COLORS[3].bar,
          dotClass: CONCENTRATION_COLORS[3].dot,
        });
      }
    }

    let headline = "No active ITC exposure";
    if (concentration.length === 1) {
      headline = `Top vendor accounts for ${concentration[0].sharePct}% of total ITC at risk`;
    } else {
      const top2Share = Math.min(
        100,
        concentration[0].sharePct + concentration[1].sharePct
      );
      headline = `Top 2 vendors account for ${top2Share}% of total ITC at risk`;
    }

    return { headline, segments };
  }, [concentration, kpis.totalItcExposed]);

  function handleExportHoldAdvisory() {
    if (filteredVendors.length === 0) return;

    const headers = [
      "Supplier Name",
      "GSTIN",
      "Compliance Score",
      "ITC at Risk (INR)",
      "Recommended Hold (INR)",
      "Risk Tier",
      "Rule 37A Status",
    ];

    const escapeCsv = (val: string | number) =>
      `"${String(val).replace(/"/g, '""')}"`;

    const rows = filteredVendors.map((v) => [
      escapeCsv(v.supplierName),
      escapeCsv(v.gstin),
      `${v.complianceScore}/100`,
      v.itcAtRisk,
      v.recommendedHold,
      escapeCsv(v.riskTier),
      escapeCsv(
        v.rule37aRisk
          ? `180-Day Clock Active (${v.rule37aMaxAgeDays}d)`
          : "Clear"
      ),
    ]);

    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute(
      "download",
      `LedgerLens_Hold_Advisory_${returnPeriod.replace(/\s+/g, "_")}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  const filterTabs: Array<{ key: TierFilter; label: string; count: number }> = [
    { key: "ALL", label: "All", count: tierCounts.ALL },
    { key: "High Risk", label: "High Risk", count: tierCounts["High Risk"] },
    { key: "Watch-list", label: "Watch-list", count: tierCounts["Watch-list"] },
    { key: "Reliable", label: "Reliable", count: tierCounts.Reliable },
  ];

  return (
    <div className="flex-1 flex flex-col bg-slate-50 min-h-screen overflow-y-auto font-sans antialiased">
      {/* Header */}
      <header className="px-8 pt-7 pb-5 border-b border-slate-200/70 bg-white">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Supplier Credit Risk
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Monitor vendor compliance scores, Rule 37A reversal risk, and
            recommended GST payment holds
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
              Total ITC Exposed
            </p>
            <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
              {formatINR(kpis.totalItcExposed)}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
            <p className="text-xs font-medium text-slate-500">
              High-Risk Vendors
            </p>
            <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
              {kpis.highRiskVendors}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
            <p className="text-xs font-medium text-slate-500">
              Recommended Hold
            </p>
            <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
              {formatINR(kpis.recommendedHold)}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
            <p className="text-xs font-medium text-slate-500">
              Rule 37A Watchlist
            </p>
            <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
              {kpis.rule37aWatchlist}
            </p>
          </div>
        </div>

        {/* Risk Concentration Card */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
          <p className="text-xs text-slate-600">
            <strong className="font-semibold text-slate-900">
              Risk Concentration:
            </strong>{" "}
            {concentrationDisplay.headline}
          </p>

          <div className="mt-3 h-2.5 w-full rounded-full bg-slate-100 overflow-hidden flex">
            {concentrationDisplay.segments.map((seg, idx) => (
              <div
                key={`${seg.label}-${idx}`}
                className={`${seg.barClass} h-full transition-all duration-300 border-r border-white/60 last:border-r-0`}
                style={{ width: `${Math.max(seg.sharePct, 1)}%` }}
                title={`${seg.label}: ${seg.sharePct}%`}
              />
            ))}
          </div>

          {concentrationDisplay.segments.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-600">
              {concentrationDisplay.segments.map((seg, idx) => (
                <div
                  key={`${seg.label}-legend-${idx}`}
                  className="inline-flex items-center gap-1.5"
                >
                  <span
                    className={`w-2 h-2 rounded-full ${seg.dotClass} shrink-0`}
                  />
                  <span>{seg.label}</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {seg.sharePct}%
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Vendor Compliance Table Card */}
        <div className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden">
          {/* Filter Tabs + Export Hold Advisory */}
          <div className="px-5 py-3.5 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              {filterTabs.map((tab) => {
                const active = tierFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setTierFilter(tab.key)}
                    className={`px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer tabular-nums ${
                      active
                        ? "bg-slate-900 text-white font-semibold shadow-2xs"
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
              onClick={handleExportHoldAdvisory}
              disabled={filteredVendors.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 shadow-2xs transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>Export Hold Advisory</span>
            </button>
          </div>

          {/* Table or Empty State */}
          {loading ? (
            <div className="py-16 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-slate-600" />
              <span>Evaluating vendor compliance & ITC exposure...</span>
            </div>
          ) : !data?.hasRuns || vendors.length === 0 ? (
            <div className="py-16 px-6 text-center max-w-md mx-auto space-y-3">
              <div className="w-10 h-10 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center mx-auto">
                <GitCompare className="w-5 h-5 text-slate-400" />
              </div>
              <h3 className="text-sm font-semibold text-slate-900">
                No reconciliation runs found yet
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Run invoice-to-GSTR-2B matching in Reconciliation to calculate
                vendor compliance scores, Rule 37A clocks, and recommended holds.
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
          ) : filteredVendors.length === 0 ? (
            <div className="py-14 px-6 text-center space-y-2">
              <p className="text-xs font-medium text-slate-600">
                No vendors in the &ldquo;{tierFilter}&rdquo; tier.
              </p>
              <button
                type="button"
                onClick={() => setTierFilter("ALL")}
                className="text-xs font-semibold text-slate-900 underline underline-offset-2 cursor-pointer"
              >
                Show all vendors
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/70 border-b border-slate-200/80 text-slate-500 uppercase tracking-wider text-[11px] font-semibold">
                  <tr>
                    <th className="py-3.5 px-5">Supplier & GSTIN</th>
                    <th className="py-3.5 px-4">Compliance Score</th>
                    <th className="py-3.5 px-4 text-right">ITC at Risk (₹)</th>
                    <th className="py-3.5 px-4 text-right">Recommended Hold</th>
                    <th className="py-3.5 px-4">Risk Tier</th>
                    <th className="py-3.5 px-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredVendors.map((vendor) => {
                    const tierStyle = TIER_STYLES[vendor.riskTier];
                    return (
                      <tr
                        key={vendor.gstin}
                        className="hover:bg-slate-50/60 transition-colors"
                      >
                        {/* SUPPLIER & GSTIN */}
                        <td className="py-3.5 px-5 min-w-[220px]">
                          <p className="font-semibold text-slate-900 leading-tight">
                            {vendor.supplierName}
                          </p>
                          <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                            {vendor.gstin}
                          </p>
                        </td>

                        {/* COMPLIANCE SCORE */}
                        <td className="py-3.5 px-4 font-medium text-slate-800 tabular-nums">
                          {vendor.complianceScore}/100
                        </td>

                        {/* ITC AT RISK (₹) */}
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                          {formatINR(vendor.itcAtRisk)}
                        </td>

                        {/* RECOMMENDED HOLD */}
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                          {formatINR(vendor.recommendedHold)}
                        </td>

                        {/* RISK TIER */}
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-medium shadow-2xs ${tierStyle.pill}`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${tierStyle.dot}`}
                            />
                            <span>{vendor.riskTier}</span>
                          </span>
                        </td>

                        {/* ACTION */}
                        <td className="py-3.5 px-5 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedVendor(vendor)}
                            className="inline-flex items-center justify-center px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-[11px] font-semibold shadow-2xs transition-colors cursor-pointer"
                          >
                            View Profile
                          </button>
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

      {/* Vendor Risk Profile Slide-Over Drawer */}
      <VendorRiskDrawer
        vendor={selectedVendor}
        onClose={() => setSelectedVendor(null)}
        onEscalated={({ escalatedCount, unresolvedCount, supplierName }) => {
          if (typeof unresolvedCount === "number") {
            window.dispatchEvent(
              new CustomEvent("follow-ups-updated", {
                detail: { count: unresolvedCount },
              })
            );
          }
          setSelectedVendor(null);
          showToast(
            `Moved ${escalatedCount} ${
              escalatedCount === 1 ? "invoice" : "invoices"
            } for ${supplierName} to Follow-ups`,
            true
          );
          loadCreditRisk();
        }}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 bg-slate-900 text-white text-xs font-medium px-4 py-2.5 rounded-xl shadow-lg border border-slate-800">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast.message}</span>
          {toast.showFollowUpsLink && (
            <Link
              href="/dashboard/follow-ups"
              className="ml-1 text-emerald-300 hover:text-emerald-200 underline underline-offset-2"
            >
              Open Follow-ups
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
