"use client";

import Link from "next/link";
import { Sparkles, X } from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/api/hooks";
import { clearAiQuota } from "@/api/slices/aiSlice";

/* Inline upgrade prompt shown when the server rejects an AI call for plan/quota reasons
   (402 SUBSCRIPTION_REQUIRED · 403 PLAN_UPGRADE_REQUIRED · 429 AI_QUOTA_EXCEEDED). */

const TITLE: Record<string, string> = {
  SUBSCRIPTION_REQUIRED: "Your subscription is inactive",
  PLAN_UPGRADE_REQUIRED: "This AI feature needs a higher plan",
  AI_QUOTA_EXCEEDED: "You've reached this month's AI limit",
};

export default function AiUpgradeNotice({ className = "" }: { className?: string }) {
  const dispatch = useAppDispatch();
  const quota = useAppSelector((s) => s.ai.quota);
  if (!quota) return null;

  return (
    <div className={`flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 ${className}`} role="alert">
      <Sparkles size={18} className="mt-0.5 shrink-0 text-amber-600" />
      <div className="flex-1 text-sm">
        <div className="font-medium text-amber-900">{TITLE[quota.code] ?? "Upgrade needed"}</div>
        <p className="mt-0.5 text-amber-800">{quota.message}</p>
        <Link
          href="/dashboard/subscription"
          onClick={() => dispatch(clearAiQuota())}
          className="mt-2 inline-flex items-center rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700"
        >
          View plans &amp; upgrade
        </Link>
      </div>
      <button onClick={() => dispatch(clearAiQuota())} className="text-amber-500 hover:text-amber-700" aria-label="Dismiss">
        <X size={16} />
      </button>
    </div>
  );
}
