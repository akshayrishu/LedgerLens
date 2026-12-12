"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [bentoVisible, setBentoVisible] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    try {
      const res = await signIn("credentials", {
        email,
        password,
        redirect: false,
        callbackUrl: "/dashboard",
      });

      if (res?.error) {
        setError(res.error || "Invalid credentials. Please check your email and password.");
        setIsLoading(false);
      } else {
        router.push("/dashboard");
        router.refresh();
      }
    } catch (err) {
      console.error(err);
      setError("An unexpected error occurred. Please try again.");
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex bg-white font-sans antialiased text-slate-900 selection:bg-indigo-100 selection:text-indigo-900">
      {/* ========================================================================= */}
      {/* LEFT PANE: Visuals & Micro-UI (Desktop Only)                              */}
      {/* ========================================================================= */}
      <div className="hidden lg:flex lg:w-[55%] xl:w-[54%] flex-col justify-center items-center bg-slate-50 relative overflow-hidden select-none border-r border-slate-200/60 p-8 min-h-screen">
        {/* Subtle Clean Engineering Grid Background (Zero Green/Teal Tint) */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: `
              linear-gradient(to right, #e2e8f0 1px, transparent 1px),
              linear-gradient(to bottom, #e2e8f0 1px, transparent 1px)
            `,
            backgroundSize: "40px 40px",
            opacity: 0.45,
          }}
        />

        {/* 1. Faint Structural Watermark (Covers full pane, faint & non-distracting) */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none overflow-hidden z-0">
          <svg
            width="600"
            height="380"
            viewBox="0 0 320 190"
            fill="none"
            className="w-[640px] h-auto opacity-[0.03] grayscale scale-150 select-none text-slate-900"
          >
            <circle cx="105" cy="95" r="68" stroke="currentColor" strokeWidth="18" fill="none" />
            <path d="M 180 27 A 68 68 0 1 1 140 155 L 270 155" stroke="currentColor" strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </svg>
        </div>

        {/* Center Content Stack */}
        <div className="relative z-10 flex flex-col items-center justify-center my-auto">
          {/* 2 & 3. Main Card Wrapper (Perfect Vertical Alignment with items-center) */}
          <div className="relative flex flex-row items-center justify-center gap-0 z-10">
            {/* Left Card: UPLOADED INVOICE */}
            <div className="w-[260px] xl:w-[275px] bg-white rounded-xl border border-slate-200/90 shadow-lg p-3 text-[10px] text-slate-600 shrink-0">
              <div className="flex items-center justify-between pb-1.5 border-b border-slate-100 mb-2">
                <span className="font-bold tracking-wider text-slate-800 text-[10.5px] uppercase">
                  UPLOADED INVOICE
                </span>
                <span className="text-[9px] font-semibold tracking-wider text-slate-400 uppercase">
                  INVOICES
                </span>
              </div>

              {/* Invoice Micro Header */}
              <div className="bg-slate-50/70 rounded p-2 border border-slate-100 mb-2">
                <div className="flex justify-between items-start">
                  <div>
                    <div className="h-2 w-16 bg-slate-300 rounded mb-1" />
                    <p className="text-[9px] text-slate-500 font-mono">GSTIN: 27AABCS1234F1Z5</p>
                    <p className="text-[9px] text-slate-400">Date: 15-03-2024</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[9px] text-slate-400">Supplier:</p>
                    <p className="text-[9px] font-semibold text-slate-700">Apex Traders</p>
                  </div>
                </div>
                <div className="mt-1.5 flex items-center gap-1.5">
                  <span className="text-[9px] text-slate-500">Invoice: SE-015-2024</span>
                  <span className="bg-emerald-50 text-emerald-700 font-semibold px-1.5 py-0.2 rounded text-[8px] border border-emerald-200">
                    98% Match
                  </span>
                </div>
              </div>

              {/* Micro Table */}
              <div className="border border-slate-100 rounded overflow-hidden mb-2">
                <div className="grid grid-cols-5 bg-slate-50 px-1.5 py-1 text-[8px] font-semibold text-slate-500 border-b border-slate-100">
                  <span>No</span>
                  <span className="col-span-2">Description</span>
                  <span className="text-right">Qty</span>
                  <span className="text-right">Amount</span>
                </div>
                <div className="grid grid-cols-5 px-1.5 py-1 text-[8px] text-slate-600 border-b border-slate-50">
                  <span>1</span>
                  <span className="col-span-2 truncate">Prestige Components</span>
                  <span className="text-right font-mono">1</span>
                  <span className="text-right font-mono font-medium">₹185.00</span>
                </div>
                <div className="grid grid-cols-5 px-1.5 py-1 text-[8px] text-slate-400">
                  <span>2</span>
                  <span className="col-span-2 truncate">Fabrite 200VD Automotive</span>
                  <span className="text-right font-mono">2</span>
                  <span className="text-right font-mono">₹565.00</span>
                </div>
              </div>

              {/* Subtotal & Total */}
              <div className="space-y-0.5 text-right font-mono text-[9px] pr-1">
                <p className="text-slate-500">Subtotal: ₹720.00</p>
                <p className="text-slate-400 text-[8px]">Shipping: ₹30.00</p>
                <p className="font-bold text-slate-900 text-[10px] pt-1 border-t border-slate-100">
                  Total: ₹750.00
                </p>
              </div>

              {/* Footer fine print */}
              <div className="mt-2 pt-1 border-t border-dashed border-slate-100 text-[7px] text-slate-400 truncate">
                Validation Hash: 8f4e22c9a0... · Verified GSTR-1
              </div>
            </div>

            {/* Middle Connector Container with Visible Green Line */}
            <div className="isolate relative w-32 flex flex-col items-center justify-center shrink-0">
              <div className="absolute top-1/2 left-0 w-full h-[2px] bg-emerald-400 -translate-y-1/2 -z-10"></div>
              <div className="flex flex-col items-center gap-2.5 py-1">
                <span className="bg-white text-emerald-700 text-[9.5px] font-semibold px-2.5 py-0.5 rounded-full border border-emerald-300 shadow-xs whitespace-nowrap">
                  98% Match
                </span>
                <span className="bg-white text-teal-700 text-[8.5px] font-medium px-2.5 py-0.5 rounded-full border border-teal-300 shadow-xs whitespace-nowrap text-center leading-tight">
                  Active Validation Test
                </span>
              </div>
            </div>

            {/* Right Card: GSTR-2B TAX RECORD Container */}
            <div className="relative w-[275px] xl:w-[290px] shrink-0 bg-white rounded-xl border border-slate-200/90 shadow-lg p-3 text-[10px] text-slate-600">
              <div className="flex items-center justify-between pb-1.5 border-b border-slate-100 mb-2">
                <span className="font-bold tracking-wider text-slate-800 text-[10.5px] uppercase">
                  GSTR-2B TAX RECORD
                </span>
              </div>

              {/* Table */}
              <div className="w-full text-[8.5px]">
                <div className="grid grid-cols-12 font-semibold text-slate-400 pb-1 border-b border-slate-100 px-1">
                  <span className="col-span-1"></span>
                  <span className="col-span-5">Supplier</span>
                  <span className="col-span-3 text-right">Tax</span>
                  <span className="col-span-3 text-right">Amount</span>
                </div>

                {/* Rows */}
                <div className="divide-y divide-slate-50 font-mono">
                  <div className="grid grid-cols-12 items-center py-1 px-1 bg-white">
                    <span className="col-span-1 text-emerald-600 font-bold">✓</span>
                    <span className="col-span-5 font-sans truncate text-slate-700">GSTR-2B</span>
                    <span className="col-span-3 text-right text-slate-500">₹180,000</span>
                    <span className="col-span-3 text-right font-medium text-slate-800">₹31,280</span>
                  </div>

                  <div className="grid grid-cols-12 items-center py-1 px-1 bg-white">
                    <span className="col-span-1 text-emerald-600 font-bold">✓</span>
                    <span className="col-span-5 font-sans truncate text-slate-700">GSTR-2B</span>
                    <span className="col-span-3 text-right text-slate-500">₹180,000</span>
                    <span className="col-span-3 text-right font-medium text-slate-800">₹31,280</span>
                  </div>

                  {/* Mismatch Alert Row */}
                  <div className="grid grid-cols-12 items-center py-1 px-1 bg-amber-50/90 -mx-1 px-2 rounded font-medium border border-amber-200/70">
                    <span className="col-span-1 text-amber-600 font-bold">✓</span>
                    <span className="col-span-5 font-sans truncate text-amber-900 font-semibold">GSTR-2B</span>
                    <span className="col-span-3 text-right text-amber-800">₹180,000</span>
                    <span className="col-span-3 text-right font-bold text-amber-900 flex items-center justify-end gap-1">
                      ₹21,450
                      <span className="text-[9px]">⚠️</span>
                    </span>
                  </div>

                  <div className="grid grid-cols-12 items-center py-1 px-1 text-slate-400">
                    <span className="col-span-1 text-slate-300">○</span>
                    <span className="col-span-5 font-sans truncate">GSTR-2B tax records</span>
                    <span className="col-span-3 text-right">₹1,200</span>
                    <span className="col-span-3 text-right">₹500</span>
                  </div>

                  <div className="grid grid-cols-12 items-center py-1 px-1 text-slate-400">
                    <span className="col-span-1 text-slate-300">○</span>
                    <span className="col-span-5 font-sans truncate">GSTR-2B tax records</span>
                    <span className="col-span-3 text-right">₹1,000</span>
                    <span className="col-span-3 text-right">₹2,600</span>
                  </div>

                  <div className="grid grid-cols-12 items-center py-1 px-1 text-slate-400">
                    <span className="col-span-1 text-slate-300">○</span>
                    <span className="col-span-5 font-sans truncate">GSTR-2B tax records</span>
                    <span className="col-span-3 text-right">₹1,200</span>
                    <span className="col-span-3 text-right">₹300</span>
                  </div>

                  <div className="grid grid-cols-12 items-center py-1 px-1 text-slate-500">
                    <span className="col-span-1 text-emerald-600 font-bold">✓</span>
                    <span className="col-span-5 font-sans truncate">GSTR-2B</span>
                    <span className="col-span-3 text-right">₹15,400</span>
                    <span className="col-span-3 text-right">₹2,772</span>
                  </div>
                </div>
              </div>

              {/* Bento Box: Attached to bottom-left corner with absolute -bottom-10 -left-12 z-20 shadow-2xl */}
              {bentoVisible && (
                <div className="absolute -bottom-10 -left-12 z-20 shadow-2xl w-56 bg-white rounded-xl border border-slate-200 p-3 transition-all duration-200 animate-in fade-in slide-in-from-bottom-2">
                  <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
                    <span className="text-[10px] font-bold text-slate-800 uppercase tracking-wider">
                      Bento Box
                    </span>
                    <button
                      type="button"
                      onClick={() => setBentoVisible(false)}
                      className="text-slate-400 hover:text-slate-600 text-xs leading-none p-0.5 rounded cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                  <div className="py-2">
                    <p className="text-[11px] font-semibold text-slate-800">
                      Credit at Risk:{" "}
                      <span className="text-red-600 font-mono font-bold text-[12px]">
                        ₹1,450
                      </span>
                    </p>
                    <p className="text-[9px] text-slate-500 mt-0.5">
                      Supplier: <span className="font-medium text-slate-700">Apex Traders</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 pt-1">
                    <button
                      type="button"
                      className="flex-1 text-[9px] py-1 px-2 rounded-md border border-slate-200 text-slate-600 font-medium hover:bg-slate-50 transition cursor-pointer"
                    >
                      Ignore
                    </button>
                    <button
                      type="button"
                      className="flex-1 text-[9px] py-1 px-2 rounded-md bg-slate-900 text-white font-medium hover:bg-slate-800 transition cursor-pointer"
                    >
                      Remind Supplier
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer Text Anchored at Absolute Bottom */}
        <div className="absolute bottom-10 w-full px-12 xl:px-16 flex justify-between text-sm text-slate-500 font-medium z-10">
          <span>Automate Reconciliation.</span>
          <span>Detect mismatch errors &amp; credit risk in bulk.</span>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* RIGHT PANE: Auth Form                                                     */}
      {/* ========================================================================= */}
      <div className="flex-1 flex flex-col justify-between p-6 sm:p-10 lg:p-14 xl:p-16 bg-white min-h-screen overflow-y-auto">
        {/* Top spacer / Mobile header */}
        <div className="flex items-center justify-end lg:hidden mb-6">
          <Link
            href="/"
            className="text-xs font-medium text-slate-500 hover:text-slate-900"
          >
            ← Back to Home
          </Link>
        </div>
        <div className="hidden lg:block" />

        {/* Form Container */}
        <div className="w-full max-w-[420px] mx-auto my-auto">
          {/* Brand Logo in Right Pane Header */}
          <div className="mb-8 flex flex-col items-start">
            <Link href="/" className="inline-block transition opacity-95 hover:opacity-100">
              <Image
                src="/logo.png"
                alt="LedgerLens"
                width={170}
                height={44}
                priority
                className="h-9 md:h-10 w-auto object-contain"
              />
            </Link>

            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight mt-6">
              Sign in to LedgerLens
            </h1>
            <p className="text-sm text-slate-500 mt-2 leading-relaxed">
              Enterprise-grade invoice reconciliation &amp; credit-risk intelligence.
            </p>
          </div>

          {/* Error Banner */}
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-xs font-medium text-red-700 flex items-center gap-2">
              <svg className="w-4 h-4 shrink-0 text-red-500" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
              <span>{error}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Email Field */}
            <div>
              <label
                htmlFor="email"
                className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5"
              >
                Business Email
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600 transition shadow-xs"
              />
            </div>

            {/* Password Field */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="password"
                  className="block text-xs font-semibold text-slate-700 uppercase tracking-wider"
                >
                  Password
                </label>
                <a
                  href="#forgot"
                  onClick={(e) => {
                    e.preventDefault();
                    alert("Password reset instructions sent to your business email.");
                  }}
                  className="text-xs font-medium text-slate-500 hover:text-indigo-600 transition"
                >
                  Forgot?
                </a>
              </div>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600 transition shadow-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label="Toggle password visibility"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer p-1"
                >
                  {showPassword ? (
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.8}
                        d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18"
                      />
                    </svg>
                  ) : (
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.8}
                        d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                      />
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.8}
                        d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                      />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {/* Primary Dark Slate Sign In Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full mt-2 bg-[#27384E] hover:bg-[#1E2D40] text-white font-medium py-3 px-4 rounded-lg shadow-sm transition duration-150 ease-in-out cursor-pointer flex items-center justify-center gap-2 text-sm tracking-wide disabled:opacity-70 disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <>
                  <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  Signing In...
                </>
              ) : (
                "Sign In"
              )}
            </button>
          </form>

          {/* Sign Up Link */}
          <div className="mt-4 text-center">
            <p className="text-xs text-slate-500">
              Don&apos;t have an account?{" "}
              <Link
                href="/signup"
                className="font-semibold text-slate-900 hover:text-indigo-600 transition"
              >
                Sign up
              </Link>
            </p>
          </div>

          {/* SSO Divider */}
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-white px-3 text-slate-400">
                Or continue with
              </span>
            </div>
          </div>

          {/* SSO Inline Flex Row (Google, Microsoft, LinkedIn) */}
          <div className="grid grid-cols-3 gap-3">
            {/* Google */}
            <button
              type="button"
              aria-label="Sign in with Google"
              onClick={() => signIn("google", { callbackUrl: "/dashboard" })}
              className="flex items-center justify-center py-2.5 px-4 border border-slate-200 rounded-lg hover:bg-slate-50 transition cursor-pointer shadow-2xs"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
            </button>

            {/* Microsoft */}
            <button
              type="button"
              aria-label="Sign in with Microsoft"
              onClick={() => alert("Microsoft Entra ID SSO connection initialized.")}
              className="flex items-center justify-center py-2.5 px-4 border border-slate-200 rounded-lg hover:bg-slate-50 transition cursor-pointer shadow-2xs"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <rect x="1" y="1" width="10" height="10" fill="#F25022" />
                <rect x="13" y="1" width="10" height="10" fill="#7FBA00" />
                <rect x="1" y="13" width="10" height="10" fill="#00A4EF" />
                <rect x="13" y="13" width="10" height="10" fill="#FFB900" />
              </svg>
            </button>

            {/* LinkedIn */}
            <button
              type="button"
              aria-label="Sign in with LinkedIn"
              onClick={() => alert("LinkedIn SSO connection initialized.")}
              className="flex items-center justify-center py-2.5 px-4 border border-slate-200 rounded-lg hover:bg-slate-50 transition cursor-pointer shadow-2xs"
            >
              <svg className="w-4 h-4" fill="#0A66C2" viewBox="0 0 24 24">
                <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.46 8.76a1.53 1.53 0 0 0 0-3.06 1.53 1.53 0 0 0 0 3.06m1.39 9.74v-8.37H5.07v8.37h2.78z" />
              </svg>
            </button>
          </div>
        </div>

        {/* Legal & Admin Footer */}
        <div className="w-full max-w-[420px] mx-auto pt-6 text-center text-[11px] text-slate-400 leading-relaxed border-t border-slate-100">
          <p>
            By signing in, you agree to our{" "}
            <a href="#terms" className="underline hover:text-slate-600 transition">
              Terms of Service
            </a>{" "}
            and{" "}
            <a href="#privacy" className="underline hover:text-slate-600 transition">
              Privacy Policy
            </a>
            .
          </p>
          <p className="mt-1">
            Need help?{" "}
            <a href="#support" className="font-medium text-slate-600 hover:text-slate-900 transition">
              Contact your Administrator
            </a>
            .
          </p>
        </div>
      </div>
    </div>
  );
}
