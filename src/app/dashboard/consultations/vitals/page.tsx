"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "@/components/access/guarded-link";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  ChevronRight,
  Search,
  Plus,
  ShieldCheck,
  Thermometer,
  Wind,
  Heart,
  X,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/api/hooks";
import { fetchPatients, fetchCompanyVitals } from "@/api/slices";
import { useTheme } from "@/contexts/theme-context";
import { PRIMARY_COLOR, getUI } from "@/constants/colors";
import DarkBlurOverlayLoader from "@/components/atoms/loaders/DarkBlurOverlayLoader";
import { useFacilityId } from "@/hooks/useFacilityId";
import { UserAvatar, CustomPopupDatePicker } from "@/components/ui/items";
import { VitalTile } from "@/components/ui/VitalTile";
import { formatRecordedDate } from "@/utils/dateUtils";

import { Can } from "@/components/access/can";

/* -------------------------------------------------------------------------- */
/*  Helpers & ranges                                                          */
/* -------------------------------------------------------------------------- */
const NORMAL: Record<string, [number, number]> = {
  temperatureC: [36.1, 37.5],
  spo2: [95, 100],
  pulseBpm: [60, 100],
  pulse: [60, 100],
  bpSystolic: [90, 120],
  bpDiastolic: [60, 80],
};

const isOut = (key: string, value: number | null | undefined) => {
  if (value == null) return false;
  const range = NORMAL[key];
  if (!range) return false;
  return value < range[0] || value > range[1];
};

const fmt = (v: any, unit: string) => (v != null ? `${v}${unit}` : "—");
const pulseOf = (v: any) => v?.pulseBpm ?? v?.pulse ?? null;

