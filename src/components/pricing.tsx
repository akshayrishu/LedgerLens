"use client";

import { useState } from "react";
import Link from "next/link";
import ScrollReveal from "@/components/scroll-reveal";

const plans = [
  {
    name: "Starter",
    badge: "Solo Practitioner",
    monthlyPrice: "₹2,499",
    annualPrice: "₹1,999",
    period: "/month",
    description: "Ideal for individual CA practitioners managing up to 10 clients.",
    features: [
      "Up to 500 invoices / month",
      "Automated GSTR-2B JSON matching",
      "Exportable discrepancy reports",
      "Standard email support",
    ],
    cta: "Start Free Trial",
    popular: false,
  },
  {
    name: "Professional",
    badge: "Growing CA Firm",
    monthlyPrice: "₹6,999",
    annualPrice: "₹5,499",
    period: "/month",
    description: "Designed for mid-sized CA firms with multi-client workflows.",
    features: [
      "Up to 3,000 invoices / month",
      "Multi-tenant client scoping",
      "Credit-at-risk intelligence dashboard",
      "Side-by-side low confidence OCR editor",
      "Role-based access control (3 staff seats)",
      "Priority WhatsApp & phone support",
    ],
    cta: "Start Free Trial",
    popular: true,
  },
  {
    name: "Enterprise",
    badge: "Large Practice",
    monthlyPrice: "₹14,999",
    annualPrice: "₹11,999",
    period: "/month",
    description: "For large firms and corporate tax teams requiring custom throughput.",
    features: [
      "Unlimited invoice reconciliation",
      "Unlimited staff seats & client GSTINs",
      "Custom ERP / Tally API integrations",
      "Dedicated account manager & SLA",
      "Custom audit trail & SOC 2 compliance reports",
    ],
    cta: "Contact Sales",
    popular: false,
  },
];

export default function Pricing() {
  const [isAnnual, setIsAnnual] = useState(true);

  return (
    <section id="pricing" className="py-24 bg-white">
      <div className="max-w-6xl mx-auto px-6">
        <ScrollReveal>
          <p className="text-center text-xs font-semibold uppercase tracking-widest text-indigo-600">
            Transparent Pricing
          </p>
          <h2 className="mt-3 text-center text-3xl font-bold text-slate-900 lg:text-4xl">
            Built for CA Firms of Every Size
          </h2>
          <p className="mt-4 text-center text-lg text-slate-500 max-w-2xl mx-auto">
            Choose a plan that fits your monthly invoice volume. No surprise fees.
          </p>

          {/* Monthly / Annual Toggle */}
          <div className="mt-8 flex items-center justify-center gap-3">
            <span
              className={`text-sm font-medium ${
                !isAnnual ? "text-slate-900" : "text-slate-500"
              }`}
            >
              Monthly
            </span>
            <button
              type="button"
              onClick={() => setIsAnnual(!isAnnual)}
              className="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent bg-slate-900 transition-colors duration-200 ease-in-out focus:outline-none"
              role="switch"
              aria-checked={isAnnual}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                  isAnnual ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
            <div className="flex items-center gap-1.5">
              <span
                className={`text-sm font-medium ${
                  isAnnual ? "text-slate-900" : "text-slate-500"
                }`}
              >
                Annual
              </span>
              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                Save 20%
              </span>
            </div>
          </div>
        </ScrollReveal>

        {/* Pricing Cards Grid */}
        <div className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-6">
          {plans.map((plan, i) => (
            <ScrollReveal key={plan.name} delay={i * 0.1}>
              <div
                className={`relative h-full flex flex-col justify-between rounded-2xl border p-8 transition-shadow hover:shadow-lg ${
                  plan.popular
                    ? "border-indigo-600 bg-white shadow-md ring-1 ring-indigo-600"
                    : "border-slate-200 bg-white shadow-xs"
                }`}
              >
                {plan.popular && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-indigo-600 px-3 py-0.5 text-xs font-semibold text-white shadow-xs">
                    Most Popular
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-xl font-bold text-slate-900">{plan.name}</h3>
                    <span className="text-[11px] font-medium text-slate-500 bg-slate-100 rounded-md px-2 py-0.5">
                      {plan.badge}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-slate-500 leading-relaxed">
                    {plan.description}
                  </p>

                  <div className="mt-6 flex items-baseline gap-1">
                    <span className="text-4xl font-extrabold text-slate-900 font-mono tracking-tight">
                      {isAnnual ? plan.annualPrice : plan.monthlyPrice}
                    </span>
                    <span className="text-xs font-medium text-slate-400">
                      {plan.period}
                    </span>
                  </div>
                  {isAnnual && (
                    <p className="text-[11px] text-slate-400 mt-1">
                      Billed annually (tax invoice provided)
                    </p>
                  )}

                  <div className="mt-6 border-t border-slate-100 pt-6">
                    <p className="text-xs font-semibold text-slate-800 uppercase tracking-wider">
                      Included features
                    </p>
                    <ul className="mt-3.5 space-y-2.5">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2.5 text-xs text-slate-600">
                          <span className="text-emerald-600 font-bold shrink-0">✓</span>
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="mt-8 pt-4">
                  <Link
                    href="/signup"
                    className={`block w-full py-2.5 text-center text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      plan.popular
                        ? "bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs"
                        : "bg-slate-900 hover:bg-slate-800 text-white"
                    }`}
                  >
                    {plan.cta}
                  </Link>
                </div>
              </div>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  );
}
