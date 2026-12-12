import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { extractTextFromPdf, parseInvoicePdfData } from "@/lib/pdf-parser";
import crypto from "crypto";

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

    const invoices = await prisma.invoiceUpload.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ invoices });
  } catch (error: any) {
    console.error("GET /api/intake error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to fetch invoices" },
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
    let fileType = "application/octet-stream";
    let fileSize = "1.0 MB";
    let fileHash = "";
    let clientName = "Alpha CA Firm";
    let returnPeriod = "Oct 2026";
    let fileBuffer: Buffer | null = null;

    const contentType = req.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file") as File | null;
      if (!file) {
        return NextResponse.json({ error: "No file provided in form data" }, { status: 400 });
      }

      fileName = (formData.get("fileName") as string) || file.name || "";
      fileType = (formData.get("fileType") as string) || file.type || "application/octet-stream";
      fileSize = `${(file.size / (1024 * 1024)).toFixed(2)} MB`;
      clientName = (formData.get("clientName") as string) || "Alpha CA Firm";
      returnPeriod = (formData.get("returnPeriod") as string) || "Oct 2026";

      const arrayBuf = await file.arrayBuffer();
      fileBuffer = Buffer.from(arrayBuf);
      fileHash = crypto.createHash("sha256").update(fileBuffer).digest("hex");
    } else {
      const body = await req.json();
      fileName = body.fileName || "";
      fileType = body.fileType || "application/octet-stream";
      fileSize = body.fileSize || "1.0 MB";
      fileHash = body.fileHash || "";
      clientName = body.clientName || "Alpha CA Firm";
      returnPeriod = body.returnPeriod || "Oct 2026";
    }

    if (!fileName || !fileHash) {
      return NextResponse.json(
        { error: "fileName and valid file are required" },
        { status: 400 }
      );
    }

    // Validate file extension
    const allowedExtensions = [".pdf", ".jpg", ".jpeg", ".png", ".zip"];
    const ext = "." + (fileName.split(".").pop() || "").toLowerCase();
    if (!allowedExtensions.includes(ext)) {
      return NextResponse.json(
        { error: "Invalid file type. Only PDF, JPG, PNG, and ZIP are supported." },
        { status: 400 }
      );
    }

    // Check for duplicate fileHash for this user
    const existing = await prisma.invoiceUpload.findFirst({
      where: {
        userId: user.id,
        fileHash,
      },
    });

    if (existing) {
      return NextResponse.json(
        {
          error: "Duplicate file detected. This invoice has already been uploaded.",
          duplicateId: existing.id,
          fileName: existing.fileName,
        },
        { status: 409 }
      );
    }

    let status = "PARSED";
    let metadata = "Ready for review";
    let extractedData: any = null;

    // Real PDF text extraction & parsing
    if (ext === ".pdf") {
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
          metadata = "Validation failed: Unable to extract text from PDF (scanned or protected document)";
        } else {
          const parsedRecords = parseInvoicePdfData(text);
          if (parsedRecords.length === 0) {
            status = "FAILED";
            metadata = "Validation failed: Unable to identify Indian GSTIN format in PDF";
          } else {
            extractedData = parsedRecords;
            const rec = parsedRecords[0];
            const invTotalStr = rec.totalValue ? `₹${rec.totalValue.toLocaleString("en-IN")}` : "";
            metadata = `${numPages} page${numPages > 1 ? "s" : ""} • ${rec.supplierName} • ${rec.invoiceNumber || "No Inv#"} ${invTotalStr}`;
            status = "PARSED";
          }
        }
      } catch (pdfErr: any) {
        console.error("PDF extraction error:", pdfErr);
        status = "FAILED";
        metadata = `Parsing error: ${pdfErr?.message || "Corrupt PDF file"}`;
      }
    } else {
      // Non-PDF (images, zip, etc.)
      status = "LOW_CONFIDENCE";
      metadata = "Low Confidence • Image/archive format requires manual verification";
    }

    console.log("Parsed record:", extractedData);

    const created = await prisma.invoiceUpload.create({
      data: {
        userId: user.id,
        fileName,
        fileType,
        fileSize,
        fileHash,
        status,
        metadata,
        extractedData: extractedData || undefined,
        clientName,
        returnPeriod,
      },
    });

    return NextResponse.json({ invoice: created }, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/intake error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to process invoice intake" },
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
      const deleted = await prisma.invoiceUpload.deleteMany({
        where: { userId: user.id },
      });
      return NextResponse.json({ success: true, count: deleted.count });
    }

    return NextResponse.json({ error: "Specify id or ?all=true" }, { status: 400 });
  } catch (error: any) {
    console.error("DELETE /api/intake error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to delete invoices" },
      { status: 500 }
    );
  }
}
