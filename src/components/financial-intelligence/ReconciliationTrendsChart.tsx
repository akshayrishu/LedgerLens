"use client";

import React, { useState } from "react";
import { MonthlyTrendPoint } from "@/types/financial-intelligence";
import { formatINR } from "./export-utils";
import { TrendingUp, MousePointerClick } from "lucide-react";

interface ReconciliationTrendsChartProps {
  data: MonthlyTrendPoint[];
  onSelectPeriod: (period: string) => void;
}

export default function ReconciliationTrendsChart({
  data,
  onSelectPeriod,
}: ReconciliationTrendsChartProps) {
  const [activeSeries, setActiveSeries] = useState<
    "all" | "matched" | "mismatched" | "missing"
  >("all");
  const [hoveredPointIndex, setHoveredPointIndex] = useState<number | null>(
    null
  );

  // Height and width configuration for SVG
  const width = 560;
  const height = 230;
  const padding = { top: 20, right: 30, bottom: 35, left: 40 };

  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  // Maximum value for y-axis
  const maxVal = Math.max(
    ...data.map((d) => Math.max(d.totalInvoices, d.matched, d.mismatched, d.missing)),
    10
  );
  // Round up to nice number
  const yMax = Math.ceil(maxVal * 1.2);

  // Compute coordinates for data points
  const points = data.map((d, i) => {
    const x =
      data.length === 1
        ? padding.left + chartWidth / 2
        : padding.left + (i / (data.length - 1)) * chartWidth;

    const yTotal = padding.top + chartHeight - (d.totalInvoices / yMax) * chartHeight;
    const yMatched = padding.top + chartHeight - (d.matched / yMax) * chartHeight;
    const yMismatched = padding.top + chartHeight - (d.mismatched / yMax) * chartHeight;
    const yMissing = padding.top + chartHeight - (d.missing / yMax) * chartHeight;

    return {
      period: d.period,
      x,
      yTotal,
      yMatched,
      yMismatched,
      yMissing,
      data: d,
    };
  });

  function makePath(key: "yTotal" | "yMatched" | "yMismatched" | "yMissing") {
    if (points.length === 0) return "";
    if (points.length === 1) {
      return `M ${points[0].x - 20} ${points[0][key]} L ${points[0].x + 20} ${
        points[0][key]
      }`;
    }
    return points
      .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p[key].toFixed(1)}`)
      .join(" ");
  }

  function makeArea(key: "yTotal" | "yMatched") {
    if (points.length <= 1) return "";
    const linePath = points
      .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p[key].toFixed(1)}`)
      .join(" ");
    const bottomY = padding.top + chartHeight;
    return `${linePath} L ${points[points.length - 1].x.toFixed(
      1
    )} ${bottomY} L ${points[0].x.toFixed(1)} ${bottomY} Z`;
  }

  const activeHover =
    hoveredPointIndex !== null ? points[hoveredPointIndex] : null;

  return (
    <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-2xs flex flex-col justify-between">
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-slate-900 tracking-tight">
              Monthly Reconciliation Trends
            </h3>
            <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-medium">
              Historical Series
            </span>
          </div>

          {/* Series Toggle Pills */}
          <div className="flex items-center gap-1 text-[11px] bg-slate-50 p-1 rounded-lg border border-slate-200 self-start sm:self-auto">
            <button
              onClick={() => setActiveSeries("all")}
              className={`px-2 py-0.5 rounded-md font-medium transition-colors cursor-pointer ${
                activeSeries === "all"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              All Series
            </button>
            <button
              onClick={() => setActiveSeries("matched")}
              className={`px-2 py-0.5 rounded-md font-medium transition-colors cursor-pointer ${
                activeSeries === "matched"
                  ? "bg-white text-emerald-700 shadow-2xs"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              Matched
            </button>
            <button
              onClick={() => setActiveSeries("mismatched")}
              className={`px-2 py-0.5 rounded-md font-medium transition-colors cursor-pointer ${
                activeSeries === "mismatched"
                  ? "bg-white text-amber-700 shadow-2xs"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              Mismatched
            </button>
            <button
              onClick={() => setActiveSeries("missing")}
              className={`px-2 py-0.5 rounded-md font-medium transition-colors cursor-pointer ${
                activeSeries === "missing"
                  ? "bg-white text-rose-700 shadow-2xs"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              Missing
            </button>
          </div>
        </div>
        <p className="text-xs text-slate-500 mb-3 font-normal">
          Compare total processed records vs match and discrepancy rates across filing periods
        </p>

        {/* SVG Chart Area */}
        <div className="relative w-full overflow-hidden">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-auto overflow-visible select-none"
          >
            <defs>
              <linearGradient id="totalAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#334155" stopOpacity="0.12" />
                <stop offset="100%" stopColor="#334155" stopOpacity="0.0" />
              </linearGradient>
              <linearGradient id="matchedAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10b981" stopOpacity="0.15" />
                <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {/* Horizontal Grid lines */}
            {[0, 0.25, 0.5, 0.75, 1].map((pct, idx) => {
              const y = padding.top + chartHeight * (1 - pct);
              const label = Math.round(yMax * pct);
              return (
                <g key={idx}>
                  <line
                    x1={padding.left}
                    y1={y}
                    x2={padding.left + chartWidth}
                    y2={y}
                    stroke="#f1f5f9"
                    strokeWidth="1"
                    strokeDasharray={pct === 0 ? "none" : "3,3"}
                  />
                  <text
                    x={padding.left - 8}
                    y={y + 3}
                    textAnchor="end"
                    className="text-[9px] fill-slate-400 font-mono"
                  >
                    {label}
                  </text>
                </g>
              );
            })}

            {/* Area Fill for Total & Matched */}
            {(activeSeries === "all" || activeSeries === "matched") && (
              <path
                d={makeArea(activeSeries === "matched" ? "yMatched" : "yTotal")}
                fill={
                  activeSeries === "matched"
                    ? "url(#matchedAreaGrad)"
                    : "url(#totalAreaGrad)"
                }
              />
            )}

            {/* Lines */}
            {activeSeries === "all" && (
              <path
                d={makePath("yTotal")}
                fill="none"
                stroke="#475569"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {(activeSeries === "all" || activeSeries === "matched") && (
              <path
                d={makePath("yMatched")}
                fill="none"
                stroke="#10b981"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {(activeSeries === "all" || activeSeries === "mismatched") && (
              <path
                d={makePath("yMismatched")}
                fill="none"
                stroke="#f59e0b"
                strokeWidth="2"
                strokeDasharray="4,3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {(activeSeries === "all" || activeSeries === "missing") && (
              <path
                d={makePath("yMissing")}
                fill="none"
                stroke="#f43f5e"
                strokeWidth="2"
                strokeDasharray="2,2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Vertical crosshair on hover */}
            {activeHover && (
              <line
                x1={activeHover.x}
                y1={padding.top}
                x2={activeHover.x}
                y2={padding.top + chartHeight}
                stroke="#94a3b8"
                strokeWidth="1"
                strokeDasharray="3,3"
              />
            )}

            {/* Data Dots & X-axis Labels */}
            {points.map((p, idx) => (
              <g
                key={p.period}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredPointIndex(idx)}
                onMouseLeave={() => setHoveredPointIndex(null)}
                onClick={() => onSelectPeriod(p.period)}
              >
                {/* Hit area */}
                <rect
                  x={p.x - 25}
                  y={padding.top}
                  width="50"
                  height={chartHeight}
                  fill="transparent"
                />

                {/* Dots */}
                {activeSeries === "all" && (
                  <circle
                    cx={p.x}
                    cy={p.yTotal}
                    r={hoveredPointIndex === idx ? 5 : 3.5}
                    fill="#ffffff"
                    stroke="#475569"
                    strokeWidth="2"
                  />
                )}
                {(activeSeries === "all" || activeSeries === "matched") && (
                  <circle
                    cx={p.x}
                    cy={p.yMatched}
                    r={hoveredPointIndex === idx ? 5.5 : 4}
                    fill="#ffffff"
                    stroke="#10b981"
                    strokeWidth="2.5"
                  />
                )}
                {(activeSeries === "all" || activeSeries === "mismatched") && (
                  <circle
                    cx={p.x}
                    cy={p.yMismatched}
                    r={hoveredPointIndex === idx ? 5 : 3.5}
                    fill="#ffffff"
                    stroke="#f59e0b"
                    strokeWidth="2"
                  />
                )}
                {(activeSeries === "all" || activeSeries === "missing") && (
                  <circle
                    cx={p.x}
                    cy={p.yMissing}
                    r={hoveredPointIndex === idx ? 5 : 3.5}
                    fill="#ffffff"
                    stroke="#f43f5e"
                    strokeWidth="2"
                  />
                )}

                {/* X-axis text */}
                <text
                  x={p.x}
                  y={padding.top + chartHeight + 18}
                  textAnchor="middle"
                  className={`text-[10px] font-medium transition-colors ${
                    hoveredPointIndex === idx
                      ? "fill-slate-900 font-semibold"
                      : "fill-slate-500"
                  }`}
                >
                  {p.period}
                </text>
              </g>
            ))}
          </svg>

          {/* Floating Hover Tooltip */}
          {activeHover && (
            <div
              className="absolute bg-slate-900/95 backdrop-blur-sm text-white p-3 rounded-xl shadow-xl text-xs z-30 pointer-events-none transition-all duration-75"
              style={{
                left: Math.min(
                  width - 160,
                  Math.max(10, activeHover.x - 70)
                ),
                top: 0,
              }}
            >
              <div className="flex items-center justify-between gap-3 border-b border-slate-700/80 pb-1.5 mb-1.5">
                <span className="font-semibold">{activeHover.period}</span>
                <span className="font-mono text-[10px] bg-emerald-950 text-emerald-300 px-1.5 py-0.5 rounded">
                  {activeHover.data.matchRate}% Match
                </span>
              </div>
              <div className="space-y-1 text-[11px]">
                <div className="flex justify-between gap-4">
                  <span className="text-slate-300">Total Invoices:</span>
                  <span className="font-mono font-bold">
                    {activeHover.data.totalInvoices}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-emerald-400">Matched:</span>
                  <span className="font-mono font-bold text-emerald-300">
                    {activeHover.data.matched}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-amber-400">Mismatched:</span>
                  <span className="font-mono font-bold text-amber-300">
                    {activeHover.data.mismatched}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-rose-400">Missing:</span>
                  <span className="font-mono font-bold text-rose-300">
                    {activeHover.data.missing}
                  </span>
                </div>
                <div className="flex justify-between gap-4 pt-1 border-t border-slate-800 text-[10px]">
                  <span className="text-slate-400">ITC at Risk:</span>
                  <span className="font-mono text-rose-300">
                    {formatINR(activeHover.data.taxDifference)}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Legend strip */}
      <div className="flex items-center justify-between text-xs pt-3 border-t border-slate-100 mt-2 text-slate-500">
        <div className="flex items-center gap-4 flex-wrap text-[11px]">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-600" />
            Total Processed
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            Matched
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
            Mismatched
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
            Missing
          </span>
        </div>
        <span className="text-[11px] text-slate-400 flex items-center gap-1">
          <MousePointerClick className="w-3 h-3" />
          Click month to filter
        </span>
      </div>
    </div>
  );
}
