"use client";

import { useEffect, useState } from "react";
import Link from "@/components/access/guarded-link";
import { useRouter } from "next/navigation";
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Loader2,
  Plus,
  Search,
  Trash2,
  UserCheck,
  UserMinus,
  Users,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/api/hooks";
import {
  bulkDeletePatients,
  deletePatient,
  fetchMyFacilities,
  fetchPatients,
} from "@/api/slices";
import { useTheme } from "@/contexts/theme-context";
import { PRIMARY_COLOR } from "@/constants/colors";
import { CustomDropdown, ToggleSwitch } from "@/components/ui/items";
import { UserAvatar } from "@/components/ui";
import DarkBlurOverlayLoader from "@/components/atoms/loaders/DarkBlurOverlayLoader";
import PageGuide, { GuideItem } from "@/components/ui/PageGuide";
import ConfirmModal from "@/components/ui/ConfirmModal";
import { useToast } from "@/contexts/toast-context";
import { storeGet, storeSet } from "@/utils/browser-store";

type UI = {
  isDark: boolean;
  page: string;
  card: string;
  inner: string;
  text: string;
  border: string;
};

const STATUS_STYLE: Record<string, { color: string; bg: string }> = {
  active: { color: "#059669", bg: "rgba(16,185,129,0.14)" },
  inactive: { color: "#6b7280", bg: "rgba(107,114,128,0.16)" },
  discharged: { color: "#d97706", bg: "rgba(245,158,11,0.16)" },
};

function calculateAge(dateOfBirth?: string | Date): number | null {
  if (!dateOfBirth) return null;
  const dob = new Date(dateOfBirth);
  if (isNaN(dob.getTime())) return null;
  const diff = Date.now() - dob.getTime();
  const ageDate = new Date(diff);
  return Math.abs(ageDate.getUTCFullYear() - 1970);
}

function SummaryCard({
  icon: Icon,
  label,
  value,
  color,
  ui,
}: {
  icon: any;
  label: string;
  value: number;
  color: string;
  ui: UI;
}) {
  return (
    <div
      className="flex items-center gap-4 rounded-[28px] p-5"
      style={{ backgroundColor: ui.card }}
    >
      <span
        className="flex h-12 w-12 items-center justify-center rounded-2xl"
        style={{ backgroundColor: ui.inner, color }}
      >
        <Icon size={20} />
      </span>
      <div>
        <p className="text-xs opacity-60">{label}</p>
        <p className="text-3xl font-medium leading-tight tracking-tight">
          {value}
        </p>
      </div>
    </div>
  );
}

