import {
  DrillDownRecord,
  FinancialIntelligenceData,
} from "@/types/financial-intelligence";

export function formatINR(val?: number | null): string {
  if (val === undefined || val === null) return "—";
  return "₹" + Math.round(val).toLocaleString("en-IN");
}

export function exportSummaryCsv(data: FinancialIntelligenceData, periodName: string) {
  const rows = [
    ["LEDGERLENS FINANCIAL INTELLIGENCE SUMMARY"],
    ["Generated At", new Date().toLocaleString("en-IN")],
    ["Reporting Period", periodName],
    [],
    ["METRIC", "VALUE"],
    ["Total Invoices Processed", data.summary.totalInvoices],
    ["Matched Invoices", data.summary.matchedInvoices],
    ["Mismatched Invoices", data.summary.mismatchedInvoices],
    ["Missing in GSTR-2B", data.summary.missingInvoices],
    ["In Books Only", data.summary.booksOnlyInvoices],
    ["Flagged for Follow-up", data.summary.flaggedInvoices],
    ["Overall Match Rate", `${data.summary.matchRate}%`],
    ["Total Purchase ITC (INR)", Math.round(data.summary.totalPurchaseValue)],
    ["Total GSTR-2B Value (INR)", Math.round(data.summary.totalGstr2bValue)],
    ["Confirmed Claimable ITC (INR)", Math.round(data.summary.claimableItc)],
    ["Credit Exposure at Risk (INR)", Math.round(data.summary.unresolvedItcRisk)],
    [],
    ["RECONCILIATION STATUS BREAKDOWN"],
    ["Status", "Count", "Percentage", "Financial Value (INR)"],
    ...data.statusDistribution.map((s) => [
      s.label,
      s.count,
      `${s.percentage}%`,
      Math.round(s.value),
    ]),
    [],
    ["TOP SUPPLIER PERFORMANCE"],
    ["Supplier Name", "GSTIN", "Total Invoices", "Matched", "Mismatched", "Missing", "Match Rate", "Financial Exposure (INR)"],
    ...data.supplierPerformance.map((s) => [
      `"${s.supplierName.replace(/"/g, '""')}"`,
      s.gstin,
      s.totalInvoices,
      s.matchedCount,
      s.mismatchCount,
      s.missingCount,
      `${s.matchRate}%`,
      Math.round(s.taxDifference),
    ]),
    [],
    ["DISCREPANCY CATEGORY DISTRIBUTION"],
    ["Discrepancy Category", "Count", "Percentage", "Financial Difference (INR)", "Severity"],
    ...data.discrepancyCategories.map((c) => [
      `"${c.label.replace(/"/g, '""')}"`,
      c.count,
      `${c.percentage}%`,
      Math.round(c.totalDifference),
      c.severity,
    ]),
  ];

  const csvContent =
    "data:text/csv;charset=utf-8," +
    rows.map((row) => row.join(",")).join("\n");

  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute(
    "download",
    `LedgerLens_Financial_Intelligence_Summary_${periodName.replace(/\s+/g, "_")}.csv`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function exportRecordsCsv(
  records: DrillDownRecord[],
  filterTitle: string = "Filtered_Records"
) {
  if (records.length === 0) return;

  const headers = [
    "Supplier Name",
    "GSTIN",
    "Invoice Number",
    "Invoice Value (INR)",
    "GSTR-2B Value (INR)",
    "Tax Difference (INR)",
    "Match Status",
    "Discrepancy Category",
    "Return Period",
    "Client",
    "Flagged For Follow-up",
  ];

  const rows = records.map((r) => [
    `"${r.supplierName.replace(/"/g, '""')}"`,
    `"${r.gstin}"`,
    `"${r.invoiceNumber || ""}"`,
    r.invoiceValue ?? "",
    r.gstr2bValue ?? "",
    r.taxDifference,
    r.matchStatus,
    `"${r.categoryLabel.replace(/"/g, '""')}"`,
    `"${r.period}"`,
    `"${r.clientName.replace(/"/g, '""')}"`,
    r.flaggedForFollowUp ? "YES" : "NO",
  ]);

  const csvContent =
    "data:text/csv;charset=utf-8," +
    [headers.join(","), ...rows.map((row) => row.join(","))].join("\n");

  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute(
    "download",
    `LedgerLens_${filterTitle.replace(/[^a-zA-Z0-9]/g, "_")}_${new Date()
      .toISOString()
      .slice(0, 10)}.csv`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
