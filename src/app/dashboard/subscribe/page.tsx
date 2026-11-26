"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

/**
 * This page moved to /dashboard/subscription (plan status, switching with queued-for-next-
 * payment support, renewal, and billing history all live there now — see that page and
 * contexts/subscription-context.tsx). Kept as a redirect so any bookmarks or external links to
 * the old path still land somewhere useful.
 */
export default function SubscribeRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/dashboard/subscription");
  }, [router]);
  return (
    <div className="flex items-center justify-center py-24">
      <Loader2 className="h-6 w-6 animate-spin opacity-60" />
    </div>
  );
}
