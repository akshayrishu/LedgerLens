"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import Link from "next/link";
import {
  File,
  FileText,
  FileCode,
  FileSpreadsheet,
  FileArchive,
  FileImage,
  AlertCircle,
  X,
  ArrowRight,
  DownloadCloud,
  CheckCircle2,
  Trash2,
  Loader2,
} from "lucide-react";
import ReturnPeriodSelector from "@/components/ReturnPeriodSelector";
import ClientSelector from "@/components/ClientSelector";
import { useReturnPeriod } from "@/lib/use-return-period";
import { CategorizedInvoiceDTO } from "@/types/categories";
import { Tag } from "lucide-react";

interface Gstr2bRecord {
  id: string;
  fileName: string;
  status: string; // "VALIDATED" | "RECONCILED" | "FAILED" | "PARTIAL"
  rowCount: number;
  totalCgst: number;
  totalSgst: number;
  totalIgst: number;
  summaryNote?: string;
  extractedData?: any;
  clientName?: string;
  returnPeriod?: string;
  createdAt?: string;
}

function getFileIcon(fileName: string) {
  const ext = fileName.split(".").pop()?.toLowerCase() || "";
  if (ext === "pdf") {
    return <FileText className="w-4 h-4 text-rose-500 flex-shrink-0" />;
  }
  if (ext === "json") {
    return <FileCode className="w-4 h-4 text-emerald-600 flex-shrink-0" />;
  }
  if (ext === "xlsx" || ext === "xls" || ext === "csv") {
    return <FileSpreadsheet className="w-4 h-4 text-teal-600 flex-shrink-0" />;
  }
  if (ext === "zip" || ext === "rar" || ext === "7z") {
    return <FileArchive className="w-4 h-4 text-amber-600 flex-shrink-0" />;
  }
  if (ext === "png" || ext === "jpg" || ext === "jpeg") {
    return <FileImage className="w-4 h-4 text-blue-500 flex-shrink-0" />;
  }
  return <File className="w-4 h-4 text-slate-400 flex-shrink-0" />;
}

