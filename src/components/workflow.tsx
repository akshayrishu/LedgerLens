"use client";

import ScrollReveal from "@/components/scroll-reveal";

/* ------------------------------------------------------------------ */
/*  Mini UI: File Drop Zone (Step 1)                                  */
/* ------------------------------------------------------------------ */
function MiniDropZone() {
  return (
    <div className="rounded-lg border-2 border-dashed border-slate-200 bg-slate-50/60 px-4 py-5 text-center">
      <svg
        className="mx-auto mb-2 h-6 w-6 text-slate-300"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={1.5}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13"
        />
      </svg>
      <p className="text-xs font-medium text-slate-400">Drop invoices here</p>
      <div className="mt-3 flex items-center justify-center gap-1.5">
        {["PDF", "JPG", "PNG"].map((ext) => (
          <span
            key={ext}
            className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500"
          >
            {ext}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Mini UI: Extraction Preview (Step 2)                              */
/* ------------------------------------------------------------------ */
function MiniExtractionPreview() {
  const fields = [
    { label: "GSTIN", value: "27AABCS1234F1Z5", confidence: 97 },
    { label: "Invoice Total", value: "₹33,630.00", confidence: 94 },
  ];

  return (
    <div className="space-y-3 rounded-lg border border-slate-100 bg-slate-50/60 p-4">
      {fields.map((f) => (
        <div key={f.label}>
          <p className="text-xs text-slate-400">{f.label}</p>
          <p className="font-mono text-sm text-slate-900">{f.value}</p>
          <div className="mt-1 flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-emerald-500"
                style={{ width: `${f.confidence}%` }}
              />
            </div>
            <span className="whitespace-nowrap text-[10px] font-medium text-emerald-600">
              {f.confidence}% confidence
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Mini UI: Match Results (Step 3)                                   */
/* ------------------------------------------------------------------ */
function MiniMatchResults() {
  return (
    <div className="space-y-2.5 rounded-lg border border-slate-100 bg-slate-50/60 p-4">
      {/* Matched row */}
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-slate-700">
          Sharma Electronics
        </span>
        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">
          Matched
        </span>
      </div>

      <div className="border-t border-slate-100" />

      {/* Mismatch row */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-slate-700">
          Patel Traders
        </span>
        <div className="flex items-center gap-2">
          <span className="whitespace-nowrap text-[10px] font-medium text-amber-600">
            ₹2,100 at risk
          </span>
          <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-semibold text-amber-700">
            Mismatch
          </span>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Connecting Arrow (between cards on desktop)                       */
/* ------------------------------------------------------------------ */
function ConnectingArrow() {
  return (
    <div className="hidden md:flex absolute -right-4 top-1/2 z-10 -translate-y-1/2 translate-x-1/2 items-center justify-center">
      <svg
        className="h-5 w-5 text-slate-300"
        fill="none"
        viewBox="0 0 20 20"
        stroke="currentColor"
        strokeWidth={1.5}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M4 10h12m0 0-4-4m4 4-4 4"
        />
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Step data                                                         */
/* ------------------------------------------------------------------ */
const steps = [
  {
    number: "01",
    title: "Bulk Invoice Intake",
    description:
      "Upload PDF invoices, phone photos, or scanned documents. Process hundreds of invoices in a single batch.",
    visual: <MiniDropZone />,
    hasArrow: true,
  },
  {
    number: "02",
    title: "AI-Powered Extraction",
    description:
      "Our AI reads every invoice field — GSTINs, tax amounts, line items. Review low-confidence values in a side-by-side screen.",
    visual: <MiniExtractionPreview />,
    hasArrow: true,
  },
  {
    number: "03",
    title: "Match Against GSTR-2B",
    description:
      "Every invoice is reconciled against GSTR-2B records. Mismatches are explained, and credit at risk is calculated by supplier.",
    visual: <MiniMatchResults />,
    hasArrow: false,
  },
];

/* ------------------------------------------------------------------ */
/*  Workflow Section                                                  */
/* ------------------------------------------------------------------ */
export default function Workflow() {
  return (
    <section className="bg-slate-50/50 py-24">
      <div className="mx-auto max-w-6xl px-6">
        {/* ---- Header ---- */}
        <p className="text-center text-xs font-semibold uppercase tracking-widest text-indigo-600">
          How It Works
        </p>
        <h2 className="mt-3 text-center text-3xl font-bold text-slate-900 lg:text-4xl">
          Three Steps to Credit Clarity
        </h2>
        <p className="mt-4 text-center text-lg text-slate-500">
          No spreadsheets. No manual matching. Just upload and get answers.
        </p>

        {/* ---- Pipeline ---- */}
        <div className="mt-16 grid grid-cols-1 gap-8 md:grid-cols-3">
          {steps.map((step, i) => (
            <ScrollReveal key={step.number} delay={i * 0.1}>
              <div className="relative h-full rounded-xl border border-slate-100 bg-white p-8 shadow-sm transition-shadow hover:shadow-md">
                {/* Watermark number */}
                <span className="pointer-events-none select-none text-5xl font-extrabold tracking-tight text-slate-300">
                  {step.number}
                </span>

                {/* Mini visual */}
                <div className="mt-4">{step.visual}</div>

                {/* Text */}
                <h3 className="mt-5 text-lg font-semibold text-slate-900">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">
                  {step.description}
                </p>

                {/* Connecting arrow */}
                {step.hasArrow && <ConnectingArrow />}
              </div>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  );
}
