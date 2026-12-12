"use client";

import Link from "next/link";
import { motion } from "framer-motion";

function InvoiceMockup() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.7, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className="rounded-xl border border-slate-200 shadow-lg bg-white overflow-hidden"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200">
        {/* Left Pane — PDF Invoice */}
        <div>
          <div className="bg-slate-50 px-4 py-3 flex items-center justify-between border-b border-slate-200">
            <div className="flex items-center gap-2">
              <svg
                className="w-4 h-4 text-red-500"
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <path d="M7 2a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-6-6H7zm0 2h6v5h5v11H7V4zm2 8v2h6v-2H9zm0 4v2h4v-2H9z" />
              </svg>
              <span className="text-xs text-slate-600 font-medium truncate">
                invoice_march_2024.pdf
              </span>
            </div>
            <span className="text-[10px] font-semibold uppercase tracking-wider bg-red-50 text-red-600 px-2 py-0.5 rounded">
              PDF
            </span>
          </div>
          <div className="p-4 space-y-4">
            <div>
              <p className="text-[11px] text-slate-400 uppercase tracking-wide font-medium">
                Supplier
              </p>
              <p className="text-xs text-slate-800 font-semibold mt-0.5">
                Sharma Electronics Pvt. Ltd.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-[10px] text-slate-400 uppercase tracking-wide font-medium">
                  GSTIN
                </p>
                <p className="text-xs text-slate-700 font-mono mt-0.5">
                  27AABCS1234F1Z5
                </p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400 uppercase tracking-wide font-medium">
                  Invoice No
                </p>
                <p className="text-xs text-slate-700 font-mono mt-0.5">
                  SE/2024/1847
                </p>
              </div>
            </div>
            <div>
              <p className="text-[10px] text-slate-400 uppercase tracking-wide font-medium">
                Date
              </p>
              <p className="text-xs text-slate-700 mt-0.5">15-Mar-2024</p>
            </div>
            <div className="border-t border-dashed border-slate-200 pt-3 space-y-2">
              <div className="flex items-center justify-between h-6">
                <span className="text-[11px] text-slate-500">
                  Taxable Value
                </span>
                <span className="text-xs text-slate-800 font-mono font-medium">
                  ₹28,500.00
                </span>
              </div>
              <div className="flex items-center justify-between h-6">
                <span className="text-[11px] text-slate-500">CGST 9%</span>
                <span className="text-xs text-slate-800 font-mono font-medium">
                  ₹2,565.00
                </span>
              </div>
              <div className="flex items-center justify-between h-6">
                <span className="text-[11px] text-slate-500">SGST 9%</span>
                <span className="text-xs text-slate-800 font-mono font-medium">
                  ₹2,565.00
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-slate-200 pt-2 h-7">
                <span className="text-xs text-slate-800 font-semibold">
                  Total
                </span>
                <span className="text-sm text-slate-900 font-mono font-bold">
                  ₹33,630.00
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Pane — GSTR-2B Match */}
        <div>
          <div className="bg-slate-50 px-4 py-3 flex items-center justify-between border-b border-slate-200">
            <span className="text-xs text-slate-600 font-medium">
              GSTR-2B Record
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full">
              <svg className="w-3 h-3" viewBox="0 0 20 20" fill="currentColor">
                <path
                  fillRule="evenodd"
                  d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                  clipRule="evenodd"
                />
              </svg>
              Matched
            </span>
          </div>
          <div className="p-4 space-y-4">
            <div>
              <p className="text-[11px] text-slate-400 uppercase tracking-wide font-medium">
                Supplier
              </p>
              <p className="text-xs text-slate-800 font-semibold mt-0.5">
                Sharma Electronics Pvt. Ltd.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-[10px] text-slate-400 uppercase tracking-wide font-medium">
                  GSTIN
                </p>
                <p className="text-xs text-slate-700 font-mono mt-0.5">
                  27AABCS1234F1Z5
                </p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400 uppercase tracking-wide font-medium">
                  Invoice No
                </p>
                <p className="text-xs text-slate-700 font-mono mt-0.5">
                  SE/2024/1847
                </p>
              </div>
            </div>
            <div>
              <p className="text-[10px] text-slate-400 uppercase tracking-wide font-medium">
                Filing Date
              </p>
              <p className="text-xs text-slate-700 mt-0.5">15-Mar-2024</p>
            </div>
            <div className="border-t border-dashed border-slate-200 pt-3 space-y-2">
              <div className="flex items-center justify-between h-6">
                <span className="text-[11px] text-slate-500">
                  Taxable Value
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-slate-800 font-mono font-medium">
                    ₹28,500.00
                  </span>
                  <svg
                    className="w-3.5 h-3.5 text-emerald-500"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                  >
                    <path
                      fillRule="evenodd"
                      d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                      clipRule="evenodd"
                    />
                  </svg>
                </div>
              </div>
              <div className="flex items-center justify-between h-6">
                <span className="text-[11px] text-slate-500">CGST 9%</span>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-slate-800 font-mono font-medium">
                    ₹2,565.00
                  </span>
                  <svg
                    className="w-3.5 h-3.5 text-emerald-500"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                  >
                    <path
                      fillRule="evenodd"
                      d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                      clipRule="evenodd"
                    />
                  </svg>
                </div>
              </div>
              <div className="flex items-center justify-between h-6 bg-red-50 -mx-2 px-2 rounded">
                <span className="text-[11px] text-red-700 font-medium">
                  SGST 9%
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-red-700 font-mono font-bold">
                    ₹1,115.00
                  </span>
                  <svg
                    className="w-3.5 h-3.5 text-red-500"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                  >
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L10 9.586 7.707 7.293a1 1 0 00-1.414 1.414L8.586 11l-2.293 2.293a1 1 0 101.414 1.414L10 12.414l2.293 2.293a1 1 0 001.414-1.414L11.414 11l2.293-2.293z"
                      clipRule="evenodd"
                    />
                  </svg>
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-slate-200 pt-2 h-7">
                <span className="text-[11px] text-amber-700 font-medium">
                  Difference
                </span>
                <span className="text-xs text-amber-800 font-mono font-bold">
                  ₹1,450.00
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Alert Chip */}
      <div className="bg-amber-50 border-t border-amber-200 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-amber-500" />
          </span>
          <span className="text-sm font-semibold text-amber-800">
            Credit at Risk
          </span>
        </div>
        <span className="text-sm font-bold text-amber-900 font-mono">
          ₹1,450
        </span>
      </div>
    </motion.div>
  );
}

