import Link from "next/link";
import { Settings } from "lucide-react";

export default function SettingsPage() {
  return (
    <div className="p-8 max-w-5xl mx-auto space-y-6">
      <div className="bg-white border border-slate-200/90 rounded-2xl p-8 shadow-xs">
        <div className="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700 mb-4">
          <Settings className="w-6 h-6" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Account & Firm Settings
        </h1>
        <p className="text-sm text-slate-500 mt-1 max-w-xl">
          Manage your CA firm profile, staff seats, client GSTIN connections, and notification webhooks.
        </p>
        <div className="mt-6">
          <Link
            href="/dashboard"
            className="bg-slate-900 text-white text-xs font-medium px-4 py-2 rounded-lg hover:bg-slate-800 transition-colors"
          >
            ← Back to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
