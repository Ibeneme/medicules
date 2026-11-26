"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";

/**
 * This page moved to /dashboard/subscription/verify. Kept as a redirect — preserving the
 * reference/trxref query params — in case an older Paystack callback_url is still cached
 * anywhere (new checkouts are initialized with the new path; see
 * subscription-billing.service.ts's initializeSubscriptionPayment).
 */
function RedirectContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  useEffect(() => {
    router.replace(`/dashboard/subscription/verify?${searchParams?.toString() || ""}`);
  }, [router, searchParams]);
  return null;
}

export default function SubscribeVerifyRedirectPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-24">
          <Loader2 className="h-6 w-6 animate-spin opacity-60" />
        </div>
      }
    >
      <RedirectContent />
    </Suspense>
  );
}
