export interface ReturnPeriodOption {
  period: string;
  purchaseRegisterAvailable: boolean;
  purchaseRegisterCount: number;
  gstr2bAvailable: boolean;
  gstr2bCount: number;
  reconciliationCompleted: boolean;
  reconciliationRunCount: number;
}

const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const MONTH_MAP: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

/**
 * Normalizes various GST return period strings (e.g., "October 2026", "Oct 2026", "10/2026", "2026-10")
 * into the canonical LedgerLens format "MMM YYYY" (e.g. "Oct 2026").
 */
export function normalizePeriod(raw?: string | null): string {
  if (!raw) return "Oct 2026";
  const trimmed = raw.trim();
  if (!trimmed) return "Oct 2026";

  // Match "Oct 2026" or "October 2026" or "Oct-2026"
  const wordMatch = trimmed.match(/^([a-zA-Z]+)[\s\-/]+(\d{4})$/);
  if (wordMatch) {
    const mIdx = MONTH_MAP[wordMatch[1].toLowerCase()];
    if (mIdx !== undefined) {
      return `${MONTH_SHORT[mIdx]} ${wordMatch[2]}`;
    }
  }

  // Match "2026-10" or "2026/10"
  const isoMatch = trimmed.match(/^(\d{4})[\-/](\d{1,2})$/);
  if (isoMatch) {
    const mIdx = parseInt(isoMatch[2], 10) - 1;
    if (mIdx >= 0 && mIdx <= 11) {
      return `${MONTH_SHORT[mIdx]} ${isoMatch[1]}`;
    }
  }

  // Match "10/2026" or "10-2026"
  const numMatch = trimmed.match(/^(\d{1,2})[\-/](\d{4})$/);
  if (numMatch) {
    const mIdx = parseInt(numMatch[1], 10) - 1;
    if (mIdx >= 0 && mIdx <= 11) {
      return `${MONTH_SHORT[mIdx]} ${numMatch[2]}`;
    }
  }

  return trimmed;
}

/**
 * Parses a period string into a numeric year*12 + monthIndex value for chronological sorting.
 */
export function parsePeriodSortValue(period: string): number {
  const norm = normalizePeriod(period);
  const match = norm.match(/^([a-zA-Z]+)\s+(\d{4})$/);
  if (match) {
    const mIdx = MONTH_MAP[match[1].toLowerCase()];
    const year = parseInt(match[2], 10);
    if (mIdx !== undefined && !Number.isNaN(year)) {
      return year * 12 + mIdx;
    }
  }
  return -1;
}

/**
 * Sorts an array of period strings in descending chronological order (newest first).
 */
export function sortPeriodsDesc(periods: string[]): string[] {
  return [...periods].sort((a, b) => {
    const va = parsePeriodSortValue(a);
    const vb = parsePeriodSortValue(b);
    if (va !== vb) return vb - va;
    return b.localeCompare(a);
  });
}

/**
 * Generates the most recent `count` GST return periods (e.g. "Dec 2026", "Nov 2026", ...)
 * dynamically based on the current date.
 */
export function getRecentMonths(count = 6): string[] {
  const now = new Date();
  const result: string[] = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    result.push(`${MONTH_SHORT[d.getMonth()]} ${d.getFullYear()}`);
  }
  return result;
}

const STORAGE_PERIOD_KEY = "ledgerlens_selected_period";
const STORAGE_CLIENT_KEY = "ledgerlens_selected_client";

export function getStoredPeriod(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(STORAGE_PERIOD_KEY);
  } catch {
    return null;
  }
}

export function setStoredPeriod(period: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(STORAGE_PERIOD_KEY, period);
  } catch {
    // ignore storage errors
  }
}

export function getStoredClient(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(STORAGE_CLIENT_KEY);
  } catch {
    return null;
  }
}

export function setStoredClient(client: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(STORAGE_CLIENT_KEY, client);
  } catch {
    // ignore storage errors
  }
}
