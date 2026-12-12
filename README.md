LedgerLens

Invoice Reconciliation & GST Credit Intelligence

Automate Input Tax Credit (ITC) reconciliation for CA firms and finance teams. LedgerLens extracts GST fields from purchase invoices, matches them against GSTR-2B portal data, surfaces credit at risk with an explainable discrepancy engine, and streamlines vendor follow-ups

Key Features
1. Dashboard & Financial Intelligence
KPI Overview & Analytics (/dashboard): Summarizes claimable ITC, credit at risk, and reconciliation outcomes across client accounts and return periods (Oct 2026, etc.).
Interactive Charts & Drill-Downs: Includes reconciliation donut charts, multi-period reconciliation trends, discrepancy category breakdowns, supplier performance metrics, and export utilities.
2. Invoice Intake & PDF Extraction
Purchase Register Ingestion (/dashboard/intake): Upload purchase invoices and parse GST fields (GSTIN, supplier name, invoice number, taxable value, CGST/SGST/IGST, total value) using pdf-parse / unpdf.
Integrity & Status Tracking: Computes SHA-256 fileHash per upload and tracks parsing status (PARSED, LOW_CONFIDENCE, FAILED) grouped by clientName and returnPeriod.
Invoice Categorization: Supports client-specific custom categories (InvoiceCategory) and AI-assisted category suggestions (InvoiceClassification) with explicit human-in-the-loop approval and audit history.
3. GSTR-2B Portal Import
Portal Data Ingestion (/dashboard/gstr-2b): Upload and validate GSTR-2B files, automatically summarizing row counts and aggregate CGST, SGST, and IGST totals.
4. Reconciliation & Explainable Discrepancy Engine
Automated Matching (/dashboard/reconciliation): Runs batch reconciliations between selected purchase invoices and GSTR-2B imports, categorizing each line item into:
MATCHED
VALUE_MISMATCH
IN_BOOKS_ONLY
MISSING_IN_2B
Rule-Based Discrepancy Engine (src/lib/discrepancy-engine.ts): Pure TypeScript engine that classifies discrepancies into 14 granular categories (including TAXABLE_VALUE_MISMATCH, CGST_MISMATCH, SGST_MISMATCH, IGST_MISMATCH, INVOICE_DATE_MISMATCH, INVOICE_NUMBER_MISMATCH, GSTIN_MISMATCH, MISSING_IN_GSTR2B, MISSING_IN_PURCHASE_REGISTER, DUPLICATE_INVOICE, and MULTIPLE_FIELD_DISCREPANCY).
Item Drill-Down & Review (/dashboard/reconciliation/[itemId]): Inspect field-by-field comparisons, generate AI explanations, flag items for follow-up, and record reviewer notes.
5. Credit Risk Intelligence
Vendor Risk Profiling (/dashboard/credit-risk): Evaluates supplier-level ITC exposure, concentration risk, and risk tiers, with advisory generation and escalation support.
6. Supplier Follow-Ups & Notice Dispatch
Discrepancy Resolution Workflow (/dashboard/follow-ups): Track supplier follow-ups across statuses (PENDING, IN_PROGRESS, WAITING_FOR_SUPPLIER, RESOLVED) and priorities (LOW, MEDIUM, HIGH, CRITICAL).
AI Email Drafting & CA Approval: Drafts vendor discrepancy notices with an explicit approval lifecycle (DRAFT → APPROVED → SENT / FAILED) and dispatches emails directly via Gmail SMTP (nodemailer).
Vendor Directory: Persists supplier contact details (VendorContact) per GSTIN.
7. Context-Aware GST Assistant
AI Copilot (/dashboard/assistant): Powered by @google/genai, grounded in your latest reconciliation run, invoice uploads, and GSTR-2B imports to answer GST and ITC questions with live batch context.
8. Authentication & Route Protection
NextAuth.js (/login, /register, /signup, /auth): Supports both Email/Password credentials (bcryptjs) and Google OAuth, backed by Prisma Adapter and JWT sessions.
Protected Workspace: src/middleware.ts protects all /dashboard/:path* routes.
Tech Stack
Layer	Technology
Framework	Next.js 16.4.6 (App Router, Turbopack), React 19.3.1, TypeScript
Styling & UI	Tailwind CSS v4 (@tailwindcss/postcss), lucide-react, framer-motion
Database & ORM	PostgreSQL with Prisma 6.19.3
Authentication	NextAuth.js 4.24.15 (@next-auth/prisma-adapter, bcryptjs)
AI & PDF Processing	@google/genai (3.6.1), pdf-parse, unpdf
Email Delivery	nodemailer (Gmail SMTP)
Project Structure
text
├── prisma/
│   └── schema.prisma              # PostgreSQL schema (12 models)
├── public/                        # Static assets, logos, favicons
├── src/
│   ├── app/
│   │   ├── api/                   # REST API route handlers
│   │   │   ├── assistant/         # AI GST Assistant endpoint
│   │   │   ├── auth/              # NextAuth [...nextauth] handler
│   │   │   ├── categories/        # Custom invoice category CRUD
│   │   │   ├── classifications/   # AI suggestion & human approval
│   │   │   ├── credit-risk/       # Risk scoring, advisory & escalation
│   │   │   ├── dashboard/         # Overview & financial intelligence APIs
│   │   │   ├── follow-ups/        # Follow-up tracking, AI draft & SMTP send
│   │   │   ├── gstr2b/            # GSTR-2B import & management
│   │   │   ├── intake/            # Invoice upload & PDF parsing
│   │   │   ├── reconciliation/    # Batch run, flagging, review & explain
│   │   │   ├── register/          # User registration
│   │   │   └── return-periods/    # Available return periods
│   │   ├── dashboard/             # Protected CA workspace pages
│   │   ├── auth/, login/, register/, signup/
│   │   ├── layout.tsx
│   │   └── page.tsx               # Public landing page
│   ├── components/                # UI components, charts, modals, drawers
│   ├── lib/                       # Auth, Prisma client, PDF parser, discrepancy engine
│   ├── types/                     # Shared TypeScript interfaces
│   └── middleware.ts              # NextAuth route protection for /dashboard/*
├── next.config.mjs
├── package.json
└── tsconfig.json
Database Schema Overview

