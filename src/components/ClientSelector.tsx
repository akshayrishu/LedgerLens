"use client";

import React, { useState, useRef, useEffect } from "react";
import { ChevronDown, Check, Building2 } from "lucide-react";

interface ClientSelectorProps {
  selectedClient: string;
  clients: string[];
  onSelectClient: (client: string) => void;
  variant?: "dashboard" | "subpage";
}

export default function ClientSelector({
  selectedClient,
  clients,
  onSelectClient,
  variant = "dashboard",
}: ClientSelectorProps) {
  const [open, setOpen] = useState(false);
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

  const clientList = clients.length > 0 ? clients : [selectedClient];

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
          <span>Client: {selectedClient}</span>
        ) : (
          <span>
            Client: <strong className="text-slate-900">{selectedClient}</strong>
          </span>
        )}
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 mt-1.5 w-60 bg-white border border-slate-200 rounded-xl shadow-lg z-50 overflow-hidden"
        >
          <div className="px-3 py-2 border-b border-slate-100 bg-slate-50/70">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Select Client / Firm
            </span>
          </div>
          <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
            {clientList.map((client) => {
              const isSelected = selectedClient === client;
              return (
                <button
                  key={client}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onSelectClient(client);
                    setOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2.5 flex items-center justify-between hover:bg-slate-50 transition-colors cursor-pointer ${
                    isSelected ? "bg-slate-50/90" : ""
                  }`}
                >
                  <span className="flex items-center gap-2 text-xs text-slate-800 truncate">
                    <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className={isSelected ? "font-semibold text-slate-900" : "font-medium"}>
                      {client}
                    </span>
                  </span>
                  {isSelected && (
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
