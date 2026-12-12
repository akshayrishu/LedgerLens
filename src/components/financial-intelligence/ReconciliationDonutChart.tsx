"use client";

import React, { useState } from "react";
import { ReconciliationStatusPoint } from "@/types/financial-intelligence";
import { formatINR } from "./export-utils";
import { Info, MousePointerClick } from "lucide-react";

interface ReconciliationDonutChartProps {
  data: ReconciliationStatusPoint[];
  totalInvoices: number;
  matchRate: number;
  onDrillDown: (status: string, label: string) => void;
}

export default function ReconciliationDonutChart({
  data,
  totalInvoices,
  matchRate,
  onDrillDown,
}: ReconciliationDonutChartProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const size = 260;
  const center = size / 2;
  const radius = 100;
  const innerRadius = 66;

  // Compute angles for each segment
  const validTotal = data.reduce((s, d) => s + d.count, 0) || 1;

  let currentAngle = -90; // start at 12 o'clock
  const segments = data.map((item, idx) => {
    const fraction = item.count / validTotal;
    const angle = fraction * 360;
    const startAngle = currentAngle;
    const endAngle = currentAngle + angle;
    currentAngle += angle;

    const isHovered = hoveredIndex === idx;
    const effRadius = isHovered ? radius + 4 : radius;

    // SVG arc coordinates
    const startRad = (startAngle * Math.PI) / 180;
    const endRad = (endAngle * Math.PI) / 180;

    const x1 = center + effRadius * Math.cos(startRad);
    const y1 = center + effRadius * Math.sin(startRad);
    const x2 = center + effRadius * Math.cos(endRad);
    const y2 = center + effRadius * Math.sin(endRad);

    const ix1 = center + innerRadius * Math.cos(endRad);
    const iy1 = center + innerRadius * Math.sin(endRad);
    const ix2 = center + innerRadius * Math.cos(startRad);
    const iy2 = center + innerRadius * Math.sin(startRad);

    const largeArc = angle > 180 ? 1 : 0;

    const pathData =
      item.count === 0
        ? ""
        : fraction >= 0.999
        ? `M ${center - effRadius} ${center} A ${effRadius} ${effRadius} 0 1 0 ${
            center + effRadius
          } ${center} A ${effRadius} ${effRadius} 0 1 0 ${
            center - effRadius
          } ${center} M ${center - innerRadius} ${center} A ${innerRadius} ${innerRadius} 0 1 1 ${
            center + innerRadius
          } ${center} A ${innerRadius} ${innerRadius} 0 1 1 ${
            center - innerRadius
          } ${center} Z`
        : `M ${x1} ${y1} A ${effRadius} ${effRadius} 0 ${largeArc} 1 ${x2} ${y2} L ${ix1} ${iy1} A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${ix2} ${iy2} Z`;

    return {
      ...item,
      pathData,
      isHovered,
    };
  });

  return (
    <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-2xs flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-slate-900 tracking-tight">
              GST Reconciliation Overview
            </h3>
            <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-medium">
              Status Breakdown
            </span>
          </div>
          <span className="text-[11px] text-slate-400 font-medium flex items-center gap-1">
            <MousePointerClick className="w-3 h-3" />
            Click slice to inspect
          </span>
        </div>
        <p className="text-xs text-slate-500 mb-4 font-normal">
          Distribution of invoice match statuses across current audit records
        </p>

        {/* SVG Donut Container */}
        <div className="relative flex items-center justify-center py-2">
          <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            className="overflow-visible select-none"
          >
            {totalInvoices === 0 ? (
              <circle
                cx={center}
                cy={center}
                r={radius}
                fill="none"
                stroke="#e2e8f0"
                strokeWidth={radius - innerRadius}
              />
            ) : (
              segments.map((seg, idx) => {
                if (!seg.pathData) return null;
                return (
                  <path
                    key={seg.status}
                    d={seg.pathData}
                    fill={seg.color}
                    className="transition-all duration-200 cursor-pointer hover:opacity-90"
                    onMouseEnter={() => setHoveredIndex(idx)}
                    onMouseLeave={() => setHoveredIndex(null)}
                    onClick={() => onDrillDown(seg.status, seg.label)}
                  />
                );
              })
            )}

            {/* Center Text Circle */}
            <circle cx={center} cy={center} r={innerRadius - 4} fill="#ffffff" />
            <text
              x={center}
              y={center - 8}
              textAnchor="middle"
              className="text-2xl font-bold fill-slate-900 font-mono tracking-tight"
            >
              {matchRate}%
            </text>
            <text
              x={center}
              y={center + 12}
              textAnchor="middle"
              className="text-[11px] font-medium fill-slate-400"
            >
              {totalInvoices} Invoices
            </text>
          </svg>

          {/* Floating Hover Tooltip if hovering a segment */}
          {hoveredIndex !== null && segments[hoveredIndex] && (
            <div className="absolute top-2 right-2 bg-slate-900/95 backdrop-blur-sm text-white px-3 py-1.5 rounded-lg shadow-lg text-[11px] pointer-events-none animate-in fade-in duration-150 z-20">
              <p className="font-semibold">{segments[hoveredIndex].label}</p>
              <p className="text-slate-300">
                {segments[hoveredIndex].count} invoices (
                {segments[hoveredIndex].percentage}%)
              </p>
              <p className="font-mono text-emerald-400">
                {formatINR(segments[hoveredIndex].value)}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Interactive Legend Row */}
      <div className="grid grid-cols-2 gap-2 pt-4 border-t border-slate-100 mt-2">
        {data.map((item, idx) => {
          const isHovered = hoveredIndex === idx;
          return (
            <button
              key={item.status}
              onClick={() => onDrillDown(item.status, item.label)}
              onMouseEnter={() => setHoveredIndex(idx)}
              onMouseLeave={() => setHoveredIndex(null)}
              className={`p-2 rounded-lg text-left transition-all border text-xs cursor-pointer flex flex-col justify-between ${
                isHovered
                  ? "bg-slate-50 border-slate-300 shadow-2xs"
                  : "bg-white border-transparent hover:bg-slate-50/70"
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: item.color }}
                />
                <span className="font-medium text-slate-700 truncate">
                  {item.label}
                </span>
              </div>
              <div className="flex items-baseline justify-between mt-1 text-[11px]">
                <span className="font-mono font-bold text-slate-900">
                  {item.count}
                </span>
                <span className="text-slate-400 font-mono">
                  {item.percentage}%
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
