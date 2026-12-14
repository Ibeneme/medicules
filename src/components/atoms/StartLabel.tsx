"use client";

import { T } from "@/i18n/provider";
import { useSignedIn } from "@/hooks/useSignedIn";

/** "Get Started" for visitors, "Open dashboard" for signed-in users (links to /get-started switch in i18n Link). */
export function StartLabel({ guest = "Get Started" }: { guest?: string }) {
  return useSignedIn() ? <T>Open dashboard</T> : <T>{guest}</T>;
}
