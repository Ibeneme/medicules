"use client";

import React, { useEffect, useState, useMemo } from "react";
import Link from "@/components/access/guarded-link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ChevronRight,
  ChevronDown,
  Search,
  Users,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  ArrowRight,
  RefreshCw,
  Activity,
  Wallet,
  X,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/api/hooks";
import { fetchPatients } from "@/api/slices";
import { useTheme } from "@/contexts/theme-context";
import { PRIMARY_COLOR, getUI } from "@/constants/colors";
import DarkBlurOverlayLoader from "@/components/atoms/loaders/DarkBlurOverlayLoader";
import { useFacilityId } from "@/hooks/useFacilityId";
import { PatientPaymentPanel } from "@/components/dashboard/consultations/PatientPaymentPanel";
import { ConsultationPaymentGateModal } from "@/components/dashboard/consultations/ConsultationPaymentGateModal";

const STATUS_STYLE: Record<string, { color: string; bg: string }> = {
  active: { color: "#059669", bg: "rgba(16,185,129,0.14)" },
  inactive: { color: "#6b7280", bg: "rgba(107,114,128,0.16)" },
  discharged: { color: "#d97706", bg: "rgba(245,158,11,0.16)" },
};

export interface BreadcrumbRoute {
  label: string;
  href?: string;
}

interface SelectPatientsProps {
  title?: string;
  description?: string;
  maxSelectable?: number;
  routes?: BreadcrumbRoute[];
  destinationPath?: string;
}

function resolvePatientEmail(p: Record<string, unknown>): string | undefined {
  const direct =
    typeof p.email === "string"
      ? p.email
      : typeof p.emailAddress === "string"
        ? p.emailAddress
        : undefined;
  if (direct?.trim()) return direct.trim();

  const contact =
    p.contact && typeof p.contact === "object"
      ? (p.contact as Record<string, unknown>)
      : undefined;
  if (contact && typeof contact.email === "string" && contact.email.trim()) {
    return contact.email.trim();
  }
  return undefined;
}

