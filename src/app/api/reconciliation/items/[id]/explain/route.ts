import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { analyzeDiscrepancy, ParsedTaxRecord } from "@/lib/discrepancy-engine";

function cleanGstin(val?: string | null): string {
  if (!val) return "";
  return val.trim().toUpperCase().replace(/[^0-9A-Z]/g, "");
}

function cleanInvNum(val?: string | null): string {
  if (!val) return "";
  return val.trim().toUpperCase().replace(/[^0-9A-Z/\-_]/g, "");
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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

    const { id } = await params;

    // Fetch item with its parent run
    const item = await prisma.reconciliationItem.findUnique({
      where: { id },
      include: { run: true },
    });

    if (!item || item.run.userId !== user.id) {
      return NextResponse.json(
        { error: "Reconciliation item not found" },
        { status: 404 }
      );
    }

    const run = item.run;

    // ── Fetch source data to enable field-level comparison ──────────────────

    const itemGstin = cleanGstin(item.gstin);
    const itemInvNum = item.invoiceNumber ? cleanInvNum(item.invoiceNumber) : null;

    // Fetch all invoice uploads used in this run
    let booksRecord: ParsedTaxRecord | null = null;
    if (run.invoiceUploadIds && run.invoiceUploadIds.length > 0) {
      const uploads = await prisma.invoiceUpload.findMany({
        where: {
          id: { in: run.invoiceUploadIds },
          userId: user.id,
        },
        select: { extractedData: true },
      });

      outer: for (const upload of uploads) {
        const rows = upload.extractedData as any;
        if (!Array.isArray(rows)) continue;
        for (const row of rows) {
          const rGstin = cleanGstin(row.gstin);
          const rInvNum = row.invoiceNumber ? cleanInvNum(row.invoiceNumber) : null;

          // Priority 1: match by GSTIN + Invoice Number
          if (
            rGstin === itemGstin &&
            itemInvNum &&
            rInvNum &&
            rInvNum === itemInvNum
          ) {
            booksRecord = row as ParsedTaxRecord;
            break outer;
          }
        }
      }

      // Priority 2: fallback — match by GSTIN only if no invoice number match
      if (!booksRecord) {
        outerFallback: for (const upload of uploads) {
          const rows = upload.extractedData as any;
          if (!Array.isArray(rows)) continue;
          for (const row of rows) {
            const rGstin = cleanGstin(row.gstin);
            if (rGstin === itemGstin) {
              booksRecord = row as ParsedTaxRecord;
              break outerFallback;
            }
          }
        }
      }
    }

    // Fetch GSTR-2B import
    let gstr2bRecord: ParsedTaxRecord | null = null;
    if (run.gstr2bImportId) {
      const gstr2bImport = await prisma.gstr2bImport.findUnique({
        where: { id: run.gstr2bImportId },
        select: { extractedData: true },
      });

      if (gstr2bImport) {
        const rows = gstr2bImport.extractedData as any;
        if (Array.isArray(rows)) {
          // Priority 1: match by GSTIN + Invoice Number
          for (const row of rows) {
            const rGstin = cleanGstin(row.gstin);
            const rInvNum = row.invoiceNumber ? cleanInvNum(row.invoiceNumber) : null;
            if (
              rGstin === itemGstin &&
              itemInvNum &&
              rInvNum &&
              rInvNum === itemInvNum
            ) {
              gstr2bRecord = row as ParsedTaxRecord;
              break;
            }
          }

          // Priority 2: fallback by GSTIN
          if (!gstr2bRecord) {
            for (const row of rows) {
              const rGstin = cleanGstin(row.gstin);
              if (rGstin === itemGstin) {
                gstr2bRecord = row as ParsedTaxRecord;
                break;
              }
            }
          }
        }
      }
    }

    // ── Run the discrepancy engine ───────────────────────────────────────────
    const analysis = analyzeDiscrepancy(
      {
        id: item.id,
        supplierName: item.supplierName,
        gstin: item.gstin,
        invoiceNumber: item.invoiceNumber,
        invoiceValue: item.invoiceValue,
        gstr2bValue: item.gstr2bValue,
        taxDifference: item.taxDifference,
        matchStatus: item.matchStatus,
      },
      booksRecord,
      gstr2bRecord
    );

    return NextResponse.json({
      item: {
        id: item.id,
        supplierName: item.supplierName,
        gstin: item.gstin,
        invoiceNumber: item.invoiceNumber,
        invoiceValue: item.invoiceValue,
        gstr2bValue: item.gstr2bValue,
        taxDifference: item.taxDifference,
        matchStatus: item.matchStatus,
        flaggedForFollowUp: item.flaggedForFollowUp,
        reviewNote: (item as any).reviewNote ?? null,
        reviewedAt: (item as any).reviewedAt ?? null,
        reviewedBy: (item as any).reviewedBy ?? null,
        createdAt: item.createdAt,
      },
      run: {
        id: run.id,
        clientName: run.clientName,
        returnPeriod: run.returnPeriod,
        createdAt: run.createdAt,
      },
      booksRecord,
      gstr2bRecord,
      analysis,
    });
  } catch (error: any) {
    console.error("GET /api/reconciliation/items/[id]/explain error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to generate discrepancy explanation" },
      { status: 500 }
    );
  }
}