const reasonsOf = (v: any): string[] => {
  if (Array.isArray(v?.alertReasons) && v.alertReasons.length > 0) {
    return v.alertReasons;
  }
  if (v?.alertReason) {
    return String(v.alertReason)
      .split(";")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
};

export default function CompanyVitalsDashboardPage() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { theme, colors } = useTheme();
  const isDark = theme === "dark";
  const border = isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.08)";
  const ui = getUI(isDark, colors, border);

  const { facilityId, facilitiesLoading } = useFacilityId();

  const { companyVitals = [], companyVitalsLoading = false } = useAppSelector(
    (s: any) =>
      s.patients || { companyVitals: [], companyVitalsLoading: false },
  );

  const [searchQuery, setSearchQuery] = useState("");
  const [alertOnlyToggle, setAlertOnlyToggle] = useState(false);

  // Default to empty ("") so all vitals across all dates are shown unless a date is chosen
  const [selectedDate, setSelectedDate] = useState<string>("");

  useEffect(() => {
    if (!facilityId) return;
    dispatch(
      fetchCompanyVitals({
        facilityId,
        alertOnly: alertOnlyToggle ? true : undefined,
      }),
    );
    dispatch(fetchPatients({ facilityId, limit: 200 }));
  }, [dispatch, facilityId, alertOnlyToggle]);

  const filteredVitals = useMemo(() => {
    if (!companyVitals) return [];

    return companyVitals.filter((item: any) => {
      const v = item.vital || {};

      // Date filtering logic (only applied when a specific date is selected)
      if (selectedDate) {
        const recordedAtRaw = v.recordedAt || item.createdAt;
        if (!recordedAtRaw) return false;
        const recordDateStr = new Date(recordedAtRaw)
          .toISOString()
          .split("T")[0];
        const filterDateStr = selectedDate.split("T")[0];
        if (recordDateStr !== filterDateStr) return false;
      }

      // Search query filtering logic
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const name = (item.patientName || "").toLowerCase();
        const mrn = (item.patientMrn || "").toLowerCase();
        const reasons = reasonsOf(v).join(" ").toLowerCase();

        if (!name.includes(q) && !mrn.includes(q) && !reasons.includes(q)) {
          return false;
        }
      }

      return true;
    });
  }, [companyVitals, searchQuery, selectedDate]);

  if (facilitiesLoading && !facilityId) {
    return <DarkBlurOverlayLoader text="Loading facility..." />;
  }

  return (
    <div className="w-full max-w-6xl mx-auto px-3 sm:px-5 lg:px-6 min-w-0 overflow-x-clip">
      <div
        className="space-y-4 sm:space-y-6 min-w-0"
        style={{ backgroundColor: colors.shadeBgSecond, color: ui.text }}
      >
        {companyVitalsLoading && companyVitals.length === 0 && (
          <DarkBlurOverlayLoader text="Loading company vitals..." />
        )}

        {/* Header Section */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 min-w-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-xs opacity-60 mb-1">
              <Link href="/dashboard" className="hover:opacity-100">
                Dashboard
              </Link>
              <ChevronRight size={12} className="shrink-0" />
              <span className="font-semibold">All Vitals</span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-normal tracking-tight break-words">
              Patient Vitals & Monitoring
            </h1>
            <p className="text-xs opacity-60 mt-1">
              Showing{" "}
              <span className="font-semibold">{filteredVitals.length}</span> of{" "}
              {companyVitals.length} total vital records
            </p>
          </div>

          <Can path={"/dashboard/consultations/patients?type=vitals"}>
            <button
              type="button"
              onClick={() =>
                router.push("/dashboard/consultations/patients?type=vitals")
              }
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold text-white transition hover:opacity-90 shrink-0"
              style={{ backgroundColor: PRIMARY_COLOR }}
            >
              <Plus size={15} /> Record Vital
            </button>
          </Can>
        </div>

        {/* Search, Date Picker & Toggle Filters */}
        <div className="space-y-3 min-w-0">
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5 sm:gap-3 min-w-0">
            {/* Search Input */}
            <div
              className="flex-1 min-w-0 flex items-center gap-2.5 sm:gap-3 rounded-2xl sm:rounded-[22px] px-3.5 sm:px-4 py-2.5 border"
              style={{ backgroundColor: ui.card, borderColor: border }}
            >
              <Search size={16} className="opacity-40 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by patient name, MRN, or alert reason..."
                className="w-full min-w-0 bg-transparent text-xs outline-none"
                style={{ color: ui.text }}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="opacity-50 hover:opacity-100 text-xs shrink-0"
                >
                  Clear
                </button>
              )}
            </div>

            {/* Date Picker Filter + Clear Button */}
            <div className="flex flex-col xs:flex-row sm:flex-row items-stretch sm:items-center gap-2 shrink-0 min-w-0">
              <div className="w-full sm:w-56 md:w-60 min-w-0">
                <CustomPopupDatePicker
                  label=""
                  value={selectedDate}
                  onChange={(val) => setSelectedDate(val)}
                  border={border}
                  colors={colors}
                  isDark={isDark}
                  placeholder="All dates (filter by date...)"
                />
              </div>
              {selectedDate && (
                <button
                  type="button"
                  onClick={() => setSelectedDate("")}
                  className="rounded-xl px-3 py-2.5 text-xs font-semibold border transition hover:opacity-80 shrink-0 inline-flex items-center justify-center gap-1"
                  style={{
                    backgroundColor: ui.card,
                    borderColor: border,
                    color: ui.text,
                  }}
                  title="Clear date filter"
                >
                  <X size={14} /> All Dates
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-0.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setAlertOnlyToggle(false)}
                className="rounded-full px-4 py-2 text-xs font-semibold transition"
                style={{
                  backgroundColor: !alertOnlyToggle ? PRIMARY_COLOR : ui.card,
                  color: !alertOnlyToggle ? "#fff" : ui.text,
                }}
              >
                All Vitals
              </button>
              <button
                type="button"
                onClick={() => setAlertOnlyToggle(true)}
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition"
                style={{
                  backgroundColor: alertOnlyToggle ? PRIMARY_COLOR : ui.card,
                  color: alertOnlyToggle ? "#fff" : ui.text,
                }}
              >
                <AlertTriangle size={13} /> Alerts Only
              </button>
            </div>

            <span className="text-xs font-medium opacity-60 break-words">
              {selectedDate ? (
                <>
                  Filtered for date:{" "}
                  <strong className="font-bold">{selectedDate}</strong>
                </>
              ) : (
                "Showing all dates"
              )}
            </span>
          </div>
        </div>

        {/* Vitals Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4 min-w-0">
          {filteredVitals.length === 0 ? (
            <div
              className="rounded-2xl sm:rounded-[28px] p-8 sm:p-12 text-center text-xs opacity-60 md:col-span-2 border"
              style={{ backgroundColor: ui.card, borderColor: border }}
            >
              No vital records match your current filters{" "}
              {selectedDate ? `for date ${selectedDate}` : ""}. Try clearing
              your search query or date filter.
            </div>
          ) : (
            filteredVitals.map((item: any) => {
              const v = item.vital || {};
              const pulse = pulseOf(v);
              const reasons = reasonsOf(v);
              const bpOut =
                isOut("bpSystolic", v.bpSystolic) ||
                isOut("bpDiastolic", v.bpDiastolic);

              return (
                <div
                  key={v._id || `${item.patientId}-${v.recordedAt}`}
                  onClick={() =>
                    router.push(`/dashboard/patients/${item.patientId}`)
                  }
                  className="rounded-2xl sm:rounded-[28px] p-4 sm:p-5 space-y-3.5 sm:space-y-4 cursor-pointer transition hover:opacity-95 border min-w-0"
                  style={{ backgroundColor: ui.card, borderColor: border }}
                >
                  <div className="flex items-start justify-between gap-2.5 min-w-0">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                      <UserAvatar
                        user={{ firstName: item.patientName, lastName: "" }}
                        size="md"
                      />
                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/dashboard/patients/${item.patientId}`}
                          onClick={(e) => e.stopPropagation()}
                          className="block truncate text-sm font-semibold hover:underline"
                        >
                          {item.patientName || "Unknown Patient"}
                        </Link>
                        <p className="text-[11px] opacity-55 truncate">
                          MRN: {item.patientMrn || "N/A"}
                        </p>
                      </div>
                    </div>

                    {v.alert ? (
                      <span className="shrink-0 rounded-full bg-red-500/10 px-2.5 py-1 text-[10px] font-bold text-red-500">
                        Alert
                      </span>
                    ) : (
                      <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[10px] font-bold text-emerald-600">
                        <ShieldCheck size={11} /> Normal
                      </span>
                    )}
                  </div>

                  <p className="text-xs opacity-60 break-words">
                    Recorded: {formatRecordedDate(v.recordedAt)}
                  </p>

                  <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-2 gap-2 min-w-0">
                    <VitalTile
                      label="Temp"
                      value={fmt(v.temperatureC, "°C")}
                      icon={Thermometer}
                      color="#f97316"
                      out={isOut("temperatureC", v.temperatureC)}
                      ui={ui}
                    />
                    <VitalTile
                      label="SpO2"
                      value={fmt(v.spo2, "%")}
                      icon={Wind}
                      color="#3b82f6"
                      out={isOut("spo2", v.spo2)}
                      ui={ui}
                    />
                    <VitalTile
                      label="Pulse"
                      value={fmt(pulse, " bpm")}
                      icon={Heart}
                      color="#ec4899"
                      out={isOut("pulseBpm", pulse)}
                      ui={ui}
                    />
                    <VitalTile
                      label="BP"
                      value={
                        v.bpSystolic != null
                          ? `${v.bpSystolic}/${v.bpDiastolic ?? "—"}`
                          : "—"
                      }
                      icon={Activity}
                      color="#10b981"
                      out={bpOut}
                      ui={ui}
                    />
                  </div>

                  {reasons.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {reasons.map((reason: string) => (
                        <span
                          key={reason}
                          className="rounded-full px-2.5 py-1 text-[10px] font-semibold text-red-500 bg-red-500/10 break-words"
                        >
                          {reason}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex justify-end pt-1">
                    <Link
                      href={`/dashboard/patients/${item.patientId}`}
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-0.5 text-[11px] font-semibold hover:underline"
                      style={{ color: PRIMARY_COLOR }}
                    >
                      View Patient File <ChevronRight size={12} />
                    </Link>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
