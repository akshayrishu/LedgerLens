import { notFound, redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { analyzeDiscrepancy, ParsedTaxRecord } from "@/lib/discrepancy-engine";
import DiscrepancyIntelligencePanel from "@/components/DiscrepancyIntelligencePanel";
import Link from "next/link";
import { ArrowLeft, Bookmark, BookmarkCheck, MessageSquare } from "lucide-react";

function cleanGstin(val?: string | null): string {
  if (!val) return "";
  return val.trim().toUpperCase().replace(/[^0-9A-Z]/g, "");
}

function cleanInvNum(val?: string | null): string {
  if (!val) return "";
  return val.trim().toUpperCase().replace(/[^0-9A-Z/\-_]/g, "");
}

interface PageProps {
  params: Promise<{ itemId: string }>;
}

export default async function DiscrepancyDetailPage({ params }: PageProps) {
  const session = await getServerSession(authOptions);
  if (!session) {
    redirect("/login");
  }

  const { itemId } = await params;

  const user = await prisma.user.findUnique({
    where: { email: session.user?.email ?? "" },
  });

  if (!user) {
    redirect("/login");
  }

  // Fetch item with its parent run
  const item = await prisma.reconciliationItem.findUnique({
    where: { id: itemId },
    include: { run: true },
  });

  if (!item || item.run.userId !== user.id) {
    notFound();
  }

  const run = item.run;

  // ── Fetch source records for field-level comparison ──────────────────────

  const itemGstin = cleanGstin(item.gstin);
  const itemInvNum = item.invoiceNumber ? cleanInvNum(item.invoiceNumber) : null;

  let booksRecord: ParsedTaxRecord | null = null;

  if (run.invoiceUploadIds && run.invoiceUploadIds.length > 0) {
    const uploads = await prisma.invoiceUpload.findMany({
      where: {
        id: { in: run.invoiceUploadIds },
        userId: user.id,
      },
      select: { extractedData: true },
    });

    // Priority 1: match by GSTIN + Invoice Number
    outerP1: for (const upload of uploads) {
      const rows = upload.extractedData as any;
      if (!Array.isArray(rows)) continue;
      for (const row of rows) {
        const rGstin = cleanGstin(row.gstin);
        const rInvNum = row.invoiceNumber ? cleanInvNum(row.invoiceNumber) : null;
        if (rGstin === itemGstin && itemInvNum && rInvNum && rInvNum === itemInvNum) {
          booksRecord = row as ParsedTaxRecord;
          break outerP1;
        }
      }
    }

    // Priority 2: fallback by GSTIN only
    if (!booksRecord) {
      outerP2: for (const upload of uploads) {
        const rows = upload.extractedData as any;
        if (!Array.isArray(rows)) continue;
        for (const row of rows) {
          const rGstin = cleanGstin(row.gstin);
          if (rGstin === itemGstin) {
            booksRecord = row as ParsedTaxRecord;
            break outerP2;
          }
        }
      }
    }
  }

  let gstr2bRecord: ParsedTaxRecord | null = null;

  if (run.gstr2bImportId) {
    const gstr2bImport = await prisma.gstr2bImport.findUnique({
      where: { id: run.gstr2bImportId },
      select: { extractedData: true },
    });

    if (gstr2bImport) {
      const rows = gstr2bImport.extractedData as any;
      if (Array.isArray(rows)) {
        // Priority 1: GSTIN + Invoice Number
        for (const row of rows) {
          const rGstin = cleanGstin(row.gstin);
          const rInvNum = row.invoiceNumber ? cleanInvNum(row.invoiceNumber) : null;
          if (rGstin === itemGstin && itemInvNum && rInvNum && rInvNum === itemInvNum) {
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

  // Serialise item for client component (Dates → strings)
  const itemForClient = {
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
    reviewedAt: (item as any).reviewedAt
      ? (item as any).reviewedAt.toISOString()
      : null,
    reviewedBy: (item as any).reviewedBy ?? null,
    createdAt: item.createdAt.toISOString(),
  };

  const runForClient = {
    id: run.id,
    clientName: run.clientName,
    returnPeriod: run.returnPeriod,
    createdAt: run.createdAt.toISOString(),
  };

  return (
    <div className="flex-1 flex flex-col bg-slate-50 min-h-screen overflow-y-auto font-sans antialiased">
      {/* Header */}
      <header className="px-8 pt-8 pb-6 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200/60 bg-white">
        <div>
          <Link
            href="/dashboard/reconciliation"
            className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-900 font-medium mb-3 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Reconciliation
          </Link>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Discrepancy Intelligence
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {run.clientName} · {run.returnPeriod} · Invoice{" "}
            {item.invoiceNumber ?? "(no number)"}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/dashboard/follow-ups"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 text-white hover:bg-slate-800 rounded-lg text-xs font-semibold transition-colors shadow-xs"
          >
            <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
            <span>Supplier Follow-ups</span>
          </Link>
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700">
            {item.flaggedForFollowUp ? (
              <>
                <BookmarkCheck className="w-3.5 h-3.5 text-amber-600" />
                <span>Flagged for Follow-up</span>
              </>
            ) : (
              <>
                <Bookmark className="w-3.5 h-3.5 text-slate-400" />
                <span>Not flagged</span>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="p-8 max-w-5xl w-full mx-auto">
        <DiscrepancyIntelligencePanel
          item={itemForClient}
          run={runForClient}
          analysis={analysis}
        />
      </main>
    </div>
  );
}
