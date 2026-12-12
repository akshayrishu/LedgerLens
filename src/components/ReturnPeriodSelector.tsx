"use client";

import React, { useState, useRef, useEffect } from "react";
import { ChevronDown, Check, Loader2, AlertCircle, RefreshCw, Plus } from "lucide-react";
import { ReturnPeriodOption, normalizePeriod, getRecentMonths } from "@/lib/period-utils";

interface ReturnPeriodSelectorProps {
  selectedPeriod: string;
  periods: ReturnPeriodOption[];
  onSelectPeriod: (period: string) => void;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  variant?: "dashboard" | "subpage";
  allowCustomPeriod?: boolean;
  showAllOption?: boolean;
}

export default function ReturnPeriodSelector({
  selectedPeriod,
  periods,
  onSelectPeriod,
  loading = false,
  error = null,
  onRetry,
  variant = "dashboard",
  allowCustomPeriod = false,
  showAllOption = false,
}: ReturnPeriodSelectorProps) {
  const [open, setOpen] = useState(false);
  const [customInput, setCustomInput] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const triggerClass =
    variant === "dashboard"
      ? "bg-white border border-slate-200 text-slate-700 rounded-lg px-3 py-1.5 text-xs font-medium flex items-center gap-2 shadow-2xs hover:bg-slate-50 transition-colors cursor-pointer"
      : "inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 transition-colors cursor-pointer";

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customInput.trim();
    if (!trimmed) return;
    const normalized = normalizePeriod(trimmed);
    onSelectPeriod(normalized);
    setCustomInput("");
    setOpen(false);
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className={triggerClass}
      >
        {variant === "dashboard" ? (
          <span>
            Return period: {selectedPeriod === "ALL" ? "All Periods" : selectedPeriod}
          </span>
        ) : (
          <span>
            Return period:{" "}
            <strong className="text-slate-900">
              {selectedPeriod === "ALL" ? "All Periods" : selectedPeriod}
            </strong>
          </span>
        )}
        {loading ? (
          <Loader2 className="w-3.5 h-3.5 text-slate-400 animate-spin" />
        ) : (
          <ChevronDown
            className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
              open ? "rotate-180" : ""
            }`}
          />
        )}
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 mt-1.5 w-72 bg-white border border-slate-200 rounded-xl shadow-lg z-50 overflow-hidden"
        >
          <div className="px-3 py-2 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              GST Return Periods
            </span>
            {onRetry && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onRetry();
                }}
                title="Refresh available periods"
                className="text-slate-400 hover:text-slate-700 p-0.5 rounded transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${loading ? "animate-spin" : ""}`} />
              </button>
            )}
          </div>

          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
            {loading && periods.length === 0 ? (
              <div className="p-4 flex items-center justify-center gap-2 text-xs text-slate-500">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-400" />
                <span>Discovering return periods...</span>
              </div>
            ) : error ? (
              <div className="p-3 space-y-2 text-xs">
                <div className="flex items-start gap-2 text-rose-600">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
                {onRetry && (
                  <button
                    type="button"
                    onClick={onRetry}
                    className="w-full py-1.5 px-2.5 bg-slate-900 text-white rounded-lg text-[11px] font-medium hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    Retry
                  </button>
                )}
              </div>
            ) : periods.length === 0 ? (
              <div className="p-4 text-xs text-slate-500 text-center space-y-1">
                <p className="font-medium text-slate-700">No return periods available</p>
                <p className="text-[11px] text-slate-400">
                  Upload purchase invoices or import GSTR-2B data to populate periods.
                </p>
              </div>
            ) : (
              <>
                {showAllOption && (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectPeriod("ALL");
                      setOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 flex items-center justify-between hover:bg-slate-50 transition-colors cursor-pointer ${
                      selectedPeriod === "ALL" ? "bg-slate-50/90" : ""
                    }`}
                  >
                    <span className="text-xs font-semibold text-slate-800">
                      All Return Periods ({periods.length})
                    </span>
                    {selectedPeriod === "ALL" && (
                      <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    )}
                  </button>
                )}

                {periods.map((item) => {
                  const isSelected = selectedPeriod === item.period;
                  return (
                    <button
                      key={item.period}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        onSelectPeriod(item.period);
                        setOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2.5 hover:bg-slate-50 transition-colors cursor-pointer ${
                        isSelected ? "bg-slate-50/90" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`text-xs ${
                            isSelected
                              ? "font-semibold text-slate-900"
                              : "font-medium text-slate-800"
                          }`}
                        >
                          {item.period}
                        </span>
                        {isSelected && (
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        )}
                      </div>

                      <div className="mt-1 space-y-0.5 text-[10px] leading-tight">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500">Purchase Register:</span>
                          <span
                            className={
                              item.purchaseRegisterAvailable
                                ? "text-emerald-700 font-medium"
                                : "text-slate-400"
                            }
                          >
                            {item.purchaseRegisterAvailable
                              ? `Available (${item.purchaseRegisterCount})`
                              : "Not Available"}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500">GSTR-2B:</span>
                          <span
                            className={
                              item.gstr2bAvailable
                                ? "text-emerald-700 font-medium"
                                : "text-slate-400"
                            }
                          >
                            {item.gstr2bAvailable
                              ? `Available (${item.gstr2bCount})`
                              : "Not Available"}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500">Reconciliation:</span>
                          <span
                            className={
                              item.reconciliationCompleted
                                ? "text-emerald-700 font-medium"
                                : "text-slate-400"
                            }
                          >
                            {item.reconciliationCompleted ? "Completed" : "Not Available"}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </>
            )}
          </div>

          {allowCustomPeriod ? (
            <div className="p-2.5 border-t border-slate-100 bg-slate-50/60 space-y-2">
              <div className="flex flex-wrap gap-1">
                {getRecentMonths(6)
                  .filter((m) => !periods.some((p) => p.period === m))
                  .map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        onSelectPeriod(m);
                        setOpen(false);
                      }}
                      className={`px-2 py-0.5 text-[10px] font-medium rounded border transition-colors cursor-pointer ${
                        selectedPeriod === m
                          ? "bg-slate-900 text-white border-slate-900"
                          : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      {m}
                    </button>
                  ))}
              </div>
              <form onSubmit={handleAddCustom} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={customInput}
                  onChange={(e) => setCustomInput(e.target.value)}
                  placeholder="Other period (e.g. Nov 2026)"
                  className="flex-1 text-[11px] px-2 py-1 border border-slate-200 rounded-md bg-white text-slate-800 focus:outline-none focus:border-slate-400"
                />
                <button
                  type="submit"
                  disabled={!customInput.trim()}
                  className="px-2 py-1 bg-slate-900 text-white rounded-md text-[11px] font-medium hover:bg-slate-800 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  Set
                </button>
              </form>
            </div>
          ) : (
            <div className="px-3 py-2 border-t border-slate-100 bg-slate-50/60 text-[10px] text-slate-400">
              Showing periods with uploaded data. Upload records for other months in Intake or GSTR-2B.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
