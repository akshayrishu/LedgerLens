import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

interface NormalizedRecord {
  gstin: string;
  supplierName: string;
  invoiceNumber: string | null;
  invoiceValue: number;
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
}

function cleanGstin(val?: string | null): string {
  if (!val) return "";
  return val.trim().toUpperCase().replace(/[^0-9A-Z]/g, "");
}

function cleanInvNum(val?: string | null): string {
  if (!val) return "";
  return val.trim().toUpperCase().replace(/[^0-9A-Z/\-_]/g, "");
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const body = await req.json();
    const invoiceIds: string[] = body.invoiceIds || body.invoiceUploadIds || [];
    const gstr2bId: string = body.gstr2bId || body.gstr2bImportId || "";
    const clientName: string = body.clientName || "Alpha CA Firm";
    const returnPeriod: string = body.returnPeriod || "Oct 2026";

    if (!Array.isArray(invoiceIds) || invoiceIds.length === 0) {
      return NextResponse.json(
        { error: "At least one invoice upload must be selected" },
        { status: 400 }
      );
    }

    if (!gstr2bId) {
      return NextResponse.json(
        { error: "A GSTR-2B portal file must be selected" },
        { status: 400 }
      );
    }

    // Fetch the selected invoice uploads
    const invoiceUploads = await prisma.invoiceUpload.findMany({
      where: {
        id: { in: invoiceIds },
        userId: user.id,
      },
    });

    if (invoiceUploads.length === 0) {
      return NextResponse.json(
        { error: "Selected invoices not found" },
        { status: 404 }
      );
    }

    // Fetch the selected GSTR-2B import
    const gstr2bImport = await prisma.gstr2bImport.findUnique({
      where: { id: gstr2bId },
    });

    if (!gstr2bImport || gstr2bImport.userId !== user.id) {
      return NextResponse.json(
        { error: "Selected GSTR-2B import not found" },
        { status: 404 }
      );
    }

    // Extract real records strictly from selected purchase invoice uploads
    const bookRecords: NormalizedRecord[] = [];
    for (const upload of invoiceUploads) {
      const extracted = upload.extractedData as any;
      if (Array.isArray(extracted)) {
        for (const rec of extracted) {
          const gstin = cleanGstin(rec.gstin);
          if (gstin) {
            bookRecords.push({
              gstin,
              supplierName: rec.supplierName || "Unknown Supplier",
              invoiceNumber: rec.invoiceNumber ? cleanInvNum(rec.invoiceNumber) : null,
              invoiceValue: Number(rec.totalValue ?? rec.invoiceValue ?? 0),
              taxableValue: Number(rec.taxableValue ?? 0),
              cgst: Number(rec.cgst ?? 0),
              sgst: Number(rec.sgst ?? 0),
              igst: Number(rec.igst ?? 0),
            });
          }
        }
      }
    }

    // Extract real records strictly from selected GSTR-2B portal import
    const gstr2bRecords: NormalizedRecord[] = [];
    const gstr2bExtracted = gstr2bImport.extractedData as any;
    if (Array.isArray(gstr2bExtracted)) {
      for (const rec of gstr2bExtracted) {
        const gstin = cleanGstin(rec.gstin);
        if (gstin) {
          gstr2bRecords.push({
            gstin,
            supplierName: rec.supplierName || "Unknown Supplier",
            invoiceNumber: rec.invoiceNumber ? cleanInvNum(rec.invoiceNumber) : null,
            invoiceValue: Number(rec.totalValue ?? rec.invoiceValue ?? 0),
            taxableValue: Number(rec.taxableValue ?? 0),
            cgst: Number(rec.cgst ?? 0),
            sgst: Number(rec.sgst ?? 0),
            igst: Number(rec.igst ?? 0),
          });
        }
      }
    }

    // --- RECONCILIATION MATCHING ENGINE ---
    type ReconciliationItemData = {
      supplierName: string;
      gstin: string;
      invoiceNumber: string | null;
      invoiceValue: number | null;
      gstr2bValue: number | null;
      taxDifference: number;
      matchStatus: string;
    };

    const items: ReconciliationItemData[] = [];
    const matchedGstr2bIndices = new Set<number>();

    // 1. Match each Book Record against GSTR-2B Records
    for (const bookRec of bookRecords) {
      let matchedIdx = -1;

      // Priority 1: Match by GSTIN AND Invoice Number
      if (bookRec.invoiceNumber) {
        for (let j = 0; j < gstr2bRecords.length; j++) {
          if (matchedGstr2bIndices.has(j)) continue;
          const g2bRec = gstr2bRecords[j];
          if (
            bookRec.gstin === g2bRec.gstin &&
            g2bRec.invoiceNumber &&
            bookRec.invoiceNumber === g2bRec.invoiceNumber
          ) {
            matchedIdx = j;
            break;
          }
        }
      }

      // Priority 2: Fall back to GSTIN match
      if (matchedIdx === -1) {
        for (let j = 0; j < gstr2bRecords.length; j++) {
          if (matchedGstr2bIndices.has(j)) continue;
          const g2bRec = gstr2bRecords[j];
          if (bookRec.gstin === g2bRec.gstin) {
            matchedIdx = j;
            break;
          }
        }
      }

      if (matchedIdx >= 0) {
        matchedGstr2bIndices.add(matchedIdx);
        const g2bRec = gstr2bRecords[matchedIdx];
        const bVal = bookRec.invoiceValue;
        const gVal = g2bRec.invoiceValue;
        const diff = Math.abs(bVal - gVal);

        // Strict rule: <= ₹1 difference = MATCHED, > ₹1 = VALUE_MISMATCH
        const matchStatus = diff <= 1 ? "MATCHED" : "VALUE_MISMATCH";

        items.push({
          supplierName: bookRec.supplierName !== "Unknown Supplier" ? bookRec.supplierName : g2bRec.supplierName,
          gstin: bookRec.gstin,
          invoiceNumber: bookRec.invoiceNumber || g2bRec.invoiceNumber || null,
          invoiceValue: bVal,
          gstr2bValue: gVal,
          taxDifference: Math.round(diff * 100) / 100,
          matchStatus,
        });
      } else {
        // Unmatched in GSTR-2B -> IN_BOOKS_ONLY
        items.push({
          supplierName: bookRec.supplierName,
          gstin: bookRec.gstin,
          invoiceNumber: bookRec.invoiceNumber || null,
          invoiceValue: bookRec.invoiceValue,
          gstr2bValue: null,
          taxDifference: bookRec.invoiceValue,
          matchStatus: "IN_BOOKS_ONLY",
        });
      }
    }

    // 2. Any remaining unmatched GSTR-2B records -> MISSING_IN_2B
    for (let j = 0; j < gstr2bRecords.length; j++) {
      if (matchedGstr2bIndices.has(j)) continue;
      const g2bRec = gstr2bRecords[j];
      items.push({
        supplierName: g2bRec.supplierName,
        gstin: g2bRec.gstin,
        invoiceNumber: g2bRec.invoiceNumber || null,
        invoiceValue: null,
        gstr2bValue: g2bRec.invoiceValue,
        taxDifference: g2bRec.invoiceValue,
        matchStatus: "MISSING_IN_2B",
      });
    }

    // Counts & Totals strictly computed from real matched items
    const matchedCount = items.filter((i) => i.matchStatus === "MATCHED").length;
    const mismatchCount = items.filter((i) => i.matchStatus === "VALUE_MISMATCH").length;
    const missingCount = items.filter((i) => i.matchStatus === "MISSING_IN_2B").length;
    const booksOnlyCount = items.filter((i) => i.matchStatus === "IN_BOOKS_ONLY").length;

    const matchedValue = items
      .filter((i) => i.matchStatus === "MATCHED")
      .reduce((sum, i) => sum + (i.invoiceValue || 0), 0);
    const mismatchValue = items
      .filter((i) => i.matchStatus === "VALUE_MISMATCH")
      .reduce((sum, i) => sum + Math.abs(i.taxDifference), 0);
    const missingValue = items
      .filter((i) => i.matchStatus === "MISSING_IN_2B")
      .reduce((sum, i) => sum + (i.gstr2bValue || 0), 0);
    const booksOnlyValue = items
      .filter((i) => i.matchStatus === "IN_BOOKS_ONLY")
      .reduce((sum, i) => sum + (i.invoiceValue || 0), 0);

    // Persist real run in NeonDB
    const run = await prisma.reconciliationRun.create({
      data: {
        userId: user.id,
        clientName,
        returnPeriod,
        gstr2bImportId: gstr2bId,
        invoiceUploadIds: invoiceIds,
        matchedCount,
        mismatchCount,
        missingCount,
        booksOnlyCount,
        matchedValue: Math.round(matchedValue * 100) / 100,
        mismatchValue: Math.round(mismatchValue * 100) / 100,
        missingValue: Math.round(missingValue * 100) / 100,
        booksOnlyValue: Math.round(booksOnlyValue * 100) / 100,
        items: {
          create: items.map((item) => ({
            supplierName: item.supplierName,
            gstin: item.gstin,
            invoiceNumber: item.invoiceNumber,
            invoiceValue: item.invoiceValue,
            gstr2bValue: item.gstr2bValue,
            taxDifference: item.taxDifference,
            matchStatus: item.matchStatus,
          })),
        },
      },
      include: {
        items: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    return NextResponse.json({ run }, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/reconciliation/run error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to run reconciliation" },
      { status: 500 }
    );
  }
}
