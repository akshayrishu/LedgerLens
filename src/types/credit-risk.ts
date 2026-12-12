export type RiskTier = "High Risk" | "Watch-list" | "Reliable";

export interface CreditRiskInvoiceSummary {
  id: string;
  invoiceNumber: string | null;
  returnPeriod: string;
  clientName: string;
  matchStatus: string;
  followUpStatus: string;
  flaggedForFollowUp: boolean;
  invoiceValue: number | null;
  gstr2bValue: number | null;
  taxDifference: number;
  invoiceDate: string | null;
  ageDays: number;
}

export interface VendorRiskProfile {
  gstin: string;
  supplierName: string;
  totalCount: number;
  matchedCount: number;
  mismatchCount: number;
  missingCount: number;
  discrepancyCount: number;
  unresolvedCount: number;
  matchRate: number;
  complianceScore: number;
  itcAtRisk: number;
  recommendedHold: number;
  riskTier: RiskTier;
  rule37aRisk: boolean;
  rule37aMaxAgeDays: number;
  itemIds: string[];
  unresolvedItemIds: string[];
  invoices: CreditRiskInvoiceSummary[];
}

export interface ConcentrationSegment {
  gstin: string;
  supplierName: string;
  itcAtRisk: number;
  sharePct: number;
}

export interface CreditRiskResponse {
  hasRuns: boolean;
  kpis: {
    totalItcExposed: number;
    highRiskVendors: number;
    recommendedHold: number;
    rule37aWatchlist: number;
  };
  concentration: ConcentrationSegment[];
  vendors: VendorRiskProfile[];
}
