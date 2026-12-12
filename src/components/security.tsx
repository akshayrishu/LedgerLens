"use client";

import ScrollReveal from "@/components/scroll-reveal";

const auditEntries = [
  { time: "10:42 AM", action: "Match overridden by CA Admin", highlight: true },
  { time: "10:38 AM", action: "SGST value corrected: ₹1,115 → ₹2,565", highlight: false },
  { time: "10:35 AM", action: "Invoice SE/2024/1847 extracted", highlight: false },
];

const files = [
  { name: "invoice_march_2024.pdf", type: "PDF", size: "2.4 MB", date: "Uploaded 15 Mar" },
  { name: "photo_receipt.jpg", type: "JPG", size: "1.1 MB", date: "Uploaded 15 Mar" },
];

const roles = [
  { role: "CA Admin", view: true, override: true, export: true },
  { role: "Staff Accountant", view: true, override: false, export: true },
  { role: "View Only", view: true, override: false, export: false },
];

const complianceRows = [
  { label: "SOC 2 Type II", dotColor: "text-emerald-500", status: "Compliant", statusColor: "text-emerald-600" },
  { label: "GDPR", dotColor: "text-emerald-500", status: "Compliant", statusColor: "text-emerald-600" },
  { label: "Data Residency: India", dotColor: "text-indigo-500", status: "IN Region", statusColor: "text-indigo-600" },
];

function CheckMark() {
  return <span className="text-emerald-500 font-semibold">✓</span>;
}

function CrossMark() {
  return <span className="text-red-400 font-semibold">✗</span>;
}

