import { redirect } from "next/navigation";

/**
 * `/dashboard` itself has no content of its own — it's the landing spot every
 * "Dashboard" link/breadcrumb across the app (navbar, module breadcrumbs,
 * post-login redirect) points at. The real Overview lives at
 * `/dashboard/dashboard` (see app/dashboard/dashboard/page.tsx).
 *
 * This file previously was an accidental duplicate of
 * app/dashboard/pharmacy/page.tsx (391 identical lines, one import
 * different), so visiting "Dashboard" silently showed the Pharmacy module
 * instead of the Overview — breaking every "Dashboard" link/breadcrumb in
 * the app. Fixed by making this route a plain redirect instead; the
 * pharmacy module is untouched and still lives at /dashboard/pharmacy.
 */
export default function DashboardIndexRedirect() {
  redirect("/dashboard/dashboard");
}
