"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  LayoutDashboard,
  TrendingUp,
  FileText,
  CloudUpload,
  GitCompare,
  AlertCircle,
  MessageSquare,
  MessageSquareText,
  Settings,
  LogOut,
  User,
} from "lucide-react";

interface DashboardSidebarProps {
  userName?: string | null;
  userEmail?: string | null;
  userFirm?: string | null;
  initialFollowUpCount?: number;
}

export default function DashboardSidebar({
  userName,
  userEmail,
  initialFollowUpCount = 0,
}: DashboardSidebarProps) {
  const pathname = usePathname();
  const [followUpCount, setFollowUpCount] = React.useState<number>(initialFollowUpCount);

  React.useEffect(() => {
    setFollowUpCount(initialFollowUpCount);
  }, [initialFollowUpCount]);

  React.useEffect(() => {
    let active = true;

    async function refreshCount() {
      try {
        const res = await fetch("/api/follow-ups?countOnly=1", {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = await res.json();
        if (active && typeof data.unresolvedCount === "number") {
          setFollowUpCount(data.unresolvedCount);
        }
      } catch {
        // ignore transient network errors
      }
    }

    function handleUpdate(event: Event) {
      const custom = event as CustomEvent<{ count?: number }>;
      if (typeof custom.detail?.count === "number") {
        setFollowUpCount(custom.detail.count);
      } else {
        refreshCount();
      }
    }

    window.addEventListener("follow-ups-updated", handleUpdate);
    refreshCount();

    return () => {
      active = false;
      window.removeEventListener("follow-ups-updated", handleUpdate);
    };
  }, [pathname]);

  const displayName = userName || "Staff - CA Firm";
  const displayEmail = userEmail || "staff@cafirm.com";

  const navItems = [
    {
      label: "Dashboard",
      href: "/dashboard",
      icon: LayoutDashboard,
      active: pathname === "/dashboard",
    },
    {
      label: "Invoice Intake",
      href: "/dashboard/intake",
      icon: FileText,
      active: pathname === "/dashboard/intake",
    },
    {
      label: "GSTR-2B Upload",
      href: "/dashboard/gstr-2b",
      icon: CloudUpload,
      active: pathname === "/dashboard/gstr-2b",
    },
    {
      label: "Reconciliation",
      href: "/dashboard/reconciliation",
      icon: GitCompare,
      active: pathname === "/dashboard/reconciliation",
    },
    {
      label: "Credit Risk",
      href: "/dashboard/credit-risk",
      icon: AlertCircle,
      active: pathname === "/dashboard/credit-risk",
    },
    {
      label: "Follow-ups",
      href: "/dashboard/follow-ups",
      icon: MessageSquare,
      active: pathname === "/dashboard/follow-ups",
    },
    {
      label: "GST Assistant",
      href: "/dashboard/assistant",
      icon: MessageSquareText,
      active: pathname === "/dashboard/assistant",
    },
  ];

  return (
    <aside className="w-64 bg-slate-50 border-r border-slate-200/90 flex flex-col justify-between p-4 shrink-0 select-none">
      {/* Top: Logo & Nav items */}
      <div>
        <div className="px-2 pt-1 pb-6">
          <Link href="/dashboard" className="inline-block">
            <Image
              src="/logo.png"
              alt="LedgerLens"
              width={140}
              height={34}
              priority
              className="h-7 w-auto object-contain"
            />
          </Link>
        </div>

        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isFollowUps = item.href === "/dashboard/follow-ups";

            if (item.active) {
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="bg-slate-900 text-white rounded-lg px-3 py-2 flex items-center justify-between text-xs font-medium shadow-2xs transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 text-white" />
                    <span>{item.label}</span>
                  </div>
                  {isFollowUps && followUpCount > 0 ? (
                    <span className="px-1.5 py-0.5 rounded-full bg-slate-700 text-white text-[10px] font-semibold tabular-nums leading-none">
                      {followUpCount}
                    </span>
                  ) : (
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-400 stroke-[2.5]" />
                  )}
                </Link>
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                className="w-full text-slate-600 hover:text-slate-900 hover:bg-slate-100/70 rounded-lg px-3 py-2 flex items-center justify-between text-xs font-medium transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 text-slate-400" />
                  <span>{item.label}</span>
                </div>
                {isFollowUps && followUpCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-slate-200/90 text-slate-700 text-[10px] font-semibold tabular-nums leading-none">
                    {followUpCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Bottom Anchor: Settings + User Profile */}
      <div className="border-t border-slate-200/90 pt-3 space-y-3">
        <Link
          href="/dashboard/settings"
          className={`w-full rounded-lg px-3 py-2 flex items-center gap-2.5 text-xs font-medium transition-colors ${
            pathname === "/dashboard/settings"
              ? "bg-slate-900 text-white shadow-2xs"
              : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/70"
          }`}
        >
          <Settings className="w-4 h-4 text-slate-400" />
          <span>Settings</span>
        </Link>

        {/* User Profile row */}
        <div className="flex items-center justify-between p-2 rounded-lg bg-slate-100/50 border border-slate-200/60">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center font-medium text-xs shrink-0">
              <User className="w-3.5 h-3.5 text-slate-600" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 truncate leading-tight">
                {displayName}
              </p>
              <p className="text-[11px] text-slate-500 truncate leading-tight mt-0.5">
                {displayEmail}
              </p>
            </div>
          </div>

          <button
            onClick={() => signOut({ callbackUrl: "/login" })}
            title="Sign Out"
            className="text-slate-400 hover:text-slate-700 p-1.5 rounded-md hover:bg-slate-200/60 transition-colors ml-1 shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </aside>
  );
}
