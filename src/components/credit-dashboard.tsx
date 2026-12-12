"use client";

import ScrollReveal from "@/components/scroll-reveal";

const suppliers = [
  {
    name: "Sharma Electronics Pvt. Ltd.",
    gstin: "27AABCS1234F1Z5",
    invoices: 12,
    claimable: "₹1,85,400",
    atRisk: "₹1,450",
    status: "Partial" as const,
  },
  {
    name: "Patel Trading Co.",
    gstin: "24AABCP5678G1Z3",
    invoices: 8,
    claimable: "₹92,100",
    atRisk: "₹12,300",
    status: "Mismatch" as const,
  },
  {
    name: "Gupta & Sons Enterprises",
    gstin: "07AABCG9012H1Z1",
    invoices: 15,
    claimable: "₹1,24,700",
    atRisk: "₹0",
    status: "Matched" as const,
  },
  {
    name: "Mehta Supplies Ltd.",
    gstin: "29AABCM3456J1Z8",
    invoices: 6,
    claimable: "₹54,000",
    atRisk: "₹12,400",
    status: "Partial" as const,
  },
];

const statusStyles = {
  Matched: "bg-emerald-50 text-emerald-700",
  Partial: "bg-amber-50 text-amber-700",
  Mismatch: "bg-red-50 text-red-700",
};

export default function CreditDashboard() {
  return (
    <section className="py-24">
      <div className="max-w-6xl mx-auto px-6">
        <p className="text-xs font-semibold tracking-widest text-indigo-600 uppercase text-center">
          CREDIT DASHBOARD
        </p>
        <h2 className="text-3xl lg:text-4xl font-bold text-slate-900 text-center mt-3">
          Your ITC Position, at a Glance
        </h2>
        <p className="text-slate-500 text-lg text-center mt-4 max-w-2xl mx-auto">
          Track claimable credit and credit at risk across every supplier —
          updated with every reconciliation run.
        </p>

        <ScrollReveal className="mt-16">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
            {/* Top bar */}
            <div className="bg-slate-50 px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <span className="font-semibold text-slate-900">
                Credit Summary — March 2024
              </span>
              <span className="bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-sm text-slate-600">
                Mar 2024
              </span>
            </div>

            {/* Summary Cards Row */}
            <div className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Total ITC Claimed */}
                <div className="bg-slate-50 rounded-xl p-5 border border-slate-100">
                  <p className="text-sm text-slate-500">Total ITC Claimed</p>
                  <p className="text-2xl font-bold text-slate-900 font-mono mt-1">
                    ₹4,82,350
                  </p>
                </div>

                {/* Claimable Credit */}
                <div className="bg-emerald-50 rounded-xl p-5 border border-emerald-100">
                  <p className="text-sm text-emerald-600">Claimable Credit</p>
                  <p className="text-2xl font-bold text-emerald-700 font-mono mt-1">
                    ₹4,56,200
                  </p>
                  <p className="text-xs text-emerald-600 mt-1">
                    94.6% match rate
                  </p>
                </div>

                {/* Credit at Risk */}
                <div className="bg-amber-50 rounded-xl p-5 border border-amber-100">
                  <p className="text-sm text-amber-600">Credit at Risk</p>
                  <p className="text-2xl font-bold text-amber-700 font-mono mt-1">
                    ₹26,150
                  </p>
                  <p className="text-xs text-amber-600 mt-1">
                    5 suppliers affected
                  </p>
                </div>
              </div>
            </div>

            {/* Supplier Breakdown Table */}
            <div className="px-6 pb-6">
              <h3 className="text-sm font-semibold text-slate-700 mb-3">
                Breakdown by Supplier
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-slate-100">
                      <th className="text-xs text-slate-400 uppercase tracking-wider pb-2 text-left font-medium">
                        Supplier
                      </th>
                      <th className="text-xs text-slate-400 uppercase tracking-wider pb-2 text-left font-medium">
                        GSTIN
                      </th>
                      <th className="text-xs text-slate-400 uppercase tracking-wider pb-2 text-right font-medium">
                        Invoices
                      </th>
                      <th className="text-xs text-slate-400 uppercase tracking-wider pb-2 text-right font-medium">
                        Claimable
                      </th>
                      <th className="text-xs text-slate-400 uppercase tracking-wider pb-2 text-right font-medium">
                        At Risk
                      </th>
                      <th className="text-xs text-slate-400 uppercase tracking-wider pb-2 text-right font-medium">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {suppliers.map((supplier, index) => (
                      <tr
                        key={index}
                        className="border-b border-slate-50 hover:bg-slate-50/60 transition-colors"
                      >
                        <td className="text-sm text-slate-900 py-3 pr-4 whitespace-nowrap">
                          {supplier.name}
                        </td>
                        <td className="text-sm text-slate-500 font-mono py-3 pr-4 whitespace-nowrap">
                          {supplier.gstin}
                        </td>
                        <td className="text-sm text-slate-900 font-mono py-3 pr-4 text-right">
                          {supplier.invoices}
                        </td>
                        <td className="text-sm text-slate-900 font-mono py-3 pr-4 text-right whitespace-nowrap">
                          {supplier.claimable}
                        </td>
                        <td className="text-sm text-slate-900 font-mono py-3 pr-4 text-right whitespace-nowrap">
                          {supplier.atRisk}
                        </td>
                        <td className="py-3 text-right">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${statusStyles[supplier.status]}`}
                          >
                            {supplier.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Bottom bar */}
            <div className="bg-slate-50 px-6 py-3 border-t border-slate-100 flex items-center justify-between">
              <span className="text-xs text-slate-400">
                Last reconciled: 15 Mar 2024, 2:34 PM
              </span>
              <button className="text-sm text-indigo-600 font-medium hover:text-indigo-700 transition-colors">
                Export Report
              </button>
            </div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
