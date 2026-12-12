import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { extractTextFromPdf, parseGstr2bPdfData, ParsedTaxRecord } from "@/lib/pdf-parser";

function parseGstr2bJson(parsedJson: any): {
  b2bRecords: ParsedTaxRecord[];
  rowCount: number;
  totalCgst: number;
  totalSgst: number;
  totalIgst: number;
} {
  let totalCgst = 0;
  let totalSgst = 0;
  let totalIgst = 0;
  const b2bRecords: ParsedTaxRecord[] = [];

  const b2bList =
    parsedJson?.data?.docdata?.b2b ||
    parsedJson?.docdata?.b2b ||
    parsedJson?.b2b ||
    (Array.isArray(parsedJson) ? parsedJson : null) ||
    parsedJson?.invoices ||
    parsedJson?.records;

  if (Array.isArray(b2bList)) {
    for (const item of b2bList) {
      const gstin = (item.ctin || item.gstin || item.GSTIN || "").trim().toUpperCase();
      const supplierName = item.trdnm || item.trade_name || item.supplier_name || item.supplierName || (gstin ? `Supplier ${gstin.substring(2, 7)}` : "Unknown Supplier");

      if (Array.isArray(item.inv)) {
        for (const inv of item.inv) {
          let invCgst = 0, invSgst = 0, invIgst = 0;
          const taxableValue = Number(inv.val || inv.txval || 0);

          const itms = inv.items || inv.itms || [];
          if (Array.isArray(itms)) {
            for (const itm of itms) {
              const itmDetail = itm.itm_det || itm;
              invCgst += Number(itmDetail.camt || itmDetail.cgst || 0);
              invSgst += Number(itmDetail.samt || itmDetail.sgst || 0);
              invIgst += Number(itmDetail.iamt || itmDetail.igst || 0);
            }
          } else {
            invCgst = Number(inv.cgst || inv.camt || 0);
            invSgst = Number(inv.sgst || inv.samt || 0);
            invIgst = Number(inv.igst || inv.iamt || 0);
          }

          totalCgst += invCgst;
          totalSgst += invSgst;
          totalIgst += invIgst;

          const invTotal = taxableValue > 0 ? taxableValue + invCgst + invSgst + invIgst : Number(inv.val || 0);

          b2bRecords.push({
            gstin,
            supplierName,
            invoiceNumber: inv.inum || inv.invoice_number || inv.inv_num || null,
            taxableValue: Math.round(taxableValue * 100) / 100,
            cgst: Math.round(invCgst * 100) / 100,
            sgst: Math.round(invSgst * 100) / 100,
            igst: Math.round(invIgst * 100) / 100,
            totalValue: Math.round(invTotal * 100) / 100,
          });
        }
      } else {
        const cg = Number(item.cgst || item.camt || 0);
        const sg = Number(item.sgst || item.samt || 0);
        const ig = Number(item.igst || item.iamt || 0);
        const val = Number(item.val || item.txval || item.taxableValue || item.invoiceValue || 0);
        totalCgst += cg;
        totalSgst += sg;
        totalIgst += ig;

        b2bRecords.push({
          gstin,
          supplierName,
          invoiceNumber: item.inum || item.invoice_number || item.inv_num || null,
          taxableValue: Math.round(val * 100) / 100,
          cgst: Math.round(cg * 100) / 100,
          sgst: Math.round(sg * 100) / 100,
          igst: Math.round(ig * 100) / 100,
          totalValue: Math.round((val + cg + sg + ig) * 100) / 100,
        });
      }
    }
  }

  return {
    b2bRecords,
    rowCount: b2bRecords.length,
    totalCgst: Math.round(totalCgst * 100) / 100,
    totalSgst: Math.round(totalSgst * 100) / 100,
    totalIgst: Math.round(totalIgst * 100) / 100,
  };
}

