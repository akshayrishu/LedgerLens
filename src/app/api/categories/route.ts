import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { DEFAULT_CATEGORIES, extractInvoiceSignals } from "@/lib/invoice-categorizer";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { id: true, name: true, email: true, firmName: true },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const { searchParams } = new URL(req.url);
    const clientName =
      searchParams.get("clientName")?.trim() || user.firmName || "Alpha CA Firm";
    const returnPeriod = searchParams.get("returnPeriod")?.trim() || "ALL";
    const includeArchived = searchParams.get("includeArchived") === "true";
    const search = searchParams.get("search")?.trim().toLowerCase() || "";

    // Seed default categories once if this client has 0 categories
    const existingCount = await prisma.invoiceCategory.count({
      where: { userId: user.id, clientName },
    });

    if (existingCount === 0) {
      await prisma.invoiceCategory.createMany({
        data: DEFAULT_CATEGORIES.map((c) => ({
          userId: user.id,
          clientName,
          name: c.name,
          description: c.description,
          icon: c.icon,
          color: c.color,
          status: "ACTIVE",
          createdBy: user.name || user.email || "System",
        })),
        skipDuplicates: true,
      });
    }

    const categoryWhere: any = { userId: user.id, clientName };
    if (!includeArchived) {
      categoryWhere.status = "ACTIVE";
    }

    const categories = await prisma.invoiceCategory.findMany({
      where: categoryWhere,
      orderBy: [{ status: "asc" }, { name: "asc" }],
    });

    // Fetch confirmed classifications for this client (and optional period) to compute real counts & values
    const classWhere: any = {
      userId: user.id,
      clientName,
      confirmedCategoryId: { not: null },
      status: { in: ["CONFIRMED", "MANUALLY_ASSIGNED"] },
    };
    if (returnPeriod && returnPeriod !== "ALL") {
      classWhere.returnPeriod = returnPeriod;
    }

    const classifications = await prisma.invoiceClassification.findMany({
      where: classWhere,
      include: {
        invoiceUpload: {
          select: {
            fileName: true,
            metadata: true,
            extractedData: true,
          },
        },
      },
    });

    const statsMap = new Map<string, { count: number; totalValue: number }>();
    for (const cls of classifications) {
      if (!cls.confirmedCategoryId) continue;
      const signals = extractInvoiceSignals({
        fileName: cls.invoiceUpload.fileName,
        metadata: cls.invoiceUpload.metadata,
        extractedData: cls.invoiceUpload.extractedData,
      });
      const val = signals.totalValue ?? signals.taxableValue ?? 0;
      const prev = statsMap.get(cls.confirmedCategoryId) || {
        count: 0,
        totalValue: 0,
      };
      prev.count += 1;
      prev.totalValue += val;
      statsMap.set(cls.confirmedCategoryId, prev);
    }

    let enriched = categories.map((c) => {
      const st = statsMap.get(c.id) || { count: 0, totalValue: 0 };
      return {
        ...c,
        createdAt: c.createdAt.toISOString(),
        updatedAt: c.updatedAt.toISOString(),
        invoiceCount: st.count,
        totalPurchaseValue: Math.round(st.totalValue * 100) / 100,
      };
    });

    if (search) {
      enriched = enriched.filter(
        (c) =>
          c.name.toLowerCase().includes(search) ||
          (c.description && c.description.toLowerCase().includes(search))
      );
    }

    return NextResponse.json({
      success: true,
      categories: enriched,
      clientName,
      returnPeriod,
    });
  } catch (error: any) {
    console.error("GET /api/categories error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to load categories" },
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
      select: { id: true, name: true, email: true, firmName: true },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const body = await req.json();
    const name = String(body.name || "").trim();
    const description = body.description ? String(body.description).trim() : null;
    const icon = body.icon ? String(body.icon).trim() : "Tag";
    const color = body.color ? String(body.color).trim() : "slate";
    const clientName =
      String(body.clientName || "").trim() || user.firmName || "Alpha CA Firm";

    if (!name) {
      return NextResponse.json(
        { error: "Category name is required" },
        { status: 400 }
      );
    }

    // Prevent case-insensitive duplicate names within the same client
    const existing = await prisma.invoiceCategory.findFirst({
      where: {
        userId: user.id,
        clientName,
        name: { equals: name, mode: "insensitive" },
      },
    });

    if (existing) {
      return NextResponse.json(
        { error: `Category "${existing.name}" already exists for ${clientName}.` },
        { status: 409 }
      );
    }

    const created = await prisma.invoiceCategory.create({
      data: {
        userId: user.id,
        clientName,
        name,
        description,
        icon,
        color,
        status: "ACTIVE",
        createdBy: user.name || user.email || "CA",
      },
    });

    return NextResponse.json(
      {
        success: true,
        category: {
          ...created,
          createdAt: created.createdAt.toISOString(),
          updatedAt: created.updatedAt.toISOString(),
          invoiceCount: 0,
          totalPurchaseValue: 0,
        },
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("POST /api/categories error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to create category" },
      { status: 500 }
    );
  }
}