Defined in prisma/schema.prisma (PostgreSQL):

Auth & Users: User, Account, Session, VerificationToken
Ingestion: InvoiceUpload, Gstr2bImport
Reconciliation: ReconciliationRun, ReconciliationItem
Follow-Ups & Vendors: SupplierFollowUp, VendorContact
Categorization: InvoiceCategory, InvoiceClassification
Environment Variables

Create a .env or .env.local file in the project root with the following variables:

env
# PostgreSQL Connection
DATABASE_URL="postgresql://USER:PASSWORD@HOST:PORT/DATABASE?schema=public"
# NextAuth
NEXTAUTH_SECRET="your-nextauth-secret"
GOOGLE_CLIENT_ID="your-google-oauth-client-id"
GOOGLE_CLIENT_SECRET="your-google-oauth-client-secret"
# Google Gemini AI (GST Assistant, AI drafts & explanations)
GEMINI_API_KEY="your-gemini-api-key"
# Gmail SMTP (Supplier Follow-up Email Dispatch)
SMTP_EMAIL="your-gmail-address@gmail.com"
SMTP_APP_PASSWORD="your-gmail-app-password"
Getting Started (Local Development)

Clone the repository:

bash
git clone https://github.com/akshayrishu/LedgerLens.git
cd LedgerLens

Install dependencies:

bash
npm install

Configure environment variables: Add your .env / .env.local file using the template above.

Generate Prisma client & sync database:

bash
npx prisma generate
npx prisma db push

Run the development server:

bash
npm run dev

Open http://localhost:3000 in your browser.

Available Scripts
npm run dev — Start the Next.js development server (Turbopack)
npm run build — Run prisma generate && next build for production
npm run start — Start the production Next.js server
npm run lint — Run Next.js ESLint checks