export default function Hero() {
  return (
    <section className="min-h-[85vh] flex items-center bg-white">
      <div className="max-w-7xl mx-auto px-6 w-full py-16 lg:py-0">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          {/* Left Side — Copy */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-6"
          >
            <span className="inline-block bg-indigo-50 text-indigo-700 rounded-full px-4 py-1 text-sm font-medium">
              Built for Indian GST Compliance
            </span>
            <h1 className="text-4xl lg:text-5xl font-bold text-slate-900 leading-tight tracking-tight">
              From Raw Invoice to Credit Clarity — in Minutes
            </h1>
            <p className="text-lg text-slate-500 leading-relaxed max-w-lg">
              LedgerLens extracts GST fields from PDFs, scans, and photos — then
              reconciles every invoice against your purchase records and GSTR-2B.
              See exactly which input tax credits are claimable and which are at
              risk.
            </p>
            <div className="flex flex-wrap items-center gap-5 pt-2">
              <Link
                href="/signup"
                className="bg-indigo-600 text-white px-8 py-3.5 rounded-lg text-base font-semibold hover:bg-indigo-700 transition shadow-sm cursor-pointer inline-block"
              >
                Start Reconciling
              </Link>
              <a
                href="#how-it-works"
                className="text-indigo-600 font-medium hover:text-indigo-700 transition"
              >
                See how it works&nbsp;&rarr;
              </a>
            </div>
          </motion.div>

          {/* Right Side — Invoice Mockup */}
          <InvoiceMockup />
        </div>
      </div>
    </section>
  );
}
