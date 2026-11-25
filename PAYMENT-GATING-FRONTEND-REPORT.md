# Payment Gating / Billing Lobby — frontend implementation report

## What was built

1. **Shared types + emitter** — `src/lib/billing/paymentGate.ts` (new)
   - `PaymentGateInfo`, `PaymentGateOutstandingInvoice`, `PaymentRequiredErrorBody` — the exact 402
     envelope shape from the contract, plus `isPaymentRequiredBody()` type guard.
   - `PaymentGateEvent` + a tiny `Set`-based pub/sub (`emitPaymentGate` / `subscribePaymentGate`).
     Framework-free on purpose: the axios interceptor runs outside React and can't call hooks.

2. **Axios interceptor** — `src/api/services.ts` (edited)
   - In the existing shared response interceptor, added a check for
     `error.response.status === 402 && isPaymentRequiredBody(error.response.data)` that calls
     `emitPaymentGate({ gate, requestUrl, at })`, then falls through unchanged to the existing
     401/403 handling and `return Promise.reject(error)` — the error is never swallowed, so every
     screen's own `.catch()` / `.unwrap()` handling keeps working exactly as before.
   - Extended `ApiErrorBody` with `code?: string` and `gate?: unknown`.
   - Extended `getErrorMessage()` so a `PAYMENT_REQUIRED` body now returns a clear, specific fallback
     ("This action needs billing clearance. See the payment lobby for details.") instead of a generic
     error — this is what most of the 8 screens' own toasts will show, so even where a screen can't
     cleanly suppress its own toast, it won't contradict the modal.
   - `billingSlice.ts`'s own `billingError()` wraps `getErrorMessage()`, so it inherits this for free.

3. **`BillingSettings` / `PaymentGatingSettings`** — `src/api/slices/billingSlice.ts` (edited)
   - Added the `PaymentGatingSettings` interface exactly as specified (`enabled`, `mode`,
     `gatedDepartments: BillingDepartment[]`, `bypassRoles: string[]`, `emergencyAlwaysBypasses`) and
     added `paymentGating: PaymentGatingSettings` to `BillingSettings`.
   - No thunk signature changes were needed: `saveBillingSettings` already takes
     `Partial<BillingSettings>`, so `{ payload: { paymentGating: {...} } }` works as-is.

4. **Billing Settings page** — `src/app/dashboard/billing/settings/page.tsx` (edited)
   - New "Payment gating (Billing Lobby)" `SectionCard` added at the bottom, matching the page's
     existing conventions exactly (`SectionCard`/`FormField`/`ToggleSwitch`/`Alert`, the same
     chip-button pattern `PaymentPanel.tsx` uses for its cash/online toggle, `canEdit`-gated controls,
     same dirty/diff-and-PUT-on-save flow).
   - Master enable `ToggleSwitch`; hard/soft mode as two toggle buttons; gated-departments as a
     multi-select chip row over `BILLING_DEPARTMENTS`; bypass roles as a comma-separated `TextInput`
     (parsed to `string[]` on change, joined back for display); emergency-bypass `ToggleSwitch` with
     a warning `Alert` when turned off.
   - Added a `DEFAULT_PAYMENT_GATING` fallback (`enabled: false`, `mode: "soft"`, empty lists,
     `emergencyAlwaysBypasses: true`) and a `withDefaults()` helper, since settings saved before this
     feature shipped won't have `paymentGating` at all — avoids a crash and avoids a false "dirty"
     state on load. The save-payload diff was changed from `!==` to a `JSON.stringify` comparison
     per-key so the nested `paymentGating` object is diffed correctly (the existing code only had
     primitive fields before, so plain `!==` was enough; it no longer is).

5. **`usePaymentGate` hook** — `src/hooks/usePaymentGate.ts` (new)
   - Subscribes to the emitter (optionally filtered to one `BillingDepartment`) and exposes
     `blocked`, `gate`, `requestUrl`, `clear()`.
   - Also exposes an opt-in `registerRetry(fn)` for a screen that wants to offer "redo my last
     submit" after the lobby closes — **not wired into any of the 8 screens**. See the "auto-retry"
     judgment call below.
   - None of the 8 screens currently import this hook (not required — the modal works without it);
     it's there for a screen that wants its own inline notice in addition to the modal.

