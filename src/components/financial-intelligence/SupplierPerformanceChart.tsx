"use client";

import React, { useState } from "react";
import { SupplierPerformancePoint } from "@/types/financial-intelligence";
import { formatINR } from "./export-utils";
import { ArrowUpDown, MousePointerClick, ShieldAlert, CheckCircle2 } from "lucide-react";

interface SupplierPerformanceChartProps {
  data: SupplierPerformancePoint[];
  onSelectSupplier: (gstin: string, name: string) => void;
}

export default function SupplierPerformanceChart({
  data,
  onSelectSupplier,
}: SupplierPerformanceChartProps) {
  const [sortBy, setSortBy] = useState<"risk" | "invoices" | "matchRate">("risk");
  const [hoveredGstin, setHoveredGstin] = useState<string | null>(null);

  // Sort data accordingly
  const sortedSuppliers = [...data].sort((a, b) => {
    if (sortBy === "risk") {
      return (b.taxDifference || 0) - (a.taxDifference || 0);
    }
    if (sortBy === "invoices") {
      return b.totalInvoices - a.totalInvoices;
    }
    if (sortBy === "matchRate") {
      return a.matchRate - b.matchRate; // lowest match rate first (most problematic)
    }
    return 0;
  });

  const displayedSuppliers = sortedSuppliers.slice(0, 7); // top 7 suppliers for clean display
  const maxInvoices = Math.max(...data.map((d) => d.totalInvoices), 1);

  return (
    <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-2xs flex flex-col justify-between">
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-slate-900 tracking-tight">
              Supplier Performance Analysis
            </h3>
            <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-medium">
              Vendor Reliability
            </span>
          </div>

          {/* Sort Controls */}
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <span className="text-[11px] text-slate-400 flex items-center gap-1">
              <ArrowUpDown className="w-3 h-3" />
              Sort:
            </span>
            <button
              onClick={() => setSortBy("risk")}
              className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                sortBy === "risk"
                  ? "bg-slate-100 text-slate-900 border border-slate-300 shadow-2xs"
                  : "hover:bg-slate-50 text-slate-600"
              }`}
            >
              Highest Risk (₹)
            </button>
            <button
              onClick={() => setSortBy("invoices")}
              className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                sortBy === "invoices"
                  ? "bg-slate-100 text-slate-900 border border-slate-300 shadow-2xs"
                  : "hover:bg-slate-50 text-slate-600"
              }`}
            >
              Invoice Volume
            </button>
            <button
              onClick={() => setSortBy("matchRate")}
              className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                sortBy === "matchRate"
                  ? "bg-slate-100 text-slate-900 border border-slate-300 shadow-2xs"
                  : "hover:bg-slate-50 text-slate-600"
              }`}
            >
              Lowest Match %
            </button>
          </div>
        </div>
        <p className="text-xs text-slate-500 mb-4 font-normal">
          Comparative compliance and reconciliation rate by supplier. Click any vendor to inspect invoices.
        </p>

        {/* Suppliers Bar List */}
        <div className="space-y-3.5">
          {displayedSuppliers.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs">
              No supplier reconciliation records available yet.
            </div>
          ) : (
            displayedSuppliers.map((supplier) => {
              const isHovered = hoveredGstin === supplier.gstin;
              const matchedPct =
                supplier.totalInvoices > 0
                  ? (supplier.matchedCount / supplier.totalInvoices) * 100
                  : 0;
              const mismatchPct =
                supplier.totalInvoices > 0
                  ? (supplier.mismatchCount / supplier.totalInvoices) * 100
                  : 0;
              const missingPct =
                supplier.totalInvoices > 0
                  ? (supplier.missingCount / supplier.totalInvoices) * 100
                  : 0;

              return (
                <div
                  key={supplier.gstin}
                  onClick={() =>
                    onSelectSupplier(supplier.gstin, supplier.supplierName)
                  }
                  onMouseEnter={() => setHoveredGstin(supplier.gstin)}
                  onMouseLeave={() => setHoveredGstin(null)}
                  className={`p-2.5 rounded-lg border transition-all cursor-pointer ${
                    isHovered
                      ? "bg-slate-50/90 border-slate-300 shadow-2xs scale-[1.005]"
                      : "bg-white border-slate-100 hover:border-slate-200"
                  }`}
                >
                  {/* Top info row */}
                  <div className="flex items-center justify-between text-xs mb-1.5 gap-2">
                    <div className="min-w-0">
                      <span className="font-semibold text-slate-900 truncate block">
                        {supplier.supplierName}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {supplier.gstin} • {supplier.totalInvoices} invoice
                        {supplier.totalInvoices === 1 ? "" : "s"}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 text-right">
                      {supplier.taxDifference > 0 ? (
                        <div className="text-right">
                          <span className="text-[11px] font-bold text-rose-600 font-mono block">
                            {formatINR(supplier.taxDifference)}
                          </span>
                          <span className="text-[9px] text-slate-400 uppercase tracking-wider">
                            At Risk
                          </span>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1 text-emerald-600 text-[11px] font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>100% Clear</span>
                        </div>
                      )}

                      <div className="w-12 text-right">
                        <span
                          className={`text-xs font-bold font-mono px-1.5 py-0.5 rounded ${
                            supplier.matchRate >= 80
                              ? "bg-emerald-50 text-emerald-700"
                              : supplier.matchRate >= 60
                              ? "bg-amber-50 text-amber-700"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {supplier.matchRate}%
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Multi-segmented progress bar */}
                  <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden flex">
                    {matchedPct > 0 && (
                      <div
                        style={{ width: `${matchedPct}%` }}
                        className="bg-emerald-500 h-full transition-all duration-300"
                        title={`Matched: ${supplier.matchedCount} (${Math.round(
                          matchedPct
                        )}%)`}
                      />
                    )}
                    {mismatchPct > 0 && (
                      <div
                        style={{ width: `${mismatchPct}%` }}
                        className="bg-amber-500 h-full transition-all duration-300"
                        title={`Mismatch: ${supplier.mismatchCount} (${Math.round(
                          mismatchPct
                        )}%)`}
                      />
                    )}
                    {missingPct > 0 && (
                      <div
                        style={{ width: `${missingPct}%` }}
                        className="bg-rose-500 h-full transition-all duration-300"
                        title={`Missing: ${supplier.missingCount} (${Math.round(
                          missingPct
                        )}%)`}
                      />
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Footer hint */}
      <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400 mt-3">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            Matched
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            Mismatch
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-rose-500" />
            Missing
          </span>
        </div>
        <span className="flex items-center gap-1 text-slate-500 font-medium">
          <MousePointerClick className="w-3 h-3" />
          Click supplier for full records
        </span>
      </div>
    </div>
  );
}
