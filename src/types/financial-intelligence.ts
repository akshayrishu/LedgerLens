export type ReconciliationStatusType =
  | "MATCHED"
  | "VALUE_MISMATCH"
  | "IN_BOOKS_ONLY"
  | "MISSING_IN_2B"
  | "FLAGGED";

export interface ReconciliationStatusPoint {
  status: ReconciliationStatusType;
  label: string;
  count: number;
  percentage: number;
  value: number;
  color: string;
}

export interface MonthlyTrendPoint {
  period: string; // e.g. "Jul 2026"
  dateKey?: string;
  totalInvoices: number;
  matched: number;
  mismatched: number;
  missing: number;
  totalValue: number;
  gstr2bValue: number;
  taxDifference: number;
  matchRate: number;
}

export interface SupplierPerformancePoint {
  gstin: string;
  supplierName: string;
  totalInvoices: number;
  matchedCount: number;
  mismatchCount: number;
  missingCount: number;
  totalValue: number;
  gstr2bValue: number;
  taxDifference: number;
  matchRate: number;
  riskScore: number;
}

export interface ItcComparisonMetrics {
  currentPeriod: string;
  previousPeriod: string;
  claimableCurrent: number;
  claimablePrevious: number;
  claimableChange: number;
  claimableChangePct: number;
  riskCurrent: number;
  riskPrevious: number;
  riskChange: number;
  riskChangePct: number;
  matchRateCurrent: number;
  matchRatePrevious: number;
  matchRateChange: number;
  invoicesCurrent: number;
  invoicesPrevious: number;
  invoicesChange: number;
}

export interface ItcMonthlyPoint {
  period: string;
  purchaseItc: number;
  gstr2bItc: number;
  claimableItc: number;
  unresolvedExposure: number;
}

export interface ItcAnalysisData {
  totalPurchaseItc: number;
  gstr2bItc: number;
  matchedClaimableItc: number;
  unresolvedExposure: number;
  estimatedBlockedItc: number;
  periodComparison: ItcComparisonMetrics;
  monthlyTrends: ItcMonthlyPoint[];
}

export interface DiscrepancyCategoryPoint {
  category: string;
  label: string;
  count: number;
  percentage: number;
  totalDifference: number;
  color: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
}

export interface DrillDownRecord {
  id: string;
  runId: string;
  invoiceNumber: string | null;
  supplierName: string;
  gstin: string;
  invoiceValue: number | null;
  gstr2bValue: number | null;
  taxDifference: number;
  matchStatus: string;
  category: string;
  categoryLabel: string;
  period: string;
  clientName: string;
  flaggedForFollowUp: boolean;
  reviewNote?: string | null;
}

export interface FinancialIntelligenceData {
  summary: {
    totalInvoices: number;
    matchedInvoices: number;
    mismatchedInvoices: number;
    missingInvoices: number;
    booksOnlyInvoices: number;
    flaggedInvoices: number;
    matchRate: number;
    totalPurchaseValue: number;
    totalGstr2bValue: number;
    claimableItc: number;
    unresolvedItcRisk: number;
    potentialEligibleItc: number;
  };
  statusDistribution: ReconciliationStatusPoint[];
  monthlyTrends: MonthlyTrendPoint[];
  supplierPerformance: SupplierPerformancePoint[];
  itcAnalysis: ItcAnalysisData;
  discrepancyCategories: DiscrepancyCategoryPoint[];
  drillDownRecords: DrillDownRecord[];
  filterOptions: {
    periods: string[];
    suppliers: Array<{ gstin: string; name: string }>;
    statuses: Array<{ value: string; label: string }>;
    categories: Array<{ value: string; label: string }>;
  };
}
