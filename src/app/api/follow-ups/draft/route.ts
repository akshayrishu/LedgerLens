import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { GoogleGenAI, Type } from "@google/genai";

export const dynamic = "force-dynamic";

type Channel = "EMAIL" | "WHATSAPP";
type Tone = "POLITE" | "FIRM" | "PAYMENT_HOLD";

function formatINR(val?: number | null): string {
  if (val === null || val === undefined) return "Not in record";
  return `₹${Math.round(val).toLocaleString("en-IN")}`;
}

function describeStatus(status: string): string {
  switch (status) {
    case "VALUE_MISMATCH":
      return "Value Mismatch between Purchase Books and GSTR-2B";
    case "IN_BOOKS_ONLY":
      return "Recorded in Books Only (Missing from Supplier GSTR-1 / GSTR-2B)";
    case "MISSING_IN_2B":
      return "Present in GSTR-2B / Missing in Books";
    default:
      return status.replace(/_/g, " ");
  }
}

function describeTone(tone: Tone): string {
  switch (tone) {
    case "FIRM":
      return "Firm & statutory compliance-focused. Explicitly cite Section 16(2)(aa) of the CGST Act, 2017 stating that Input Tax Credit (ITC) cannot be availed unless invoice details are furnished by the supplier in GSTR-1 and reflected in GSTR-2B.";
    case "PAYMENT_HOLD":
      return "Formal Payment Hold notice. Clearly state that payment (or GST tax component) against the affected invoice(s) has been placed on hold until the supplier files/amends the invoice in GSTR-1 and it reflects in GSTR-2B.";
    case "POLITE":
    default:
      return "Polite, professional, and collaborative. Request the supplier's accounts/GST team to verify the invoice(s) and upload or amend them in GSTR-1 at the earliest.";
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
      select: { id: true, firmName: true, name: true },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (
      !apiKey ||
      apiKey === "PASTE_YOUR_GEMINI_API_KEY_HERE" ||
      apiKey.trim() === ""
    ) {
      return NextResponse.json(
        {
          error:
            "Gemini API key not configured yet. Please add GEMINI_API_KEY in .env.local.",
        },
        { status: 400 }
      );
    }

    const reqBody = await req.json();
    const rawItemIds: string[] = Array.isArray(reqBody.itemIds)
      ? reqBody.itemIds
      : reqBody.itemId
      ? [reqBody.itemId]
      : [];
    const channel: Channel =
      reqBody.channel === "WHATSAPP" ? "WHATSAPP" : "EMAIL";
    const tone: Tone =
      reqBody.tone === "FIRM" || reqBody.tone === "PAYMENT_HOLD"
        ? reqBody.tone
        : "POLITE";

    if (rawItemIds.length === 0) {
      return NextResponse.json(
        { error: "At least one itemId is required" },
        { status: 400 }
      );
    }

    const items = await prisma.reconciliationItem.findMany({
      where: {
        id: { in: rawItemIds },
        run: { userId: user.id },
      },
      include: {
        run: {
          select: {
            clientName: true,
            returnPeriod: true,
          },
        },
      },
      orderBy: { taxDifference: "desc" },
    });

    if (items.length === 0) {
      return NextResponse.json(
        { error: "No matching reconciliation items found" },
        { status: 404 }
      );
    }

    const primary = items[0];
    const clientName =
      primary.run.clientName || user.firmName || user.name || "Accounts Team";
    const periods = Array.from(new Set(items.map((i) => i.run.returnPeriod))).join(
      ", "
    );
    const totalItcAtRisk = items.reduce(
      (sum, i) => sum + Math.abs(i.taxDifference || 0),
      0
    );

    const invoiceLines = items
      .map(
        (i, idx) =>
          `${idx + 1}. Invoice No: ${i.invoiceNumber || "N/A"} | Return Period: ${i.run.returnPeriod} | Status: ${describeStatus(i.matchStatus)} | Books Value: ${formatINR(i.invoiceValue)} | GSTR-2B Value: ${formatINR(i.gstr2bValue)} | Tax Difference / ITC at Risk: ${formatINR(i.taxDifference)}`
      )
      .join("\n");

    const channelInstructions =
      channel === "WHATSAPP"
        ? `CHANNEL: WhatsApp
FORMAT REQUIREMENT:
- Keep "body" to a CRISP 4-line bulleted message (exactly 4 short bullet lines starting with "• ").
- Line 1: Identify sender (${clientName}), supplier (${primary.supplierName}, GSTIN ${primary.gstin}), and return period (${periods}).
- Line 2: List affected invoice number(s) and Books vs GSTR-2B discrepancy.
- Line 3: State total ITC at risk (${formatINR(totalItcAtRisk)}) and tone-specific consequence/urgency.
- Line 4: Clear action requested (amend/upload in GSTR-1 and confirm).
- Keep "subject" as a short 4-6 word header.`
        : `CHANNEL: Email
FORMAT REQUIREMENT:
- "subject": Concise, specific business email subject including supplier/invoice reference and return period (${periods}).
- "body": Well-structured professional email addressed to ${primary.supplierName} Accounts/GST Team, referencing exact GSTIN (${primary.gstin}), invoice breakdown (Invoice No., Books Value, GSTR-2B Value, Tax Difference), clear requested resolution, and professional sign-off from ${clientName}.`;

    const prompt = `You are drafting a GST discrepancy follow-up notice on behalf of "${clientName}" to supplier "${primary.supplierName}" (GSTIN: ${primary.gstin}).

STRICT RULES:
1. Use ONLY the exact numbers, GSTIN, invoice numbers, and return periods provided below. Never invent any details.
2. Format all currency values in Indian Rupees (₹) using Indian comma grouping.
3. Tone directive: ${describeTone(tone)}

${channelInstructions}

DISCREPANCY DATA (LIVE FROM NEONDB):
- Buyer / Client: ${clientName}
- Supplier Name: ${primary.supplierName}
- Supplier GSTIN: ${primary.gstin}
- Return Period(s): ${periods}
- Total Flagged Invoices: ${items.length}
- Combined ITC at Risk: ${formatINR(totalItcAtRisk)}
- Invoice Breakdown:
${invoiceLines}`;

    const ai = new GoogleGenAI({ apiKey });

    const generateConfig = {
      temperature: 0.2,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          subject: {
            type: Type.STRING,
            description: "Concise email subject line or short WhatsApp notice header",
          },
          body: {
            type: Type.STRING,
            description: "Complete drafted notice text",
          },
        },
        required: ["subject", "body"],
      },
    };

    let responseText = "";
    try {
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash-lite",
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        config: generateConfig,
      });
      responseText = response.text || "";
    } catch (modelErr: any) {
      const errStatus = modelErr?.status;
      const errMsg = String(modelErr?.message || "").toLowerCase();
      if (
        errStatus === 404 ||
        errStatus === 503 ||
        errStatus === 500 ||
        errMsg.includes("not found") ||
        errMsg.includes("404") ||
        errMsg.includes("unavailable") ||
        errMsg.includes("high demand") ||
        errMsg.includes("503")
      ) {
        const fallbackResponse = await ai.models.generateContent({
          model: "gemini-2.5-flash",
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          config: generateConfig,
        });
        responseText = fallbackResponse.text || "";
      } else {
        throw modelErr;
      }
    }

    const cleanedJson = responseText
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "");

    const parsed = JSON.parse(cleanedJson) as { subject?: string; body?: string };

    if (!parsed?.body) {
      throw new Error("AI response did not include a valid draft body");
    }

    return NextResponse.json({
      subject: String(parsed.subject || "").trim(),
      body: String(parsed.body).trim(),
      channel,
      tone,
    });
  } catch (error: any) {
    console.error("POST /api/follow-ups/draft error:", error);

    if (
      error?.status === 429 ||
      error?.message?.includes("RESOURCE_EXHAUSTED") ||
      error?.message?.includes("429")
    ) {
      return NextResponse.json(
        {
          error:
            "Gemini rate limit reached. Please wait a moment and try again.",
        },
        { status: 429 }
      );
    }

    return NextResponse.json(
      { error: error?.message || "Failed to generate AI notice draft" },
      { status: 500 }
    );
  }
}
