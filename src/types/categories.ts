export type CategoryStatus = "ACTIVE" | "ARCHIVED";

export type ClassificationStatus =
  | "NOT_CLASSIFIED"
  | "SUGGESTED"
  | "PENDING_REVIEW"
  | "CONFIRMED"
  | "MANUALLY_ASSIGNED";

export type ApprovalAction =
  | "ACCEPTED_SUGGESTION"
  | "CHANGED_CATEGORY"
  | "MANUALLY_ASSIGNED"
  | "REMOVED";

export interface ClassificationHistoryEntry {
  id: string;
  timestamp: string;
  user: string;
  action: string;
  previousCategory: string | null;
  newCategory: string | null;
  suggestedCategory: string | null;
  notes?: string;
}

export interface InvoiceCategoryDTO {
  id: string;
  userId: string;
  clientName: string;
  name: string;
  description: string | null;
  icon: string | null;
  color: string | null;
  status: CategoryStatus;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  invoiceCount: number;
  totalPurchaseValue: number;
}

export interface LinkedReconciliationInfo {
  itemId: string;
  runId: string;
  matchStatus: string;
  invoiceValue: number | null;
  gstr2bValue: number | null;
  taxDifference: number;
  gstr2bImportId: string | null;
  gstr2bFileName: string | null;
  gstr2bReturnPeriod: string | null;
}

export interface CategorizedInvoiceDTO {
  id: string;
  fileName: string;
  fileType: string;
  fileSize: string;
  uploadStatus: string;
  metadata: string | null;
  clientName: string;
  returnPeriod: string;
  createdAt: string;
  supplierName: string;
  gstin: string;
  invoiceNumber: string | null;
  invoiceDate: string | null;
  taxableValue: number | null;
  cgst: number | null;
  sgst: number | null;
  igst: number | null;
  totalValue: number | null;
  extractedItemsText: string[];
  hsnCodes: string[];
  classification: {
    id: string | null;
    status: ClassificationStatus;
    suggestedCategoryId: string | null;
    suggestedCategoryName: string | null;
    suggestionReason: string | null;
    suggestionConfidence: "HIGH" | "MEDIUM" | "LOW" | null;
    supportingInfo: string[];
    suggestedAt: string | null;
    confirmedCategoryId: string | null;
    confirmedCategoryName: string | null;
    approvedBy: string | null;
    approvedAt: string | null;
    approvalAction: ApprovalAction | null;
    history: ClassificationHistoryEntry[];
  };
  reconciliation: LinkedReconciliationInfo | null;
}

export interface CategoryOverviewKPIs {
  totalCategories: number;
  activeCategories: number;
  totalInvoices: number;
  classifiedInvoices: number;
  unclassifiedInvoices: number;
  awaitingReviewCount: number;
  confirmedCount: number;
}
