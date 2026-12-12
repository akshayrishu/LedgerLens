"use client";

import React, { useState } from "react";
import {
  X,
  Tag,
  Plus,
  Search,
  Edit3,
  Archive,
  RotateCcw,
} from "lucide-react";
import { InvoiceCategoryDTO } from "@/types/categories";

interface ManageCategoriesModalProps {
  isOpen: boolean;
  onClose: () => void;
  clientName: string;
  categories: InvoiceCategoryDTO[];
  onRefresh: () => void;
  onOpenCreate: () => void;
  onOpenEdit: (cat: InvoiceCategoryDTO) => void;
}

export default function ManageCategoriesModal({
  isOpen,
  onClose,
  clientName,
  categories,
  onRefresh,
  onOpenCreate,
  onOpenEdit,
}: ManageCategoriesModalProps) {
  const [search, setSearch] = useState("");
  const [showArchived, setShowArchived] = useState(false);

  if (!isOpen) return null;

  const filtered = categories.filter((c) => {
    if (!showArchived && c.status === "ARCHIVED") return false;
    if (
      search.trim() &&
      !c.name.toLowerCase().includes(search.toLowerCase()) &&
      !(c.description || "").toLowerCase().includes(search.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  async function handleToggleArchive(cat: InvoiceCategoryDTO) {
    const nextStatus = cat.status === "ACTIVE" ? "ARCHIVED" : "ACTIVE";
    const res = await fetch(`/api/categories/${cat.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      onRefresh();
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between shrink-0">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Tag className="w-4 h-4 text-slate-700" />
              Manage Categories — {clientName}
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Create, rename, edit, or archive invoice categories without leaving your workflow
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenCreate}
              className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-lg inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New Category
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search categories..."
              className="w-full text-xs pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg bg-slate-50/50 focus:bg-white focus:outline-none focus:border-slate-800"
            />
          </div>
          <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.target.checked)}
              className="rounded border-slate-300"
            />
            Show archived
          </label>
        </div>

        <div className="p-4 overflow-y-auto divide-y divide-slate-100 flex-1">
          {filtered.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-8">
              No categories match your search.
            </p>
          ) : (
            filtered.map((cat) => (
              <div
                key={cat.id}
                className={`py-3 flex items-center justify-between gap-4 text-xs ${
                  cat.status === "ARCHIVED" ? "opacity-60" : ""
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900">{cat.name}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                        cat.status === "ACTIVE"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {cat.status}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      ({cat.invoiceCount} invoice{cat.invoiceCount === 1 ? "" : "s"})
                    </span>
                  </div>
                  {cat.description && (
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">
                      {cat.description}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenEdit(cat)}
                    title="Edit category"
                    className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleArchive(cat)}
                    title={cat.status === "ACTIVE" ? "Archive" : "Restore"}
                    className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded cursor-pointer"
                  >
                    {cat.status === "ACTIVE" ? (
                      <Archive className="w-3.5 h-3.5" />
                    ) : (
                      <RotateCcw className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
