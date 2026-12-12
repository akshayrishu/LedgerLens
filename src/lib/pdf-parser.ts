import { extractText } from "unpdf";

export interface ParsedTaxRecord {
  gstin: string;
  supplierName: string;
  invoiceNumber: string | null;
  taxableValue: number | null;
  cgst: number | null;
  sgst: number | null;
  igst: number | null;
  totalValue: number | null;
}

// Indian 15-character GSTIN regex (strict)
const GSTIN_REGEX = /\b([0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1})\b/gi;

/**
 * Cleans raw text: replaces broken glyphs (■, ₹, nbsp) with spaces and splits glued table cells.
 */
export function cleanRawText(rawText: string): string {
  if (!rawText) return "";
  return rawText
    .replace(/[^\x20-\x7E\n]/g, " ")       // replace broken glyphs (■, ₹, nbsp) with spaces
    .replace(/(\.\d{2})(?=\d)/g, "$1 ");   // split glued table cells: "900.0011,800.00" -> "900.00 11,800.00"
}

export const AMOUNT_REGEX = /(?<![\d,])(?:\d{1,3}(?:,\d{2,3})+|\d+)\.\d{2}(?!\d)/g;

/**
 * Extracts all valid currency numbers with decimals (e.g. 10,000.00, 900.00) from string.
 */
export function extractAmounts(str?: string | null): number[] {
  if (!str) return [];
  const cleaned = cleanRawText(str);
  const matches = cleaned.match(AMOUNT_REGEX);
  if (!matches) return [];

  const amounts: number[] = [];
  for (const m of matches) {
    const num = parseFloat(m.replace(/,/g, ""));
    if (!isNaN(num)) {
      amounts.push(Math.round(num * 100) / 100);
    }
  }
  return amounts;
}

/**
 * Helper to parse a single amount string.
 */
export function parseAmount(val?: string | null): number | null {
  if (!val) return null;
  const amounts = extractAmounts(val);
  return amounts.length > 0 ? amounts[0] : null;
}

/**
 * Extracts raw text from PDF buffer using unpdf (pure JS/wasm) with pdf-parse fallback.
 */
export async function extractTextFromPdf(
  buffer: Buffer
): Promise<{ text: string; numPages: number }> {
  let text = "";
  let numPages = 1;

  // 1. Try unpdf
  try {
    const uint8 = new Uint8Array(buffer);
    const result = await extractText(uint8, { mergePages: true });
    if (result && result.text) {
      text = Array.isArray(result.text) ? result.text.join("\n") : String(result.text);
      numPages = result.totalPages || 1;
      if (text.trim().length > 0) {
        return { text: cleanRawText(text), numPages };
      }
    }
  } catch (unpdfErr: any) {
    console.warn("unpdf extraction notice:", unpdfErr?.message || unpdfErr);
  }

  // 2. Fallback to pdf-parse if unpdf returned empty
  try {
    const pdfParseModule: any = await import("pdf-parse");
    if (pdfParseModule.PDFParse) {
      const parser = new pdfParseModule.PDFParse({ data: buffer });
      const textResult = await parser.getText();
      numPages = textResult.total || 1;
      text = textResult.text || "";
      try {
        await parser.destroy();
      } catch {}
      if (text.trim().length > 0) {
        return { text: cleanRawText(text), numPages };
      }
    } else if (typeof pdfParseModule === "function") {
      const data = await pdfParseModule(buffer);
      text = data.text || "";
      numPages = data.numpages || 1;
      if (text.trim().length > 0) {
        return { text: cleanRawText(text), numPages };
      }
    }
  } catch (fallbackErr: any) {
    console.warn("pdf-parse fallback notice:", fallbackErr?.message || fallbackErr);
  }

  return { text: cleanRawText(text), numPages };
}

