"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  X,
  Mail,
  MessageCircle,
  Loader2,
  Send,
  Copy,
  Check,
  RefreshCw,
  AlertCircle,
  Sparkles,
} from "lucide-react";

export interface FollowUpItemDTO {
  id: string;
  runId: string;
  clientName: string;
  returnPeriod: string;
  supplierName: string;
  gstin: string;
  invoiceNumber: string | null;
  invoiceValue: number | null;
  gstr2bValue: number | null;
  taxDifference: number;
  matchStatus: string;
  flaggedForFollowUp: boolean;
  followUpStatus: "PENDING" | "NOTICE_SENT" | "PAYMENT_HELD" | "RESOLVED";
  resolutionNote: string | null;
  lastContactedAt: string | null;
  createdAt: string;
  vendorEmail: string | null;
  vendorPhone: string | null;
}

export interface NoticeDrawerTarget {
  supplierName: string;
  gstin: string;
  items: FollowUpItemDTO[];
  totalItcAtRisk: number;
  vendorEmail: string | null;
  vendorPhone: string | null;
}

interface NoticeDrawerProps {
  target: NoticeDrawerTarget | null;
  onClose: () => void;
  onNoticeSent: (payload: {
    itemIds: string[];
    gstin: string;
    vendorEmail?: string;
    vendorPhone?: string;
    unresolvedCount?: number;
    message: string;
  }) => void;
  onCopySuccess: (message: string, itemIds: string[]) => void;
}

type Channel = "EMAIL" | "WHATSAPP";
type Tone = "POLITE" | "FIRM" | "PAYMENT_HOLD";

function formatINR(val: number): string {
  return "₹" + Math.round(val).toLocaleString("en-IN");
}

function formatStatusSubtitle(items: FollowUpItemDTO[]): string {
  if (items.length > 1) {
    return `${items.length} Flagged Invoices`;
  }
  const status = items[0]?.matchStatus;
  if (status === "VALUE_MISMATCH") return "Value Mismatch";
  if (status === "IN_BOOKS_ONLY") return "Missing in GSTR-2B";
  if (status === "MISSING_IN_2B") return "Not in Books";
  return "Discrepancy";
}

