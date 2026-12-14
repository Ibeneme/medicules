import type { Need, Permission } from "./permissions";

/**
 * ROUTE → PERMISSION MAP  (the single place that says who may open which screen)
 *
 * Used by:  RouteGuard (pages) · sidebar filtering · <GuardedLink> · <Can path=…>
 *
 * Rules are checked top-to-bottom, FIRST MATCH WINS.
 *   need: a permission, an any-of array, or null (= any signed-in member)
 *
 * SECURE BY DEFAULT: a /dashboard path that matches no rule is denied (and warned about in dev).
 * Adding a page? Add a rule here. `npm run check:access` (scripts/check-route-access.mjs) fails if a page is unmapped.
 *
 * The backend enforces the same rules (modules/access/route-permissions.ts); this layer is about UX
 * (hide what you can't use, explain why) — it is NOT the security boundary.
 */
interface Rule {
  re: RegExp;
  need: Need;
  /**
   * Optional extra gate: the person's PRIMARY role must be one of these (owner and super_admin always pass).
   * Used where the server adds a role list on top of the permission (billing financial reports).
   */
  roles?: readonly string[];
}

/** Last path segments that mean "this screen changes data" */
const WRITE_SUFFIX =
  "new|create|register|edit|admit|record|administer|discharge|void|stop|complete|reject|return|retrospective|quarantine|process|status|discard|discard-expired";

const D = "^/dashboard/";

/** Standard clinical module: …/new|edit|… → write, everything else → view. `first` rules win over both. */
function moduleRules(seg: string, mod: string, first: Rule[] = []): Rule[] {
  return [
    ...first,
    { re: new RegExp(`${D}${seg}(?:/.*)?/(?:${WRITE_SUFFIX})$`), need: `${mod}.write` as Permission },
    { re: new RegExp(`${D}${seg}(?:/|$)`), need: `${mod}.view` as Permission },
  ];
}

const r = (re: RegExp, need: Need, roles?: readonly string[]): Rule => ({ re, need, roles });

/**
 * Roles allowed to open financial reports, payment logs and audit logs — IN ADDITION to `billing.reports`.
 * MIRRORS the server's FINANCIAL_REPORT_ROLES (common/enums/user.enums.ts). Change both together.
 */
export const FINANCIAL_REPORT_ROLES = ["financial_manager", "admin", "ceo", "audit"] as const;

