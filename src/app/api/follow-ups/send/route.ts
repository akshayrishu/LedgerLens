import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import nodemailer from "nodemailer";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { id: true, email: true },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const smtpEmail = process.env.SMTP_EMAIL?.trim() || "";
    const smtpAppPassword = process.env.SMTP_APP_PASSWORD?.trim() || "";

    if (!smtpEmail || !smtpAppPassword) {
      return NextResponse.json(
        {
          error:
            "Gmail SMTP is not configured. Please set SMTP_EMAIL and SMTP_APP_PASSWORD in .env.local and restart the server.",
        },
        { status: 400 }
      );
    }

    const reqBody = await req.json();
    const { itemId, itemIds, gstin, vendorEmail, subject, body } = reqBody as {
      itemId?: string;
      itemIds?: string[];
      gstin?: string;
      vendorEmail?: string;
      subject?: string;
      body?: string;
    };

    const targetIds =
      Array.isArray(itemIds) && itemIds.length > 0
        ? itemIds
        : itemId
        ? [itemId]
        : [];

    if (targetIds.length === 0) {
      return NextResponse.json(
        { error: "At least one reconciliation item must be selected" },
        { status: 400 }
      );
    }

    const cleanEmail = (vendorEmail || "").trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return NextResponse.json(
        { error: "Please enter a valid vendor email address" },
        { status: 400 }
      );
    }

    const cleanSubject = (subject || "").trim();
    const cleanBody = (body || "").trim();
    if (!cleanSubject || !cleanBody) {
      return NextResponse.json(
        { error: "Email subject and message body cannot be empty" },
        { status: 400 }
      );
    }

    const items = await prisma.reconciliationItem.findMany({
      where: {
        id: { in: targetIds },
        run: { userId: user.id },
      },
      select: { id: true, gstin: true },
    });

    if (items.length !== targetIds.length) {
      return NextResponse.json(
        { error: "One or more reconciliation items were not found" },
        { status: 404 }
      );
    }

    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: smtpEmail,
        pass: smtpAppPassword,
      },
    });

    const htmlBody = `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 14px; line-height: 1.65; color: #0f172a; white-space: pre-wrap;">${escapeHtml(
      cleanBody
    )}</div>`;

    const info = await transporter.sendMail({
      from: `LedgerLens Notices <${smtpEmail}>`,
      replyTo: session.user.email,
      to: cleanEmail,
      subject: cleanSubject,
      text: cleanBody,
      html: htmlBody,
    });

    const normalizedGstin = (gstin || items[0].gstin).trim().toUpperCase();

    await prisma.$transaction([
      prisma.vendorContact.upsert({
        where: {
          userId_gstin: {
            userId: user.id,
            gstin: normalizedGstin,
          },
        },
        update: {
          email: cleanEmail,
        },
        create: {
          userId: user.id,
          gstin: normalizedGstin,
          email: cleanEmail,
        },
      }),
      prisma.reconciliationItem.updateMany({
        where: {
          id: { in: items.map((i) => i.id) },
        },
        data: {
          followUpStatus: "NOTICE_SENT",
          lastContactedAt: new Date(),
        },
      }),
    ]);

    const unresolvedCount = await prisma.reconciliationItem.count({
      where: {
        flaggedForFollowUp: true,
        followUpStatus: { not: "RESOLVED" },
        run: { userId: user.id },
      },
    });

    return NextResponse.json({
      success: true,
      messageId: info.messageId,
      vendorEmail: cleanEmail,
      updatedCount: items.length,
      unresolvedCount,
    });
  } catch (error: any) {
    console.error("POST /api/follow-ups/send error:", error);

    const msg = error?.message || "Failed to send notice email";
    const isAuthError =
      error?.code === "EAUTH" ||
      msg.toLowerCase().includes("invalid login") ||
      msg.toLowerCase().includes("username and password not accepted");

    return NextResponse.json(
      {
        error: isAuthError
          ? "Gmail SMTP authentication failed. Verify SMTP_EMAIL and your 16-character Gmail App Password in .env.local."
          : msg,
      },
      { status: isAuthError ? 400 : 500 }
    );
  }
}