export default function NoticeDrawer({
  target,
  onClose,
  onNoticeSent,
  onCopySuccess,
}: NoticeDrawerProps) {
  const [channel, setChannel] = useState<Channel>("EMAIL");
  const [tone, setTone] = useState<Tone>("FIRM");
  const [vendorEmail, setVendorEmail] = useState("");
  const [vendorPhone, setVendorPhone] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [draftLoading, setDraftLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [copied, setCopied] = useState(false);
  const [markSentOnCopy, setMarkSentOnCopy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const requestCounterRef = useRef(0);

  // Reset contact fields when target changes
  useEffect(() => {
    if (!target) return;
    setVendorEmail(target.vendorEmail || "");
    setVendorPhone(target.vendorPhone || "");
    setErrorMsg(null);
    setCopied(false);
  }, [target]);

  // Escape key closes drawer
  useEffect(() => {
    if (!target) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [target, onClose]);

  async function generateDraft(
    activeTarget: NoticeDrawerTarget,
    activeChannel: Channel,
    activeTone: Tone
  ) {
    const reqId = ++requestCounterRef.current;
    setDraftLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/follow-ups/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemIds: activeTarget.items.map((i) => i.id),
          channel: activeChannel,
          tone: activeTone,
        }),
      });

      const data = await res.json();
      if (reqId !== requestCounterRef.current) return;

      if (!res.ok) {
        setErrorMsg(data.error || "Failed to generate AI notice draft");
        return;
      }

      setSubject(data.subject || "");
      setBody(data.body || "");
    } catch (err: any) {
      if (reqId !== requestCounterRef.current) return;
      setErrorMsg(err?.message || "Failed to connect to AI draft service");
    } finally {
      if (reqId === requestCounterRef.current) {
        setDraftLoading(false);
      }
    }
  }

  // Auto-draft when drawer opens or channel/tone changes
  useEffect(() => {
    if (!target) return;
    generateDraft(target, channel, tone);
  }, [target, channel, tone]);

  if (!target) return null;

  const itemIds = target.items.map((i) => i.id);

  async function handleSendNotice() {
    if (!target) return;
    setErrorMsg(null);

    if (channel === "EMAIL") {
      if (!vendorEmail.trim()) {
        setErrorMsg("Please enter the vendor's email address before sending.");
        return;
      }
      if (!subject.trim() || !body.trim()) {
        setErrorMsg("Subject and notice message cannot be empty.");
        return;
      }

      setSending(true);
      try {
        const res = await fetch("/api/follow-ups/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            itemIds,
            gstin: target.gstin,
            vendorEmail: vendorEmail.trim(),
            subject: subject.trim(),
            body: body.trim(),
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          setErrorMsg(data.error || "Failed to send email notice");
          return;
        }

        onNoticeSent({
          itemIds,
          gstin: target.gstin,
          vendorEmail: vendorEmail.trim(),
          unresolvedCount: data.unresolvedCount,
          message: `Notice emailed to ${vendorEmail.trim()}`,
        });
      } catch (err: any) {
        setErrorMsg(err?.message || "Failed to send notice");
      } finally {
        setSending(false);
      }
      return;
    }

    // WhatsApp mode: open WhatsApp Web/App, save phone, and mark Notice Sent
    if (!body.trim()) {
      setErrorMsg("Message body cannot be empty.");
      return;
    }

    setSending(true);
    try {
      const digits = vendorPhone.replace(/[^\d]/g, "");
      const waUrl = digits
        ? `https://wa.me/${digits}?text=${encodeURIComponent(body.trim())}`
        : `https://wa.me/?text=${encodeURIComponent(body.trim())}`;
      window.open(waUrl, "_blank", "noopener,noreferrer");

      const res = await fetch("/api/follow-ups", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemIds,
          followUpStatus: "NOTICE_SENT",
          gstin: target.gstin,
          vendorPhone: vendorPhone.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to update follow-up status");
        return;
      }

      onNoticeSent({
        itemIds,
        gstin: target.gstin,
        vendorPhone: vendorPhone.trim() || undefined,
        unresolvedCount: data.unresolvedCount,
        message: "Opened WhatsApp & marked as Notice Sent",
      });
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to mark WhatsApp notice sent");
    } finally {
      setSending(false);
    }
  }

  async function handleCopyNotice() {
    if (!target || !body.trim()) return;
    const textToCopy =
      channel === "EMAIL" && subject.trim()
        ? `Subject: ${subject.trim()}\n\n${body.trim()}`
        : body.trim();

    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);

      if (markSentOnCopy) {
        const res = await fetch("/api/follow-ups", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            itemIds,
            followUpStatus: "NOTICE_SENT",
            gstin: target.gstin,
            ...(channel === "EMAIL" && vendorEmail.trim()
              ? { vendorEmail: vendorEmail.trim() }
              : {}),
            ...(channel === "WHATSAPP" && vendorPhone.trim()
              ? { vendorPhone: vendorPhone.trim() }
              : {}),
          }),
        });
        const data = await res.json();
        if (res.ok) {
          onNoticeSent({
            itemIds,
            gstin: target.gstin,
            vendorEmail: channel === "EMAIL" ? vendorEmail.trim() || undefined : undefined,
            vendorPhone: channel === "WHATSAPP" ? vendorPhone.trim() || undefined : undefined,
            unresolvedCount: data.unresolvedCount,
            message: "Notice copied & marked as Notice Sent",
          });
          return;
        }
      }

      onCopySuccess("Notice copied to clipboard", itemIds);
    } catch {
      setErrorMsg("Unable to access clipboard. Please copy manually.");
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/20 backdrop-blur-[1px] transition-opacity"
      />

      {/* Slide-over panel */}
      <aside className="relative z-10 w-full max-w-[460px] bg-white border-l border-slate-200 shadow-2xl flex flex-col h-full">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-200/80 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900 tracking-tight">
              Draft Discrepancy Notice
            </h2>
            <p className="text-xs text-slate-500 mt-1 truncate">
              {target.supplierName} •{" "}
              <span className="font-mono tabular-nums font-medium text-slate-700">
                {formatINR(target.totalItcAtRisk)}
              </span>{" "}
              {formatStatusSubtitle(target.items)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Channel Toggle */}
          <div>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200/70">
              <button
                type="button"
                onClick={() => setChannel("EMAIL")}
                className={`py-2 px-3 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  channel === "EMAIL"
                    ? "bg-slate-900 text-white shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Email</span>
              </button>
              <button
                type="button"
                onClick={() => setChannel("WHATSAPP")}
                className={`py-2 px-3 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  channel === "WHATSAPP"
                    ? "bg-slate-900 text-white shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </button>
            </div>
          </div>

          {/* Tone Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-800 mb-2">
              Tone
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: "POLITE", label: "Polite" },
                  { id: "FIRM", label: "Firm (Sec 16(2)(aa))" },
                  { id: "PAYMENT_HOLD", label: "Payment Hold" },
                ] as const
              ).map((option) => {
                const active = tone === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setTone(option.id)}
                    className={`py-2 px-2.5 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer text-center leading-tight ${
                      active
                        ? "bg-slate-900 text-white border-slate-900 shadow-2xs"
                        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Vendor Contact Input (Smart Vendor Memory) */}
          <div>
            <label className="block text-xs font-semibold text-slate-800 mb-1.5">
              {channel === "EMAIL"
                ? "Vendor Email (Saved to GSTIN)"
                : "Vendor WhatsApp Number (Saved to GSTIN)"}
            </label>
            {channel === "EMAIL" ? (
              <input
                type="email"
                value={vendorEmail}
                onChange={(e) => setVendorEmail(e.target.value)}
                placeholder="accounts@supplier.in"
                className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
              />
            ) : (
              <input
                type="tel"
                value={vendorPhone}
                onChange={(e) => setVendorPhone(e.target.value)}
                placeholder="+91 98XXXXXXXX"
                className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
              />
            )}
            <p className="text-[11px] text-slate-400 mt-1 font-mono">
              GSTIN: {target.gstin}
            </p>
          </div>

          {/* AI Draft Preview */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-slate-500" />
                <span className="text-xs font-semibold text-slate-800">
                  AI Draft Preview
                </span>
              </div>
              <button
                type="button"
                onClick={() => generateDraft(target, channel, tone)}
                disabled={draftLoading}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-900 disabled:opacity-40 cursor-pointer"
              >
                <RefreshCw
                  className={`w-3 h-3 ${draftLoading ? "animate-spin" : ""}`}
                />
                <span>Regenerate</span>
              </button>
            </div>

            {draftLoading ? (
              <div className="border border-slate-200 rounded-xl p-5 bg-slate-50/70 space-y-3">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-700" />
                  <span>Drafting {channel === "WHATSAPP" ? "WhatsApp" : "email"} notice from live NeonDB figures...</span>
                </div>
                <div className="space-y-2 animate-pulse">
                  <div className="h-3 bg-slate-200/80 rounded w-3/4" />
                  <div className="h-3 bg-slate-200/70 rounded w-full" />
                  <div className="h-3 bg-slate-200/70 rounded w-5/6" />
                  <div className="h-3 bg-slate-200/60 rounded w-2/3" />
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {channel === "EMAIL" && (
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      Subject
                    </label>
                    <input
                      type="text"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="Email subject..."
                      className="w-full px-3 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
                    />
                  </div>
                )}

                <div>
                  {channel === "EMAIL" && (
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      Message Body
                    </label>
                  )}
                  <textarea
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    rows={channel === "WHATSAPP" ? 8 : 11}
                    placeholder="Draft message will appear here..."
                    className="w-full px-3.5 py-3 text-xs text-slate-800 leading-relaxed bg-white border border-slate-200 rounded-xl resize-y focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Optional mark-sent on copy toggle */}
          <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={markSentOnCopy}
              onChange={(e) => setMarkSentOnCopy(e.target.checked)}
              className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
            />
            <span>Mark status as Notice Sent when using Copy Notice</span>
          </label>

          {/* Error alert */}
          {errorMsg && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50/70 flex items-center gap-3">
          <button
            type="button"
            onClick={handleSendNotice}
            disabled={sending || draftLoading}
            className="flex-1 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold py-2.5 px-4 rounded-lg shadow-2xs transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {sending ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Sending...</span>
              </>
            ) : (
              <>
                <Send className="w-3.5 h-3.5" />
                <span>Send Notice</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleCopyNotice}
            disabled={draftLoading || !body.trim()}
            className="bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 text-xs font-semibold py-2.5 px-4 rounded-lg shadow-2xs transition-colors inline-flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-slate-500" />
                <span>Copy Notice</span>
              </>
            )}
          </button>
        </div>
      </aside>
    </div>
  );
}