export const ROUTE_RULES: Rule[] = [
  /* ── always open to a signed-in member ── */
  r(/^\/dashboard\/?$/, null),
  r(new RegExp(`${D}notifications(?:/|$)`), null),
  // Module PIN security + audit logs: server-gated behind settings.manage (module-pin/settings PUT,
  // staff set/bulk/reset, audit-logs/*) — must be matched BEFORE the generic /settings catch-all below.
  r(new RegExp(`${D}settings/security(?:/|$)`), "settings.manage"),
  r(new RegExp(`${D}settings(?:/|$)`), null), // own profile; facility-level controls are gated inside
  r(new RegExp(`${D}workspace/?$`), null),
  r(new RegExp(`${D}workspace/create/?$`), null),
  r(new RegExp(`${D}workspace/subscriptions`), null),
  // This facility's own SaaS plan/billing (switch/renew/payment history) — an administrative
  // concern, same gate as the other facility-wide admin screens above.
  r(new RegExp(`${D}subscription(?:/|$)`), "settings.manage"),
  // Old path — now just a client-side redirect to /dashboard/subscription (see that page).
  r(new RegExp(`${D}subscribe(?:/|$)`), "settings.manage"),

  /* ── Phase-1 rebuild: Front Desk check-in/queue + Doctor Workspace.
     Page access only; the server enforces every write (check-in, SOAP, orders). ── */
  r(new RegExp(`${D}frontdesk(?:/|$)`), "appointments.view"),
  r(new RegExp(`${D}triage(?:/|$)`), "vitals.view"),
  r(new RegExp(`${D}doctor(?:/|$)`), "consultations.view"),
  /* unified clinical care boards */
  r(new RegExp(`${D}care/emergency(?:/|$)`), "emergency.view"),
  r(new RegExp(`${D}care/maternity(?:/|$)`), "maternity.view"),
  r(new RegExp(`${D}care/theatre(?:/|$)`), "theater.view"),
  r(new RegExp(`${D}care/wards(?:/|$)`), "wards.view"),
  r(new RegExp(`${D}hmo(?:/|$)`), "billing.view"),
  r(new RegExp(`${D}care/pharmacy(?:/|$)`), "pharmacy.view"),
  r(new RegExp(`${D}care/lab(?:/|$)`), "labs.view"),
  r(new RegExp(`${D}care/radiology(?:/|$)`), "radiology.view"),

  /* ── overview ── */
  r(new RegExp(`${D}dashboard(?:/|$)`), "dashboard.view"),
  r(new RegExp(`${D}reports(?:/|$)`), "dashboard.view"),

  /* ── billing & payments (server: modules/billing, permission module "billing") ──
     Most specific first. Pages only HIDE edit buttons for people who can view but not change;
     the server enforces every action (a read-only Financial Manager gets 403 on any write). */
  r(new RegExp(`${D}billing/payments/verify`), "billing.collect"), // Paystack redirect target
  r(new RegExp(`${D}billing/(?:reports|payments|audit)(?:/|$)`), "billing.reports", FINANCIAL_REPORT_ROLES), // finance roles only (role list + permission, like the server)
  r(new RegExp(`${D}billing/gateway(?:/|$)`), "billing.gateway"), // Paystack keys
  r(new RegExp(`${D}billing/pos(?:/|$)`), "billing.write"), // new cart
  r(new RegExp(`${D}billing/templates(?:/|$)`), "billing.view"), // CARTS-AND-TEMPLATES: create/edit gated inside (billing.manage)
  r(new RegExp(`${D}billing(?:/|$)`), "billing.view"), // overview, invoices, catalog, discounts, settings

  /* ── AI ── */
  r(new RegExp(`${D}ai(?:/|$)`), "ai.use"),

  /* ── patients (+ vitals, consultations live under it) ── */
  r(new RegExp(`${D}patients/alerts`), "vitals.view"),
  r(new RegExp(`${D}patients/register`), "patients.write"),
  r(new RegExp(`${D}patients/[^/]+/edit`), "patients.write"),
  r(new RegExp(`${D}patients/[^/]+/consultations/new`), "consultations.write"),
  r(new RegExp(`${D}patients/[^/]+/consultations/[^/]+`), "consultations.view"),
  r(new RegExp(`${D}patients(?:/|$)`), "patients.view"),

  r(new RegExp(`${D}consultations/vitals/create`), "vitals.write"),
  r(new RegExp(`${D}consultations/vitals`), "vitals.view"),
  r(new RegExp(`${D}consultations/patients/create`), "consultations.write"),
  r(new RegExp(`${D}consultations/patients`), "patients.view"),
  r(new RegExp(`${D}consultations(?:/|$)`), "consultations.view"),

  r(new RegExp(`${D}clinical/vitals`), "vitals.view"),
  r(new RegExp(`${D}clinical(?:/|$)`), "consultations.view"),

  /* ── appointments ── */
  ...moduleRules("appointments", "appointments"),

  /* ── wards ── */
  ...moduleRules("wards", "wards", [r(new RegExp(`${D}wards/create`), "wards.manage")]),

  /* ── emergency ── */
  ...moduleRules("emergency", "emergency", [r(new RegExp(`${D}emergency/triage/[^/]+$`), "emergency.write")]),

  /* ── maternity (frontend path is /maternal) ── */
  ...moduleRules("maternal", "maternity", [
    r(new RegExp(`${D}maternal/anc/[^/]+/(?:investigation|risk|visit)$`), "maternity.write"),
  ]),

  /* ── theater ── */
  ...moduleRules("theater", "theater", [
    r(new RegExp(`${D}theater/rooms/new`), "theater.manage"),
    r(new RegExp(`${D}theater/rooms/[^/]+/edit`), "theater.manage"),
  ]),

  /* ── telemedicine ── */
  ...moduleRules("telemedicine", "telemedicine", [
    r(new RegExp(`${D}telemedicine/setup`), "telemedicine.manage"),
    r(new RegExp(`${D}telemedicine/room/`), "telemedicine.write"),
  ]),

  /* ── laboratory ── */
  ...moduleRules("labs", "labs", [
    r(new RegExp(`${D}labs/setup`), "labs.manage"),
    r(new RegExp(`${D}labs/catalog/new`), "labs.manage"),
    r(new RegExp(`${D}labs/catalog/[^/]+/edit`), "labs.manage"),
    r(new RegExp(`${D}labs/cart(?:/|$)`), "labs.write"), // CARTS-AND-TEMPLATES
  ]),

  /* ── radiology ── */
  ...moduleRules("radiology", "radiology", [
    r(new RegExp(`${D}radiology/create(?:/|$)`), "radiology.write"),
    r(new RegExp(`${D}radiology/viewer/dictation`), "radiology.write"),
    r(new RegExp(`${D}radiology/cart(?:/|$)`), "radiology.write"), // CARTS-AND-TEMPLATES
  ]),

  /* ── pharmacy ── */
  ...moduleRules("pharmacy", "pharmacy", [
    r(new RegExp(`${D}pharmacy/setup`), "pharmacy.manage"),
    r(new RegExp(`${D}pharmacy/(?:reports|controlled)`), "pharmacy.reports"),
    r(new RegExp(`${D}pharmacy/prescriptions/(?:new|select)`), "pharmacy.prescribe"),
    r(new RegExp(`${D}pharmacy/(?:dispense|counselling)(?:/|$)`), "pharmacy.dispense"),
    r(new RegExp(`${D}pharmacy/cart(?:/|$)`), "pharmacy.dispense"), // CARTS-AND-TEMPLATES: checkout dispenses, same authority as dispense
  ]),

  /* ── tasks / handover / staff ── */
  r(new RegExp(`${D}tasks/handover(?:/|$)`), "handovers.view"),
  r(new RegExp(`${D}tasks(?:/|$)`), "tasks.view"),
  r(new RegExp(`${D}staff(?:/|$)`), "staff.view"),

  /* ── facility workspace ── */
  r(new RegExp(`${D}workspace/access(?:/|$)`), "access.view"),
  r(new RegExp(`${D}workspace/invitations`), "members.view"),
  r(new RegExp(`${D}workspace/teams`), ["members.view", "staff.view"]),
  r(new RegExp(`${D}workspace/departments/create`), "settings.manage"),
  r(new RegExp(`${D}workspace/departments(?:/|$)`), null), // reading departments is open; editing is gated inside
  r(new RegExp(`${D}workspace/compliance/rules/(?:new|edit|delete)`), "compliance.manage"),
  r(new RegExp(`${D}workspace/compliance(?:/|$)`), "compliance.view"),
  r(new RegExp(`${D}compliance(?:/|$)`), "compliance.view"),

  /* ── admin ── */
  r(new RegExp(`${D}data-management(?:/|$)`), "data.view"),
  r(new RegExp(`${D}feedbacks(?:/|$)`), ["feedbacks.write", "feedbacks.manage"]),
];

