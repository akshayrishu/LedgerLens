"use client";

import React, { useState } from "react";
import { DiscrepancyCategoryPoint } from "@/types/financial-intelligence";
import { formatINR } from "./export-utils";
import { AlertTriangle, MousePointerClick, CheckCircle2 } from "lucide-react";

interface DiscrepancyCategoryChartProps {
  data: DiscrepancyCategoryPoint[];
  onSelectCategory: (category: string, label: string) => void;
}

export default function DiscrepancyCategoryChart({
  data,
  onSelectCategory,
}: DiscrepancyCategoryChartProps) {
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null);

  const totalDiscrepancies = data.reduce((s, d) => s + d.count, 0);

  function getSeverityBadge(severity: string) {
    if (severity === "CRITICAL") {
      return (
        <span className="text-[10px] bg-rose-100 text-rose-800 border border-rose-200 px-1.5 py-0.5 rounded font-semibold uppercase tracking-wider">
          Critical
        </span>
      );
    }
    if (severity === "HIGH") {
      return (
        <span className="text-[10px] bg-amber-100 text-amber-800 border border-amber-200 px-1.5 py-0.5 rounded font-semibold uppercase tracking-wider">
          High
        </span>
      );
    }
    return (
      <span className="text-[10px] bg-blue-100 text-blue-800 border border-blue-200 px-1.5 py-0.5 rounded font-semibold uppercase tracking-wider">
        Medium
      </span>
    );
  }

  return (
    <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-2xs flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-slate-900 tracking-tight">
              Discrepancy Category Distribution
            </h3>
            <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-medium">
              Root Cause Analysis
            </span>
          </div>
          <span className="text-[11px] text-slate-400 font-medium flex items-center gap-1">
            <MousePointerClick className="w-3 h-3" />
            Click category to inspect
          </span>
        </div>
        <p className="text-xs text-slate-500 mb-4 font-normal">
          Breakdown of non-matching line items by specific tax, value, or filing anomaly
        </p>

        {/* Category List */}
        <div className="space-y-3">
          {data.length === 0 ? (
            <div className="py-12 flex flex-col items-center justify-center text-center">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 mb-2" />
              <p className="text-xs font-semibold text-slate-900">
                Zero Discrepancies Found
              </p>
              <p className="text-[11px] text-slate-400 max-w-xs mt-0.5">
                All records match perfectly with portal filings. No discrepancy
                categories to report.
              </p>
            </div>
          ) : (
            data.map((cat) => {
              const isHovered = hoveredCategory === cat.category;
              const barPct = Math.min(
                100,
                Math.max(
                  8,
                  totalDiscrepancies > 0
                    ? Math.round((cat.count / totalDiscrepancies) * 100)
                    : 0
                )
              );

              return (
                <div
                  key={cat.category}
                  onClick={() => onSelectCategory(cat.category, cat.label)}
                  onMouseEnter={() => setHoveredCategory(cat.category)}
                  onMouseLeave={() => setHoveredCategory(null)}
                  className={`p-2.5 rounded-lg border transition-all cursor-pointer ${
                    isHovered
                      ? "bg-slate-50/90 border-slate-300 shadow-2xs scale-[1.005]"
                      : "bg-white border-slate-100 hover:border-slate-200"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs mb-1.5 gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="font-semibold text-slate-900 truncate">
                        {cat.label}
                      </span>
                      {getSeverityBadge(cat.severity)}
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-[11px] text-slate-500 font-mono">
                        {formatINR(cat.totalDifference)}
                      </span>
                      <span className="text-xs font-bold font-mono text-slate-900 bg-slate-100 px-2 py-0.5 rounded">
                        {cat.count} ({cat.percentage}%)
                      </span>
                    </div>
                  </div>

                  {/* Horizontal Bar */}
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      style={{
                        width: `${barPct}%`,
                        backgroundColor: cat.color,
                      }}
                      className="h-full rounded-full transition-all duration-300"
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400 mt-3">
        <span>
          Total Discrepancies Analyzed:{" "}
          <strong className="text-slate-700 font-mono">
            {totalDiscrepancies}
          </strong>
        </span>
        <span className="text-indigo-600 font-medium">
          Integrated with Explainable AI Engine
        </span>
      </div>
    </div>
  );
}