export default function PatientDirectoryPage() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { theme, colors } = useTheme();
  const isDark = theme === "dark";
  const border = colors?.text + 12;

  const ui: UI = {
    isDark,
    page: colors.bg,
    card: colors.shadeBg,
    inner: colors.shadeBgSecond,
    text: colors.text,
    border,
  };

  const {
    activeFacilityId,
    activeFacility,
    loading: facilitiesLoading,
  } = useAppSelector((s) => s.facilities);
  const {
    list: reduxList,
    listLoading,
    meta,
  } = useAppSelector((s) => s.patients);

  const [cachedPatients, setCachedPatients] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [genderFilter, setGenderFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [ageFilter, setAgeFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const limit = 10;

  const { showToast } = useToast();

  // ── Delete (single & bulk) ────────────────────────────────────────────────
  // Selection mode is OFF by default — the per-row checkbox column and the bulk action bar only
  // ever appear after the "Select to delete" toggle (top-right of the title row) is switched on.
  // Turning it off clears whatever was selected, for a clean re-entry next time.
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [deleteBusy, setDeleteBusy] = useState(false);

  function toggleSelectMode(on: boolean) {
    setSelectMode(on);
    if (!on) setSelectedIds(new Set());
  }
  const [confirmState, setConfirmState] = useState<{
    mode: "single" | "bulk";
    patientIds: string[];
    patientLabel?: string;
    force: boolean;
    blockers?: string[];
  } | null>(null);

  function toggleSelected(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectAll(ids: string[]) {
    setSelectedIds((prev) => {
      const allSelected = ids.length > 0 && ids.every((id) => prev.has(id));
      return allSelected ? new Set() : new Set(ids);
    });
  }

  function requestDelete(patientId: string, label: string) {
    setConfirmState({
      mode: "single",
      patientIds: [patientId],
      patientLabel: label,
      force: false,
    });
  }

  function requestBulkDelete() {
    if (selectedIds.size === 0) return;
    setConfirmState({
      mode: "bulk",
      patientIds: [...selectedIds],
      force: false,
    });
  }

  async function handleConfirmDelete() {
    if (!confirmState || !activeFacilityId) return;
    setDeleteBusy(true);
    try {
      if (confirmState.mode === "single") {
        const res = await dispatch(
          deletePatient({
            facilityId: activeFacilityId,
            patientId: confirmState.patientIds[0],
            force: confirmState.force,
          })
        );
        if (deletePatient.fulfilled.match(res)) {
          showToast("Patient deleted.", "success");
          setSelectedIds((prev) => {
            const next = new Set(prev);
            next.delete(confirmState.patientIds[0]);
            return next;
          });
          setConfirmState(null);
        } else {
          // The backend returns a 409 with `code: "PATIENT_HAS_ACTIVE_RECORDS"` and a `blockers` list
          // when a delete is attempted without `force` and the patient has open consultations or
          // unpaid invoices — surface those and let the user explicitly retry with force.
          const payload = res.payload as
            | { message?: string; code?: string; blockers?: string[] }
            | undefined;
          if (payload?.code === "PATIENT_HAS_ACTIVE_RECORDS" && payload.blockers?.length) {
            setConfirmState({ ...confirmState, force: true, blockers: payload.blockers });
          } else {
            showToast(payload?.message || "Could not delete patient", "error");
            setConfirmState(null);
          }
        }
      } else {
        const res = await dispatch(
          bulkDeletePatients({
            facilityId: activeFacilityId,
            patientIds: confirmState.patientIds,
            force: confirmState.force,
          })
        );
        if (bulkDeletePatients.fulfilled.match(res)) {
          const { deletedCount, failedCount, results } = res.payload.data;
          if (failedCount === 0) {
            showToast(
              `${deletedCount} patient${deletedCount === 1 ? "" : "s"} deleted.`,
              "success"
            );
            setConfirmState(null);
          } else {
            const blockers = results
              .filter((r) => !r.success)
              .map((r) => r.message);
            setConfirmState((prev) =>
              prev ? { ...prev, blockers, force: true } : prev
            );
            showToast(
              `${deletedCount} deleted, ${failedCount} could not be deleted.`,
              failedCount > 0 && deletedCount === 0 ? "error" : "success"
            );
          }
          setSelectedIds((prev) => {
            const next = new Set(prev);
            for (const r of results) {
              if (r.success) next.delete(r.patientId);
            }
            return next;
          });
        } else {
          showToast(String(res.payload), "error");
        }
      }
    } finally {
      setDeleteBusy(false);
    }
  }

  // Define page-specific guide hints here
  const patientDirectoryGuideItems: GuideItem[] = [
    {
      title: "Searching Patients",
      description:
        "Use the search bar at the top to instantly query patients by full name, Medical Record Number (MRN), or phone number.",
    },
    {
      title: "Filtering & Categorizing",
      description:
        "Filter records effortlessly by Gender, Age group (Child, Teen, Adult), or active/discharged status using the dropdowns.",
    },
    {
      title: "Viewing Patient Profiles",
      description:
        "Click anywhere on a patient table row to open their comprehensive EMR file, consultation history, and vitals.",
    },
    {
      title: "Registering New Patients",
      description: (
        <>
          Click the top-right{" "}
          <span className="font-semibold text-primary">Register Patient</span>{" "}
          button to add a new admission or client profile into the active
          hospital.
        </>
      ),
    },
  ];

  useEffect(() => {
    dispatch(fetchMyFacilities());
  }, [dispatch]);

  // Load cached patients on facility change
  useEffect(() => {
    if (!activeFacilityId) return;
    const cacheKey = `cached_patients_${activeFacilityId}`;
    let off = false;
    void storeGet<string>(cacheKey).then((saved) => {
      if (off || !saved) return;
      try {
        setCachedPatients(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse patient cache", e);
      }
    });
    return () => {
      off = true;
    };
  }, [activeFacilityId]);

  // Fetch fresh data with pagination & filters
  useEffect(() => {
    if (!activeFacilityId) return;
    dispatch(
      fetchPatients({
        facilityId: activeFacilityId,
        page: currentPage,
        limit,
        status: statusFilter !== "all" ? statusFilter : undefined,
        search: search.trim() ? search.trim() : undefined,
      })
    );
  }, [dispatch, activeFacilityId, currentPage, statusFilter, search]);

  // Sync Redux list to local cache
  useEffect(() => {
    if (!activeFacilityId || !reduxList.length) return;
    setCachedPatients(reduxList);
    const cacheKey = `cached_patients_${activeFacilityId}`;
    void storeSet(cacheKey, JSON.stringify(reduxList));
  }, [reduxList, activeFacilityId]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, statusFilter, ageFilter]);

  const displayList = reduxList.length > 0 ? reduxList : cachedPatients;

  // Local client-side filtering for gender & age categories
  const filteredList = displayList.filter((p) => {
    if (genderFilter !== "all" && p.gender !== genderFilter) return false;

    if (ageFilter !== "all") {
      const age = calculateAge(p.dateOfBirth);
      if (age === null) return false;
      if (ageFilter === "child" && age >= 13) return false;
      if (ageFilter === "teen" && (age < 13 || age > 19)) return false;
      if (ageFilter === "adult" && age < 20) return false;
    }

    return true;
  });

  const totalItems = meta?.total ?? filteredList.length;
  const totalPages = Math.ceil(totalItems / limit) || 1;

  const isInitialLoading = facilitiesLoading || listLoading;
  if (!isInitialLoading && !activeFacilityId) {
    return (
      <div
        className="max-w-lg mx-auto px-4 py-16 text-center"
        style={{ color: colors.text }}
      >
        <Building2 className="mx-auto opacity-30 mb-3" size={32} />
        <p className="font-bold">Select a hospital first</p>
      </div>
    );
  }

  const total = totalItems;
  const activeCount = filteredList.filter((p) => p.status === "active").length;
  const dischargedCount = filteredList.filter(
    (p) => p.status === "discharged"
  ).length;

  return (
    <div
      className={`mx-auto transition-all duration-300 ${
        showGuideModal ? "max-w-7xl" : "max-w-5xl"
      }`}
    >
      <div
        className={`grid grid-cols-1 ${
          showGuideModal ? "lg:grid-cols-3" : "lg:grid-cols-1"
        } gap-6`}
      >
        {/* Main Directory Container (takes 2/3 cols when guide is open) */}
        <div
          className={`relative rounded-[32px] sm:p-4 space-y-5 ${
            showGuideModal ? "lg:col-span-2" : "lg:col-span-1"
          }`}
          style={{ color: ui.text }}
        >
          {listLoading && displayList.length === 0 && (
            <DarkBlurOverlayLoader text="Loading patients..." />
          )}

          {/* Title row */}
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="mb-1 text-xs opacity-60">
                {activeFacility?.name || "EMR Hospital"}
              </p>
              <div className="flex items-center gap-2">
                <h1 className="text-3xl sm:text-4xl font-normal tracking-tight">
                  Patient directory
                </h1>
              </div>
              {/* Guide hint toggle */}
              <button
                onClick={() => setShowGuideModal(!showGuideModal)}
                className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium transition hover:opacity-80 text-left"
                style={{ color: PRIMARY_COLOR }}
              >
                <HelpCircle size={13} />
                {showGuideModal
                  ? "Hide guide & details"
                  : "New here? Click to view full guide & details"}
              </button>
            </div>
            <div className="flex flex-col items-end gap-2">
              <Link
                href="/dashboard/patients/register"
                className="inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-semibold text-white transition hover:opacity-90"
                style={{ backgroundColor: PRIMARY_COLOR }}
              >
                <Plus size={14} /> Register patient
              </Link>
              <div
                className="flex items-center gap-2 rounded-full px-3 py-1.5"
                style={{ backgroundColor: ui.card }}
              >
                <Trash2 size={13} className="opacity-50" />
                <ToggleSwitch
                  checked={selectMode}
                  onChange={toggleSelectMode}
                  label="Select to delete"
                />
              </div>
            </div>
          </div>

          {/* Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <SummaryCard
              icon={Users}
              label="Patients in list"
              value={total}
              color={PRIMARY_COLOR}
              ui={ui}
            />
            <SummaryCard
              icon={UserCheck}
              label="Active"
              value={activeCount}
              color="#10b981"
              ui={ui}
            />
            <SummaryCard
              icon={UserMinus}
              label="Discharged"
              value={dischargedCount}
              color="#f59e0b"
              ui={ui}
            />
          </div>

          {/* Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div
              className="flex items-center gap-2.5 rounded-full px-4 py-3 sm:col-span-4 border transition focus-within:border-primary/50"
              style={{ backgroundColor: ui.card, borderColor: ui.border }}
            >
              <Search size={15} className="opacity-50 shrink-0" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, MRN, phone…"
                className="w-full bg-transparent text-sm outline-none"
                style={{ color: ui.text }}
              />
            </div>
            <CustomDropdown
              value={genderFilter}
              options={[
                { label: "All Genders", value: "all" },
                { label: "Male", value: "male" },
                { label: "Female", value: "female" },
                { label: "Other", value: "other" },
              ]}
              onChange={(val) => setGenderFilter(val)}
              placeholder="Filter by gender..."
              isDark={isDark}
              colors={colors}
              border={border}
            />
            <CustomDropdown
              value={ageFilter}
              options={[
                { label: "All Ages", value: "all" },
                { label: "Child (< 13)", value: "child" },
                { label: "Teen (13 - 19)", value: "teen" },
                { label: "Adult (20+)", value: "adult" },
              ]}
              onChange={(val) => setAgeFilter(val)}
              placeholder="Filter by age..."
              isDark={isDark}
              colors={colors}
              border={border}
            />
            <CustomDropdown
              value={statusFilter}
              options={[
                { label: "All Statuses", value: "all" },
                { label: "Active", value: "active" },
                { label: "Inactive", value: "inactive" },
                { label: "Discharged", value: "discharged" },
              ]}
              onChange={(val) => setStatusFilter(val)}
              placeholder="Filter by status..."
              isDark={isDark}
              colors={colors}
              border={border}
            />
          </div>

          {/* Bulk action bar — only ever shown once "Select to delete" is switched on AND something is selected */}
          {selectMode && selectedIds.size > 0 && (
            <div
              className="flex flex-wrap items-center justify-between gap-3 rounded-full px-5 py-3"
              style={{ backgroundColor: ui.card }}
            >
              <span className="text-xs font-medium opacity-70">
                {selectedIds.size} patient{selectedIds.size === 1 ? "" : "s"} selected
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setSelectedIds(new Set())}
                  className="rounded-full px-4 py-2 text-xs font-medium opacity-70 transition hover:opacity-100"
                >
                  Clear selection
                </button>
                <button
                  onClick={requestBulkDelete}
                  className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90"
                  style={{ backgroundColor: "#dc2626" }}
                >
                  <Trash2 size={13} /> Delete selected
                </button>
              </div>
            </div>
          )}

          {/* Table Container */}
          <div
            className="rounded-[28px] p-3 sm:p-5 space-y-4"
            style={{ backgroundColor: ui.card }}
          >
            {listLoading && displayList.length === 0 ? (
              <div className="flex items-center justify-center gap-2 p-12 text-xs opacity-60">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading patients…
              </div>
            ) : filteredList.length === 0 ? (
              <div className="p-12 text-center text-sm opacity-60">
                No patients found matching your search or filters.
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr
                        className="text-xs opacity-50 border-b"
                        style={{ borderColor: ui.border }}
                      >
                        {selectMode && (
                          <th className="px-3 pb-3 w-8">
                            <input
                              type="checkbox"
                              aria-label="Select all patients on this page"
                              checked={
                                filteredList.length > 0 &&
                                filteredList.every((p) => selectedIds.has(String(p._id)))
                              }
                              onChange={() =>
                                toggleSelectAll(filteredList.map((p) => String(p._id)))
                              }
                              className="h-3.5 w-3.5 cursor-pointer align-middle"
                            />
                          </th>
                        )}
                        <th className="px-3 pb-3 font-medium">Patient</th>
                        <th className="px-3 pb-3 font-medium">MRN</th>
                        <th className="px-3 pb-3 font-medium hidden sm:table-cell">
                          Gender / Age
                        </th>
                        <th className="px-3 pb-3 font-medium hidden md:table-cell">
                          Contact
                        </th>
                        <th className="px-3 pb-3 font-medium">Status</th>
                        <th className="px-3 pb-3 w-16" />
                      </tr>
                    </thead>
                    <tbody>
                      {filteredList.map((p) => {
                        const st =
                          STATUS_STYLE[p.status as string] ||
                          STATUS_STYLE.inactive;
                        const age = calculateAge(p.dateOfBirth);
                        const pid = String(p._id);
                        return (
                          <tr
                            key={p._id || p.mrn}
                            onClick={() =>
                              router.push(`/dashboard/patients/${p._id}`)
                            }
                            className="cursor-pointer transition hover:bg-black/[0.03] dark:hover:bg-white/[0.04]"
                          >
                            {selectMode && (
                              <td
                                className="px-3 py-3.5"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <input
                                  type="checkbox"
                                  aria-label={`Select ${p.firstName} ${p.lastName}`}
                                  checked={selectedIds.has(pid)}
                                  onChange={() => toggleSelected(pid)}
                                  className="h-3.5 w-3.5 cursor-pointer align-middle"
                                />
                              </td>
                            )}
                            <td className="px-3 py-3.5">
                              <div className="flex items-center gap-3">
                                <UserAvatar user={p} size="sm" />
                                <Link
                                  href={`/dashboard/patients/${p._id}`}
                                  onClick={(e) => e.stopPropagation()}
                                  className="font-semibold hover:underline"
                                >
                                  {p.firstName} {p.lastName}
                                </Link>
                              </div>
                            </td>
                            <td className="px-3 py-3.5">
                              <span
                                className="rounded-full px-2.5 py-1 font-mono text-[11px]"
                                style={{ backgroundColor: ui.inner }}
                              >
                                {p.mrn}
                              </span>
                            </td>
                            <td className="px-3 py-3.5 text-xs capitalize hidden sm:table-cell opacity-70">
                              {p.gender || "—"}{" "}
                              {age !== null ? `(${age} yrs)` : ""}
                            </td>
                            <td className="px-3 py-3.5 text-xs opacity-60 hidden md:table-cell">
                              {[p.countryCode, p.phone]
                                .filter(Boolean)
                                .join(" ") ||
                                p.email ||
                                "—"}
                            </td>
                            <td className="px-3 py-3.5">
                              <span
                                className="rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize inline-block"
                                style={{
                                  color: st.color,
                                  backgroundColor: st.bg,
                                }}
                              >
                                {p.status || "—"}
                              </span>
                            </td>
                            <td className="px-3 py-3.5 text-right">
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    requestDelete(
                                      pid,
                                      `${p.firstName || ""} ${p.lastName || ""}`.trim() ||
                                        p.mrn ||
                                        "this patient"
                                    );
                                  }}
                                  title="Delete patient"
                                  className="rounded-lg p-1.5 opacity-40 transition hover:opacity-100 hover:text-[#dc2626]"
                                >
                                  <Trash2 size={14} />
                                </button>
                                <ChevronRight size={16} className="opacity-40" />
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                  <div
                    className="flex items-center justify-between pt-4 border-t text-xs"
                    style={{ borderColor: ui.border }}
                  >
                    <span className="opacity-60">
                      Showing {(currentPage - 1) * limit + 1} to{" "}
                      {Math.min(currentPage * limit, totalItems)} of{" "}
                      {totalItems} patients
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() =>
                          setCurrentPage((p) => Math.max(p - 1, 1))
                        }
                        disabled={currentPage === 1 || listLoading}
                        className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-medium transition disabled:opacity-30 hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                      >
                        <ChevronLeft size={14} /> Previous
                      </button>
                      <span className="px-2 font-medium opacity-80">
                        Page {currentPage} of {totalPages}
                      </span>
                      <button
                        onClick={() =>
                          setCurrentPage((p) => Math.min(p + 1, totalPages))
                        }
                        disabled={currentPage === totalPages || listLoading}
                        className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-medium transition disabled:opacity-30 hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                      >
                        Next <ChevronRight size={14} />
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Reusable Guide Component on the right (1/3 width) */}
        <PageGuide
          title="Directory Quick Guide"
          items={patientDirectoryGuideItems}
          isOpen={showGuideModal}
          onClose={() => setShowGuideModal(false)}
          ui={ui}
        />
      </div>

      <ConfirmModal
        open={!!confirmState}
        title={
          confirmState?.mode === "single"
            ? `Delete ${confirmState.patientLabel || "this patient"}?`
            : `Delete ${confirmState?.patientIds.length || 0} patients?`
        }
        description={
          confirmState?.blockers?.length ? (
            <>
              <span className="block mb-2 font-medium" style={{ color: "#dc2626" }}>
                {confirmState.mode === "single"
                  ? "This patient has active records:"
                  : "Some selected patients could not be deleted:"}
              </span>
              <ul className="list-disc pl-4 space-y-0.5 text-xs opacity-80">
                {confirmState.blockers.map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
              <span className="block mt-2 text-xs opacity-70">
                Delete anyway? This cannot be undone.
              </span>
            </>
          ) : confirmState?.mode === "single" ? (
            "This will remove the patient from the directory. This cannot be undone."
          ) : (
            "This will remove the selected patients from the directory. This cannot be undone."
          )
        }
        confirmLabel={confirmState?.blockers?.length ? "Delete anyway" : "Delete"}
        cancelLabel="Cancel"
        danger
        busy={deleteBusy}
        isDark={isDark}
        colors={colors}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