export default function Security() {
  return (
    <section className="py-24 bg-slate-50/50">
      <div className="max-w-6xl mx-auto px-6">
        {/* Header */}
        <ScrollReveal>
          <p className="text-xs font-semibold tracking-widest text-indigo-600 uppercase text-center">
            Security & Trust
          </p>
          <h2 className="text-3xl lg:text-4xl font-bold text-slate-900 text-center mt-3">
            Enterprise-Grade Security, Not Just Buzzwords
          </h2>
          <p className="text-slate-500 text-lg text-center mt-4 max-w-2xl mx-auto">
            Every feature built with CA firms&#39; compliance requirements in mind.
          </p>
        </ScrollReveal>

        {/* Bento Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-16">
          {/* Card 1 — Tenant Isolation */}
          <ScrollReveal delay={0}>
            <div className="bg-white rounded-xl border border-slate-100 p-6 hover:shadow-md transition-shadow h-full">
              <h3 className="font-semibold text-slate-900 text-base">
                Strict Tenant Isolation
              </h3>
              <p className="text-sm text-slate-500 mt-1">
                Firm and client scoping applied to every query
              </p>
              <div className="bg-slate-50 rounded-lg p-3 mt-4">
                <pre className="font-mono text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
{`SELECT * FROM invoices
WHERE tenant_id = 'firm_patel_ca'
  AND client_id = 'client_0042'`}
                </pre>
                <p className="text-xs text-emerald-600 mt-3">
                  ● Scoped — 0 cross-tenant results
                </p>
              </div>
            </div>
          </ScrollReveal>

          {/* Card 2 — Audit Trail */}
          <ScrollReveal delay={0.05}>
            <div className="bg-white rounded-xl border border-slate-100 p-6 hover:shadow-md transition-shadow h-full">
              <h3 className="font-semibold text-slate-900 text-base">
                Immutable Audit Trail
              </h3>
              <p className="text-sm text-slate-500 mt-1">
                Every correction and override is permanently recorded
              </p>
              <div className="bg-slate-50 rounded-lg p-3 mt-4">
                {auditEntries.map((entry, i) => (
                  <div
                    key={i}
                    className="border-l-2 border-slate-200 pl-3 py-1.5"
                  >
                    <span className="text-xs text-slate-400">{entry.time}</span>{" "}
                    <span
                      className={`text-xs text-slate-700 ${
                        entry.highlight ? "font-medium" : ""
                      }`}
                    >
                      {entry.action}
                    </span>
                  </div>
                ))}
                <p className="text-xs text-slate-400 italic mt-2">
                  Tamper-proof log
                </p>
              </div>
            </div>
          </ScrollReveal>

          {/* Card 3 — File Encryption */}
          <ScrollReveal delay={0.1}>
            <div className="bg-white rounded-xl border border-slate-100 p-6 hover:shadow-md transition-shadow h-full">
              <h3 className="font-semibold text-slate-900 text-base">
                Encrypted at Rest
              </h3>
              <p className="text-sm text-slate-500 mt-1">
                Invoice files secured with AES-256 encryption
              </p>
              <div className="bg-slate-50 rounded-lg p-3 mt-4 space-y-3">
                {files.map((file, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className="bg-indigo-100 rounded-lg w-10 h-10 flex items-center justify-center shrink-0">
                      <span className="text-xs font-bold text-indigo-600">
                        {file.type}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-slate-700 truncate">
                        {file.name}
                      </p>
                      <p className="text-xs text-slate-400">
                        {file.size} · {file.date}
                      </p>
                    </div>
                    <span className="bg-emerald-50 text-emerald-700 text-xs font-medium rounded-full px-2 py-0.5 shrink-0">
                      Encrypted at Rest
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </ScrollReveal>

          {/* Card 4 — Role-Based Access (spans 2 cols on lg) */}
          <ScrollReveal delay={0.15} className="md:col-span-1 lg:col-span-2">
            <div className="bg-white rounded-xl border border-slate-100 p-6 hover:shadow-md transition-shadow h-full">
              <h3 className="font-semibold text-slate-900">
                Role-Based Access Control
              </h3>
              <p className="text-sm text-slate-500 mt-1">
                Granular permissions for every team member
              </p>
              <div className="bg-slate-50 rounded-lg p-4 mt-4 overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-slate-400">
                      <th className="text-left pb-2 font-medium">Role</th>
                      <th className="text-center pb-2 font-medium">
                        View Invoices
                      </th>
                      <th className="text-center pb-2 font-medium">
                        Override Matches
                      </th>
                      <th className="text-center pb-2 font-medium">
                        Export Data
                      </th>
                    </tr>
                  </thead>
                  <tbody className="text-slate-700">
                    {roles.map((row, i) => (
                      <tr
                        key={i}
                        className={
                          i < roles.length - 1
                            ? "border-b border-slate-100"
                            : ""
                        }
                      >
                        <td className="py-2 font-medium text-slate-800">
                          {row.role}
                        </td>
                        <td className="py-2 text-center">
                          {row.view ? <CheckMark /> : <CrossMark />}
                        </td>
                        <td className="py-2 text-center">
                          {row.override ? <CheckMark /> : <CrossMark />}
                        </td>
                        <td className="py-2 text-center">
                          {row.export ? <CheckMark /> : <CrossMark />}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </ScrollReveal>

          {/* Card 5 — SOC 2 / Compliance */}
          <ScrollReveal delay={0.2} className="md:col-span-2 lg:col-span-1">
            <div className="bg-white rounded-xl border border-slate-100 p-6 hover:shadow-md transition-shadow h-full">
              <h3 className="font-semibold text-slate-900">
                Compliance-Ready
              </h3>
              <p className="text-sm text-slate-500 mt-1">
                Built for regulatory requirements
              </p>
              <div className="bg-slate-50 rounded-lg p-3 mt-4">
                {complianceRows.map((row, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between py-1.5 text-xs"
                  >
                    <span className="text-slate-700">
                      <span className={row.dotColor}>●</span> {row.label}
                    </span>
                    <span className={`font-medium ${row.statusColor}`}>
                      {row.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </ScrollReveal>
        </div>
      </div>
    </section>
  );
}