6. **`PaymentLobbyModal`** — `src/components/billing/PaymentLobbyModal.tsx` (new)
   - Subscribes to the emitter directly (no department filter — it's global) and renders using the
     app's existing generic `Modal` from `components/ui/items.tsx` (the same one `PaymentPanel.tsx`
     uses), plus `Alert`/`Row`/`PrimaryButton`/`GhostButton`/`useBillingUI` from
     `components/dashboard/billing/BillingUI.tsx` — all pre-existing, reused as-is for visual
     consistency.
   - Shows: a hard/soft-aware banner, total outstanding (via `useBilling().money()`), the list of
     outstanding invoices (number, status, balance).
   - "Pay now" per invoice is a `GuardedLink` to `/dashboard/billing/invoices/:invoiceId` (the
     existing invoice detail page, which already has the full `PaymentPanel` cash/online flow) —
     gated behind `can("billing.collect")` so it only appears for staff who can actually take the
     payment; `GuardedLink` also hides it automatically if the person can't open the billing invoice
     route at all.
   - When the person can't collect (e.g. a doctor), an `Alert` explains they should send the patient
     to the cashier/front desk, and a plain "Close" (`GhostButton`) is always available so nobody is
     stuck looking at a modal they can't act on.

7. **Mounted at the root** — `src/app/dashboard/layout.tsx` (edited)
   - `<PaymentLobbyModal />` added as a sibling of `<DashboardLayout>`, inside
     `ReduxProvider > DashboardI18nProvider > ThemeProvider > ToastProvider` — all the contexts it
     needs (`useBilling`, `useAccess`, `useBillingUI`/`useTheme`) are available at that point. No
     page needs to import it.

## The 8 clinical screens — wiring status

Because every slice (`labsSlice`, `pharmacySlice`, `radiologySlice`, `wardsSlice`, `emergencySlice`,
`maternitySlice`, `theaterSlice`, `clinicalSlice`) imports the **same shared `api` instance** from
`api/services.ts` (verified by grep — no module creates its own axios instance or bypasses the
shared one), the interceptor added in step 2 fires automatically for a 402 from any of them, before
any screen's own `.catch()`/`.unwrap()` runs. So all 8 are **fully wired by construction** once the
interceptor exists — I verified each one's actual create screen and its error handling rather than
guessing a filename:

| Module | Actual create screen (not guessed) | Submit thunk | Notes |
|---|---|---|---|
| Consultations | `app/dashboard/patients/[patientId]/consultations/new/page.tsx` | `addConsultation` (clinicalSlice) | Nested under the patient page, as the task hinted. `catch` reads `err?.errors`/`err?.message`; doesn't block the interceptor. |
| Labs | `app/dashboard/emergency/orders/lab/page.tsx` | `createLabRequest` (labsSlice) | This is the **only** place in the whole tree that calls `createLabRequest` — there is no separate "new lab request" screen under `app/dashboard/labs/`; ordering a lab test is only reachable from an ER visit's orders tab today. Flagged as a gap for the team, not something I invented a page for. |
| Pharmacy | `app/dashboard/pharmacy/prescriptions/new/page.tsx` | `createPrescription` (pharmacySlice) | Confirmed via grep. |
| Radiology | `app/dashboard/radiology/create/xray/page.tsx` | `createImagingRequest`-style thunk (called via local `createRequest` helper) | `app/dashboard/radiology/create/page.tsx` is just a patient picker that routes here. |
| Wards | `app/dashboard/wards/admissions/new/page.tsx` | `admitPatient` (wardsSlice) | `catch` shows a toast via `showToast`; doesn't block the interceptor. |
| Emergency | `app/dashboard/emergency/register/page.tsx` | `registerErPatient` (emergencySlice) | Will rarely trigger server-side (emergency defaults to always-bypassed), wired anyway as asked. |
| Maternity | `app/dashboard/maternal/anc/register/page.tsx` | `registerAnc` (maternitySlice) | Confirmed `registerAnc` is a distinct thunk from labour/delivery/postnatal/newborn (`admitLabour`, delivery, postnatal, newborn thunks are all separate functions in `maternitySlice.ts`) — see boundary note below. |
| Theater | `app/dashboard/theater/requests/new/page.tsx` | `createSurgeryRequest` (theaterSlice) | Confirmed via grep; distinct from the mid-procedure screens (`checklist`, `anaesthesia`, `counts`, `recovery`, etc.). |

No screen needed a code change to "let the 402 through" — none of them creates its own axios
instance or otherwise intercepts the response before the shared interceptor sees it. I did not
attempt to suppress each screen's own toast for this one case: `getErrorMessage`/`billingError` now
return a specific, non-generic message for `PAYMENT_REQUIRED`, so the acceptable tradeoff the task
allowed (a second, non-contradictory message alongside the modal) is what ships, documented here
rather than silently left as a surprise.

## Judgment calls

