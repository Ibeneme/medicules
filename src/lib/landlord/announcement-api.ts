import api from "@/api/services";

/** Mirrors modules/landlord/schemas/announcement.schema.ts (backend). */
export interface ActiveAnnouncement {
  _id: string;
  title: string;
  body: string;
  severity: "info" | "warning" | "critical";
  targetType: "all" | "tenant" | "branch" | "user" | "role";
  dismissible: boolean;
  updatedAt: string;
}

/**
 * GET /landlord-public/announcements/active — tenant-authenticated (any logged-in staff member,
 * not landlord-only; see landlord.public.routes.ts). Already filtered server-side to the
 * announcements that target this user/company. Returns [] (never throws) on any failure so a
 * banner outage never blocks the rest of the dashboard from loading.
 */
export async function fetchActiveAnnouncements(): Promise<ActiveAnnouncement[]> {
  try {
    const res = await api.get("/landlord-public/announcements/active");
    return res.data?.data ?? [];
  } catch {
    return [];
  }
}
