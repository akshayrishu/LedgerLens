"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  X,
  AlertCircle,
  Loader2,
  RefreshCw,
  ArrowRight,
  Download,
  Sparkles,
} from "lucide-react";
import type { VendorRiskProfile } from "@/types/credit-risk";

interface VendorRiskDrawerProps {
  vendor: VendorRiskProfile | null;
  onClose: () => void;
  onEscalated: (payload: {
    escalatedCount: number;
    unresolvedCount?: number;
    supplierName: string;
  }) => void;
}

function formatINR(val?: number | null): string {
  if (val === null || val === undefined) return "₹0";
  return "₹" + Math.round(val).toLocaleString("en-IN");
}

export default function VendorRiskDrawer({
  vendor,
  onClose,
  onEscalated,
}: VendorRiskDrawerProps) {
  const [bullets, setBullets] = useState<string[]>([]);
  const [advisoryLoading, setAdvisoryLoading] = useState(false);
  const [advisoryError, setAdvisoryError] = useState<string | null>(null);
  const [escalating, setEscalating] = useState(false);
  const [escalateError, setEscalateError] = useState<string | null>(null);

  const reqCounterRef = useRef(0);

  useEffect(() => {
    if (!vendor) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [vendor, onClose]);

  async function fetchAdvisory(targetVendor: VendorRiskProfile) {
    const reqId = ++reqCounterRef.current;
    setAdvisoryLoading(true);
    setAdvisoryError(null);
    setBullets([]);

    try {
      const res = await fetch("/api/credit-risk/advisory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gstin: targetVendor.gstin,
          supplierName: targetVendor.supplierName,
          complianceScore: targetVendor.complianceScore,
          itcAtRisk: targetVendor.itcAtRisk,
          recommendedHold: targetVendor.recommendedHold,
          rule37aRisk: targetVendor.rule37aRisk,
          rule37aMaxAgeDays: targetVendor.rule37aMaxAgeDays,
          discrepancyCount: targetVendor.discrepancyCount,
          invoices: targetVendor.invoices,
        }),
      });

      const data = await res.json();
      if (reqId !== reqCounterRef.current) return;

      if (!res.ok) {
        setAdvisoryError(data.error || "Failed to generate AI risk advisory");
        return;
      }

      setBullets(Array.isArray(data.bullets) ? data.bullets : []);
    } catch (err: any) {
      if (reqId !== reqCounterRef.current) return;
      setAdvisoryError(err?.message || "Failed to connect to AI advisory");
    } finally {
      if (reqId === reqCounterRef.current) {
        setAdvisoryLoading(false);
      }
    }
  }

  useEffect(() => {
    if (!vendor) return;
    setEscalateError(null);
    fetchAdvisory(vendor);
  }, [vendor]);

  if (!vendor) return null;

  async function handleMoveToFollowUps() {
    if (!vendor) return;
    setEscalating(true);
    setEscalateError(null);

    try {
      const res = await fetch("/api/credit-risk/escalate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gstin: vendor.gstin,
          itemIds: vendor.unresolvedItemIds,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setEscalateError(data.error || "Failed to move items to Follow-ups");
        return;
      }

      onEscalated({
        escalatedCount: data.escalatedCount ?? vendor.unresolvedItemIds.length,
        unresolvedCount: data.unresolvedCount,
        supplierName: vendor.supplierName,
      });
    } catch (err: any) {
      setEscalateError(err?.message || "Failed to move items to Follow-ups");
    } finally {
      setEscalating(false);
    }
  }

  function handleExportBrief() {
    if (!vendor) return;
    const lines = [
      `LEDGERLENS — SUPPLIER CREDIT RISK BRIEF`,
      `Generated: ${new Date().toLocaleString("en-IN")}`,
      `------------------------------------------------------------`,
      `Supplier Name     : ${vendor.supplierName}`,
      `GSTIN             : ${vendor.gstin}`,
      `Risk Tier         : ${vendor.riskTier}`,
      `Compliance Score  : ${vendor.complianceScore} / 100`,
      `Match Rate        : ${vendor.matchRate}% (${vendor.matchedCount}/${vendor.totalCount} matched)`,
      `Total Discrepancies: ${vendor.discrepancyCount} (${vendor.unresolvedCount} unresolved)`,
      `ITC at Risk       : ${formatINR(vendor.itcAtRisk)}`,
      `Recommended Hold  : ${formatINR(vendor.recommendedHold)}`,
      `Rule 37A Status   : ${
        vendor.rule37aRisk
          ? `Active (180-Day Clock • Oldest unfiled: ${vendor.rule37aMaxAgeDays} days)`
          : "No active Rule 37A unfiled exposure"
      }`,
      ``,
      `AI RISK ADVISORY`,
      ...(bullets.length > 0
        ? bullets.map((b, i) => `${i + 1}. ${b}`)
        : ["No AI bullets generated yet."]),
      ``,
      `INVOICE HISTORY (${vendor.invoices.length})`,
      ...vendor.invoices.map(
        (inv) =>
          `- ${inv.invoiceNumber || "N/A"} | ${inv.returnPeriod} | ${inv.matchStatus} | Diff: ${formatINR(
            inv.taxDifference
          )} | Follow-up: ${inv.followUpStatus}`
      ),
    ];

    const blob = new Blob([lines.join("\n")], {
      type: "text/plain;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute(
      "download",
      `LedgerLens_Risk_Brief_${vendor.gstin}.txt`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/20 backdrop-blur-[1px] transition-opacity"
      />

      {/* Slide-over drawer */}
      <aside className="relative z-10 w-full max-w-[440px] bg-white border-l border-slate-200 shadow-2xl flex flex-col h-full">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-200/80 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900 tracking-tight">
              Vendor Risk Profile
            </h2>
            <p className="text-xs text-slate-500 mt-1 truncate">
              {vendor.supplierName} •{" "}
              <span className="font-mono text-slate-600">{vendor.gstin}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {/* Compliance Score Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs space-y-3">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-semibold text-slate-700">
                Compliance Score:
              </span>
              <span className="text-sm font-bold text-slate-900 tabular-nums">
                {vendor.complianceScore} / 100
              </span>
            </div>

            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden border border-slate-200/60">
              <div
                className="h-full bg-slate-800 rounded-full transition-all duration-300"
                style={{ width: `${vendor.complianceScore}%` }}
              />
            </div>

            <p className="text-[11px] text-slate-500 tabular-nums">
              Match Rate: <strong className="text-slate-700">{vendor.matchRate}%</strong>{" "}
              • Total Discrepancies:{" "}
              <strong className="text-slate-700">{vendor.discrepancyCount}</strong>
              {vendor.unresolvedCount > 0 && (
                <>
                  {" "}
                  • Unresolved:{" "}
                  <strong className="text-slate-900">{vendor.unresolvedCount}</strong>
                </>
              )}
            </p>
          </div>

          {/* Rule 37A Conditional Alert Pill */}
          {vendor.rule37aRisk && (
            <div className="bg-rose-50/90 border border-rose-200 text-rose-800 rounded-xl px-3.5 py-2.5 text-xs font-medium flex items-center justify-between gap-2">
              <span>Rule 37A Reversal Risk • 180-Day Clock Active</span>
              {vendor.rule37aMaxAgeDays > 0 && (
                <span className="text-[11px] font-mono font-semibold text-rose-700 shrink-0 tabular-nums">
                  {vendor.rule37aMaxAgeDays}d
                </span>
              )}
            </div>
          )}

          {/* Exposure Quick Row */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-slate-50/70 border border-slate-200/80 rounded-xl p-3">
              <p className="text-[11px] text-slate-500 font-medium">
                ITC at Risk
              </p>
              <p className="text-base font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                {formatINR(vendor.itcAtRisk)}
              </p>
            </div>
            <div className="bg-slate-50/70 border border-slate-200/80 rounded-xl p-3">
              <p className="text-[11px] text-slate-500 font-medium">
                Recommended Hold
              </p>
              <p className="text-base font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                {formatINR(vendor.recommendedHold)}
              </p>
            </div>
          </div>

          {/* AI Risk Advisory Box */}
          <div className="bg-slate-50/70 border border-slate-200/90 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-slate-600" />
                <h3 className="text-xs font-bold text-slate-900">
                  AI Risk Advisory
                </h3>
              </div>
              <button
                type="button"
                onClick={() => fetchAdvisory(vendor)}
                disabled={advisoryLoading}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-900 disabled:opacity-40 cursor-pointer"
              >
                <RefreshCw
                  className={`w-3 h-3 ${advisoryLoading ? "animate-spin" : ""}`}
                />
                <span>Refresh</span>
              </button>
            </div>

            {advisoryLoading ? (
              <div className="space-y-2.5 py-1">
                <div className="flex items-center gap-2 text-[11px] text-slate-500">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-700" />
                  <span>Analyzing vendor compliance & ITC exposure...</span>
                </div>
                <div className="space-y-2 animate-pulse pt-1">
                  <div className="h-3 bg-slate-200/80 rounded w-11/12" />
                  <div className="h-3 bg-slate-200/70 rounded w-full" />
                  <div className="h-3 bg-slate-200/60 rounded w-4/5" />
                </div>
              </div>
            ) : advisoryError ? (
              <div className="flex items-start gap-2 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{advisoryError}</span>
              </div>
            ) : (
              <ul className="space-y-2.5 text-xs text-slate-700 leading-relaxed">
                {bullets.map((bullet, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-slate-500 shrink-0" />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {escalateError && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{escalateError}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50/70 flex items-center gap-3">
          <button
            type="button"
            onClick={handleMoveToFollowUps}
            disabled={escalating || vendor.unresolvedItemIds.length === 0}
            title={
              vendor.unresolvedItemIds.length === 0
                ? "No unresolved discrepancies to escalate"
                : "Flag unresolved invoices and move to Follow-ups"
            }
            className="flex-1 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold py-2.5 px-4 rounded-lg shadow-2xs transition-colors inline-flex items-center justify-center gap-1.5 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
          >
            {escalating ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Moving...</span>
              </>
            ) : (
              <>
                <span>Move to Follow-ups</span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-300" />
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleExportBrief}
            className="bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 text-xs font-semibold py-2.5 px-4 rounded-lg shadow-2xs transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Export Brief</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