const GENERIC_HEADERS = /^(tax\s*invoice|invoice|bill\s*of\s*supply|original\s*for\s*recipient|duplicate|triplicate|page\s*\d+|gstin|bill\s*to|ship\s*to|buyer|consignee)$/i;

/**
 * Extracts supplier name from PDF text lines.
 */
function extractSupplierName(lines: string[]): string {
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const match = line.match(/^(?:supplier(?:\s*name)?|seller(?:\s*name)?|vendor(?:\s*name)?)\s*[:\-]?\s*(.*)$/i);
    if (match) {
      const inlineName = match[1].trim();
      if (inlineName.length > 1 && !GENERIC_HEADERS.test(inlineName) && !/gstin/i.test(inlineName)) {
        return inlineName;
      }
      for (let j = i + 1; j < Math.min(i + 4, lines.length); j++) {
        const nextLine = lines[j].trim();
        if (nextLine.length > 1 && !GENERIC_HEADERS.test(nextLine) && !/gstin/i.test(nextLine)) {
          return nextLine;
        }
      }
    }
  }

  // Fallback: check first 8 lines for the business title before headers
  for (const line of lines.slice(0, 8)) {
    if (
      line.length > 2 &&
      !GENERIC_HEADERS.test(line) &&
      !/gstin/i.test(line) &&
      !/date|invoice\s*no|taxable|amount|phone|email|address/i.test(line)
    ) {
      return line.replace(/^(m\/s\.?|messrs\.?)\s*/i, "").trim();
    }
  }

  return "Unknown Supplier";
}

/**
 * Extracts invoice number from PDF text.
 */
