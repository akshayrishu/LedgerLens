// discrepancy-engine.ts
// Rule-based Explainable Discrepancy Intelligence Engine
// Pure TypeScript — no DB calls, no external dependencies, CPU-only.

export type DiscrepancyCategory =
  | "NO_DISCREPANCY"
  | "TAXABLE_VALUE_MISMATCH"
  | "CGST_MISMATCH"
  | "SGST_MISMATCH"
  | "IGST_MISMATCH"
  | "TOTAL_TAX_MISMATCH"
  | "INVOICE_VALUE_MISMATCH"
  | "INVOICE_DATE_MISMATCH"
  | "INVOICE_NUMBER_MISMATCH"
  | "GSTIN_MISMATCH"
  | "MISSING_IN_GSTR2B"
  | "MISSING_IN_PURCHASE_REGISTER"
  | "DUPLICATE_INVOICE"
  | "MULTIPLE_FIELD_DISCREPANCY";

export type DiscrepancyPriority = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export interface ParsedTaxRecord {
  gstin?: string | null;
  supplierName?: string | null;
  invoiceNumber?: string | null;
  taxableValue?: number | null;
  cgst?: number | null;
  sgst?: number | null;
  igst?: number | null;
  totalValue?: number | null;
  invoiceValue?: number | null;
  invoiceDate?: string | null;
}

export interface FieldComparison {
  field: string;
  label: string;
  booksValue: number | string | null;
  gstr2bValue: number | string | null;
  difference: number | null;
  isMismatched: boolean;
  unit: "INR" | "TEXT" | "NONE";
}

export interface AffectedField {
  field: string;
  label: string;
  booksValue: number | string | null;
  gstr2bValue: number | string | null;
  difference: number | null;
}

export interface SupportingEvidence {
  hasBooksRecord: boolean;
  hasGstr2bRecord: boolean;
  invoiceNumber: string | null;
  gstin: string | null;
  supplierName: string | null;
  booksInvoiceValue: number | null;
  gstr2bInvoiceValue: number | null;
}

export interface DiscrepancyAnalysis {
  category: DiscrepancyCategory;
  categoryLabel: string;
  affectedFields: AffectedField[];
  comparisonTable: FieldComparison[];
  explanation: string;
  recommendedActions: string[];
  priority: DiscrepancyPriority;
  priorityReason: string;
  supportingEvidence: SupportingEvidence;
}

