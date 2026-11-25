"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "@/components/access/guarded-link";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  Search,
  Stethoscope,
  Filter,
  Calendar,
  RefreshCw,
  Plus,
  LayoutList,
  LayoutGrid,
  X,
  ArrowUpRight,
  Clock,
  CheckCircle2,
  FileText,
  Eye,
  XCircle,
  Pencil,
  Loader2,
  Lock,
  AlertTriangle,
  FlaskConical,
  Pill,
  Paperclip,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/api/hooks";
import {
  fetchCompanyConsultations,
  updateConsultation,
  type ConsultationStatus,
} from "@/api/slices";
import { useTheme } from "@/contexts/theme-context";
import { PRIMARY_COLOR, getUI } from "@/constants/colors";
import {
  CustomDropdown,
  CustomPopupDatePicker,
  Toast,
  useToast,
} from "@/components/ui/items";
import DarkBlurOverlayLoader from "@/components/atoms/loaders/DarkBlurOverlayLoader";
import { useFacilityId } from "@/hooks/useFacilityId";
import { formatRecordedDate } from "@/utils/dateUtils";

import { Can } from "@/components/access/can";

type StatusFilterOption = "all" | ConsultationStatus;

interface PendingStatusUpdate {
  item: any;
  rowKey: string;
  facilityId: string;
  patientId: string;
  consultationId: string;
  patientName: string;
  consultationTitle: string;
  currentStatus: ConsultationStatus;
  nextStatus: ConsultationStatus;
}

const CONSULTATION_WINDOW_HOURS = 12;
const CONSULTATION_WINDOW_MS = CONSULTATION_WINDOW_HOURS * 3_600_000;
const CLOSED_REOPEN_GRACE_MINUTES = 15;
const CLOSED_REOPEN_GRACE_MS = CLOSED_REOPEN_GRACE_MINUTES * 60_000;

const STATUS_FILTERS: Array<{ value: StatusFilterOption; label: string }> = [
  { value: "all", label: "all" },
  { value: "open", label: "open" },
  { value: "inview", label: "inview" },
  { value: "completed", label: "completed" },
  { value: "cancelled", label: "cancelled" },
];

const STATUS_SELECT_OPTIONS: Array<{
  label: string;
  value: ConsultationStatus;
}> = [
  { label: "open", value: "open" },
  { label: "inview", value: "inview" },
  { label: "completed", value: "completed" },
  { label: "cancelled", value: "cancelled" },
];

function parseTimestamp(raw: any): number | null {
  if (!raw) return null;
  const ts = new Date(raw).getTime();
  return Number.isFinite(ts) ? ts : null;
}

function getConsultationStartMs(con: any, item?: any): number | null {
  return (
    parseTimestamp(con?.consultedAt) ??
    parseTimestamp(con?.createdAt) ??
    parseTimestamp(item?.createdAt)
  );
}

function isPastTwelveHours(
  startMs: number | null,
  nowMs = Date.now(),
): boolean {
  if (startMs == null) return false;
  return nowMs - startMs > CONSULTATION_WINDOW_MS;
}

function isCompletedRecord(con: any): boolean {
  return con?.status === "completed" || con?.queueStatus === "completed";
}

function isClosedPastReopenGrace(
  con: any,
  item?: any,
  nowMs = Date.now(),
): boolean {
  if (!isCompletedRecord(con)) return false;

  const closedAtMs =
    parseTimestamp(con?.completedAt) ?? getConsultationStartMs(con, item);
  if (closedAtMs == null) return true;

  return nowMs - closedAtMs > CLOSED_REOPEN_GRACE_MS;
}

function isCompletedPastTwelveHours(
  con: any,
  item?: any,
  nowMs = Date.now(),
): boolean {
  if (!isCompletedRecord(con)) return false;

  const anchorMs =
    parseTimestamp(con?.completedAt) ?? getConsultationStartMs(con, item);
  if (anchorMs == null) return false;

  return nowMs - anchorMs > CONSULTATION_WINDOW_MS;
}

function getConsultationKey(item: any, idx?: number): string {
  const con = item?.consultation;
  return String(
    con?._id ||
      con?.id ||
      item?.consultationId ||
      item?._id ||
      `${item?.patientId || "row"}-${idx ?? 0}`,
  );
}

function getEffectiveStatus(
  con: any,
  overrideStatus?: ConsultationStatus,
  item?: any,
  nowMs = Date.now(),
): ConsultationStatus {
  if (overrideStatus) {
    return overrideStatus;
  }
  if (con?.status === "cancelled" || con?.queueStatus === "cancelled") {
    return "cancelled";
  }
  if (isCompletedRecord(con)) {
    return "completed";
  }
  if (
    con?.paymentStatus !== "pending" &&
    isPastTwelveHours(getConsultationStartMs(con, item), nowMs)
  ) {
    return "cancelled";
  }
  if (con?.status === "inview" || con?.queueStatus === "attending") {
    return "inview";
  }
  return "open";
}