export async function GET(req: NextRequest) {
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

    const imports = await prisma.gstr2bImport.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ imports });
  } catch (error: any) {
    console.error("GET /api/gstr2b error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to fetch GSTR-2B imports" },
      { status: 500 }
    );
  }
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

    let fileName = "";
    let fileContent: any = null;
    let fileBuffer: Buffer | null = null;
    let clientName = "Alpha CA Firm";
    let returnPeriod = "Oct 2026";

    const contentType = req.headers.get("content-type") || "";
    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file") as File | null;
      if (!file) {
        return NextResponse.json({ error: "No file provided in form data" }, { status: 400 });
      }

      fileName = (formData.get("fileName") as string) || file.name || "";
      clientName = (formData.get("clientName") as string) || "Alpha CA Firm";
      returnPeriod = (formData.get("returnPeriod") as string) || "Oct 2026";

      const arrayBuf = await file.arrayBuffer();
      fileBuffer = Buffer.from(arrayBuf);
      if (fileName.toLowerCase().endsWith(".json")) {
        try {
          fileContent = new TextDecoder().decode(fileBuffer);
        } catch {
          fileContent = null;
        }
      }
    } else {
      const body = await req.json();
      fileName = body.fileName || "";
      fileContent = body.fileContent;
      clientName = body.clientName || "Alpha CA Firm";
      returnPeriod = body.returnPeriod || "Oct 2026";
    }

    if (!fileName) {
      return NextResponse.json({ error: "fileName is required" }, { status: 400 });
    }

    const ext = "." + (fileName.split(".").pop() || "").toLowerCase();

    let rowCount = 0;
    let totalCgst = 0;
    let totalSgst = 0;
    let totalIgst = 0;
    let status = "VALIDATED";
    let summaryNote = "";
    let extractedData: ParsedTaxRecord[] | null = null;

    // 1. JSON Processing
    if (ext === ".json") {
      let parsedJson: any = null;
      try {
        if (typeof fileContent === "string") {
          parsedJson = JSON.parse(fileContent);
        } else if (typeof fileContent === "object" && fileContent !== null) {
          parsedJson = fileContent;
        }
      } catch (e: any) {
        parsedJson = null;
      }

      if (!parsedJson) {
        const failedRecord = await prisma.gstr2bImport.create({
          data: {
            userId: user.id,
            fileName,
            status: "FAILED",
            rowCount: 0,
            totalCgst: 0,
            totalSgst: 0,
            totalIgst: 0,
            summaryNote: "Validation failed: Invalid JSON syntax",
            clientName,
            returnPeriod,
          },
        });
        return NextResponse.json({ import: failedRecord }, { status: 201 });
      }

      const parsed = parseGstr2bJson(parsedJson);
      extractedData = parsed.b2bRecords;
      rowCount = parsed.rowCount;
      totalCgst = parsed.totalCgst;
      totalSgst = parsed.totalSgst;
      totalIgst = parsed.totalIgst;

      if (rowCount === 0) {
        status = "FAILED";
        summaryNote = "Validation failed: No valid B2B invoice records found in GSTR-2B JSON";
      } else {
        status = "VALIDATED";
        summaryNote = `${rowCount} document row${rowCount > 1 ? "s" : ""} parsed from GSTR-2B JSON`;
      }
    }
    // 2. PDF Processing
    else if (ext === ".pdf") {
      if (!fileBuffer) {
        return NextResponse.json(
          { error: "PDF upload requires file binary in FormData" },
          { status: 400 }
        );
      }

      try {
        const { text, numPages } = await extractTextFromPdf(fileBuffer);
        if (!text || text.trim().length === 0) {
          status = "FAILED";
          summaryNote = "Validation failed: Unable to extract text from GSTR-2B PDF";
        } else {
          const parsedRecords = parseGstr2bPdfData(text);
          if (parsedRecords.length === 0) {
            status = "FAILED";
            summaryNote = "Validation failed: No valid GSTIN or invoice figures found in PDF";
          } else {
            extractedData = parsedRecords;
            rowCount = parsedRecords.length;
            totalCgst = parsedRecords.reduce((acc, r) => acc + (r.cgst || 0), 0);
            totalSgst = parsedRecords.reduce((acc, r) => acc + (r.sgst || 0), 0);
            totalIgst = parsedRecords.reduce((acc, r) => acc + (r.igst || 0), 0);
            status = "VALIDATED";
            summaryNote = `PDF parsed • ${rowCount} document row${rowCount > 1 ? "s" : ""} • ${numPages} page${numPages > 1 ? "s" : ""}`;
          }
        }
      } catch (pdfErr: any) {
        console.error("GSTR-2B PDF error:", pdfErr);
        status = "FAILED";
        summaryNote = `PDF extraction error: ${pdfErr?.message || "Corrupt PDF"}`;
      }
    }
    // 3. Other formats
    else {
      status = "FAILED";
      summaryNote = `Unsupported format: ${ext}. Please upload standard GSTR-2B JSON or PDF export.`;
    }

    console.log("Parsed record:", extractedData);

    const created = await prisma.gstr2bImport.create({
      data: {
        userId: user.id,
        fileName,
        status,
        rowCount,
        totalCgst: Math.round(totalCgst * 100) / 100,
        totalSgst: Math.round(totalSgst * 100) / 100,
        totalIgst: Math.round(totalIgst * 100) / 100,
        summaryNote,
        extractedData: extractedData ? (extractedData as any) : undefined,
        clientName,
        returnPeriod,
      },
    });

    return NextResponse.json({ import: created }, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/gstr2b error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to process GSTR-2B import" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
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

    const { searchParams } = new URL(req.url);
    if (searchParams.get("all") === "true") {
      const deleted = await prisma.gstr2bImport.deleteMany({
        where: { userId: user.id },
      });
      return NextResponse.json({ success: true, count: deleted.count });
    }

    return NextResponse.json({ error: "Specify id or ?all=true" }, { status: 400 });
  } catch (error: any) {
    console.error("DELETE /api/gstr2b error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to delete GSTR-2B records" },
      { status: 500 }
    );
  }
}
