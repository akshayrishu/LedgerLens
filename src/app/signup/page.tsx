"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";

export default function SignUpPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [workEmail, setWorkEmail] = useState("");
  const [firmName, setFirmName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    try {
      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: fullName,
          email: workEmail,
          firmName,
          password,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Failed to create account. Please try again.");
        setIsLoading(false);
        return;
      }

      // Automatically sign in the user upon successful registration
      const signInRes = await signIn("credentials", {
        email: workEmail,
        password,
        redirect: false,
        callbackUrl: "/dashboard",
      });

      if (signInRes?.error) {
        router.push("/login");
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
      {/* LEFT PANE: Auth Form (Full width on mobile, 50% on desktop)                */}
      {/* ========================================================================= */}
      <div className="w-full lg:w-1/2 bg-white flex flex-col justify-between px-8 sm:px-14 lg:px-20 xl:px-24 py-8 min-h-screen overflow-y-auto">
        {/* Mobile Header */}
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
          {/* Brand Header */}
          <div className="mb-7 flex flex-col items-start">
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
              Create an Account
            </h1>
            <p className="text-sm text-slate-500 mt-2 leading-relaxed">
              Start automating invoice-to-GSTR-2B reconciliation &amp; credit-risk intelligence.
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
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {/* Full Name */}
            <div>
              <label htmlFor="fullName" className="sr-only">
                Full Name
              </label>
              <input
                id="fullName"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Full Name"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600 transition shadow-xs"
              />
            </div>

            {/* Work Email */}
            <div>
              <label htmlFor="workEmail" className="sr-only">
                Work Email
              </label>
              <input
                id="workEmail"
                type="email"
                required
                value={workEmail}
                onChange={(e) => setWorkEmail(e.target.value)}
                placeholder="Work Email"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600 transition shadow-xs"
              />
            </div>

            {/* Firm Name */}
            <div>
              <label htmlFor="firmName" className="sr-only">
                Firm Name
              </label>
              <input
                id="firmName"
                type="text"
                required
                value={firmName}
                onChange={(e) => setFirmName(e.target.value)}
                placeholder="Firm Name"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600 transition shadow-xs"
              />
            </div>

            {/* Password Field */}
            <div className="relative">
              <label htmlFor="password" className="sr-only">
                Password
              </label>
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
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

            {/* Primary Dark Slate Create Account Button */}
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
                  Creating Account...
                </>
              ) : (
                "Create Account"
              )}
            </button>
          </form>

          {/* SSO Divider */}
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-white px-3 text-slate-400">
                Or sign up with
              </span>
            </div>
          </div>

          {/* SSO Inline Flex Row (Google, Microsoft, LinkedIn) */}
          <div className="grid grid-cols-3 gap-3">
            {/* Google */}
            <button
              type="button"
              aria-label="Sign up with Google"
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
              aria-label="Sign up with Microsoft"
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
              aria-label="Sign up with LinkedIn"
              onClick={() => alert("LinkedIn SSO connection initialized.")}
              className="flex items-center justify-center py-2.5 px-4 border border-slate-200 rounded-lg hover:bg-slate-50 transition cursor-pointer shadow-2xs"
            >
              <svg className="w-4 h-4" fill="#0A66C2" viewBox="0 0 24 24">
                <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.46 8.76a1.53 1.53 0 0 0 0-3.06 1.53 1.53 0 0 0 0 3.06m1.39 9.74v-8.37H5.07v8.37h2.78z" />
              </svg>
            </button>
          </div>

          {/* Already have an account? Sign in */}
          <div className="mt-5 text-center">
            <p className="text-xs text-slate-500">
              Already have an account?{" "}
              <Link
                href="/login"
                className="font-semibold text-slate-900 hover:text-indigo-600 transition"
              >
                Sign in
              </Link>
            </p>
          </div>
        </div>

        {/* Legal Text */}
        <div className="w-full max-w-[420px] mx-auto pt-6 text-center text-[11px] text-slate-400 leading-relaxed border-t border-slate-100">
          <p>
            By signing up, you agree to our{" "}
            <a href="#terms" className="underline hover:text-slate-600 transition">
              Terms of Service
            </a>{" "}
            and{" "}
            <a href="#privacy" className="underline hover:text-slate-600 transition">
              Privacy Policy
            </a>
            .
          </p>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* RIGHT PANE: Visuals & Micro-UI (Desktop Only)                             */}
      {/* ========================================================================= */}
      <div className="hidden lg:flex w-1/2 bg-slate-50 relative items-center justify-center min-h-screen overflow-hidden select-none border-l border-slate-200/60 p-8 xl:p-12">
        {/* Subtle Clean Engineering Grid Background */}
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

        {/* Subtle Corner Glint/Sparkle */}
        <div className="absolute bottom-8 right-8 pointer-events-none opacity-30">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" className="text-slate-400">
            <path d="M12 0L14.2 9.8L24 12L14.2 14.2L12 24L9.8 14.2L0 12L9.8 9.8L12 0Z" fill="currentColor" />
          </svg>
        </div>

        {/* Centered Relative Component Container */}
        <div className="relative w-full max-w-[530px] xl:max-w-[560px]">
          {/* 1. Background Mock Dashboard Window */}
          <div className="w-full bg-white rounded-xl border border-slate-200/90 shadow-lg overflow-hidden pb-8">
            {/* Window Titlebar */}
            <div className="bg-[#27384E] text-white px-3.5 py-2 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 bg-slate-400/50 rounded-xs" />
                <div className="h-1.5 w-12 bg-slate-400/30 rounded" />
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3.5 h-3.5 rounded-full bg-slate-400/40" />
              </div>
            </div>

            {/* Dashboard Workspace */}
            <div className="flex p-4 text-[9px] text-slate-600 bg-white min-h-[310px]">
              {/* Mini Left Sidebar */}
              <div className="w-16 border-r border-slate-100 pr-3 space-y-2.5 shrink-0">
                <div className="h-2 w-10 bg-slate-200 rounded" />
                <div className="h-1.5 w-12 bg-slate-100 rounded" />
                <div className="h-1.5 w-8 bg-slate-100 rounded" />
                <div className="h-1.5 w-10 bg-slate-100 rounded" />
                <div className="h-1.5 w-7 bg-slate-100 rounded" />
              </div>

              {/* Main Content Area */}
              <div className="flex-1 pl-4 space-y-3">
                {/* Header info */}
                <div>
                  <p className="text-[7.5px] font-bold uppercase tracking-wider text-slate-400">
                    RECONCILE WORKFORCE
                  </p>
                  <h2 className="text-xs font-bold text-slate-800 mt-0.5">
                    Batch #104 - Oct 2026
                  </h2>
                  <div className="flex items-center gap-3 mt-1.5 text-[7.5px] text-slate-400">
                    <span className="flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                      Credit at Risk
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-300" />
                      Credit Risk
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                      Credit at Risk
                    </span>
                  </div>
                </div>

                {/* Section title */}
                <div className="pt-1">
                  <p className="text-[8px] font-semibold text-slate-700">
                    Uploaded Invoice (PDF)
                  </p>
                </div>

                {/* Skeleton Table */}
                <div className="w-full text-[7.5px] border-t border-slate-100 pt-2">
                  {/* Table Head */}
                  <div className="grid grid-cols-12 text-slate-400 font-medium pb-1">
                    <span className="col-span-1"></span>
                    <span className="col-span-4">Supplier</span>
                    <span className="col-span-3">Credit status</span>
                    <span className="col-span-1 text-right">12</span>
                    <span className="col-span-1 text-right">100</span>
                    <span className="col-span-1 text-right">40</span>
                    <span className="col-span-1 text-right">23</span>
                  </div>

                  {/* Table Rows */}
                  <div className="space-y-1.5 pt-1 text-slate-500 font-mono">
                    <div className="grid grid-cols-12 items-center">
                      <span className="col-span-1 text-emerald-600 font-bold">✓</span>
                      <span className="col-span-4 font-sans text-slate-700">Oct 2026-08</span>
                      <span className="col-span-3"><div className="h-1.5 w-14 bg-slate-100 rounded" /></span>
                      <span className="col-span-1 text-right">12</span>
                      <span className="col-span-1 text-right">100</span>
                      <span className="col-span-1 text-right">40</span>
                      <span className="col-span-1 text-right">23</span>
                    </div>

                    <div className="grid grid-cols-12 items-center">
                      <span className="col-span-1 text-emerald-600 font-bold">✓</span>
                      <span className="col-span-4 font-sans text-slate-700">Oct 2026-08</span>
                      <span className="col-span-3"><div className="h-1.5 w-16 bg-slate-100 rounded" /></span>
                      <span className="col-span-1 text-right">10</span>
                      <span className="col-span-1 text-right">54</span>
                      <span className="col-span-1 text-right">38</span>
                      <span className="col-span-1 text-right">20</span>
                    </div>

                    <div className="grid grid-cols-12 items-center">
                      <span className="col-span-1 text-emerald-600 font-bold">✓</span>
                      <span className="col-span-4 font-sans text-slate-700">Oct 2026-08</span>
                      <span className="col-span-3"><div className="h-1.5 w-12 bg-slate-100 rounded" /></span>
                      <span className="col-span-1 text-right">18</span>
                      <span className="col-span-1 text-right">36</span>
                      <span className="col-span-1 text-right">24</span>
                      <span className="col-span-1 text-right">29</span>
                    </div>

                    <div className="grid grid-cols-12 items-center">
                      <span className="col-span-1 text-slate-300">○</span>
                      <span className="col-span-4 font-sans text-slate-400">Oct 2026-08</span>
                      <span className="col-span-3"><div className="h-1.5 w-14 bg-slate-100 rounded" /></span>
                      <span className="col-span-1 text-right text-slate-300">11</span>
                      <span className="col-span-1 text-right text-slate-300">18</span>
                      <span className="col-span-1 text-right text-slate-300">28</span>
                      <span className="col-span-1 text-right text-slate-300">23</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 2. Foreground Element: Bento Box Card (Reconciliation Complete + Credit Saved) */}
          <div className="absolute top-12 -right-4 xl:-right-6 w-[340px] xl:w-[370px] bg-white rounded-2xl border border-slate-200/90 shadow-2xl p-5 z-20 transition-transform duration-200 hover:scale-[1.01]">
            {/* Top row: Green circle checkmark + Heading */}
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-emerald-600 flex items-center justify-center text-white shrink-0 shadow-sm">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h3 className="text-xl font-bold text-slate-900 tracking-tight">
                Reconciliation Complete
              </h3>
            </div>

            {/* Light Green UI Chip: Credit Saved: ₹45,000 */}
            <div className="bg-[#EAF8F1] border border-emerald-300/80 rounded-xl px-4 py-3 flex items-center justify-between mt-4">
              <div className="flex items-center gap-2.5">
                {/* Shield Check Icon */}
                <div className="w-5 h-5 rounded-full bg-emerald-600 flex items-center justify-center text-white shrink-0">
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <p className="text-emerald-900 text-sm font-semibold">
                  Credit Saved:{" "}
                  <span className="font-mono font-bold text-emerald-800 text-base">
                    ₹45,000
                  </span>
                </p>
              </div>

              {/* Mini Matrix Grid Graphic */}
              <div className="flex items-center gap-1.5 opacity-80">
                <div className="grid grid-cols-2 gap-0.5">
                  <div className="w-2 h-2 rounded-xs border border-emerald-500 bg-emerald-200/70" />
                  <div className="w-2 h-2 rounded-xs border border-emerald-500 bg-emerald-200/70" />
                  <div className="w-2 h-2 rounded-xs border border-emerald-500 bg-emerald-200/70" />
                  <div className="w-2 h-2 rounded-xs border border-emerald-500 bg-emerald-200/70" />
                </div>
                <div className="flex flex-col gap-0.5">
                  <div className="w-2.5 h-0.5 bg-emerald-500 rounded" />
                  <div className="w-3.5 h-0.5 bg-emerald-400 rounded" />
                  <div className="w-2 h-0.5 bg-emerald-400 rounded" />
                </div>
              </div>
            </div>
          </div>

          {/* 3. Floating Bottom-Left Elements */}
          <div className="absolute -bottom-6 -left-3 z-30 flex flex-col gap-2">
            {/* Matched Pill Badges */}
            <div className="flex items-center gap-2 pl-2">
              <span className="bg-emerald-50 text-emerald-700 border border-emerald-200/90 px-3 py-1 rounded-full text-[11px] font-semibold shadow-xs">
                Matched
              </span>
              <span className="bg-amber-50 text-amber-800 border border-amber-200/90 px-3 py-1 rounded-full text-[11px] font-semibold shadow-xs flex items-center gap-1">
                Matched
                <span className="text-[10px]">⚠️</span>
              </span>
            </div>

            {/* Mini Bar Chart Skeleton Card */}
            <div className="bg-white rounded-xl border border-slate-200/80 shadow-2xl p-3 w-48">
              <div className="space-y-1 mb-2.5">
                <div className="h-1.5 w-10 bg-slate-300 rounded" />
                <div className="h-1 w-14 bg-slate-100 rounded" />
              </div>

              {/* Bar Chart Bars */}
              <div className="flex items-end justify-between gap-1.5 h-12 pt-1 border-b border-slate-100 pb-1 px-1">
                <div className="flex flex-col items-center gap-1 flex-1">
                  <div className="w-full bg-slate-300 rounded-t-xs h-4" />
                </div>
                <div className="flex flex-col items-center gap-1 flex-1">
                  <div className="w-full bg-slate-400 rounded-t-xs h-7" />
                </div>
                <div className="flex flex-col items-center gap-1 flex-1">
                  <div className="w-full bg-slate-300 rounded-t-xs h-3" />
                </div>
                <div className="flex flex-col items-center gap-1 flex-1">
                  <div className="w-full bg-[#27384E] rounded-t-xs h-10 shadow-xs" />
                </div>
                <div className="flex flex-col items-center gap-1 flex-1">
                  <div className="w-full bg-slate-400 rounded-t-xs h-6" />
                </div>
              </div>

              {/* Month Labels */}
              <div className="flex justify-between text-[7.5px] text-slate-400 pt-1 px-0.5 font-medium">
                <span>Jan</span>
                <span>Feb</span>
                <span>Mar</span>
                <span>May</span>
                <span>Nov</span>
              </div>
            </div>
          </div>

          {/* 4. Floating Bottom-Right Element: Transaction Records Card */}
          <div className="absolute -bottom-8 right-2 xl:right-4 z-20 bg-white rounded-xl border border-slate-200/80 shadow-2xl p-3 w-44 xl:w-48 text-[9px] text-slate-600 font-mono">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1 font-sans text-slate-700 font-medium">
                  <span className="text-emerald-600 font-bold">✓</span> Matched
                </span>
                <span className="text-slate-800 font-bold">₹1,000</span>
              </div>

              <div className="flex items-center justify-between text-slate-500">
                <span className="flex items-center gap-1 font-sans truncate">
                  <span className="text-emerald-600 font-bold">✓</span> Transaction records
                </span>
                <span>₹1,000</span>
              </div>

              <div className="flex items-center justify-between text-slate-400">
                <span className="flex items-center gap-1 font-sans truncate">
                  <span className="text-slate-300">○</span> Transaction records
                </span>
                <span className="text-amber-700">-1,500</span>
              </div>

              <div className="pt-1.5 border-t border-slate-100 flex items-center justify-end">
                <span className="text-xs font-bold text-slate-900">₹15,000</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