function getStatusLockReason(
  con: any,
  effectiveStatus: ConsultationStatus,
  item?: any,
  nowMs = Date.now(),
  targetStatus?: ConsultationStatus,
): string | null {
  if (
    effectiveStatus === "completed" &&
    targetStatus !== "completed" &&
    isClosedPastReopenGrace(con, item, nowMs)
  ) {
    return `Closed consultation cannot be reopened after ${CLOSED_REOPEN_GRACE_MINUTES} minutes.`;
  }
  if (
    effectiveStatus === "completed" &&
    isCompletedPastTwelveHours(con, item, nowMs)
  ) {
    return `Completed more than ${CONSULTATION_WINDOW_HOURS} hours ago — status updates are locked.`;
  }
  if (
    effectiveStatus === "cancelled" &&
    con?.status !== "cancelled" &&
    con?.queueStatus !== "cancelled" &&
    isPastTwelveHours(getConsultationStartMs(con, item), nowMs)
  ) {
    return `Auto-cancelled after ${CONSULTATION_WINDOW_HOURS} hours without completion.`;
  }
  if (isPastTwelveHours(getConsultationStartMs(con, item), nowMs)) {
    return `Past the ${CONSULTATION_WINDOW_HOURS}-hour consultation window.`;
  }
  return null;
}

function getStatusBadgeStyle(status: ConsultationStatus) {
  switch (status) {
    case "completed":
      return {
        bg: "rgba(16,185,129,0.14)",
        color: "#059669",
        dot: "#10b981",
      };
    case "inview":
      return {
        bg: "rgba(245,158,11,0.16)",
        color: "#d97706",
        dot: "#f59e0b",
      };
    case "cancelled":
      return {
        bg: "rgba(239,68,68,0.14)",
        color: "#dc2626",
        dot: "#ef4444",
      };
    case "open":
    default:
      return {
        bg: "rgba(59,130,246,0.14)",
        color: "#3b82f6",
        dot: "#3b82f6",
      };
  }
}

function StatusIcon({ status }: { status: ConsultationStatus }) {
  switch (status) {
    case "completed":
      return <CheckCircle2 size={10} />;
    case "inview":
      return <Eye size={10} />;
    case "cancelled":
      return <XCircle size={10} />;
    case "open":
    default:
      return <Clock size={10} />;
  }
}