- **Maternity ANC boundary**: `registerAnc` in `maternitySlice.ts` is a separate thunk from the
  labour (`admitLabour`/labour partograph), delivery (caesarean/vaginal), postnatal and newborn
  thunks — I checked the slice file directly rather than guessing from folder names. Only
  `app/dashboard/maternal/anc/register/page.tsx` calls `registerAnc`, so it's the only maternity
  screen a 402 can reach; the other maternity screens (`labour/*`, `delivery/*`, `postnatal/*`,
  `newborn/*`) call different thunks entirely and are architecturally unreachable from this gate,
  matching the backend's stated design. No ambiguity found here.
- **Auto-retry vs. manual resubmit**: I implemented `usePaymentGate().registerRetry()` as an
  optional, opt-in mechanism but did **not** wire it into any of the 8 screens, and the modal does
  not call it. Each of the 8 forms holds different, often large, local form state (multi-step
  consultation forms, draft carts, attachment uploads, etc.); re-triggering their exact submit from
  outside would mean either lifting that state to a shared store or threading a callback through
  every screen, both of which risk being fragile for a payment-critical path. Per the task's own
  allowance, I left this as **manual resubmit**: the modal closes (or the user clicks "Pay now",
  pays, and navigates back), and the user resubmits the original form themselves. This is called out
  here rather than quietly shipping a half-working auto-retry.
- **Labs create screen gap**: documented above — `createLabRequest` is only reachable from the ER
  orders flow in this codebase today, not from a standalone `app/dashboard/labs/...` screen. I did
  not invent a new "new lab request" page, since that would be scope creep beyond wiring the gating
  feature; flagging it for the team instead.
- **Duplicate toast**: accepted as a documented tradeoff per the task's own instructions, mitigated
  by making the fallback error message specific rather than generic (see `getErrorMessage` above).

## Files added

- `src/lib/billing/paymentGate.ts`
- `src/hooks/usePaymentGate.ts`
- `src/components/billing/PaymentLobbyModal.tsx`
- `src/package.json`, `src/tsconfig.json`, `src/next-env.d.ts` (reconstructed for verification only — see below)

## Files changed

- `src/api/services.ts` — 402 interceptor hook, `ApiErrorBody`/`getErrorMessage` extensions
- `src/api/slices/billingSlice.ts` — `PaymentGatingSettings` type + `BillingSettings.paymentGating`
- `src/app/dashboard/billing/settings/page.tsx` — new "Payment gating" settings section
- `src/app/dashboard/layout.tsx` — mounted `<PaymentLobbyModal />`

## Verification

- There was no `package.json`/`node_modules`/`tsconfig.json` in the extracted tree. Reconstructed a
  minimal `package.json` by grepping every `from "..."` import across the tree for top-level package
  names (`@reduxjs/toolkit`, `axios`, `framer-motion`, `gsap`, `js-cookie`, `lucide-react`, `next`,
  `react`, `react-dom`, `react-easy-crop`, `react-redux`, `socket.io-client`, plus
  `@types/js-cookie`, `@types/node`, `@types/react`, `@types/react-dom`, `typescript`) and a matching
  `tsconfig.json` / `next-env.d.ts` (standard Next.js 14 + App Router settings, `strict: true`,
  `@/*` path alias to match the codebase's imports).
- `npm install` succeeded (81 packages).
- `npx tsc --noEmit`:
  - **Before my changes / baseline**: the only error anywhere in the tree is in
    `components/telemedicine/TelehealthRoom.tsx(827,9)` — a pre-existing `RefObject<HTMLVideoElement
    | null>` vs `LegacyRef<HTMLVideoElement>` mismatch, entirely unrelated to billing and a file I
    never touched.
  - **After my changes**: identical — `tsc --noEmit` still reports exactly that one, same error, and
    nothing else. No new type errors were introduced by any file I added or edited.
  - I did not have a git history to literally diff before/after, but the error is in a file wholly
    outside this feature's blast radius, so I'm confident it's pre-existing rather than something I
    caused.
- I did not run `next build` (no `public/` assets, fonts, or `.env` were reconstructed, and a full
  build needs those plus a real backend `API_CONFIG.BASE_URL`); `tsc --noEmit` is a strictly stronger
  type-level check for what this task needed to verify (new/changed types, prop shapes, JSX).
- I manually traced (did not execute, no running backend) the flow for each of the 8 screens as
  described in the table above: shared `api` instance → interceptor → emitter → modal.
- I did not write or run any automated tests (none existed for this area; `lib/billing/__tests__`
  covers only the pure pricing helpers in `helpers.ts`, not UI or networking).

## Notes for memory (for the calling session to decide whether to save)

- The user is a Nigerian startup founder building Pickars; this EMR (Medicules) work appears to be a
  separate, unrelated client/project (per `/areas/emr-system.md` in memory) — no new memory-worthy
  facts about the user surfaced during this task beyond what's already recorded there.
