import { prisma } from "@/lib/prisma";
import { extractInvoiceSignals } from "@/lib/invoice-categorizer";

function cleanGstin(val?: string | null): string {
  if (!val) return "";
  return val.trim().toUpperCase().replace(/[^0-9A-Z]/g, "");
}

function cleanInvNum(val?: string | null): string {
  if (!val) return "";
  return val.trim().toUpperCase().replace(/[^0-9A-Z/\-_]/g, "");
}

export async function enrichRunWithCategories<
  T extends { clientName: string; returnPeriod: string; items: any[] }
>(userId: string, run: T | null): Promise<(T & { items: any[] }) | null> {
  if (!run) return null;

  const uploads = await prisma.invoiceUpload.findMany({
    where: {
      userId,
      clientName: run.clientName,
      returnPeriod: run.returnPeriod,
    },
    include: { classification: true },
  });

  const catLookup = new Map<
    string,
    { categoryId: string; categoryName: string; invoiceUploadId: string }
  >();

  for (const up of uploads) {
    const cls = up.classification;
    if (
      cls &&
      (cls.status === "CONFIRMED" || cls.status === "MANUALLY_ASSIGNED") &&
      cls.confirmedCategoryId &&
      cls.confirmedCategoryName
    ) {
      const sig = extractInvoiceSignals(up);
      const key = `${cleanGstin(sig.gstin)}|${cleanInvNum(sig.invoiceNumber)}`;
      catLookup.set(key, {
        categoryId: cls.confirmedCategoryId,
        categoryName: cls.confirmedCategoryName,
        invoiceUploadId: up.id,
      });
    }
  }

  return {
    ...run,
    items: run.items.map((item) => {
      const key = `${cleanGstin(item.gstin)}|${cleanInvNum(item.invoiceNumber)}`;
      const match = catLookup.get(key);
      return {
        ...item,
        confirmedCategoryId: match?.categoryId || null,
        confirmedCategoryName: match?.categoryName || null,
        invoiceUploadId: match?.invoiceUploadId || null,
      };
    }),
  };
}