export default function SelectPatientsPage({
  title: defaultTitle,
  description: defaultDescription,
  maxSelectable = 10,
  routes: defaultRoutes,
  destinationPath: defaultDestinationPath,
}: SelectPatientsProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isVitalsMode = searchParams.get("type") === "vitals";

  const title =
    defaultTitle ||
    (isVitalsMode
      ? "Select Patients to Record Vitals"
      : "Select Patients for Consultation");

  const description =
    defaultDescription ||
    (isVitalsMode
      ? "Select up to {max} patients to record vital signs simultaneously."
      : "Select up to {max} patients to record clinical sessions simultaneously.");

  const routes =
    defaultRoutes ||
    (isVitalsMode
      ? [
          { label: "Company Vitals", href: "/dashboard/consultations/vitals" },
          { label: "Select Patients" },
        ]
      : [
          { label: "All Consultations", href: "/dashboard/consultations" },
          { label: "Select Patients" },
        ]);

  const destinationPath =
    defaultDestinationPath ||
    (isVitalsMode
      ? "/dashboard/consultations/vitals/create"
      : "/dashboard/consultations/patients/create");

  const dispatch = useAppDispatch();
  const { theme, colors } = useTheme();
  const isDark = theme === "dark";
  const border = isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.08)";
  const ui = getUI(isDark, colors, border);

  const { facilityId, facilitiesLoading } = useFacilityId();
  const { list: patients, listLoading } = useAppSelector((s) => s.patients);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPatientIds, setSelectedPatientIds] = useState<string[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [expandedPatientId, setExpandedPatientId] = useState<string | null>(
    null,
  );
  const [gateOpen, setGateOpen] = useState(false);

  useEffect(() => {
    if (!facilityId) return;
    dispatch(fetchPatients({ facilityId, limit: 100 }));
  }, [dispatch, facilityId]);

  const filteredPatients = useMemo(() => {
    if (!patients) return [];
    if (!searchQuery.trim()) return patients;

    const q = searchQuery.toLowerCase();
    return patients.filter((p) => {
      const fullName = `${p.firstName || ""} ${p.lastName || ""}`.toLowerCase();
      const mrn = (p.mrn || "").toLowerCase();
      const phone = (p.phone || "").toLowerCase();
      const email = (
        resolvePatientEmail(p as unknown as Record<string, unknown>) || ""
      ).toLowerCase();

      return (
        fullName.includes(q) ||
        mrn.includes(q) ||
        phone.includes(q) ||
        email.includes(q)
      );
    });
  }, [patients, searchQuery]);

  const toggleSelectPatient = (id: string) => {
    setErrorMessage(null);
    if (selectedPatientIds.includes(id)) {
      setSelectedPatientIds(selectedPatientIds.filter((item) => item !== id));
    } else {
      if (selectedPatientIds.length >= maxSelectable) {
        setErrorMessage(
          `You can select a maximum of ${maxSelectable} patients at a time.`,
        );
        return;
      }
      setSelectedPatientIds([...selectedPatientIds, id]);
    }
  };

  console.log(patients, 'frompa')
  const selectedPatients = useMemo(
    () =>
      (patients || [])
        .filter((p) => selectedPatientIds.includes(p._id))
        .map((p) => ({
          _id: p._id,
          firstName: p.firstName,
          lastName: p.lastName,
          mrn: p.mrn,
          email: p.email,
        })),
    [patients, selectedPatientIds],
  );

  const goToDestination = () => {
    const idsQuery = selectedPatientIds.join(",");
    router.push(`${destinationPath}?patients=${encodeURIComponent(idsQuery)}`);
  };

  const handleProceed = () => {
    if (selectedPatientIds.length === 0) {
      setErrorMessage("Please select at least one patient to continue.");
      return;
    }
    if (isVitalsMode) {
      goToDestination();
      return;
    }
    setGateOpen(true);
  };

  const formattedDescription = description.replace(
    "{max}",
    String(maxSelectable),
  );

  const isMaxReached = selectedPatientIds.length >= maxSelectable;

  return (
    <div className="mx-auto max-w-6xl w-full min-w-0 px-1 sm:px-0">
      {(listLoading || facilitiesLoading) &&
        (!patients || patients.length === 0) && (
          <DarkBlurOverlayLoader text="Loading patient directory..." />
        )}

      <div
        className="space-y-4 sm:space-y-6 w-full min-w-0 rounded-[20px] sm:rounded-[28px] p-2 sm:p-3"
        style={{ backgroundColor: colors.shadeBgSecond, color: ui.text }}
      >
        {/* Dynamic Breadcrumb & Refresh */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs min-w-0">
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-1.5 opacity-75 min-w-0"
          >
            {routes.map((r, i) => (
              <div key={i} className="flex items-center gap-1.5 min-w-0">
                {i > 0 && (
                  <ChevronRight size={12} className="shrink-0 opacity-45" />
                )}
                {r.href ? (
                  <Link
                    href={r.href}
                    className="hover:opacity-100 truncate max-w-[140px] sm:max-w-none"
                  >
                    {r.label}
                  </Link>
                ) : (
                  <span className="font-semibold truncate max-w-[160px] sm:max-w-none">
                    {r.label}
                  </span>
                )}
              </div>
            ))}
          </nav>

          <button
            type="button"
            onClick={() => {
              if (facilityId)
                dispatch(fetchPatients({ facilityId, limit: 100 }));
            }}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition hover:opacity-90 border shrink-0"
            style={{
              backgroundColor: ui.card,
              borderColor: ui.border,
              color: ui.text,
            }}
          >
            <RefreshCw
              size={12}
              className={listLoading ? "animate-spin" : ""}
            />
            <span>Refresh</span>
          </button>
        </div>

        {/* Header & Selection Counter Banner */}
        <div
          className="rounded-[20px] sm:rounded-[26px] p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border min-w-0"
          style={{ backgroundColor: ui.card, borderColor: ui.border }}
        >
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <span
              className="flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-2xl shrink-0"
              style={{ backgroundColor: ui.inner, color: PRIMARY_COLOR }}
            >
              {isVitalsMode ? <Activity size={22} /> : <Users size={22} />}
            </span>
            <div className="min-w-0 flex-1">
              <h1 className="text-base sm:text-xl lg:text-2xl font-bold tracking-tight break-words">
                {title}
              </h1>
              <p className="text-xs opacity-65 mt-0.5 leading-relaxed">
                {formattedDescription}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3 pt-3 lg:pt-0 border-t lg:border-t-0 border-black/10 dark:border-white/10">
            <div className="text-left lg:text-right">
              <p className="text-xs font-bold">
                {selectedPatientIds.length} / {maxSelectable} Selected
              </p>
              <p className="text-[11px] opacity-55">
                {isMaxReached
                  ? "Selection limit reached"
                  : selectedPatientIds.length === 0
                    ? "Select patients below"
                    : "Ready to continue"}
              </p>
            </div>

            <button
              type="button"
              disabled={selectedPatientIds.length === 0}
              onClick={handleProceed}
              className="inline-flex items-center justify-center gap-2 rounded-full px-4 sm:px-6 py-2.5 text-xs font-bold text-white transition hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
              style={{ backgroundColor: PRIMARY_COLOR }}
            >
              <span>Proceed</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div
            role="alert"
            className="rounded-2xl p-3.5 bg-red-500/10 border border-red-500/20 text-red-500 text-xs flex items-start sm:items-center justify-between gap-2"
          >
            <div className="flex items-start sm:items-center gap-2 min-w-0">
              <AlertCircle size={16} className="shrink-0 mt-0.5 sm:mt-0" />
              <span className="break-words">{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              aria-label="Dismiss error"
              className="p-1 opacity-70 hover:opacity-100 shrink-0"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* Search Bar */}
        <div
          className="rounded-[18px] sm:rounded-[22px] px-3.5 sm:px-4 py-2.5 sm:py-3 flex items-center gap-2.5 border min-w-0"
          style={{ backgroundColor: ui.card, borderColor: ui.border }}
        >
          <Search size={16} className="opacity-45 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, MRN, phone, or email..."
            aria-label="Search patients"
            className="w-full min-w-0 bg-transparent text-xs sm:text-sm outline-none"
            style={{ color: ui.text }}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] opacity-65 hover:opacity-100 shrink-0"
              style={{ backgroundColor: ui.inner }}
            >
              <span>Clear</span>
              <X size={12} />
            </button>
          )}
        </div>

        {/* Empty State vs. Responsive Patient List */}
        {filteredPatients.length === 0 ? (
          <div
            className="rounded-[20px] sm:rounded-[28px] p-8 sm:p-14 text-center border space-y-2"
            style={{ backgroundColor: ui.card, borderColor: ui.border }}
          >
            <Users size={34} className="mx-auto opacity-30" />
            <p className="text-sm font-medium opacity-80">No patients found.</p>
            <p className="text-xs opacity-55 max-w-sm mx-auto">
              Try adjusting your search query or refreshing the patient list.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile & Narrow-Panel Card Layout (< md) */}
            <div className="grid grid-cols-1 gap-3 md:hidden">
              {filteredPatients.map((p) => {
                const isSelected = selectedPatientIds.includes(p._id);
                const isExpanded = expandedPatientId === p._id;
                const st =
                  STATUS_STYLE[p.status as string] || STATUS_STYLE.inactive;
                const contact = [p.countryCode, p.phone]
                  .filter(Boolean)
                  .join(" ");
                const email = resolvePatientEmail(
                  p as unknown as Record<string, unknown>,
                );

                return (
                  <div
                    key={p._id}
                    className="rounded-[20px] border overflow-hidden transition min-w-0"
                    style={{
                      backgroundColor: ui.card,
                      borderColor: isSelected ? PRIMARY_COLOR : ui.border,
                    }}
                  >
                    <div
                      onClick={() => toggleSelectPatient(p._id)}
                      className="p-3.5 cursor-pointer space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2.5 min-w-0">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className="flex h-9 w-9 items-center justify-center rounded-xl font-bold text-xs shrink-0 text-white"
                            style={{ backgroundColor: PRIMARY_COLOR }}
                          >
                            {p.firstName?.[0]}
                            {p.lastName?.[0]}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-xs sm:text-sm truncate">
                              {p.firstName}{" "}
                              {p.middleName ? `${p.middleName} ` : ""}
                              {p.lastName}
                            </p>
                            {email && (
                              <p className="text-[11px] opacity-55 truncate">
                                {email}
                              </p>
                            )}
                          </div>
                        </div>

                        <div
                          className="h-5 w-5 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 transition"
                          style={{
                            backgroundColor: isSelected
                              ? PRIMARY_COLOR
                              : "transparent",
                            borderColor: isSelected ? PRIMARY_COLOR : ui.border,
                            color: isSelected ? "#fff" : "transparent",
                          }}
                        >
                          <CheckCircle2 size={14} />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span
                          className="rounded-full px-2.5 py-0.5 font-mono"
                          style={{ backgroundColor: ui.inner }}
                        >
                          MRN: {p.mrn || "—"}
                        </span>
                        <span
                          className="rounded-full px-2.5 py-0.5 font-semibold capitalize"
                          style={{
                            color: st.color,
                            backgroundColor: st.bg,
                          }}
                        >
                          {p.status || "active"}
                        </span>
                        {p.gender && (
                          <span className="opacity-65 capitalize px-1">
                            {p.gender}
                          </span>
                        )}
                      </div>

                      {contact && (
                        <p className="text-[11px] opacity-60 truncate">
                          {contact}
                        </p>
                      )}

                      <div
                        className="flex flex-wrap items-center gap-2 pt-2 border-t"
                        style={{ borderColor: ui.border }}
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setExpandedPatientId(isExpanded ? null : p._id);
                          }}
                          className="flex-1 min-w-[120px] inline-flex items-center justify-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold border transition hover:opacity-90"
                          style={{
                            backgroundColor: isExpanded
                              ? PRIMARY_COLOR
                              : ui.inner,
                            borderColor: isExpanded ? PRIMARY_COLOR : ui.border,
                            color: isExpanded ? "#fff" : ui.text,
                          }}
                        >
                          <Wallet size={12} />
                          <span>Payment status</span>
                          <ChevronDown
                            size={12}
                            className="transition-transform"
                            style={{
                              transform: isExpanded
                                ? "rotate(180deg)"
                                : undefined,
                            }}
                          />
                        </button>

                        <Link
                          href={`/dashboard/patients/${p._id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center justify-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold border transition hover:opacity-90 shrink-0"
                          style={{
                            backgroundColor: ui.inner,
                            borderColor: ui.border,
                          }}
                        >
                          <span>Details</span>
                          <ExternalLink size={12} />
                        </Link>
                      </div>
                    </div>

                    {isExpanded && (
                      <div
                        className="border-t"
                        style={{ borderColor: ui.border }}
                      >
                        <PatientPaymentPanel patientId={p._id} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Desktop Table Layout (>= md) */}
            <div
              className="hidden md:block rounded-[24px] lg:rounded-[28px] p-3 lg:p-4 border overflow-x-auto w-full"
              style={{ backgroundColor: ui.card, borderColor: ui.border }}
            >
              <table className="w-full text-left text-sm">
                <thead>
                  <tr
                    className="text-xs opacity-55 border-b"
                    style={{ borderColor: ui.border }}
                  >
                    <th className="px-3 pb-3 font-medium w-12 text-center">
                      Select
                    </th>
                    <th className="px-3 pb-3 font-medium">Patient Name</th>
                    <th className="px-3 pb-3 font-medium">MRN</th>
                    <th className="px-3 pb-3 font-medium">Gender</th>
                    <th className="px-3 pb-3 font-medium hidden lg:table-cell">
                      Contact
                    </th>
                    <th className="px-3 pb-3 font-medium">Status</th>
                    <th className="px-3 pb-3 font-medium text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPatients.map((p) => {
                    const isSelected = selectedPatientIds.includes(p._id);
                    const isExpanded = expandedPatientId === p._id;
                    const st =
                      STATUS_STYLE[p.status as string] || STATUS_STYLE.inactive;
                    const email = resolvePatientEmail(
                      p as unknown as Record<string, unknown>,
                    );

                    return (
                      <React.Fragment key={p._id}>
                        <tr
                          onClick={() => toggleSelectPatient(p._id)}
                          className={`cursor-pointer transition border-b last:border-0 ${
                            isSelected
                              ? "bg-black/[0.04] dark:bg-white/[0.06]"
                              : "hover:bg-black/[0.02] dark:hover:bg-white/[0.03]"
                          }`}
                          style={{
                            borderColor: isExpanded ? "transparent" : ui.border,
                          }}
                        >
                          <td className="px-3 py-3.5 text-center">
                            <div
                              className="h-5 w-5 rounded-lg border mx-auto flex items-center justify-center transition"
                              style={{
                                backgroundColor: isSelected
                                  ? PRIMARY_COLOR
                                  : "transparent",
                                borderColor: isSelected
                                  ? PRIMARY_COLOR
                                  : ui.border,
                                color: isSelected ? "#fff" : "transparent",
                              }}
                            >
                              <CheckCircle2 size={14} />
                            </div>
                          </td>

                          <td className="px-3 py-3.5">
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className="flex h-9 w-9 items-center justify-center rounded-xl font-bold text-xs shrink-0 text-white"
                                style={{ backgroundColor: PRIMARY_COLOR }}
                              >
                                {p.firstName?.[0]}
                                {p.lastName?.[0]}
                              </div>
                              <div className="min-w-0">
                                <p className="font-semibold text-xs truncate">
                                  {p.firstName}{" "}
                                  {p.middleName ? `${p.middleName} ` : ""}
                                  {p.lastName}
                                </p>
                                {email && (
                                  <p className="text-[11px] opacity-55 truncate">
                                    {email}
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="px-3 py-3.5">
                            <span
                              className="rounded-full px-2.5 py-1 font-mono text-[11px] inline-block whitespace-nowrap"
                              style={{ backgroundColor: ui.inner }}
                            >
                              {p.mrn || "—"}
                            </span>
                          </td>

                          <td className="px-3 py-3.5 text-xs capitalize opacity-75 whitespace-nowrap">
                            {p.gender || "—"}
                          </td>

                          <td className="px-3 py-3.5 text-xs opacity-65 hidden lg:table-cell whitespace-nowrap">
                            {[p.countryCode, p.phone]
                              .filter(Boolean)
                              .join(" ") || "—"}
                          </td>

                          <td className="px-3 py-3.5">
                            <span
                              className="rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize inline-block whitespace-nowrap"
                              style={{
                                color: st.color,
                                backgroundColor: st.bg,
                              }}
                            >
                              {p.status || "active"}
                            </span>
                          </td>

                          <td className="px-3 py-3.5 text-right">
                            <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setExpandedPatientId(
                                    isExpanded ? null : p._id,
                                  );
                                }}
                                className="inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold border transition hover:opacity-85 whitespace-nowrap"
                                style={{
                                  backgroundColor: isExpanded
                                    ? PRIMARY_COLOR
                                    : ui.inner,
                                  borderColor: isExpanded
                                    ? PRIMARY_COLOR
                                    : ui.border,
                                  color: isExpanded ? "#fff" : ui.text,
                                }}
                              >
                                <Wallet size={12} />
                                <span>Payment status</span>
                                <ChevronDown
                                  size={12}
                                  className="transition-transform"
                                  style={{
                                    transform: isExpanded
                                      ? "rotate(180deg)"
                                      : undefined,
                                  }}
                                />
                              </button>

                              <Link
                                href={`/dashboard/patients/${p._id}`}
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold border transition hover:opacity-85 whitespace-nowrap"
                                style={{
                                  backgroundColor: ui.inner,
                                  borderColor: ui.border,
                                }}
                              >
                                <span>View Details</span>
                                <ExternalLink size={12} />
                              </Link>
                            </div>
                          </td>
                        </tr>

                        {isExpanded && (
                          <tr
                            className="border-b last:border-0"
                            style={{ borderColor: ui.border }}
                          >
                            <td colSpan={7} className="p-0">
                              <PatientPaymentPanel patientId={p._id} />
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {facilityId && (
        <ConsultationPaymentGateModal
          open={gateOpen}
          patients={selectedPatients}
          facilityId={facilityId}
          onClose={() => setGateOpen(false)}
          onAllCleared={() => {
            setGateOpen(false);
            goToDestination();
          }}
        />
      )}
    </div>
  );
}