export default function AllConsultationsPage() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { theme, colors } = useTheme();
  const isDark = theme === "dark";
  const border = isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.08)";
  const ui = getUI(isDark, colors, border);
  const { toasts, showToast, removeToast } = useToast();

  const { facilityId, activeFacility, facilitiesLoading } = useFacilityId();
  const { companyConsultations, companyConsultationsLoading } = useAppSelector(
    (s) => s.patients,
  );

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilterOption>("all");
  const [activeOnly, setActiveOnly] = useState<boolean>(false);
  const [hasTestsFilter, setHasTestsFilter] = useState<boolean>(false);
  const [hasDrugsFilter, setHasDrugsFilter] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<"list" | "grid">("grid");
  const [isEditingStatuses, setIsEditingStatuses] = useState<boolean>(false);
  const [updatingKey, setUpdatingKey] = useState<string | null>(null);
  const [pendingStatusUpdate, setPendingStatusUpdate] =
    useState<PendingStatusUpdate | null>(null);
  const [statusOverrides, setStatusOverrides] = useState<
    Record<string, ConsultationStatus>
  >({});
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Date filter initialized as empty string to show all records by default
  const [selectedDate, setSelectedDate] = useState<string>("");

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 15_000);
    return () => window.clearInterval(timer);
  }, []);

  const loadConsultations = () => {
    if (!facilityId) return;
    setNowMs(Date.now());
    dispatch(
      fetchCompanyConsultations({
        facilityId,
        active: activeOnly ? true : undefined,
        status: statusFilter !== "all" ? statusFilter : undefined,
        hasTests: hasTestsFilter ? true : undefined,
        hasDrugs: hasDrugsFilter ? true : undefined,
      }),
    );
  };

  // Fetch consultations on mount or filter change
  useEffect(() => {
    loadConsultations();
  }, [
    dispatch,
    facilityId,
    activeOnly,
    statusFilter,
    hasTestsFilter,
    hasDrugsFilter,
  ]);

  // Clear local overrides once fresh server data reflects the updated status
  useEffect(() => {
    if (!companyConsultations?.length) return;
    setStatusOverrides((prev) => {
      const keys = Object.keys(prev);
      if (keys.length === 0) return prev;
      const next = { ...prev };
      companyConsultations.forEach((item: any, idx: number) => {
        const key = getConsultationKey(item, idx);
        const serverStatus = getEffectiveStatus(
          item?.consultation,
          undefined,
          item,
          nowMs,
        );
        if (next[key] === serverStatus) {
          delete next[key];
        }
      });
      return next;
    });
  }, [companyConsultations, nowMs]);

  const executeStatusUpdate = async (pending: PendingStatusUpdate) => {
    const currentNow = Date.now();
    setNowMs(currentNow);

    const {
      item,
      rowKey,
      facilityId: targetFacilityId,
      patientId,
      consultationId,
      currentStatus,
      nextStatus,
    } = pending;

    const con = item?.consultation || item;
    const lockReason = getStatusLockReason(
      con,
      currentStatus,
      item,
      currentNow,
      nextStatus,
    );
    if (lockReason) {
      setPendingStatusUpdate(null);
      showToast({
        message: lockReason,
        type: "error",
      });
      return;
    }

    setPendingStatusUpdate(null);
    setStatusOverrides((prev) => ({ ...prev, [rowKey]: nextStatus }));
    setUpdatingKey(rowKey);

    try {
      await dispatch(
        updateConsultation({
          facilityId: targetFacilityId,
          patientId,
          consultationId,
          payload: { status: nextStatus },
        }),
      ).unwrap();

      showToast({
        message: `Status updated to ${nextStatus.toUpperCase()}`,
        type: "success",
      });

      await dispatch(
        fetchCompanyConsultations({
          facilityId: targetFacilityId,
          active: activeOnly ? true : undefined,
          status: statusFilter !== "all" ? statusFilter : undefined,
          hasTests: hasTestsFilter ? true : undefined,
          hasDrugs: hasDrugsFilter ? true : undefined,
        }),
      );
    } catch (err: any) {
      setStatusOverrides((prev) => ({ ...prev, [rowKey]: currentStatus }));
      const msg =
        typeof err === "string"
          ? err
          : err?.message || "Failed to update consultation status.";
      showToast({
        message: msg,
        type: "error",
      });
    } finally {
      setUpdatingKey(null);
    }
  };

  const handleStatusChange = (
    item: any,
    rowKey: string,
    nextStatusVal: string,
  ) => {
    const currentNow = Date.now();
    setNowMs(currentNow);

    const nextStatus = nextStatusVal as ConsultationStatus;
    const con = item?.consultation || item;
    const consultationId = String(
      con?._id || con?.id || item?.consultationId || "",
    );
    const patientId = String(item?.patientId || con?.patientId || "");

    const currentStatus = getEffectiveStatus(
      con,
      statusOverrides[rowKey],
      item,
      currentNow,
    );
    if (currentStatus === nextStatus) return;

    const lockReason = getStatusLockReason(
      con,
      currentStatus,
      item,
      currentNow,
      nextStatus,
    );
    if (lockReason) {
      showToast({
        message: lockReason,
        type: "error",
      });
      return;
    }

    if (!facilityId || !patientId || !consultationId) {
      showToast({
        message: "Missing consultation or patient ID to update status.",
        type: "error",
      });
      return;
    }

    setPendingStatusUpdate({
      item,
      rowKey,
      facilityId,
      patientId,
      consultationId,
      patientName: item?.patientName || "Patient",
      consultationTitle: con?.title || "General Consultation",
      currentStatus,
      nextStatus,
    });
  };

  const renderStatusBadge = (
    status: ConsultationStatus,
    isUpdating = false,
    lockedReason: string | null = null,
  ) => {
    const badge = getStatusBadgeStyle(status);
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider shrink-0"
        style={{
          backgroundColor: badge.bg,
          color: badge.color,
        }}
        title={lockedReason || undefined}
      >
        {isUpdating ? (
          <Loader2 size={10} className="animate-spin" />
        ) : (
          <StatusIcon status={status} />
        )}
        {status}
        {lockedReason && <Lock size={9} className="opacity-75" />}
      </span>
    );
  };

  const renderStatusControl = (
    item: any,
    rowKey: string,
    status: ConsultationStatus,
  ) => {
    const con = item?.consultation || item;
    const isItemUpdating = updatingKey === rowKey;
    const lockReason = getStatusLockReason(con, status, item, nowMs);

    if (!isEditingStatuses) {
      return renderStatusBadge(status, isItemUpdating, lockReason);
    }

    if (lockReason) {
      return (
        <div
          className="inline-flex items-center gap-1.5 shrink-0"
          title={lockReason}
        >
          {renderStatusBadge(status, isItemUpdating, lockReason)}
        </div>
      );
    }

    return (
      <Can
        perm="consultations.write"
        fallback={renderStatusBadge(status, isItemUpdating, lockReason)}
      >
        <div className="flex items-center justify-end gap-1.5 shrink-0">
          <div className="w-36 shrink-0">
            <CustomDropdown
              value={status}
              options={STATUS_SELECT_OPTIONS}
              onChange={(val) => {
                if (!isItemUpdating) {
                  handleStatusChange(item, rowKey, val);
                }
              }}
              isDark={isDark}
              colors={{
                ...colors,
                shadeBg: ui.inner,
                text: ui.text,
              }}
              border={border}
            />
          </div>
          {isItemUpdating && (
            <Loader2
              size={14}
              className="animate-spin shrink-0"
              style={{ color: PRIMARY_COLOR }}
            />
          )}
        </div>
      </Can>
    );
  };

  const companyDisplayName = activeFacility?.name || "Company Laboratory";

  // Filter local search and date selection across patient names, MRN, consultation titles, and dates
  const filteredConsultations = useMemo(() => {
    if (!companyConsultations) return [];

    return companyConsultations
      .map((item: any, idx: number) => ({
        item,
        rowKey: getConsultationKey(item, idx),
      }))
      .filter(({ item, rowKey }) => {
        const con = item.consultation || item;
        const effectiveStatus = getEffectiveStatus(
          con,
          statusOverrides[rowKey],
          item,
          nowMs,
        );

        if (statusFilter !== "all" && effectiveStatus !== statusFilter) {
          return false;
        }

        // Date filtering logic (optional)
        if (selectedDate) {
          const consultedAtRaw = con.consultedAt || item.createdAt;
          if (!consultedAtRaw) return false;
          const recordDateStr = new Date(consultedAtRaw)
            .toISOString()
            .split("T")[0];
          const filterDateStr = selectedDate.split("T")[0];
          if (recordDateStr !== filterDateStr) return false;
        }

        // Search query filtering logic
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const patientName = (item.patientName || "").toLowerCase();
          const mrn = (item.patientMrn || "").toLowerCase();
          const title = (con?.title || "").toLowerCase();
          const diagnosis = (con?.diagnosis || "").toLowerCase();

          if (
            !patientName.includes(q) &&
            !mrn.includes(q) &&
            !title.includes(q) &&
            !diagnosis.includes(q)
          ) {
            return false;
          }
        }

        return true;
      });
  }, [
    companyConsultations,
    statusFilter,
    searchQuery,
    selectedDate,
    statusOverrides,
    nowMs,
  ]);

  const nextBadgeStyle = pendingStatusUpdate
    ? getStatusBadgeStyle(pendingStatusUpdate.nextStatus)
    : null;

  return (
    <div className="mx-auto max-w-7xl w-full px-2 sm:px-4 py-4 sm:py-6">
      {(companyConsultationsLoading || facilitiesLoading) &&
        (!companyConsultations || companyConsultations.length === 0) && (
          <DarkBlurOverlayLoader text="Loading company consultations..." />
        )}

      <div
        className="space-y-6 w-full"
        style={{ backgroundColor: colors.shadeBgSecond, color: ui.text }}
      >
        {/* Breadcrumb & Top Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 opacity-70 truncate pr-2">
            <Link
              href="/dashboard/patients"
              className="hover:opacity-100 shrink-0"
            >
              Patients
            </Link>
            <ChevronRight size={12} className="shrink-0" />
            <span className="font-semibold shrink-0">All Consultations</span>
          </div>
          <div className="flex items-center gap-2">
            <Can path={"/dashboard/consultations/queue"}>
              <button
                type="button"
                onClick={() => router.push("/dashboard/consultations/queue")}
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition hover:opacity-90 border"
                style={{ borderColor: ui.border, color: ui.text }}
              >
                <Stethoscope size={14} /> Doctor Queue
              </button>
            </Can>
            <Can path={"/dashboard/consultations/patients"}>
              <button
                type="button"
                onClick={() => router.push("/dashboard/consultations/patients")}
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold text-white transition hover:opacity-90"
                style={{ backgroundColor: PRIMARY_COLOR }}
              >
                <Plus size={14} /> New Consultation
              </button>
            </Can>
            <button
              type="button"
              onClick={loadConsultations}
              className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition hover:opacity-90 border"
              style={{
                backgroundColor: ui.card,
                borderColor: ui.border,
                color: ui.text,
              }}
            >
              <RefreshCw size={12} /> Refresh
            </button>
          </div>
        </div>

        {/* Header Banner */}
        <div
          className="rounded-[28px] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 border"
          style={{ backgroundColor: ui.card, borderColor: ui.border }}
        >
          <div className="flex items-center gap-3.5">
            <span
              className="flex h-12 w-12 items-center justify-center rounded-2xl shrink-0"
              style={{ backgroundColor: ui.inner, color: PRIMARY_COLOR }}
            >
              <Stethoscope size={24} />
            </span>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
                Consultations Directory
              </h1>
              <p className="text-xs opacity-60 mt-0.5">
                {companyDisplayName} · Showing{" "}
                <span className="font-semibold">
                  {filteredConsultations.length}
                </span>{" "}
                of {companyConsultations?.length || 0} total records · 15m close
                lock · 12h window
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* List / Grid View Toggle */}
            <div
              className="flex items-center rounded-full p-1 border"
              style={{ backgroundColor: ui.inner, borderColor: ui.border }}
            >
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition"
                style={{
                  backgroundColor:
                    viewMode === "list" ? PRIMARY_COLOR : "transparent",
                  color: viewMode === "list" ? "#fff" : ui.text,
                }}
              >
                <LayoutList size={13} /> List
              </button>
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition"
                style={{
                  backgroundColor:
                    viewMode === "grid" ? PRIMARY_COLOR : "transparent",
                  color: viewMode === "grid" ? "#fff" : ui.text,
                }}
              >
                <LayoutGrid size={13} /> Grid
              </button>
            </div>

            {/* Edit Statuses Toggle */}
            <Can perm="consultations.write">
              <button
                type="button"
                onClick={() => setIsEditingStatuses((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition border outline-none"
                style={{
                  backgroundColor: isEditingStatuses ? PRIMARY_COLOR : ui.inner,
                  borderColor: isEditingStatuses ? PRIMARY_COLOR : ui.border,
                  color: isEditingStatuses ? "#fff" : ui.text,
                }}
              >
                <Pencil size={13} />
                {isEditingStatuses ? "Done Editing" : "Edit"}
              </button>
            </Can>

            {/* Quick Active Toggle Button */}
            <button
              type="button"
              onClick={() => setActiveOnly(!activeOnly)}
              className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition border outline-none"
              style={{
                backgroundColor: activeOnly ? PRIMARY_COLOR : ui.inner,
                borderColor: activeOnly ? PRIMARY_COLOR : ui.border,
                color: activeOnly ? "#fff" : ui.text,
              }}
            >
              <Filter size={14} />
              {activeOnly ? "Active Only" : "Filter Active"}
            </button>
          </div>
        </div>

        {/* Search & Date Picker */}
        <div className="space-y-3">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            {/* Search Input */}
            <div
              className="lg:col-span-8 rounded-[22px] px-4 py-3 flex items-center gap-3 border"
              style={{ backgroundColor: ui.card, borderColor: ui.border }}
            >
              <Search size={16} className="opacity-40 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by patient name, MRN, consultation title, or diagnosis..."
                className="w-full bg-transparent text-xs outline-none"
                style={{ color: ui.text }}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="opacity-40 hover:opacity-100 text-xs shrink-0"
                >
                  Clear
                </button>
              )}
            </div>

            {/* Date Picker */}
            <div className="lg:col-span-4 flex items-center gap-2">
              <div className="flex-1">
                <CustomPopupDatePicker
                  label=""
                  value={selectedDate}
                  onChange={(val) => setSelectedDate(val)}
                  border={ui.border}
                  colors={colors}
                  isDark={isDark}
                  placeholder="All Dates (Optional filter)"
                />
              </div>
              {selectedDate && (
                <button
                  type="button"
                  onClick={() => setSelectedDate("")}
                  className="rounded-xl px-3 py-3 text-xs font-semibold border transition hover:opacity-80 shrink-0 flex items-center gap-1"
                  style={{
                    backgroundColor: ui.card,
                    borderColor: ui.border,
                    color: ui.text,
                  }}
                  title="Clear date filter"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>

          {/* Status & Category Filter Chips */}
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
            <span className="opacity-60 font-medium mr-1">Status:</span>
            {STATUS_FILTERS.map((st) => (
              <button
                key={st.value}
                type="button"
                onClick={() => setStatusFilter(st.value)}
                className="rounded-full px-3.5 py-1 text-[11px] font-medium capitalize transition border"
                style={{
                  backgroundColor:
                    statusFilter === st.value ? PRIMARY_COLOR : ui.card,
                  borderColor:
                    statusFilter === st.value ? PRIMARY_COLOR : ui.border,
                  color: statusFilter === st.value ? "#fff" : ui.text,
                }}
              >
                {st.label}
              </button>
            ))}

            <div className="h-4 w-px bg-black/10 dark:bg-white/10 mx-2" />

            <button
              type="button"
              onClick={() => setHasTestsFilter(!hasTestsFilter)}
              className="rounded-full px-3.5 py-1 text-[11px] font-medium transition border"
              style={{
                backgroundColor: hasTestsFilter ? PRIMARY_COLOR : ui.card,
                borderColor: hasTestsFilter ? PRIMARY_COLOR : ui.border,
                color: hasTestsFilter ? "#fff" : ui.text,
              }}
            >
              Has Lab Tests
            </button>
            <button
              type="button"
              onClick={() => setHasDrugsFilter(!hasDrugsFilter)}
              className="rounded-full px-3.5 py-1 text-[11px] font-medium transition border"
              style={{
                backgroundColor: hasDrugsFilter ? PRIMARY_COLOR : ui.card,
                borderColor: hasDrugsFilter ? PRIMARY_COLOR : ui.border,
                color: hasDrugsFilter ? "#fff" : ui.text,
              }}
            >
              Has Prescriptions
            </button>

            {selectedDate && (
              <span className="ml-auto text-[11px] font-medium opacity-60">
                Filtered for date:{" "}
                <strong className="font-bold">{selectedDate}</strong>
              </span>
            )}
          </div>
        </div>

        {/* Content Area: List View vs Grid View */}
        {filteredConsultations.length === 0 ? (
          <div
            className="rounded-[28px] p-16 text-center border space-y-2"
            style={{ backgroundColor: ui.card, borderColor: ui.border }}
          >
            <Stethoscope size={36} className="mx-auto opacity-30" />
            <p className="text-sm font-medium opacity-80">
              No consultations match your filter criteria.
            </p>
            <p className="text-xs opacity-50">
              Try resetting your date filter, search query, or status filters.
            </p>
          </div>
        ) : viewMode === "list" ? (
          /* ================= COMPACT CLINICAL ROW LIST VIEW ================= */
          <div
            className="rounded-[24px] border overflow-hidden divide-y"
            style={{
              backgroundColor: ui.card,
              borderColor: ui.border,
            }}
          >
            {/* Desktop Table Header */}
            <div
              className="hidden lg:grid lg:grid-cols-12 gap-4 px-5 py-3 text-[11px] font-bold uppercase tracking-wider opacity-50 border-b"
              style={{
                backgroundColor: ui.inner,
                borderColor: ui.border,
              }}
            >
              <div className="col-span-4">Patient &amp; MRN</div>
              <div className="col-span-4">Consultation &amp; Complaint</div>
              <div className="col-span-3">Date &amp; Status</div>
              <div className="col-span-1 text-right">Action</div>
            </div>

            {filteredConsultations.map(({ item, rowKey }) => {
              const con = item.consultation || item;
              const status = getEffectiveStatus(
                con,
                statusOverrides[rowKey],
                item,
                nowMs,
              );
              const consultationId = String(con?._id || con?.id || "");
              const patientGender = item.patientGender || item.gender;
              const patientAge = item.patientAge ?? item.age;

              return (
                <div
                  key={rowKey}
                  className="grid grid-cols-1 lg:grid-cols-12 items-center gap-3 lg:gap-4 px-5 py-4 transition-colors hover:bg-black/[0.015] dark:hover:bg-white/[0.02]"
                  style={{ borderColor: ui.border }}
                >
                  {/* Col 1: Expanded Patient & MRN Details + Status Below Right */}
                  <div className="lg:col-span-4 space-y-2.5 min-w-0">
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className="flex h-10 w-10 items-center justify-center rounded-full shrink-0 font-bold text-xs text-white shadow-sm mt-0.5"
                        style={{ backgroundColor: PRIMARY_COLOR }}
                      >
                        {item.patientName?.[0]?.toUpperCase() || "P"}
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <Link
                          href={`/dashboard/patients/${item.patientId}`}
                          className="text-sm font-bold hover:underline block leading-snug break-words"
                          style={{ color: PRIMARY_COLOR }}
                        >
                          {item.patientName}
                        </Link>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] opacity-75 font-mono">
                          <span className="font-semibold">
                            MRN: {item.patientMrn || "No MRN"}
                          </span>
                          {(patientGender || patientAge != null) && (
                            <>
                              <span className="opacity-40">•</span>
                              <span>
                                {[
                                  patientGender
                                    ? String(patientGender).toUpperCase()
                                    : null,
                                  patientAge != null ? `${patientAge}y` : null,
                                ]
                                  .filter(Boolean)
                                  .join(" / ")}
                              </span>
                            </>
                          )}
                        </div>
                        {item.patientPhone && (
                          <div className="text-[11px] opacity-60 font-mono break-all">
                            Phone: {item.patientPhone}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex justify-end">
                      {renderStatusControl(item, rowKey, status)}
                    </div>
                  </div>

                  {/* Col 2: Clinical Summary */}
                  <div className="lg:col-span-4 min-w-0 space-y-0.5 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-bold truncate">{con.title}</span>
                      {con.diagnosis && (
                        <span
                          className="text-[10px] px-2 py-0.5 rounded-md font-medium truncate max-w-[140px]"
                          style={{ backgroundColor: ui.inner }}
                        >
                          Dx: {con.diagnosis}
                        </span>
                      )}
                    </div>
                    <p className="opacity-70 truncate">
                      {con.complaint || "No complaint recorded"}
                    </p>
                  </div>

                  {/* Col 3: Date */}
                  <div className="lg:col-span-3 flex items-center gap-1.5">
                    <span className="text-[11px] opacity-60 truncate max-w-full">
                      {formatRecordedDate(con.consultedAt)}
                    </span>
                  </div>

                  {/* Col 4: Action */}
                  <div className="lg:col-span-1 flex justify-end">
                    <Can
                      path={`/dashboard/patients/${item.patientId}/consultations/${consultationId}`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          router.push(
                            `/dashboard/patients/${item.patientId}/consultations/${consultationId}`,
                          )
                        }
                        className="inline-flex items-center justify-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold transition hover:opacity-90 border w-full lg:w-auto"
                        style={{
                          backgroundColor: ui.inner,
                          borderColor: ui.border,
                          color: ui.text,
                        }}
                      >
                        Open <ArrowUpRight size={13} />
                      </button>
                    </Can>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* ================= MODERN TRIAGE CARD GRID VIEW ================= */
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {filteredConsultations.map(({ item, rowKey }) => {
              const con = item.consultation || item;
              const status = getEffectiveStatus(
                con,
                statusOverrides[rowKey],
                item,
                nowMs,
              );
              const testCount = con.recommendedTests?.length || 0;
              const drugCount = con.recommendedDrugs?.length || 0;
              const attachmentCount = con.attachments?.length || 0;
              const consultationId = String(con?._id || con?.id || "");

              return (
                <div
                  key={rowKey}
                  className="group relative rounded-[26px] border overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                  style={{ backgroundColor: ui.card, borderColor: ui.border }}
                >
                  <div className="p-5 space-y-4 flex-1 flex flex-col">
                    {/* Card Header: Avatar & Name + Status Control Below Right */}
                    <div className="space-y-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="flex h-11 w-11 items-center justify-center rounded-2xl shrink-0 font-bold text-sm"
                          style={{
                            backgroundColor: `${PRIMARY_COLOR}18`,
                            color: PRIMARY_COLOR,
                          }}
                        >
                          {item.patientName?.[0]?.toUpperCase() || "P"}
                        </div>
                        <div className="min-w-0">
                          <Link
                            href={`/dashboard/patients/${item.patientId}`}
                            className="text-sm font-bold hover:underline block truncate"
                            style={{ color: ui.text }}
                          >
                            {item.patientName}
                          </Link>
                          <span className="inline-block mt-0.5 text-[11px] font-mono opacity-60 truncate">
                            {item.patientMrn
                              ? `MRN: ${item.patientMrn}`
                              : "No MRN"}
                          </span>
                        </div>
                      </div>

                      <div className="flex justify-end">
                        {renderStatusControl(item, rowKey, status)}
                      </div>
                    </div>

                    {/* Inset Clinical Summary Box */}
                    <div
                      className="rounded-2xl p-3.5 space-y-2 flex-1 border border-black/[0.03] dark:border-white/[0.04]"
                      style={{ backgroundColor: ui.inner }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs font-bold uppercase tracking-wide opacity-90 truncate flex items-center gap-1.5">
                          <FileText
                            size={13}
                            style={{ color: PRIMARY_COLOR }}
                            className="shrink-0"
                          />
                          {con.title || "General Consultation"}
                        </h3>
                      </div>

                      <p className="text-xs opacity-75 line-clamp-2 leading-relaxed">
                        {con.complaint || "No chief complaint recorded."}
                      </p>

                      {con.diagnosis && (
                        <div className="pt-1.5 border-t border-black/5 dark:border-white/5 text-[11px] flex items-center gap-1.5 truncate">
                          <span className="font-bold opacity-90 shrink-0">
                            Diagnosis:
                          </span>
                          <span className="opacity-75 truncate">
                            {con.diagnosis} {con.icdCode && `(${con.icdCode})`}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Metrics Row (Only renders if items exist, otherwise keeps layout clean) */}
                    {(testCount > 0 ||
                      drugCount > 0 ||
                      attachmentCount > 0) && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {testCount > 0 && (
                          <span
                            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold border"
                            style={{
                              backgroundColor: ui.card,
                              borderColor: ui.border,
                            }}
                          >
                            <FlaskConical
                              size={12}
                              style={{ color: PRIMARY_COLOR }}
                            />
                            {testCount} Lab{testCount === 1 ? "" : "s"}
                            {con.totalPrice != null &&
                              ` · ₦${con.totalPrice.toLocaleString()}`}
                          </span>
                        )}
                        {drugCount > 0 && (
                          <span
                            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold border"
                            style={{
                              backgroundColor: ui.card,
                              borderColor: ui.border,
                            }}
                          >
                            <Pill size={12} style={{ color: PRIMARY_COLOR }} />
                            {drugCount} Rx
                          </span>
                        )}
                        {attachmentCount > 0 && (
                          <span
                            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold border"
                            style={{
                              backgroundColor: ui.card,
                              borderColor: ui.border,
                            }}
                          >
                            <Paperclip
                              size={12}
                              style={{ color: PRIMARY_COLOR }}
                            />
                            {attachmentCount}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Card Footer: Full Timestamp + Clear CTA */}
                  <div
                    className="px-5 py-3 border-t flex items-center justify-between gap-2"
                    style={{
                      backgroundColor: ui.inner,
                      borderColor: ui.border,
                    }}
                  >
                    <span className="text-[11px] opacity-65 flex items-center gap-1.5 min-w-0 truncate">
                      <Calendar size={12} className="shrink-0 opacity-70" />
                      <span className="truncate">
                        {formatRecordedDate(con.consultedAt)}
                      </span>
                    </span>

                    <Can
                      path={`/dashboard/patients/${item.patientId}/consultations/${consultationId}`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          router.push(
                            `/dashboard/patients/${item.patientId}/consultations/${consultationId}`,
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-[11px] font-bold text-white transition hover:opacity-90 shrink-0"
                        style={{ backgroundColor: PRIMARY_COLOR }}
                      >
                        Details <ArrowUpRight size={12} />
                      </button>
                    </Can>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Confirm Status Update Modal */}
      {pendingStatusUpdate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div
            className="w-full max-w-md rounded-[28px] p-6 space-y-5 border"
            style={{
              backgroundColor: ui.card,
              color: ui.text,
              borderColor: ui.border,
            }}
          >
            <div className="flex items-start gap-3">
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                style={{
                  backgroundColor: "rgba(245,158,11,0.15)",
                  color: "#d97706",
                }}
              >
                <AlertTriangle size={18} />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold">
                  Confirm Consultation Status Update
                </h3>
                <p className="text-xs leading-relaxed opacity-75">
                  Are you sure you want to update{" "}
                  <strong className="font-semibold">
                    {pendingStatusUpdate.patientName}
                  </strong>
                  &apos;s consultation (&ldquo;
                  {pendingStatusUpdate.consultationTitle}&rdquo;)?
                </p>
              </div>
            </div>

            <div
              className="rounded-2xl p-3.5 flex items-center justify-between gap-2 text-xs border"
              style={{ backgroundColor: ui.inner, borderColor: ui.border }}
            >
              <span className="uppercase font-bold opacity-75">
                {pendingStatusUpdate.currentStatus}
              </span>
              <span className="opacity-50">→</span>
              <span
                className="uppercase font-bold px-2.5 py-0.5 rounded-full"
                style={{
                  backgroundColor: nextBadgeStyle?.bg,
                  color: nextBadgeStyle?.color,
                }}
              >
                {pendingStatusUpdate.nextStatus}
              </span>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPendingStatusUpdate(null)}
                className="rounded-full px-5 py-2.5 text-xs font-semibold transition hover:opacity-80"
                style={{ backgroundColor: ui.inner }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => executeStatusUpdate(pendingStatusUpdate)}
                className="rounded-full px-5 py-2.5 text-xs font-semibold text-white transition hover:opacity-90"
                style={{ backgroundColor: PRIMARY_COLOR }}
              >
                Confirm Update
              </button>
            </div>
          </div>
        </div>
      )}

      {toasts.map((t) => (
        <Toast
          key={t.id}
          message={t.message}
          type={t.type}
          duration={t.duration}
          onClose={() => removeToast(t.id)}
        />
      ))}
    </div>
  );
}
