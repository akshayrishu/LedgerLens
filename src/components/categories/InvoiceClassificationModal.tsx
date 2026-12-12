"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  X,
  Sparkles,
  CheckCircle2,
  Clock,
  Tag,
  History,
  FileText,
  GitCompare,
  ExternalLink,
  Plus,
  Loader2,
  Trash2,
  AlertCircle,
} from "lucide-react";
import {
  CategorizedInvoiceDTO,
  InvoiceCategoryDTO,
} from "@/types/categories";

interface InvoiceClassificationModalProps {
  invoice: CategorizedInvoiceDTO | null;
  categories: InvoiceCategoryDTO[];
  isOpen: boolean;
  onClose: () => void;
  onUpdated: () => void;
  onOpenCreateCategory: () => void;
}

function formatINR(val?: number | null) {
  if (val === undefined || val === null) return "—";
  return "₹" + Math.round(val).toLocaleString("en-IN");
}

export default function InvoiceClassificationModal({
  invoice,
  categories,
  isOpen,
  onClose,
  onUpdated,
  onOpenCreateCategory,
}: InvoiceClassificationModalProps) {
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !invoice) return null;

  const activeCategories = categories.filter((c) => c.status === "ACTIVE");
  const cls = invoice.classification;

  async function handleAction(
    action: "ACCEPT_SUGGESTION" | "ASSIGN_CATEGORY" | "KEEP_PENDING" | "REMOVE",
    catIdOverride?: string
  ) {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/classifications/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceIds: [invoice!.id],
          action,
          categoryId: catIdOverride || selectedCategoryId || undefined,
          notes: notes.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update classification");
      }
      setNotes("");
      onUpdated();
    } catch (err: any) {
      setError(err?.message || "Failed to update classification");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRunSuggestion() {
    setSuggesting(true);
    setError(null);
    try {
      const res = await fetch("/api/classifications/suggest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceIds: [invoice!.id],
          clientName: invoice!.clientName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to generate suggestion");
      }
      onUpdated();
    } catch (err: any) {
      setError(err?.message || "Failed to generate suggestion");
    } finally {
      setSuggesting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200/80 bg-slate-50/70 flex items-start justify-between gap-4 shrink-0">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold text-slate-500">
                {invoice.clientName} · {invoice.returnPeriod}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                  cls.status === "CONFIRMED" || cls.status === "MANUALLY_ASSIGNED"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : cls.status === "SUGGESTED"
                    ? "bg-amber-50 text-amber-800 border-amber-200"
                    : "bg-slate-100 text-slate-600 border-slate-200"
                }`}
              >
                {cls.status.replace(/_/g, " ")}
              </span>
            </div>
            <h2 className="text-base font-bold text-slate-900 mt-1">
              {invoice.supplierName} — {invoice.invoiceNumber || invoice.fileName}
            </h2>
            <p className="text-xs font-mono text-slate-500 mt-0.5">
              {invoice.gstin || "No GSTIN extracted"} · {invoice.fileName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {/* 1. Original Invoice Information */}
          <div className="bg-slate-50/70 border border-slate-200/80 rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <FileText className="w-3.5 h-3.5" />
              <span>Purchase Invoice Details</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <span className="text-[11px] text-slate-400 block">Taxable Value</span>
                <span className="font-semibold text-slate-900 font-mono">
                  {formatINR(invoice.taxableValue)}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">CGST / SGST</span>
                <span className="font-semibold text-slate-900 font-mono">
                  {formatINR(invoice.cgst)} / {formatINR(invoice.sgst)}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">IGST</span>
                <span className="font-semibold text-slate-900 font-mono">
                  {formatINR(invoice.igst)}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Total Value</span>
                <span className="font-bold text-slate-900 font-mono">
                  {formatINR(invoice.totalValue)}
                </span>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-200/60 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-[11px] text-slate-400 block">
                  Extracted Item Descriptions
                </span>
                <span className="text-slate-700">
                  {invoice.extractedItemsText.length > 0
                    ? invoice.extractedItemsText.join(", ")
                    : "Not available in parsed summary"}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">HSN / SAC Codes</span>
                <span className="font-mono text-slate-700">
                  {invoice.hsnCodes.length > 0
                    ? invoice.hsnCodes.join(", ")
                    : "Not extracted"}
                </span>
              </div>
            </div>
          </div>

          {/* 2. AI Suggestion & Human Approval */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>AI Suggestion & Human Approval</span>
              </div>
              {cls.status !== "CONFIRMED" && cls.status !== "MANUALLY_ASSIGNED" && (
                <button
                  type="button"
                  onClick={handleRunSuggestion}
                  disabled={suggesting}
                  className="px-2.5 py-1 text-[11px] font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {suggesting ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Sparkles className="w-3 h-3 text-amber-600" />
                  )}
                  {cls.suggestedAt ? "Re-run AI Suggestion" : "Get AI Suggestion"}
                </button>
              )}
            </div>

            {/* Confirmed Category Banner */}
            {cls.confirmedCategoryName ? (
              <div className="p-3 bg-emerald-50/80 border border-emerald-200 rounded-lg flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <div className="text-xs">
                    <span className="text-emerald-900 font-semibold">
                      Confirmed Category: {cls.confirmedCategoryName}
                    </span>
                    <span className="block text-[11px] text-emerald-700 mt-0.5">
                      Approved by {cls.approvedBy || "CA"}
                      {cls.approvedAt
                        ? ` on ${new Date(cls.approvedAt).toLocaleString("en-IN")}`
                        : ""}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleAction("REMOVE")}
                  disabled={submitting}
                  className="text-[11px] text-rose-600 hover:text-rose-800 font-medium inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  Remove
                </button>
              </div>
            ) : (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600 flex items-center gap-2">
                <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                <span>
                  Not yet confirmed by a CA. AI suggestions never take effect until approved.
                </span>
              </div>
            )}

            {/* AI Recommendation Card */}
            {cls.suggestedCategoryName ? (
              <div className="p-3.5 bg-amber-50/60 border border-amber-200/80 rounded-lg space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-amber-900">
                      Suggested: {cls.suggestedCategoryName}
                    </span>
                    {cls.suggestionConfidence && (
                      <span className="px-2 py-0.5 text-[10px] font-medium rounded-full bg-white border border-amber-200 text-amber-800">
                        {cls.suggestionConfidence} Signal
                      </span>
                    )}
                  </div>
                  {cls.confirmedCategoryId !== cls.suggestedCategoryId && (
                    <button
                      type="button"
                      onClick={() => handleAction("ACCEPT_SUGGESTION")}
                      disabled={submitting}
                      className="px-3 py-1 bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold rounded-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                      Accept Suggestion
                    </button>
                  )}
                </div>
                <p className="text-xs text-amber-900/90 leading-relaxed">
                  {cls.suggestionReason}
                </p>
                {cls.supportingInfo.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {cls.supportingInfo.map((info, i) => (
                      <span
                        key={i}
                        className="text-[10px] px-2 py-0.5 bg-white border border-amber-200 rounded text-slate-700"
                      >
                        {info}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ) : cls.suggestionReason ? (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600">
                <span className="font-semibold text-slate-800 block mb-0.5">
                  No reliable category suggestion available.
                </span>
                {cls.suggestionReason}
              </div>
            ) : null}

            {/* Manual / Change Category Controls */}
            <div className="pt-2 border-t border-slate-100 space-y-3">
              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  value={selectedCategoryId}
                  onChange={(e) => setSelectedCategoryId(e.target.value)}
                  className="flex-1 text-xs border border-slate-200 rounded-lg px-3 py-2 bg-white text-slate-800 focus:outline-none focus:border-slate-800"
                >
                  <option value="">
                    -- Select category to assign / change --
                  </option>
                  {activeCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!selectedCategoryId || submitting}
                  onClick={() => handleAction("ASSIGN_CATEGORY")}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg disabled:opacity-40 transition-colors cursor-pointer"
                >
                  Confirm Category
                </button>
                <button
                  type="button"
                  onClick={onOpenCreateCategory}
                  className="px-3 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium rounded-lg inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  New
                </button>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional review note for audit trail..."
                  className="flex-1 text-xs border border-slate-200 rounded-lg px-3 py-1.5 text-slate-800 focus:outline-none focus:border-slate-800"
                />
                <button
                  type="button"
                  onClick={() => handleAction("KEEP_PENDING")}
                  disabled={submitting}
                  className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                  Keep Pending
                </button>
              </div>
            </div>
          </div>

          {/* 3. Linked GSTR-2B & Reconciliation Info */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <GitCompare className="w-3.5 h-3.5" />
                <span>Linked GSTR-2B & Reconciliation Status</span>
              </div>
              {invoice.reconciliation && (
                <Link
                  href={`/dashboard/reconciliation/${invoice.reconciliation.itemId}`}
                  className="text-[11px] font-medium text-slate-700 hover:text-slate-900 inline-flex items-center gap-1"
                >
                  Explain Discrepancy
                  <ExternalLink className="w-3 h-3" />
                </Link>
              )}
            </div>

            {invoice.reconciliation ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-50 border border-slate-200/80 rounded-lg p-3">
                <div>
                  <span className="text-[11px] text-slate-400 block">Match Status</span>
                  <span className="font-semibold text-slate-900">
                    {invoice.reconciliation.matchStatus.replace(/_/g, " ")}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">GSTR-2B Value</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {formatINR(invoice.reconciliation.gstr2bValue)}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Tax Difference</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {formatINR(invoice.reconciliation.taxDifference)}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">GSTR-2B Source</span>
                  <span className="text-slate-700 truncate block">
                    {invoice.reconciliation.gstr2bFileName || "Imported Return"} (
                    {invoice.reconciliation.gstr2bReturnPeriod || invoice.returnPeriod})
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                No linked GSTR-2B reconciliation record yet for this invoice.
              </p>
            )}
          </div>

          {/* 4. Classification History */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <History className="w-3.5 h-3.5" />
              <span>Classification & Approval History ({cls.history.length})</span>
            </div>
            {cls.history.length === 0 ? (
              <p className="text-xs text-slate-400">No classification actions recorded yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-100 rounded-lg">
                {[...cls.history].reverse().map((h) => (
                  <div
                    key={h.id}
                    className="p-2.5 text-xs flex items-start justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-800">
                          {h.action.replace(/_/g, " ")}
                        </span>
                        <span className="text-[11px] text-slate-400">by {h.user}</span>
                      </div>
                      <p className="text-[11px] text-slate-600">{h.notes}</p>
                      {(h.previousCategory || h.newCategory) && (
                        <p className="text-[10px] text-slate-500">
                          {h.previousCategory ? `${h.previousCategory} → ` : ""}
                          <strong>{h.newCategory || "Unclassified"}</strong>
                        </p>
                      )}
                    </div>
                    <span className="text-[10px] text-slate-400 font-mono shrink-0">
                      {new Date(h.timestamp).toLocaleString("en-IN", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
