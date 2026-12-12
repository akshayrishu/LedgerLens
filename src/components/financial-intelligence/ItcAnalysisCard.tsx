"use client";

import React from "react";
import { ItcAnalysisData } from "@/types/financial-intelligence";
import { formatINR } from "./export-utils";
import {
  TrendingUp,
  TrendingDown,
  ShieldCheck,
  AlertOctagon,
  Scale,
  ArrowRight,
  Info,
} from "lucide-react";

interface ItcAnalysisCardProps {
  data: ItcAnalysisData;
  onDrillDown: (status: string, label: string) => void;
}

export default function ItcAnalysisCard({
  data,
  onDrillDown,
}: ItcAnalysisCardProps) {
  const {
    totalPurchaseItc,
    gstr2bItc,
    matchedClaimableItc,
    unresolvedExposure,
    estimatedBlockedItc,
    periodComparison,
  } = data;

  const maxVal = Math.max(totalPurchaseItc, gstr2bItc, 1);
  const purchasePct = Math.min(100, Math.round((totalPurchaseItc / maxVal) * 100));
  const gstr2bPct = Math.min(100, Math.round((gstr2bItc / maxVal) * 100));
  const claimablePct = Math.min(
    100,
    Math.round((matchedClaimableItc / maxVal) * 100)
  );
  const exposurePct = Math.min(
    100,
    Math.round((unresolvedExposure / maxVal) * 100)
  );

  return (
    <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-2xs flex flex-col justify-between">
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-slate-900 tracking-tight">
              Input Tax Credit (ITC) Exposure & Flow
            </h3>
            <span className="text-[10px] bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-full font-medium">
              Section 16 / Rule 36(4)
            </span>
          </div>

          <div className="text-[11px] text-slate-400 font-mono">
            Comparing: {periodComparison.currentPeriod} vs{" "}
            {periodComparison.previousPeriod}
          </div>
        </div>
        <p className="text-xs text-slate-500 mb-4 font-normal">
          Accurate breakdown of purchase book credit vs GST portal eligibility.
          Never assume unverified entries as claimable.
        </p>

        {/* 4 Major Financial Metric Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
          {/* 1. Total Purchase Register */}
          <div className="p-3 bg-slate-50/70 border border-slate-200 rounded-lg">
            <span className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold block">
              Purchase Register ITC
            </span>
            <span className="text-base font-bold font-mono text-slate-900 mt-1 block">
              {formatINR(totalPurchaseItc)}
            </span>
            <span className="text-[10px] text-slate-400 mt-0.5 block">
              Books Recorded
            </span>
          </div>

          {/* 2. GSTR-2B Available */}
          <div className="p-3 bg-slate-50/70 border border-slate-200 rounded-lg">
            <span className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold block">
              GSTR-2B Portal ITC
            </span>
            <span className="text-base font-bold font-mono text-slate-900 mt-1 block">
              {formatINR(gstr2bItc)}
            </span>
            <span className="text-[10px] text-slate-400 mt-0.5 block">
              Auto-drafted by GSTN
            </span>
          </div>

          {/* 3. Confirmed Claimable */}
          <button
            onClick={() => onDrillDown("MATCHED", "Confirmed Claimable ITC")}
            className="p-3 bg-emerald-50/80 hover:bg-emerald-100/70 border border-emerald-200 rounded-lg text-left transition-colors cursor-pointer group shadow-2xs"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-wider text-emerald-800 font-bold block">
                Claimable ITC
              </span>
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            </div>
            <span className="text-base font-bold font-mono text-emerald-700 mt-1 block">
              {formatINR(matchedClaimableItc)}
            </span>
            <span className="text-[10px] text-emerald-600 flex items-center gap-0.5 mt-0.5 font-medium">
              <span>View matched invoices</span>
              <ArrowRight className="w-2.5 h-2.5 group-hover:translate-x-0.5 transition-transform" />
            </span>
          </button>

          {/* 4. At-Risk / Unresolved */}
          <button
            onClick={() =>
              onDrillDown("VALUE_MISMATCH", "At-Risk / Unresolved ITC Exposure")
            }
            className="p-3 bg-rose-50/80 hover:bg-rose-100/70 border border-rose-200 rounded-lg text-left transition-colors cursor-pointer group shadow-2xs"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-wider text-rose-800 font-bold block">
                Credit at Risk
              </span>
              <AlertOctagon className="w-3.5 h-3.5 text-rose-600" />
            </div>
            <span className="text-base font-bold font-mono text-rose-700 mt-1 block">
              {formatINR(unresolvedExposure)}
            </span>
            <span className="text-[10px] text-rose-600 flex items-center gap-0.5 mt-0.5 font-medium">
              <span>View at-risk items</span>
              <ArrowRight className="w-2.5 h-2.5 group-hover:translate-x-0.5 transition-transform" />
            </span>
          </button>
        </div>

        {/* Comparative Visual Bars */}
        <div className="space-y-2.5 p-4 bg-slate-50/60 rounded-xl border border-slate-100">
          <div>
            <div className="flex justify-between text-xs mb-1 font-medium text-slate-700">
              <span>Purchase Books Credit</span>
              <span className="font-mono">{formatINR(totalPurchaseItc)}</span>
            </div>
            <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
              <div
                style={{ width: `${purchasePct}%` }}
                className="h-full bg-slate-700 rounded-full transition-all duration-300"
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1 font-medium text-slate-700">
              <span>GSTR-2B Portal Credit</span>
              <span className="font-mono">{formatINR(gstr2bItc)}</span>
            </div>
            <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
              <div
                style={{ width: `${gstr2bPct}%` }}
                className="h-full bg-indigo-500 rounded-full transition-all duration-300"
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1 font-medium text-emerald-800">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Confirmed Eligible Match (Claimable)
              </span>
              <span className="font-mono font-bold">
                {formatINR(matchedClaimableItc)} ({claimablePct}%)
              </span>
            </div>
            <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
              <div
                style={{ width: `${claimablePct}%` }}
                className="h-full bg-emerald-500 rounded-full transition-all duration-300"
              />
            </div>
          </div>
        </div>

        {/* Period-over-Period Delta strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-4 pt-3 border-t border-slate-100">
          <div className="flex items-center justify-between p-2 rounded-lg bg-white border border-slate-100">
            <span className="text-[11px] text-slate-500">Claimable ITC Δ</span>
            <div className="flex items-center gap-1 font-mono text-xs font-semibold">
              {periodComparison.claimableChange >= 0 ? (
                <span className="text-emerald-600 flex items-center">
                  <TrendingUp className="w-3 h-3 mr-0.5" />+
                  {formatINR(periodComparison.claimableChange)} (
                  {periodComparison.claimableChangePct}%)
                </span>
              ) : (
                <span className="text-rose-600 flex items-center">
                  <TrendingDown className="w-3 h-3 mr-0.5" />
                  {formatINR(periodComparison.claimableChange)} (
                  {periodComparison.claimableChangePct}%)
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between p-2 rounded-lg bg-white border border-slate-100">
            <span className="text-[11px] text-slate-500">Credit Risk Δ</span>
            <div className="flex items-center gap-1 font-mono text-xs font-semibold">
              {periodComparison.riskChange <= 0 ? (
                <span className="text-emerald-600 flex items-center">
                  <TrendingDown className="w-3 h-3 mr-0.5" />
                  {formatINR(periodComparison.riskChange)}
                </span>
              ) : (
                <span className="text-rose-600 flex items-center">
                  <TrendingUp className="w-3 h-3 mr-0.5" />+
                  {formatINR(periodComparison.riskChange)}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between p-2 rounded-lg bg-white border border-slate-100">
            <span className="text-[11px] text-slate-500">Match Rate Δ</span>
            <div className="flex items-center gap-1 font-mono text-xs font-semibold">
              {periodComparison.matchRateChange >= 0 ? (
                <span className="text-emerald-600 flex items-center">
                  <TrendingUp className="w-3 h-3 mr-0.5" />+
                  {periodComparison.matchRateChange}%
                </span>
              ) : (
                <span className="text-rose-600 flex items-center">
                  <TrendingDown className="w-3 h-3 mr-0.5" />
                  {periodComparison.matchRateChange}%
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="pt-3 border-t border-slate-100 flex items-center gap-1.5 text-[11px] text-slate-400 mt-2">
        <Info className="w-3 h-3 shrink-0" />
        <span>
          Distinguishes verified 2B credit from estimated book value. Only
          matched items should be filed in GSTR-3B Table 4(A)(5).
        </span>
      </div>
    </div>
  );
}