/** Strip locale prefix, query, hash, trailing slash. */
export function normalizePath(href: string): string {
  let p = href.split("#")[0].split("?")[0];
  p = p.replace(/^\/[a-z]{2}(?:-[A-Z]{2})?(?=\/dashboard)/, "");
  if (p.length > 1) p = p.replace(/\/+$/, "");
  return p;
}

export type PathNeed = { mapped: true; need: Need; roles?: readonly string[] } | { mapped: false };

/** What does this path need? `mapped:false` = no rule (treated as denied for non-super users). */
export function needForPath(href: string): PathNeed {
  const p = normalizePath(href);
  if (!p.startsWith("/dashboard")) return { mapped: true, need: null }; // not an app route: not ours to gate
  for (const rule of ROUTE_RULES) if (rule.re.test(p)) return { mapped: true, need: rule.need, roles: rule.roles };
  return { mapped: false };
}

/** Where to send someone first: the first of these they are allowed to open. */
export const LANDING_CANDIDATES = [
  "/dashboard/dashboard",
  "/dashboard/patients",
  "/dashboard/appointments",
  "/dashboard/consultations",
  "/dashboard/wards",
  "/dashboard/labs",
  "/dashboard/radiology",
  "/dashboard/pharmacy",
  "/dashboard/emergency",
  "/dashboard/maternal",
  "/dashboard/theater",
  "/dashboard/billing",
  "/dashboard/telemedicine",
  "/dashboard/tasks",
  "/dashboard/ai/diagnostics",
  "/dashboard/staff/roster",
  "/dashboard/workspace/teams",
  "/dashboard/data-management",
  "/dashboard/feedbacks",
  "/dashboard/notifications",
] as const;
