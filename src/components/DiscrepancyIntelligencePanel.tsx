"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Info,
  FileText,
  ClipboardList,
  Zap,
  ArrowRight,
  BookmarkCheck,
  Bookmark,
  PenLine,
  CheckCheck,
  Loader2,
} from "lucide-react";
import type {
  DiscrepancyAnalysis,
  FieldComparison,
} from "@/lib/discrepancy-engine";

// ─── Types ───────────────────────────────────────────────────────────────────

interface ReconciliationItemData {
  id: string;
  supplierName: string;
  gstin: string;
  invoiceNumber: string | null;
  invoiceValue: number | null;
  gstr2bValue: number | null;
  taxDifference: number;
  matchStatus: string;
  flaggedForFollowUp: boolean;
  reviewNote: string | null;
  reviewedAt: string | null;
  reviewedBy: string | null;
  createdAt: string;
}

interface RunInfo {
  id: string;
  clientName: string;
  returnPeriod: string;
  createdAt: string;
}

interface DiscrepancyIntelligencePanelProps {
  item: ReconciliationItemData;
  run: RunInfo;
  analysis: DiscrepancyAnalysis;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatINR(val: number | null | undefined): string {
  if (val === null || val === undefined) return "—";
  return "₹" + Math.round(val).toLocaleString("en-IN");
}

function priorityColor(p: string) {
  if (p === "CRITICAL") return { dot: "bg-rose-600", badge: "bg-rose-50 border-rose-200 text-rose-800" };
  if (p === "HIGH") return { dot: "bg-amber-500", badge: "bg-amber-50 border-amber-200 text-amber-800" };
  if (p === "MEDIUM") return { dot: "bg-indigo-500", badge: "bg-indigo-50 border-indigo-200 text-indigo-800" };
  return { dot: "bg-slate-400", badge: "bg-slate-50 border-slate-200 text-slate-700" };
}

function statusColor(status: string) {
  if (status === "MATCHED") return { dot: "bg-emerald-500", label: "Matched" };
  if (status === "VALUE_MISMATCH") return { dot: "bg-amber-500", label: "Value Mismatch" };
  if (status === "IN_BOOKS_ONLY") return { dot: "bg-amber-500", label: "In Books Only" };
  if (status === "MISSING_IN_2B") return { dot: "bg-rose-500", label: "Missing in 2B" };
  return { dot: "bg-slate-400", label: status };
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function SectionHeader({ icon: Icon, title }: { icon: React.ElementType; title: string }) {
  return (
    <div className="flex items-center gap-2 mb-3">
      <Icon className="w-4 h-4 text-slate-500 flex-shrink-0" />
      <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">{title}</span>
    </div>
  );
}

function ComparisonTable({ rows }: { rows: FieldComparison[] }) {
  if (rows.length === 0) {
    return (
      <p className="text-xs text-slate-400 italic">
        Field-level breakdown unavailable. Only top-level invoice values are on record.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200">
      <table className="w-full text-xs text-left">
        <thead className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500 uppercase tracking-wider font-semibold">
          <tr>
            <th className="px-4 py-2.5">Field</th>
            <th className="px-4 py-2.5 text-right">Purchase Register</th>
            <th className="px-4 py-2.5 text-right">GSTR-2B</th>
            <th className="px-4 py-2.5 text-right">Difference</th>
            <th className="px-4 py-2.5 text-center">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white">
          {rows.map((row) => (
            <tr
              key={row.field}
              className={row.isMismatched ? "bg-rose-50/40" : ""}
            >
              <td className="px-4 py-2.5 font-medium text-slate-900">
                {row.label}
              </td>
              <td
                className={`px-4 py-2.5 text-right font-mono tabular-nums ${
                  row.isMismatched ? "text-rose-700 font-semibold" : "text-slate-700"
                }`}
              >
                {row.unit === "INR"
                  ? formatINR(row.booksValue as number | null)
                  : (row.booksValue as string | null) ?? "—"}
              </td>
              <td
                className={`px-4 py-2.5 text-right font-mono tabular-nums ${
                  row.isMismatched ? "text-rose-700 font-semibold" : "text-slate-700"
                }`}
              >
                {row.unit === "INR"
                  ? formatINR(row.gstr2bValue as number | null)
                  : (row.gstr2bValue as string | null) ?? "—"}
              </td>
              <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-900">
                {row.difference !== null ? formatINR(row.difference) : "—"}
              </td>
              <td className="px-4 py-2.5 text-center">
                {row.isMismatched ? (
                  <span className="inline-flex items-center gap-1 text-rose-700 text-[11px] font-medium">
                    <XCircle className="w-3 h-3" />
                    Mismatch
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-emerald-700 text-[11px] font-medium">
                    <CheckCircle2 className="w-3 h-3" />
                    Match
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── Review Note Sub-component ────────────────────────────────────────────────

function ReviewNoteSection({
  itemId,
  existingNote,
  reviewedAt,
  reviewedBy,
}: {
  itemId: string;
  existingNote: string | null;
  reviewedAt: string | null;
  reviewedBy: string | null;
}) {
  const [editing, setEditing] = useState(false);
  const [noteText, setNoteText] = useState(existingNote ?? "");
  const [saving, setSaving] = useState(false);
  const [savedNote, setSavedNote] = useState(existingNote);
  const [savedAt, setSavedAt] = useState(reviewedAt);
  const [savedBy, setSavedBy] = useState(reviewedBy);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    if (!noteText.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/reconciliation/items/${itemId}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewNote: noteText.trim() }),
      });
      if (!res.ok) {
        const e = await res.json();
        setError(e.error || "Failed to save note");
        return;
      }
      const data = await res.json();
      setSavedNote(data.item.reviewNote);
      setSavedAt(data.item.reviewedAt);
      setSavedBy(data.item.reviewedBy);
      setEditing(false);
    } catch (e: any) {
      setError(e?.message || "Failed to save note");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <SectionHeader icon={PenLine} title="Review Note" />
      <div className="bg-white border border-slate-200 rounded-xl p-4">
        {!editing ? (
          <div>
            {savedNote ? (
              <div className="space-y-2">
                <p className="text-xs text-slate-800 leading-relaxed whitespace-pre-wrap">{savedNote}</p>
                {savedAt && (
                  <p className="text-[11px] text-slate-400 font-mono">
                    Reviewed by {savedBy ?? "Unknown"} on{" "}
                    {new Date(savedAt).toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                )}
                <button
                  onClick={() => { setEditing(true); setNoteText(savedNote); }}
                  className="text-[11px] text-indigo-600 hover:text-indigo-800 font-medium mt-1 cursor-pointer"
                >
                  Edit note
                </button>
              </div>
            ) : (
              <div className="text-center py-4">
                <p className="text-xs text-slate-400">No review note recorded.</p>
                <button
                  onClick={() => setEditing(true)}
                  className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 border border-slate-200 px-3 py-1.5 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <PenLine className="w-3.5 h-3.5" />
                  Add review note
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <textarea
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              rows={4}
              placeholder="Describe the resolution or investigation findings..."
              className="w-full text-xs text-slate-800 border border-slate-200 rounded-lg p-3 resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-400 bg-slate-50/50"
            />
            {error && <p className="text-[11px] text-rose-600">{error}</p>}
            <div className="flex items-center gap-2">
              <button
                onClick={handleSave}
                disabled={saving || !noteText.trim()}
                className="inline-flex items-center gap-1.5 text-xs font-medium bg-slate-900 text-white px-3 py-1.5 rounded-lg hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {saving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCheck className="w-3.5 h-3.5" />
                )}
                Save Note
              </button>
              <button
                onClick={() => { setEditing(false); setNoteText(savedNote ?? ""); setError(null); }}
                className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function DiscrepancyIntelligencePanel({
  item,
  run,
  analysis,
}: DiscrepancyIntelligencePanelProps) {
  const pColor = priorityColor(analysis.priority);
  const sColor = statusColor(item.matchStatus);

  return (
    <div className="space-y-5">

      {/* ── Header Card ───────────────────────────────────────────────────── */}
      <div className="bg-white border border-slate-200/90 rounded-xl shadow-xs p-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <p className="text-xs text-slate-500 font-medium">
              {run.clientName} · {run.returnPeriod}
            </p>
            <h2 className="text-lg font-bold text-slate-900 leading-tight">
              {item.invoiceNumber ?? "(No Invoice Number)"}
            </h2>
            <p className="text-sm text-slate-700 font-medium">{item.supplierName}</p>
            <p className="text-xs font-mono text-slate-400">{item.gstin}</p>
          </div>

          <div className="flex flex-col items-end gap-2 flex-shrink-0">
            {/* Match Status pill */}
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-slate-200 bg-white text-slate-700 text-[11px] font-medium shadow-2xs">
              <span>{sColor.label}</span>
              <span className={`w-1.5 h-1.5 rounded-full ${sColor.dot}`} />
            </div>

            {/* Priority badge */}
            <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-medium ${pColor.badge}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${pColor.dot}`} />
              <span>{analysis.priority} Priority</span>
            </div>
          </div>
        </div>

        {/* Priority Reason */}
        <div className="mt-4 flex items-start gap-2 p-3 bg-slate-50 rounded-lg border border-slate-100">
          <Info className="w-3.5 h-3.5 text-slate-400 mt-0.5 flex-shrink-0" />
          <p className="text-xs text-slate-600 leading-relaxed">{analysis.priorityReason}</p>
        </div>
      </div>

      {/* ── Discrepancy Category + Explanation ────────────────────────────── */}
      <div className="bg-white border border-slate-200/90 rounded-xl shadow-xs p-5 space-y-4">
        <SectionHeader icon={Zap} title="Discrepancy Analysis" />

        {/* Category Badge */}
        <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-slate-900 text-white text-xs font-semibold rounded-lg">
          {item.matchStatus === "MATCHED" ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
          )}
          {analysis.categoryLabel}
        </div>

        {/* Affected Fields Summary */}
        {analysis.affectedFields.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {analysis.affectedFields.map((f) => (
              <span
                key={f.field}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-rose-200 bg-rose-50 text-rose-800 text-[11px] font-medium"
              >
                <XCircle className="w-3 h-3" />
                {f.label}
              </span>
            ))}
          </div>
        )}

        {/* Explanation */}
        <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
          <p className="text-xs text-slate-700 leading-relaxed">{analysis.explanation}</p>
        </div>

        {/* Key Figures */}
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
            <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold mb-0.5">Purchase Register</p>
            <p className="text-sm font-bold text-slate-900 font-mono tabular-nums">
              {formatINR(item.invoiceValue)}
            </p>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
            <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold mb-0.5">GSTR-2B</p>
            <p className="text-sm font-bold text-slate-900 font-mono tabular-nums">
              {formatINR(item.gstr2bValue)}
            </p>
          </div>
          <div className={`border rounded-lg p-3 ${item.taxDifference > 0 ? "bg-rose-50 border-rose-200" : "bg-emerald-50 border-emerald-200"}`}>
            <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold mb-0.5">Difference</p>
            <p className={`text-sm font-bold font-mono tabular-nums ${item.taxDifference > 0 ? "text-rose-700" : "text-emerald-700"}`}>
              {formatINR(item.taxDifference)}
            </p>
          </div>
        </div>
      </div>

      {/* ── Field-Level Comparison Table ──────────────────────────────────── */}
      <div className="bg-white border border-slate-200/90 rounded-xl shadow-xs p-5 space-y-3">
        <SectionHeader icon={FileText} title="Purchase Register vs GSTR-2B — Field Comparison" />
        <ComparisonTable rows={analysis.comparisonTable} />

        {/* Supporting Evidence */}
        <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-slate-500">
          <span className="flex items-center gap-1">
            {analysis.supportingEvidence.hasBooksRecord ? (
              <CheckCircle2 className="w-3 h-3 text-emerald-500" />
            ) : (
              <XCircle className="w-3 h-3 text-slate-300" />
            )}
            Purchase Register record {analysis.supportingEvidence.hasBooksRecord ? "available" : "unavailable"}
          </span>
          <span className="flex items-center gap-1">
            {analysis.supportingEvidence.hasGstr2bRecord ? (
              <CheckCircle2 className="w-3 h-3 text-emerald-500" />
            ) : (
              <XCircle className="w-3 h-3 text-slate-300" />
            )}
            GSTR-2B record {analysis.supportingEvidence.hasGstr2bRecord ? "available" : "unavailable"}
          </span>
        </div>
      </div>

      {/* ── Recommended Actions ────────────────────────────────────────────── */}
      <div className="bg-white border border-slate-200/90 rounded-xl shadow-xs p-5 space-y-3">
        <SectionHeader icon={ClipboardList} title="Recommended Actions" />
        <ol className="space-y-2">
          {analysis.recommendedActions.map((action, i) => (
            <li key={i} className="flex items-start gap-3">
              <span className="flex-shrink-0 w-5 h-5 rounded-full bg-slate-100 border border-slate-200 text-slate-600 text-[10px] font-bold flex items-center justify-center mt-0.5">
                {i + 1}
              </span>
              <p className="text-xs text-slate-700 leading-relaxed">{action}</p>
            </li>
          ))}
        </ol>
      </div>

      {/* ── Review Note ────────────────────────────────────────────────────── */}
      <ReviewNoteSection
        itemId={item.id}
        existingNote={item.reviewNote}
        reviewedAt={item.reviewedAt}
        reviewedBy={item.reviewedBy}
      />
    </div>
  );
}