export interface ReconciliationItemInput {
  id: string;
  supplierName: string;
  gstin: string;
  invoiceNumber: string | null;
  invoiceValue: number | null;
  gstr2bValue: number | null;
  taxDifference: number;
  matchStatus: string; // "MATCHED" | "VALUE_MISMATCH" | "IN_BOOKS_ONLY" | "MISSING_IN_2B"
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function safeNum(val: number | null | undefined): number | null {
  if (val === null || val === undefined || isNaN(val)) return null;
  return val;
}

function fmt(val: number | null): string {
  if (val === null) return "unavailable";
  return "₹" + Math.round(val).toLocaleString("en-IN");
}

function fieldDiff(
  b: number | null,
  g: number | null
): { diff: number | null; mismatched: boolean } {
  if (b === null || g === null) return { diff: null, mismatched: false };
  const diff = Math.abs(b - g);
  return { diff: Math.round(diff * 100) / 100, mismatched: diff > 1 };
}

// ─── Priority Computation ─────────────────────────────────────────────────────

function computePriority(
  matchStatus: string,
  taxDifference: number
): { priority: DiscrepancyPriority; priorityReason: string } {
  if (matchStatus === "MISSING_IN_2B") {
    return {
      priority: "HIGH",
      priorityReason:
        "Invoice is recorded in Purchase Register but absent from GSTR-2B. This may indicate a supplier filing gap.",
    };
  }

  if (matchStatus === "IN_BOOKS_ONLY") {
    return {
      priority: "MEDIUM",
      priorityReason:
        "Invoice appears in GSTR-2B but has no matching entry in the Purchase Register.",
    };
  }

  if (taxDifference > 50000) {
    return {
      priority: "CRITICAL",
      priorityReason: `Tax difference of ${fmt(taxDifference)} exceeds ₹50,000. Immediate review required.`,
    };
  }
  if (taxDifference > 10000) {
    return {
      priority: "HIGH",
      priorityReason: `Tax difference of ${fmt(taxDifference)} exceeds ₹10,000.`,
    };
  }
  if (taxDifference > 1000) {
    return {
      priority: "MEDIUM",
      priorityReason: `Tax difference of ${fmt(taxDifference)} exceeds ₹1,000.`,
    };
  }
  return {
    priority: "LOW",
    priorityReason: `Tax difference of ${fmt(taxDifference)} is below ₹1,000.`,
  };
}

// ─── Category Label Map ───────────────────────────────────────────────────────

const CATEGORY_LABELS: Record<DiscrepancyCategory, string> = {
  NO_DISCREPANCY: "No Discrepancy",
  TAXABLE_VALUE_MISMATCH: "Taxable Value Mismatch",
  CGST_MISMATCH: "CGST Mismatch",
  SGST_MISMATCH: "SGST Mismatch",
  IGST_MISMATCH: "IGST Mismatch",
  TOTAL_TAX_MISMATCH: "Total Tax Mismatch",
  INVOICE_VALUE_MISMATCH: "Invoice Value Mismatch",
  INVOICE_DATE_MISMATCH: "Invoice Date Mismatch",
  INVOICE_NUMBER_MISMATCH: "Invoice Number Mismatch",
  GSTIN_MISMATCH: "Supplier GSTIN Mismatch",
  MISSING_IN_GSTR2B: "Invoice Missing in GSTR-2B",
  MISSING_IN_PURCHASE_REGISTER: "Invoice Missing in Purchase Register",
  DUPLICATE_INVOICE: "Potential Duplicate Invoice",
  MULTIPLE_FIELD_DISCREPANCY: "Multiple-Field Discrepancy",
};

// ─── Recommended Actions Map ──────────────────────────────────────────────────

function buildRecommendedActions(category: DiscrepancyCategory): string[] {
  switch (category) {
    case "NO_DISCREPANCY":
      return ["No action required. This invoice is fully reconciled."];

    case "TAXABLE_VALUE_MISMATCH":
    case "INVOICE_VALUE_MISMATCH":
    case "TOTAL_TAX_MISMATCH":
      return [
        "Compare the original supplier invoice against both records.",
        "Check if a credit note or debit note has been issued for this invoice.",
        "Verify that the correct invoice was uploaded in the Purchase Register.",
        "Contact the supplier if the discrepancy cannot be resolved internally.",
      ];

    case "CGST_MISMATCH":
    case "SGST_MISMATCH":
    case "IGST_MISMATCH":
      return [
        "Verify the tax amounts against the original supplier invoice.",
        "Check whether the GST rate applied is correct for this transaction.",
        "Confirm whether IGST or CGST+SGST was applicable (inter-state vs intra-state).",
        "Contact the supplier to clarify and correct the return if needed.",
      ];

    case "MULTIPLE_FIELD_DISCREPANCY":
      return [
        "Review all highlighted fields against the original supplier invoice.",
        "Check whether this invoice was entered manually or extracted via OCR.",
        "Verify that the correct invoice document was uploaded.",
        "Contact the supplier if multiple values remain unresolved.",
      ];

    case "MISSING_IN_GSTR2B":
      return [
        "Verify invoice details and confirm the return period is correct.",
        "Check whether the supplier has filed their GSTR-1 for this period.",
        "Contact the supplier to confirm that this invoice was reported in their filing.",
        "Re-check GSTR-2B after the supplier updates their return.",
      ];

    case "MISSING_IN_PURCHASE_REGISTER":
      return [
        "Verify that the original purchase document exists in your records.",
        "Check whether this invoice was recorded under a different client or period.",
        "Confirm whether the correct Purchase Register was uploaded for this reconciliation.",
        "If this is a valid purchase, record it in your books immediately.",
      ];

    case "GSTIN_MISMATCH":
      return [
        "Compare the GSTIN recorded in both sources carefully.",
        "Verify the supplier's GSTIN on the GST portal.",
        "Check whether the invoice belongs to a different supplier entity.",
        "Update your Purchase Register if the GSTIN recorded was incorrect.",
      ];

    case "DUPLICATE_INVOICE":
      return [
        "Compare invoice number, supplier GSTIN, invoice date, and total value across all records.",
        "Confirm whether this represents the same underlying transaction or two separate purchases.",
        "Do not mark as duplicate without human verification.",
        "If confirmed duplicate, retain only the correct record and reverse the other.",
      ];

    case "INVOICE_NUMBER_MISMATCH":
      return [
        "Compare invoice numbers across both sources.",
        "Check for typographic differences (e.g., INV-001 vs INV001).",
        "Verify the invoice number on the original supplier document.",
        "Update the Purchase Register if the invoice number was recorded incorrectly.",
      ];

    case "INVOICE_DATE_MISMATCH":
      return [
        "Confirm the invoice date on the original supplier document.",
        "Check whether the invoice falls in a different return period.",
        "Contact the supplier if their filed date differs from the original invoice date.",
      ];

    default:
      return [
        "Review both records against the original supplier invoice.",
        "Contact the supplier if the discrepancy cannot be resolved internally.",
      ];
  }
}

// ─── Main Engine Function ─────────────────────────────────────────────────────

export function analyzeDiscrepancy(
  item: ReconciliationItemInput,
  booksRecord: ParsedTaxRecord | null,
  gstr2bRecord: ParsedTaxRecord | null
): DiscrepancyAnalysis {
  const { matchStatus, taxDifference, supplierName, gstin, invoiceNumber } = item;

  const evidence: SupportingEvidence = {
    hasBooksRecord: booksRecord !== null,
    hasGstr2bRecord: gstr2bRecord !== null,
    invoiceNumber: invoiceNumber ?? null,
    gstin: gstin ?? null,
    supplierName: supplierName ?? null,
    booksInvoiceValue: safeNum(item.invoiceValue),
    gstr2bInvoiceValue: safeNum(item.gstr2bValue),
  };

  // ── MATCHED ────────────────────────────────────────────────────────────────
  if (matchStatus === "MATCHED") {
    const comparisonTable = buildComparisonTable(booksRecord, gstr2bRecord, item);
    return {
      category: "NO_DISCREPANCY",
      categoryLabel: CATEGORY_LABELS["NO_DISCREPANCY"],
      affectedFields: [],
      comparisonTable,
      explanation: `Invoice ${invoiceNumber ?? "(no number)"} from ${supplierName} is fully reconciled. The Purchase Register and GSTR-2B values are within the accepted tolerance of ₹1.`,
      recommendedActions: buildRecommendedActions("NO_DISCREPANCY"),
      priority: "LOW",
      priorityReason: "Invoice is matched. No action required.",
      supportingEvidence: evidence,
    };
  }

  // ── MISSING IN GSTR-2B ─────────────────────────────────────────────────────
  if (matchStatus === "MISSING_IN_2B") {
    const { priority, priorityReason } = computePriority(matchStatus, taxDifference);
    const comparisonTable = buildComparisonTable(booksRecord, null, item);
    return {
      category: "MISSING_IN_GSTR2B",
      categoryLabel: CATEGORY_LABELS["MISSING_IN_GSTR2B"],
      affectedFields: [],
      comparisonTable,
      explanation: buildMissingIn2BExplanation(item, booksRecord),
      recommendedActions: buildRecommendedActions("MISSING_IN_GSTR2B"),
      priority,
      priorityReason,
      supportingEvidence: evidence,
    };
  }

  // ── IN BOOKS ONLY (Missing in Purchase Register from GSTR-2B perspective) ──
  if (matchStatus === "IN_BOOKS_ONLY") {
    const { priority, priorityReason } = computePriority(matchStatus, taxDifference);
    const comparisonTable = buildComparisonTable(null, gstr2bRecord, item);
    return {
      category: "MISSING_IN_PURCHASE_REGISTER",
      categoryLabel: CATEGORY_LABELS["MISSING_IN_PURCHASE_REGISTER"],
      affectedFields: [],
      comparisonTable,
      explanation: buildMissingInBooksExplanation(item, gstr2bRecord),
      recommendedActions: buildRecommendedActions("MISSING_IN_PURCHASE_REGISTER"),
      priority,
      priorityReason,
      supportingEvidence: evidence,
    };
  }

  // ── VALUE MISMATCH — Field-Level Analysis ──────────────────────────────────
  const comparisonTable = buildComparisonTable(booksRecord, gstr2bRecord, item);
  const mismatchedFields = comparisonTable.filter((f) => f.isMismatched);
  const affectedFields: AffectedField[] = mismatchedFields.map((f) => ({
    field: f.field,
    label: f.label,
    booksValue: f.booksValue,
    gstr2bValue: f.gstr2bValue,
    difference: f.difference,
  }));

  let category: DiscrepancyCategory = "INVOICE_VALUE_MISMATCH";

  if (mismatchedFields.length === 0) {
    // No field-level breakdown available — only top-level values differ
    category = "INVOICE_VALUE_MISMATCH";
  } else if (mismatchedFields.length > 1) {
    category = "MULTIPLE_FIELD_DISCREPANCY";
  } else {
    // Single field mismatch
    const field = mismatchedFields[0].field;
    const fieldCategoryMap: Record<string, DiscrepancyCategory> = {
      taxableValue: "TAXABLE_VALUE_MISMATCH",
      cgst: "CGST_MISMATCH",
      sgst: "SGST_MISMATCH",
      igst: "IGST_MISMATCH",
      totalTax: "TOTAL_TAX_MISMATCH",
      invoiceValue: "INVOICE_VALUE_MISMATCH",
    };
    category = fieldCategoryMap[field] ?? "INVOICE_VALUE_MISMATCH";
  }

  const { priority, priorityReason } = computePriority(matchStatus, taxDifference);

  return {
    category,
    categoryLabel: CATEGORY_LABELS[category],
    affectedFields,
    comparisonTable,
    explanation: buildValueMismatchExplanation(item, booksRecord, gstr2bRecord, mismatchedFields),
    recommendedActions: buildRecommendedActions(category),
    priority,
    priorityReason,
    supportingEvidence: evidence,
  };
}

// ─── Comparison Table Builder ─────────────────────────────────────────────────

function buildComparisonTable(
  booksRecord: ParsedTaxRecord | null,
  gstr2bRecord: ParsedTaxRecord | null,
  item: ReconciliationItemInput
): FieldComparison[] {
  const bTaxable = safeNum(booksRecord?.taxableValue);
  const gTaxable = safeNum(gstr2bRecord?.taxableValue);
  const bCgst = safeNum(booksRecord?.cgst);
  const gCgst = safeNum(gstr2bRecord?.cgst);
  const bSgst = safeNum(booksRecord?.sgst);
  const gSgst = safeNum(gstr2bRecord?.sgst);
  const bIgst = safeNum(booksRecord?.igst);
  const gIgst = safeNum(gstr2bRecord?.igst);

  // Total tax computed from components if available
  const bTotalTax =
    bCgst !== null && bSgst !== null && bIgst !== null
      ? bCgst + bSgst + bIgst
      : null;
  const gTotalTax =
    gCgst !== null && gSgst !== null && gIgst !== null
      ? gCgst + gSgst + gIgst
      : null;

  // Invoice value: prefer source records, fall back to item-level
  const bInvoice =
    safeNum(booksRecord?.totalValue ?? booksRecord?.invoiceValue) ??
    safeNum(item.invoiceValue);
  const gInvoice =
    safeNum(gstr2bRecord?.totalValue ?? gstr2bRecord?.invoiceValue) ??
    safeNum(item.gstr2bValue);

  const rows: FieldComparison[] = [];

  // Taxable Value
  if (bTaxable !== null || gTaxable !== null) {
    const { diff, mismatched } = fieldDiff(bTaxable, gTaxable);
    rows.push({
      field: "taxableValue",
      label: "Taxable Value",
      booksValue: bTaxable,
      gstr2bValue: gTaxable,
      difference: diff,
      isMismatched: mismatched,
      unit: "INR",
    });
  }

  // CGST
  if (bCgst !== null || gCgst !== null) {
    const { diff, mismatched } = fieldDiff(bCgst, gCgst);
    rows.push({
      field: "cgst",
      label: "CGST",
      booksValue: bCgst,
      gstr2bValue: gCgst,
      difference: diff,
      isMismatched: mismatched,
      unit: "INR",
    });
  }

  // SGST
  if (bSgst !== null || gSgst !== null) {
    const { diff, mismatched } = fieldDiff(bSgst, gSgst);
    rows.push({
      field: "sgst",
      label: "SGST",
      booksValue: bSgst,
      gstr2bValue: gSgst,
      difference: diff,
      isMismatched: mismatched,
      unit: "INR",
    });
  }

  // IGST
  if (bIgst !== null || gIgst !== null) {
    const { diff, mismatched } = fieldDiff(bIgst, gIgst);
    rows.push({
      field: "igst",
      label: "IGST",
      booksValue: bIgst,
      gstr2bValue: gIgst,
      difference: diff,
      isMismatched: mismatched,
      unit: "INR",
    });
  }

  // Total Tax (derived)
  if (bTotalTax !== null || gTotalTax !== null) {
    const { diff, mismatched } = fieldDiff(bTotalTax, gTotalTax);
    rows.push({
      field: "totalTax",
      label: "Total Tax",
      booksValue: bTotalTax,
      gstr2bValue: gTotalTax,
      difference: diff,
      isMismatched: mismatched,
      unit: "INR",
    });
  }

  // Invoice Value
  {
    const { diff, mismatched } = fieldDiff(bInvoice, gInvoice);
    rows.push({
      field: "invoiceValue",
      label: "Invoice Value",
      booksValue: bInvoice,
      gstr2bValue: gInvoice,
      difference: diff,
      isMismatched: mismatched,
      unit: "INR",
    });
  }

  return rows;
}

// ─── Explanation Builders ─────────────────────────────────────────────────────

function buildMissingIn2BExplanation(
  item: ReconciliationItemInput,
  booksRecord: ParsedTaxRecord | null
): string {
  const inv = item.invoiceNumber ? `Invoice ${item.invoiceNumber}` : "This invoice";
  const supplier = item.supplierName ?? "the supplier";
  const val = fmt(item.invoiceValue);
  return (
    `${inv} from ${supplier} (GSTIN: ${item.gstin}) is recorded in the Purchase Register ` +
    `with an invoice value of ${val}, but it does not appear in the GSTR-2B portal data for this period. ` +
    (booksRecord
      ? `The Purchase Register shows a taxable value of ${fmt(safeNum(booksRecord.taxableValue))}, ` +
        `CGST of ${fmt(safeNum(booksRecord.cgst))}, SGST of ${fmt(safeNum(booksRecord.sgst))}, ` +
        `and IGST of ${fmt(safeNum(booksRecord.igst))}. `
      : "") +
    `This may indicate that the supplier has not yet filed their GSTR-1 for this period, ` +
    `or that the invoice was not reported by the supplier. ` +
    `The available records are insufficient to determine the exact reason without supplier confirmation.`
  );
}

function buildMissingInBooksExplanation(
  item: ReconciliationItemInput,
  gstr2bRecord: ParsedTaxRecord | null
): string {
  const inv = item.invoiceNumber ? `Invoice ${item.invoiceNumber}` : "This invoice";
  const supplier = item.supplierName ?? "the supplier";
  const val = fmt(item.gstr2bValue);
  return (
    `${inv} from ${supplier} (GSTIN: ${item.gstin}) appears in GSTR-2B with a value of ${val}, ` +
    `but no matching entry was found in the uploaded Purchase Register. ` +
    (gstr2bRecord
      ? `GSTR-2B records a taxable value of ${fmt(safeNum(gstr2bRecord.taxableValue))}, ` +
        `CGST of ${fmt(safeNum(gstr2bRecord.cgst))}, SGST of ${fmt(safeNum(gstr2bRecord.sgst))}, ` +
        `and IGST of ${fmt(safeNum(gstr2bRecord.igst))}. `
      : "") +
    `This could mean the invoice was not entered in the books, was entered under a different ` +
    `period or client, or the uploaded Purchase Register is incomplete.`
  );
}

function buildValueMismatchExplanation(
  item: ReconciliationItemInput,
  booksRecord: ParsedTaxRecord | null,
  gstr2bRecord: ParsedTaxRecord | null,
  mismatchedFields: FieldComparison[]
): string {
  const inv = item.invoiceNumber ? `Invoice ${item.invoiceNumber}` : "This invoice";
  const supplier = item.supplierName ?? "the supplier";

  if (mismatchedFields.length === 0) {
    // No field-level breakdown — use top-level diff
    const bVal = fmt(item.invoiceValue);
    const gVal = fmt(item.gstr2bValue);
    const diff = fmt(item.taxDifference);
    return (
      `${inv} from ${supplier} has a value discrepancy. ` +
      `The Purchase Register records an invoice value of ${bVal}, while GSTR-2B records ${gVal}. ` +
      `The total difference is ${diff}. ` +
      `Detailed field-level breakdown is unavailable — verify against the original supplier invoice.`
    );
  }

  if (mismatchedFields.length === 1) {
    const f = mismatchedFields[0];
    const bVal = typeof f.booksValue === "number" ? fmt(f.booksValue) : (f.booksValue ?? "unavailable");
    const gVal = typeof f.gstr2bValue === "number" ? fmt(f.gstr2bValue) : (f.gstr2bValue ?? "unavailable");
    const diff = f.difference !== null ? fmt(f.difference) : "unknown";
    const higher =
      typeof f.booksValue === "number" && typeof f.gstr2bValue === "number"
        ? f.booksValue > f.gstr2bValue
          ? "Purchase Register"
          : "GSTR-2B"
        : null;

    return (
      `${inv} from ${supplier} has a discrepancy in the ${f.label} field. ` +
      `The Purchase Register records ${f.label} as ${bVal}, whereas GSTR-2B records ${gVal}. ` +
      `This creates a difference of ${diff}` +
      (higher ? `, with the ${higher} reporting a higher value.` : ".") +
      ` Verify this amount against the original supplier invoice to determine which record is correct.`
    );
  }

  // Multiple fields
  const fieldList = mismatchedFields
    .map((f) => {
      const bVal = typeof f.booksValue === "number" ? fmt(f.booksValue) : (f.booksValue ?? "unavailable");
      const gVal = typeof f.gstr2bValue === "number" ? fmt(f.gstr2bValue) : (f.gstr2bValue ?? "unavailable");
      return `${f.label} (Purchase Register: ${bVal} vs GSTR-2B: ${gVal})`;
    })
    .join("; ");

  return (
    `${inv} from ${supplier} has discrepancies across ${mismatchedFields.length} fields: ${fieldList}. ` +
    `The total financial difference is ${fmt(item.taxDifference)}. ` +
    `Review all highlighted fields against the original supplier invoice before contacting the supplier.`
  );
}
