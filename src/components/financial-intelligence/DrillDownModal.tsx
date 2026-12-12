"use client";

import React, { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import { DrillDownRecord } from "@/types/financial-intelligence";
import { formatINR, exportRecordsCsv } from "./export-utils";
import {
  X,
  Search,
  Download,
  Zap,
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  FileText,
  Filter,
} from "lucide-react";

interface DrillDownModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  records: DrillDownRecord[];
}

export default function DrillDownModal({
  isOpen,
  onClose,
  title,
  subtitle,
  records,
}: DrillDownModalProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  // Close on Escape key
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "hidden";
    }
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "auto";
    };
  }, [isOpen, onClose]);

  // Filter records by search and status
  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      const matchSearch =
        searchTerm === "" ||
        r.supplierName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        r.gstin.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (r.invoiceNumber &&
          r.invoiceNumber.toLowerCase().includes(searchTerm.toLowerCase())) ||
        r.categoryLabel.toLowerCase().includes(searchTerm.toLowerCase());

      const matchStatus =
        statusFilter === "ALL" || r.matchStatus === statusFilter;

      return matchSearch && matchStatus;
    });
  }, [records, searchTerm, statusFilter]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      {/* Modal Card */}
      <div
        className="bg-white rounded-2xl border border-slate-200/90 shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="px-6 py-5 border-b border-slate-200/80 bg-slate-50/70 flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <h2 className="text-lg font-bold text-slate-900 tracking-tight">
                {title}
              </h2>
              <span className="text-xs bg-slate-200/80 text-slate-800 font-mono px-2 py-0.5 rounded-full font-medium">
                {filteredRecords.length} of {records.length} records
              </span>
            </div>
            {subtitle && (
              <p className="text-xs text-slate-500 mt-1 font-normal">
                {subtitle}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => exportRecordsCsv(filteredRecords, title)}
              disabled={filteredRecords.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-lg shadow-2xs transition-colors cursor-pointer disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5 text-slate-600" />
              <span>Export CSV</span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg transition-colors cursor-pointer"
              title="Close (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="px-6 py-3 border-b border-slate-100 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1 max-w-sm">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by vendor, GSTIN, or invoice #..."
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50/60 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/40 text-slate-900 placeholder-slate-400"
            />
          </div>

          {/* Quick Filter pills */}
          <div className="flex items-center gap-1.5 text-xs overflow-x-auto pb-1 sm:pb-0">
            {["ALL", "MATCHED", "VALUE_MISMATCH", "MISSING_IN_2B", "IN_BOOKS_ONLY"].map(
              (st) => {
                const count =
                  st === "ALL"
                    ? records.length
                    : records.filter((r) => r.matchStatus === st).length;
                if (st !== "ALL" && count === 0) return null;

                const label =
                  st === "ALL"
                    ? "All"
                    : st === "MATCHED"
                    ? "Matched"
                    : st === "VALUE_MISMATCH"
                    ? "Mismatch"
                    : st === "MISSING_IN_2B"
                    ? "Missing 2B"
                    : "Books Only";

                return (
                  <button
                    key={st}
                    onClick={() => setStatusFilter(st)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer shrink-0 ${
                      statusFilter === st
                        ? "bg-slate-900 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {label} ({count})
                  </button>
                );
              }
            )}
          </div>
        </div>

        {/* Table Content */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {filteredRecords.length === 0 ? (
            <div className="py-16 text-center text-slate-400">
              <FileText className="w-10 h-10 mx-auto text-slate-300 stroke-[1.5] mb-2" />
              <p className="text-xs font-semibold text-slate-700">
                No matching records found
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                Try adjusting your search terms or filter selection.
              </p>
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px] font-semibold sticky top-0 z-10">
                <tr>
                  <th className="py-2.5 px-3">Supplier & GSTIN</th>
                  <th className="py-2.5 px-3">Invoice Number</th>
                  <th className="py-2.5 px-3 text-right">Purchase (₹)</th>
                  <th className="py-2.5 px-3 text-right">GSTR-2B (₹)</th>
                  <th className="py-2.5 px-3 text-right">Difference (₹)</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRecords.map((r) => {
                  const statusDot =
                    r.matchStatus === "MATCHED"
                      ? "bg-emerald-500"
                      : r.matchStatus === "VALUE_MISMATCH" ||
                        r.matchStatus === "IN_BOOKS_ONLY"
                      ? "bg-amber-500"
                      : "bg-rose-500";

                  const statusLabel =
                    r.matchStatus === "MATCHED"
                      ? "Matched"
                      : r.matchStatus === "VALUE_MISMATCH"
                      ? "Mismatch"
                      : r.matchStatus === "IN_BOOKS_ONLY"
                      ? "In Books Only"
                      : r.matchStatus === "MISSING_IN_2B"
                      ? "Missing in 2B"
                      : r.matchStatus;

                  return (
                    <tr
                      key={r.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3 px-3">
                        <div className="font-semibold text-slate-900 leading-tight">
                          {r.supplierName}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                          {r.gstin}
                        </div>
                      </td>

                      <td className="py-3 px-3 font-mono text-slate-700">
                        {r.invoiceNumber ? (
                          <span className="font-semibold">
                            #{r.invoiceNumber}
                          </span>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                        <div className="text-[10px] text-slate-400">
                          {r.period}
                        </div>
                      </td>

                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800 font-medium">
                        {formatINR(r.invoiceValue)}
                      </td>

                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800 font-medium">
                        {formatINR(r.gstr2bValue)}
                      </td>

                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {r.taxDifference > 0 ? (
                          <span className="font-bold text-rose-600">
                            {formatINR(r.taxDifference)}
                          </span>
                        ) : (
                          <span className="text-emerald-600 font-medium">₹0</span>
                        )}
                      </td>

                      <td className="py-3 px-3 text-center">
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border border-slate-200 bg-white text-slate-700 text-[11px] font-medium shadow-2xs">
                          <span>{statusLabel}</span>
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${statusDot}`}
                          />
                        </span>
                      </td>

                      <td className="py-3 px-3 text-right">
                        {r.matchStatus !== "MATCHED" && !r.id.startsWith("drill-") && (
                          <Link
                            href={`/dashboard/reconciliation/${r.id}`}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:text-indigo-800 bg-indigo-50/60 hover:bg-indigo-100/60 px-2 py-1 rounded transition-colors"
                          >
                            <Zap className="w-3 h-3 text-indigo-600" />
                            <span>Explain</span>
                          </Link>
                        )}
                        {r.matchStatus === "MATCHED" && (
                          <span className="text-slate-300 font-mono text-xs">
                            —
                          </span>
                        )}
                        {r.id.startsWith("drill-") && r.matchStatus !== "MATCHED" && (
                          <span className="text-slate-400 text-[11px] italic">
                            Sample preview
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-500">
          <span>
            Press <kbd className="px-1.5 py-0.5 bg-white border border-slate-300 rounded font-mono text-[10px]">Esc</kbd> to dismiss drill-down view
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-medium transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