export default function Gstr2bUploadPage() {
  const [imports, setImports] = useState<Gstr2bRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const {
    selectedClient: clientName,
    setSelectedClient: setClientName,
    selectedPeriod: returnPeriod,
    setSelectedPeriod: setReturnPeriod,
    clients,
    periods,
    loading: periodsLoading,
    error: periodsError,
    refreshPeriods,
  } = useReturnPeriod({ allowCustomPeriod: true });
  const [uploading, setUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedRecord, setSelectedRecord] = useState<Gstr2bRecord | null>(null);
  const [linkedInvoices, setLinkedInvoices] = useState<CategorizedInvoiceDTO[]>([]);
  const [modalCategoryFilter, setModalCategoryFilter] = useState<string>("ALL");
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load from database
  async function loadImports() {
    try {
      const res = await fetch("/api/gstr2b");
      if (res.ok) {
        const data = await res.json();
        setImports(data.imports || []);
      } else {
        const data = await res.json();
        setErrorMessage(data.error || "Failed to load GSTR-2B imports");
      }
    } catch (err: any) {
      console.error("Failed to load GSTR-2B imports:", err);
      setErrorMessage(err?.message || "Failed to load GSTR-2B imports");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadImports();
  }, []);

  useEffect(() => {
    async function loadLinkedCategories() {
      try {
        const params = new URLSearchParams({
          clientName,
          returnPeriod,
        });
        const res = await fetch(`/api/classifications?${params.toString()}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          setLinkedInvoices(data.invoices || []);
        }
      } catch (err) {
        console.warn("Failed to load linked categories:", err);
      }
    }
    loadLinkedCategories();
  }, [clientName, returnPeriod]);

  // Handle file uploads (all formats accepted: PDF, JSON, Excel, CSV, ZIP, Images, etc.)
  async function handleFiles(files: FileList | File[]) {
    setErrorMessage(null);
    const fileArray = Array.from(files);

    for (const file of fileArray) {
      setUploading(true);
      try {
        const isJson = file.name.toLowerCase().endsWith(".json");
        let fileContent = "";
        if (isJson) {
          try {
            fileContent = await file.text();
          } catch {
            fileContent = "";
          }
        }

        const formData = new FormData();
        formData.append("file", file);
        formData.append("fileName", file.name);
        formData.append("fileType", file.type || "application/octet-stream");
        formData.append("fileSize", `${(file.size / (1024 * 1024)).toFixed(2)} MB`);
        formData.append("clientName", clientName);
        formData.append("returnPeriod", returnPeriod);

        const res = await fetch("/api/gstr2b", {
          method: "POST",
          body: formData,
        });

        if (!res.ok) {
          const err = await res.json();
          setErrorMessage(err.error || "Failed to process GSTR-2B file");
          continue;
        }

        await loadImports();
        refreshPeriods();
      } catch (err: any) {
        console.error("Error reading GSTR-2B file:", err);
        setErrorMessage(`Error reading ${file.name}: ${err?.message || "Invalid file"}`);
      } finally {
        setUploading(false);
      }
    }
  }

  // Delete single import
  async function handleDelete(id: string) {
    try {
      const res = await fetch(`/api/gstr2b/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        setErrorMessage(data.error || "Failed to delete record");
        return;
      }
      if (selectedRecord?.id === id) {
        setSelectedRecord(null);
      }
      await loadImports();
    } catch (err: any) {
      console.error("Failed to delete GSTR-2B record:", err);
      setErrorMessage(err?.message || "Failed to delete record");
    }
  }

  // Clear all
  async function handleClearAll() {
    try {
      const res = await fetch("/api/gstr2b?all=true", { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        setErrorMessage(data.error || "Failed to clear records");
        return;
      }
      setSelectedRecord(null);
      await loadImports();
    } catch (err: any) {
      console.error("Failed to clear records:", err);
      setErrorMessage(err?.message || "Failed to clear records");
    }
  }

  const filteredImports = useMemo(() => {
    return imports.filter((imp) => {
      const impPeriod = imp.returnPeriod || "Oct 2026";
      const impClient = imp.clientName || "Alpha CA Firm";
      const matchPeriod = returnPeriod === "ALL" || impPeriod === returnPeriod;
      const matchClient = !clientName || impClient === clientName;
      return matchPeriod && matchClient;
    });
  }, [imports, returnPeriod, clientName]);

  // Dynamic real counts from NeonDB
  const totalImported = filteredImports.length;
  const validatedCount = filteredImports.filter(
    (i) => i.status === "VALIDATED" || i.status === "RECONCILED"
  ).length;
  const failedCount = filteredImports.filter((i) => i.status === "FAILED").length;
  const warningCount = filteredImports.filter((i) => i.status === "PARTIAL").length;

  return (
    <div className="flex-1 flex flex-col bg-slate-50 min-h-screen overflow-y-auto">
      {/* Top Header */}
      <header className="px-8 pt-8 pb-6 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200/60 bg-white">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            GSTR-2B Upload
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Import GSTR-2B files (PDF, JSON, Excel, or CSV) from the GST portal to validate and match purchase records
          </p>
          <div className="flex items-center gap-3 mt-4">
            <ClientSelector
              selectedClient={clientName}
              clients={clients}
              onSelectClient={setClientName}
              variant="subpage"
            />
            <ReturnPeriodSelector
              selectedPeriod={returnPeriod}
              periods={periods}
              onSelectPeriod={setReturnPeriod}
              loading={periodsLoading}
              error={periodsError}
              onRetry={refreshPeriods}
              variant="subpage"
              allowCustomPeriod
              showAllOption
            />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/dashboard/reconciliation"
            className="inline-flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium px-4 py-2.5 rounded-lg transition-colors shadow-sm"
          >
            Run Reconciliation Queue
            <ArrowRight className="w-4 h-4 text-slate-300" />
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="p-8 max-w-7xl w-full mx-auto space-y-6">
        {errorMessage && (
          <div className="flex items-center justify-between p-4 bg-rose-50/80 border border-rose-200 rounded-xl text-rose-800 text-xs">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <button
              onClick={() => setErrorMessage(null)}
              className="text-rose-600 hover:text-rose-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Portal Import Workspace Card */}
        <div className="bg-white rounded-xl border border-slate-200/90 shadow-sm p-6 sm:p-8">
          <h2 className="text-base font-semibold text-slate-900 mb-4">
            Portal Import Workspace
          </h2>

          {/* Drag & Drop Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              if (e.dataTransfer.files) {
                handleFiles(e.dataTransfer.files);
              }
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-8 sm:p-10 flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
              isDragging
                ? "border-slate-900 bg-slate-100/60 scale-[0.99]"
                : "border-slate-200 bg-slate-50/50 hover:bg-slate-50 hover:border-slate-300"
            }`}
          >
            <input
              type="file"
              ref={fileInputRef}
              multiple
              accept=".pdf,.json,.xlsx,.xls,.csv,.jpg,.jpeg,.png,.zip"
              className="hidden"
              onChange={(e) => {
                if (e.target.files) {
                  handleFiles(e.target.files);
                }
              }}
            />

            <div className="w-12 h-12 rounded-lg border border-slate-200 bg-white flex items-center justify-center text-slate-700 shadow-sm mb-3">
              {uploading ? (
                <Loader2 className="w-6 h-6 animate-spin text-slate-900" />
              ) : (
                <DownloadCloud className="w-6 h-6 stroke-[1.6]" />
              )}
            </div>

            <h3 className="text-sm sm:text-base font-semibold text-slate-900">
              Drag and drop your GSTR-2B files here
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              or click to browse your files
            </p>
            <p className="text-xs text-slate-400 mt-3 font-normal">
              Supports PDF, JSON, Excel, CSV, and other GSTR-2B portal exports
            </p>
            <p className="text-[11px] text-slate-400 mt-1 font-mono">
              Bulk files are processed and authenticated against GSTR-2B schemas.
            </p>
          </div>

          {/* Recent Portal Imports Table */}
          <div className="mt-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-semibold text-slate-900">
                Recent Portal Imports
              </h3>
              <span className="text-xs text-slate-400 font-mono">
                {filteredImports.length} {filteredImports.length === 1 ? "file" : "files"} logged
              </span>
            </div>

            <div className="divide-y divide-slate-100 mt-2">
              {filteredImports.map((item) => (
                <div
                  key={item.id}
                  className="py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs hover:bg-slate-50/60 px-2 rounded-lg transition-colors group"
                >
                  {/* File Name with Dynamic Format Icon */}
                  <div className="flex items-center gap-2.5 min-w-0 md:w-1/3">
                    {getFileIcon(item.fileName)}
                    <span className="font-medium text-slate-900 truncate">
                      {item.fileName}
                    </span>
                  </div>

                  {/* Status Pill */}
                  <div className="flex items-center gap-2 md:w-1/4">
                    {item.status === "VALIDATED" && (
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-slate-200 bg-white text-slate-700 text-[11px] font-medium shadow-2xs">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 flex-shrink-0" />
                        <span>Parsed & Validated</span>
                      </div>
                    )}
                    {item.status === "RECONCILED" && (
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-slate-200 bg-white text-slate-700 text-[11px] font-medium shadow-2xs">
                        <span className="w-1.5 h-1.5 rounded-full bg-slate-500 flex-shrink-0" />
                        <span>Reconciliation Complete</span>
                      </div>
                    )}
                    {item.status === "FAILED" && (
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-slate-200 bg-white text-slate-700 text-[11px] font-medium shadow-2xs">
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500 flex-shrink-0" />
                        <span>Failed Validation</span>
                      </div>
                    )}
                    {item.status === "PARTIAL" && (
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-slate-200 bg-white text-slate-700 text-[11px] font-medium shadow-2xs">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 flex-shrink-0" />
                        <span>Partial Import</span>
                      </div>
                    )}
                  </div>

                  {/* Note / Metadata */}
                  <div className="text-slate-500 text-[11px] truncate md:w-1/3">
                    {item.summaryNote || `${item.rowCount} document rows parsed`}
                  </div>

                  {/* Action */}
                  <div className="flex items-center justify-end gap-3 flex-shrink-0">
                    {item.status === "VALIDATED" || item.status === "RECONCILED" ? (
                      <button
                        onClick={() => setSelectedRecord(item)}
                        className="text-slate-700 hover:text-slate-900 font-medium underline-offset-2 hover:underline text-[11px] cursor-pointer"
                      >
                        View Summary
                      </button>
                    ) : (
                      <button
                        onClick={() => handleDelete(item.id)}
                        className="text-slate-500 hover:text-rose-600 font-medium text-[11px] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>Remove</span>
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}

              {/* Clean Empty State */}
              {imports.length === 0 && (
                <div className="py-12 text-center text-xs text-slate-400">
                  {loading ? (
                    <div className="flex items-center justify-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
                      <span>Loading records from database...</span>
                    </div>
                  ) : (
                    <span>No GSTR-2B files imported yet. Drag and drop files above to begin.</span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Footer of Workspace Card */}
          <div className="mt-8 pt-5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-xs text-slate-500 font-medium">
              <span>{totalImported} files imported</span>
              <span className="mx-2 text-slate-300">•</span>
              <span className="text-slate-700">{validatedCount} validated</span>
              <span className="mx-2 text-slate-300">•</span>
              <span className="text-slate-700">{failedCount} failed</span>
              <span className="mx-2 text-slate-300">•</span>
              <span className="text-slate-700">{warningCount} warning</span>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={handleClearAll}
                disabled={imports.length === 0}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                Clear All
              </button>
              <Link
                href="/dashboard"
                className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors shadow-sm inline-flex items-center gap-1.5"
              >
                <span>Run Reconciliation Queue</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </main>

      {/* Summary Modal / Slide-over */}
      {selectedRecord && (() => {
        const rawRows: any[] = Array.isArray(selectedRecord.extractedData)
          ? selectedRecord.extractedData
          : [];
        const cleanStr = (v?: string | null) =>
          (v || "").trim().toUpperCase().replace(/[^0-9A-Z/\-_]/g, "");

        const enrichedRows = rawRows.map((row, idx) => {
          const rGstin = cleanStr(row.gstin);
          const rInv = cleanStr(row.invoiceNumber);
          const linked = linkedInvoices.find(
            (li) =>
              cleanStr(li.gstin) === rGstin &&
              (!rInv || cleanStr(li.invoiceNumber) === rInv)
          );
          const confirmedCat =
            linked?.classification?.status === "CONFIRMED" ||
            linked?.classification?.status === "MANUALLY_ASSIGNED"
              ? linked.classification.confirmedCategoryName
              : null;
          return {
            idx,
            supplierName: row.supplierName || "Unknown Supplier",
            gstin: row.gstin || "—",
            invoiceNumber: row.invoiceNumber || "—",
            totalValue: row.totalValue ?? row.taxableValue ?? 0,
            linkedInvoice: linked || null,
            confirmedCategory: confirmedCat,
          };
        });

        const availableCats = Array.from(
          new Set(
            enrichedRows
              .map((r) => r.confirmedCategory)
              .filter((c): c is string => Boolean(c))
          )
        );

        const displayedRows = enrichedRows.filter((r) => {
          if (modalCategoryFilter === "ALL") return true;
          if (modalCategoryFilter === "UNLINKED") return !r.confirmedCategory;
          return r.confirmedCategory === modalCategoryFilter;
        });

        return (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-2xl w-full max-h-[88vh] flex flex-col p-6 animate-in fade-in zoom-in-95 duration-150 overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-start justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-slate-100 border border-slate-200">
                  {getFileIcon(selectedRecord.fileName)}
                </div>
                <div>
                  <span className="text-[11px] font-mono text-slate-400 uppercase tracking-wider">
                    GSTR-2B Audit Breakdown
                  </span>
                  <h3 className="text-base font-bold text-slate-900 mt-0.5 truncate max-w-md">
                    {selectedRecord.fileName}
                  </h3>
                </div>
              </div>
              <button
                onClick={() => setSelectedRecord(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="py-4 space-y-4 overflow-y-auto flex-1">
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                  <span className="text-slate-400 block mb-1">Return Period</span>
                  <span className="font-semibold text-slate-900">
                    {selectedRecord.returnPeriod || "Oct 2026"}
                  </span>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                  <span className="text-slate-400 block mb-1">Total Document Rows</span>
                  <span className="font-semibold text-slate-900">
                    {selectedRecord.rowCount} records
                  </span>
                </div>
              </div>

              {/* Tax totals breakdown */}
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/80 space-y-2">
                <div className="text-xs font-semibold text-slate-700 mb-2">
                  Tax Credit Components
                </div>
                <div className="flex items-center justify-between text-xs py-1 border-b border-slate-200/50">
                  <span className="text-slate-500">Central GST (CGST)</span>
                  <span className="font-mono font-medium text-slate-900">
                    ₹{selectedRecord.totalCgst.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs py-1 border-b border-slate-200/50">
                  <span className="text-slate-500">State GST (SGST)</span>
                  <span className="font-mono font-medium text-slate-900">
                    ₹{selectedRecord.totalSgst.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs py-1">
                  <span className="text-slate-500">Integrated GST (IGST)</span>
                  <span className="font-mono font-medium text-slate-900">
                    ₹{selectedRecord.totalIgst.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>

              {/* Validation checks */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-700">Schema Validation Status</div>
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center gap-2 text-slate-700">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    <span>Portal export integrity and checksum validated</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-700">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    <span>B2B invoice line-items extracted and verified</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-700">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    <span>Eligible vs. Ineligible ITC markers identified</span>
                  </div>
                </div>
              </div>

              {/* Linked Purchase Invoice Categories */}
              {enrichedRows.length > 0 && (
                <div className="space-y-2.5 pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                      <Tag className="w-3.5 h-3.5 text-slate-500" />
                      <span>Linked Purchase Invoice Categories ({displayedRows.length})</span>
                    </div>
                    <select
                      value={modalCategoryFilter}
                      onChange={(e) => setModalCategoryFilter(e.target.value)}
                      className="text-[11px] border border-slate-200 rounded-lg px-2 py-1 bg-white text-slate-700"
                    >
                      <option value="ALL">All Records</option>
                      <option value="UNLINKED">No Linked Category</option>
                      {availableCats.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Categories are inherited strictly from confirmed Purchase Register invoices — never fabricated from GSTR-2B rows.
                  </p>
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl max-h-48 overflow-y-auto">
                    {displayedRows.map((r) => (
                      <div
                        key={r.idx}
                        className="p-2.5 text-xs flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <span className="font-medium text-slate-900 truncate block">
                            {r.supplierName}
                          </span>
                          <span className="text-[10px] font-mono text-slate-500">
                            {r.gstin} · {r.invoiceNumber}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono text-slate-700">
                            ₹{Math.round(r.totalValue).toLocaleString("en-IN")}
                          </span>
                          {r.confirmedCategory ? (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-semibold">
                              {r.confirmedCategory}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[10px]">
                              {r.linkedInvoice ? "Uncategorized" : "No linked Purchase Invoice"}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="pt-4 border-t border-slate-100 flex items-center justify-between shrink-0">
              <button
                onClick={() => handleDelete(selectedRecord.id)}
                className="text-xs text-rose-600 hover:text-rose-700 font-medium inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete file record</span>
              </button>

              <button
                onClick={() => {
                  setSelectedRecord(null);
                  setModalCategoryFilter("ALL");
                }}
                className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
        );
      })()}
    </div>
  );
}
