import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { GoogleGenAI, Type } from "@google/genai";

export const dynamic = "force-dynamic";

function formatINR(val?: number | null): string {
  if (val === null || val === undefined) return "₹0";
  return `₹${Math.round(val).toLocaleString("en-IN")}`;
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { id: true, firmName: true },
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

    const body = await req.json();
    const {
      gstin,
      supplierName,
      complianceScore,
      itcAtRisk,
      recommendedHold,
      rule37aRisk,
      rule37aMaxAgeDays,
      discrepancyCount,
      invoices,
    } = body as {
      gstin?: string;
      supplierName?: string;
      complianceScore?: number;
      itcAtRisk?: number;
      recommendedHold?: number;
      rule37aRisk?: boolean;
      rule37aMaxAgeDays?: number;
      discrepancyCount?: number;
      invoices?: Array<{
        invoiceNumber?: string | null;
        returnPeriod?: string;
        matchStatus?: string;
        taxDifference?: number;
        ageDays?: number;
      }>;
    };

    if (!gstin || !supplierName) {
      return NextResponse.json(
        { error: "gstin and supplierName are required" },
        { status: 400 }
      );
    }

    const invoiceList = Array.isArray(invoices) ? invoices.slice(0, 15) : [];
    const invoiceSummary =
      invoiceList.length > 0
        ? invoiceList
            .map(
              (inv, idx) =>
                `${idx + 1}. Inv# ${inv.invoiceNumber || "N/A"} (${inv.returnPeriod || "N/A"}) | Status: ${inv.matchStatus} | Diff: ${formatINR(inv.taxDifference)} | Age: ${inv.ageDays ?? 0} days`
            )
            .join("\n")
        : "No invoice records provided.";

    const prompt = `You are a Chartered Accountant GST Credit Risk advisor for LedgerLens.
Generate strictly 3 crisp, actionable procurement and GST compliance recommendations for the supplier below, grounded 100% in the exact numbers provided.

STRICT RULES:
1. Return exactly 3 bullet strings (no leading bullet symbol like "•" or "-").
2. Keep each bullet concise (1-2 sentences max, <= 25 words each).
3. Bullet 1: Address payment hold / ITC protection citing exact Recommended Hold (${formatINR(recommendedHold)}) or ITC at Risk (${formatINR(itcAtRisk)}) until GSTR-1 is filed/amended (or confirm zero hold required if ₹0).
4. Bullet 2: Address Rule 37A / Section 16(2)(aa) statutory risk. If Rule 37A Risk is true, state that unfiled GSTR-2B exposure is active (oldest unfiled invoice age: ${rule37aMaxAgeDays ?? 0} days toward the 180-day payment/reversal clock). If false, assess discrepancy pattern.
5. Bullet 3: Concrete next step in LedgerLens (e.g., escalate to Vendor Follow-ups and issue notice, or continue monitoring).
6. Never invent invoice numbers, amounts, or dates not listed below.

VENDOR RISK DATA:
- Supplier Name: ${supplierName}
- GSTIN: ${gstin}
- Compliance Score: ${complianceScore ?? 0}/100
- Total Discrepancies: ${discrepancyCount ?? 0}
- ITC at Risk: ${formatINR(itcAtRisk)}
- Recommended Hold: ${formatINR(recommendedHold)}
- Rule 37A Risk Active: ${Boolean(rule37aRisk)}
- Oldest Unfiled Invoice Age: ${rule37aMaxAgeDays ?? 0} days
- Recent Invoices:
${invoiceSummary}`;

    const ai = new GoogleGenAI({ apiKey });

    const generateConfig = {
      temperature: 0.2,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          bullets: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "Exactly 3 crisp, actionable CA recommendations",
          },
        },
        required: ["bullets"],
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

    const parsed = JSON.parse(cleanedJson) as { bullets?: unknown };
    const bullets = Array.isArray(parsed.bullets)
      ? parsed.bullets
          .map((b) => String(b).replace(/^[•\-*]\s*/, "").trim())
          .filter(Boolean)
          .slice(0, 3)
      : [];

    if (bullets.length === 0) {
      throw new Error("AI advisory returned empty recommendations");
    }

    return NextResponse.json({ bullets });
  } catch (error: any) {
    console.error("POST /api/credit-risk/advisory error:", error);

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
      { error: error?.message || "Failed to generate AI risk advisory" },
      { status: 500 }
    );
  }
}