function extractInvoiceNumber(lines: string[], rawText: string): string | null {
  const match = rawText.match(/(?:invoice\s*(?:no|number|\#)|inv\s*(?:no|number|\#|\.)|bill\s*(?:no|number|\#))\s*[:\-]?\s*([A-Za-z0-9/\-_]+)/i);
  if (match && match[1]) {
    const val = match[1].trim();
    if (val.length >= 2 && !/^(date|dated|dt|amount|total|value)$/i.test(val)) {
      return val;
    }
  }

  for (let i = 0; i < lines.length; i++) {
    if (/(?:invoice\s*(?:no|number|\#)|inv\s*(?:no|number|\#|\.)|bill\s*(?:no|number|\#))\s*[:\-]?$/i.test(lines[i])) {
      if (i + 1 < lines.length) {
        const next = lines[i + 1].trim();
        if (next && !/^(date|dated|dt)$/i.test(next)) {
          return next;
        }
      }
    }
  }

  return null;
}

/**
 * Layered extraction for invoice amounts:
 * Case A: Horizontal Invoice Summary Table (Taxable value ... CGST ... SGST ... Invoice total followed by 10,000.00 900.00 900.00 11,800.00)
 * Case B: Vertical Key-Value Layout (Invoice Total followed by Rs. 11,700.00 on the same or next line)
 * Case D: Final Safety Fallback (Math.max of all amounts in document)
 */
export function extractLayeredInvoiceAmounts(cleanedText: string): {
  taxableValue: number | null;
  cgst: number;
  sgst: number;
  igst: number;
  invoiceValue: number | null;
} {
  let taxableValue: number | null = null;
  let cgst = 0;
  let sgst = 0;
  let igst = 0;
  let invoiceValue: number | null = null;

  // Case A: Horizontal Invoice Summary Table
  // Detect when "Taxable value" and "Invoice total" appear near each other
  const summaryMatch = cleanedText.match(/Taxable\s*value[\s\S]{1,120}?(?:Invoice\s*total|Grand\s*total)/i);
  if (summaryMatch && summaryMatch.index !== undefined) {
    const afterInvoiceTotal = cleanedText.slice(
      summaryMatch.index + summaryMatch[0].length,
      summaryMatch.index + summaryMatch[0].length + 150
    );
    const tableAmounts = extractAmounts(afterInvoiceTotal);
    if (tableAmounts.length >= 2) {
      invoiceValue = Math.max(...tableAmounts);
      taxableValue = tableAmounts[0];
      if (tableAmounts.length >= 4) {
        cgst = tableAmounts[1] || 0;
        sgst = tableAmounts[2] || cgst || 0;
        if (tableAmounts.length >= 5) {
          igst = tableAmounts[1] || 0;
          cgst = tableAmounts[2] || 0;
          sgst = tableAmounts[3] || 0;
        }
      }
    }
  }

  // Case B: Vertical Key-Value Layout (e.g. Invoice Total ... Rs. 11,700.00)
  if (!invoiceValue || invoiceValue === 0) {
    // Match Invoice Total / Grand Total followed by amount (allowing newlines, colons, pipes, Rs.)
    const kvMatch = cleanedText.match(
      /(?:Invoice\s+Total|Grand\s+Total|Total\s+Invoice\s+Value|Net\s+Payable)[\s:|]*(?:Rs\.?\s*)?([\d,]+\.\d{2})/i
    );
    if (kvMatch && kvMatch[1]) {
      invoiceValue = parseFloat(kvMatch[1].replace(/,/g, ""));
    }

    const taxMatch = cleanedText.match(
      /(?:Taxable\s+(?:Value|Amount|Total))[\s:|]*(?:Rs\.?\s*)?([\d,]+\.\d{2})/i
    );
    if (taxMatch && taxMatch[1]) {
      taxableValue = parseFloat(taxMatch[1].replace(/,/g, ""));
    }

    const cgstMatch = cleanedText.match(
      /CGST(?:\s*Amount)?(?:\s*@\s*\d+(?:\.\d+)?%?)?[\s:|]*(?:Rs\.?\s*)?([\d,]+\.\d{2})/i
    );
    if (cgstMatch && cgstMatch[1]) {
      cgst = parseFloat(cgstMatch[1].replace(/,/g, ""));
    }

    const sgstMatch = cleanedText.match(
      /SGST(?:\s*Amount)?(?:\s*@\s*\d+(?:\.\d+)?%?)?[\s:|]*(?:Rs\.?\s*)?([\d,]+\.\d{2})/i
    );
    if (sgstMatch && sgstMatch[1]) {
      sgst = parseFloat(sgstMatch[1].replace(/,/g, ""));
    }

    const igstMatch = cleanedText.match(
      /IGST(?:\s*Amount)?(?:\s*@\s*\d+(?:\.\d+)?%?)?[\s:|]*(?:Rs\.?\s*)?([\d,]+\.\d{2})/i
    );
    if (igstMatch && igstMatch[1]) {
      igst = parseFloat(igstMatch[1].replace(/,/g, ""));
    }
  }

  // Case D: Final Safety Fallback (Never Return 0 When Amounts Exist)
  if (!invoiceValue || invoiceValue === 0) {
    const allAmounts = extractAmounts(cleanedText);
    if (allAmounts.length > 0) {
      invoiceValue = Math.max(...allAmounts);
      if (!taxableValue) {
        taxableValue = allAmounts[0] !== invoiceValue ? allAmounts[0] : invoiceValue;
      }
    }
  }

  // Cross-calculation fallbacks
  if (invoiceValue && !taxableValue) {
    taxableValue = Math.round((invoiceValue - (cgst + sgst + igst)) * 100) / 100;
  } else if (taxableValue && !invoiceValue) {
    invoiceValue = Math.round((taxableValue + (cgst + sgst + igst)) * 100) / 100;
  }

  // Guard against glued-cell or misread invoice value smaller than taxable value
  if (invoiceValue !== null && taxableValue !== null && invoiceValue < taxableValue) {
    const allAmounts = extractAmounts(cleanedText);
    const computedTotal = Math.round((taxableValue + cgst + sgst + igst) * 100) / 100;
    const maxDocAmount = allAmounts.length > 0 ? Math.max(...allAmounts) : 0;
    invoiceValue = maxDocAmount >= taxableValue ? maxDocAmount : computedTotal;
  }

  return { taxableValue, cgst, sgst, igst, invoiceValue };
}

/**
 * Parses structured invoice data from extracted PDF text using the 3-step priority order.
 */
export function parseInvoicePdfData(rawText: string): ParsedTaxRecord[] {
  if (!rawText || rawText.trim().length === 0) {
    return [];
  }

  const cleanedText = cleanRawText(rawText);
  const lines = cleanedText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  // 1. Match Indian 15-character GSTIN
  const allGstins = cleanedText.match(GSTIN_REGEX) || [];
  if (allGstins.length === 0) {
    return [];
  }

  // Identify Supplier GSTIN (avoiding Buyer/Receiver/Consignee)
  let supplierGstin: string = (allGstins[0] || "").toUpperCase();
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (
      /(?:supplier|seller|vendor)/i.test(line) &&
      !/(?:buyer|receiver|customer|consignee|bill\s*to|ship\s*to)/i.test(line)
    ) {
      const match = line.match(GSTIN_REGEX);
      if (match) {
        supplierGstin = match[0].toUpperCase();
        break;
      }
      if (i + 1 < lines.length) {
        const nextMatch = lines[i + 1].match(GSTIN_REGEX);
        if (nextMatch) {
          supplierGstin = nextMatch[0].toUpperCase();
          break;
        }
      }
    }
  }

  // 2. Extract Supplier Name
  const supplierName = extractSupplierName(lines);

  // 3. Extract Invoice Number
  const invoiceNumber = extractInvoiceNumber(lines, cleanedText);

  // 4. Extract Amounts via Layered Extraction
  let { taxableValue, cgst, sgst, igst, invoiceValue } = extractLayeredInvoiceAmounts(cleanedText);

  if (invoiceValue !== null && taxableValue !== null && invoiceValue < taxableValue) {
    const allAmounts = extractAmounts(cleanedText);
    const computedTotal = Math.round((taxableValue + (cgst || 0) + (sgst || 0) + (igst || 0)) * 100) / 100;
    const maxDocAmount = allAmounts.length > 0 ? Math.max(...allAmounts) : 0;
    invoiceValue = maxDocAmount >= taxableValue ? maxDocAmount : computedTotal;
  }

  return [
    {
      gstin: supplierGstin,
      supplierName,
      invoiceNumber,
      taxableValue,
      cgst,
      sgst,
      igst,
      totalValue: invoiceValue ?? taxableValue,
    },
  ];
}

/**
 * Parses GSTR-2B PDF export files.
 * Case C — Horizontal GSTR-2B Row:
 * Detects invoice rows containing a 15-character GSTIN + an invoice number + a sequence of decimal amounts:
 * e.g., 03ABCDE1234F1ZA ... DTS/2026/001 ... 10,000.00  0.00  900.00  900.00  11,800.00
 * Parses that sequence as [taxableValue, igst, cgst, sgst, invoiceValue].
 * Also supports single-record GSTR-2B PDFs via layered extraction.
 */
export function parseGstr2bPdfData(rawText: string): ParsedTaxRecord[] {
  if (!rawText || rawText.trim().length === 0) {
    return [];
  }

  const cleanedText = cleanRawText(rawText);
  const lines = cleanedText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  // Look for all unique GSTINs in the GSTR-2B document
  const gstinMatches = cleanedText.match(GSTIN_REGEX) || [];
  const uniqueGstins = [...new Set(gstinMatches.map((g) => g.toUpperCase()))];

  if (uniqueGstins.length === 0) {
    return [];
  }

  // If there's only 1 GSTIN, process using layered extraction
  if (uniqueGstins.length === 1) {
    const single = parseInvoicePdfData(cleanedText);
    if (single.length > 0 && single[0].totalValue && single[0].totalValue > 0) {
      return single;
    }
  }

  // Case C: Multi-vendor or Horizontal Table GSTR-2B statement
  const records: ParsedTaxRecord[] = [];

  for (const gstin of uniqueGstins) {
    let supplierName = "Supplier " + gstin.substring(2, 7);
    let invoiceNumber: string | null = null;
    let invVal: number | null = null;
    let taxVal: number | null = null;
    let cgstVal: number | null = null;
    let sgstVal: number | null = null;
    let igstVal: number | null = null;

    for (let i = 0; i < lines.length; i++) {
      if (lines[i].includes(gstin)) {
        const windowLines = lines.slice(Math.max(0, i - 1), Math.min(lines.length, i + 5));
        const windowText = windowLines.join(" ");

        // Name extraction
        const nameCandidate = lines[i].replace(gstin, "").trim();
        if (nameCandidate.length > 2 && !GENERIC_HEADERS.test(nameCandidate)) {
          const cleanedName = nameCandidate.replace(/[0-9]{1,3}(?:,[0-9]{3})*\.\d{2}|\d+\.\d{2}/g, "").trim();
          if (cleanedName.length > 2) {
            supplierName = cleanedName;
          }
        }

        // Invoice Number extraction
        const invM = windowText.match(/(?:invoice\s*no|inv\s*no|\#)?\s*([A-Za-z0-9/\-_]{3,25})/i);
        if (invM && !/^(gstin|taxable|amount|total)$/i.test(invM[1])) {
          invoiceNumber = invM[1];
        }

        // Horizontal Row: Extract all decimal amounts in this window
        let amounts: number[] = extractAmounts(lines[i]);
        if (amounts.length < 3) {
          for (const wl of windowLines) {
            const rowAmounts = extractAmounts(wl);
            if (rowAmounts.length >= 3) {
              amounts = rowAmounts;
              break;
            }
          }
        }
        if (amounts.length < 3) {
          amounts = extractAmounts(windowText);
        }

        if (amounts.length >= 3) {
          // Parse sequence as [taxableValue, igst, cgst, sgst, invoiceValue]
          const largest = Math.max(...amounts);
          const last = amounts[amounts.length - 1];
          const first = amounts[0];

          if (last === largest) {
            taxVal = first;
            igstVal = amounts[1] || 0;
            cgstVal = amounts[2] || 0;
            sgstVal = amounts[3] || 0;
            invVal = last;
          } else if (first === largest) {
            invVal = first;
            taxVal = amounts[1] || 0;
            igstVal = amounts[2] || 0;
            cgstVal = amounts[3] || 0;
            sgstVal = amounts[4] || 0;
          } else {
            taxVal = first;
            invVal = largest;
            igstVal = amounts[1] || 0;
            cgstVal = amounts[2] || 0;
            sgstVal = amounts[3] || 0;
          }
        } else if (amounts.length > 0) {
          invVal = Math.max(...amounts);
          taxVal = amounts[0];
        }

        // If invoiceValue is still 0 or null, calculate from taxable + taxes
        if ((!invVal || invVal === 0) && taxVal !== null && taxVal > 0) {
          invVal = Math.round((taxVal + (cgstVal || 0) + (sgstVal || 0) + (igstVal || 0)) * 100) / 100;
        }

        break;
      }
    }

    // Case D: Fallback for this record if invVal is still 0 or null
    if (!invVal || invVal === 0) {
      const allDocAmounts = extractAmounts(cleanedText);
      if (allDocAmounts.length > 0) {
        invVal = Math.max(...allDocAmounts);
        taxVal = taxVal || allDocAmounts[0];
      }
    }

    records.push({
      gstin,
      supplierName,
      invoiceNumber,
      taxableValue: taxVal,
      cgst: cgstVal,
      sgst: sgstVal,
      igst: igstVal,
      totalValue: invVal,
    });
  }

  return records;
}
