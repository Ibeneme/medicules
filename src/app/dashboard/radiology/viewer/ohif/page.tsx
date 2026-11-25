"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "@/components/access/guarded-link";
import {
  ArrowLeft,
  Calendar,
  FileText,
  MonitorPlay,
  RefreshCw,
  ScanLine,
  Stethoscope,
  User,
} from "lucide-react";
import { PRIMARY_COLOR, getUI } from "@/constants/colors";
import { useTheme } from "@/contexts/theme-context";
import { useRadiology } from "@/hooks/useRadiology";
import DarkBlurOverlayLoader from "@/components/atoms/loaders/DarkBlurOverlayLoader";
import InstancesGallery from "@/components/ui/ImageViewer";
import { Can } from "@/components/access/can";

const cap = (s?: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");

function formatWhen(iso?: string): string {
  if (!iso) return "N/A";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "N/A";
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function OhifViewerContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestId = searchParams.get("requestId") || "";

  const { theme, colors } = useTheme();
  const isDark = theme === "dark";
  const border = isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.08)";
  const ui = getUI(isDark, colors, border);

  const { viewer, detailLoading, loadViewer, hasFacility, signReport, saving } =
    useRadiology();

  useEffect(() => {
    if (requestId && hasFacility) {
      loadViewer(requestId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestId, hasFacility]);

  if (!hasFacility) {
    return (
      <div className="p-6 text-sm opacity-70">Select a facility first.</div>
    );
  }

  if (!requestId) {
    return (
      <div className="p-6 text-sm opacity-70">
        Open a study from the{" "}
        <Link href="/dashboard/radiology/viewer" className="underline">
          viewer list
        </Link>{" "}
        to inspect its images and report.
      </div>
    );
  }

  const request = viewer?.request;
  const study = viewer?.study;
  const report = viewer?.report;

  const patient =
    request && typeof request.patient === "object" ? request.patient : null;
  const fullName = patient
    ? `${patient.firstName || ""} ${patient.lastName || ""}`.trim()
    : "Unknown patient";

  return (
    <div className="mx-auto max-w-5xl w-full relative">
      {detailLoading && <DarkBlurOverlayLoader text="Loading study..." />}

      <div
        className="space-y-5 w-full min-h-screen p-4 sm:p-6"
        style={{ backgroundColor: colors.shadeBgSecond, color: ui.text }}
      >
        {/* Header */}
        <div
          className="rounded-[20px] sm:rounded-[28px] p-4 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 border"
          style={{ backgroundColor: ui.card, borderColor: ui.border }}
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <button
              type="button"
              onClick={() => router.push("/dashboard/radiology/viewer")}
              className="flex h-10 w-10 items-center justify-center rounded-xl shrink-0 border transition hover:opacity-80"
              style={{ backgroundColor: ui.inner, borderColor: ui.border }}
            >
              <ArrowLeft size={18} />
            </button>
            <span
              className="flex h-12 w-12 items-center justify-center rounded-2xl shrink-0"
              style={{ backgroundColor: ui.inner, color: PRIMARY_COLOR }}
            >
              <MonitorPlay size={22} />
            </span>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight truncate">
                {request?.procedureName || "Study viewer"}
              </h1>
              <p className="text-xs opacity-60 mt-0.5 font-mono">
                {request?.accessionNumber || "—"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => loadViewer(requestId)}
            className="inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-semibold transition hover:opacity-90 border"
            style={{ backgroundColor: ui.card, borderColor: ui.border, color: ui.text }}
          >
            <RefreshCw size={14} /> Refresh
          </button>
        </div>

        {!request && !detailLoading && (
          <div
            className="rounded-[24px] p-12 text-center space-y-2 border"
            style={{ borderColor: ui.border, backgroundColor: ui.card }}
          >
            <p className="text-sm font-semibold">Study not found</p>
            <p className="text-xs opacity-60">
              This request may have been removed or you don&apos;t have access.
            </p>
          </div>
        )}

        {request && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold"
                style={{ backgroundColor: ui.inner, color: PRIMARY_COLOR }}
              >
                <ScanLine size={13} />
                {cap(request.modality)}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold opacity-80" style={{ backgroundColor: "rgba(150,150,150,0.15)" }}>
                {cap(request.status?.replace(/_/g, " "))}
              </span>
            </div>

            <div
              className="rounded-[22px] p-5 border space-y-3"
              style={{ backgroundColor: ui.card, borderColor: ui.border }}
            >
              <p className="text-[10px] font-semibold uppercase tracking-wider opacity-50">
                Patient
              </p>
              <p className="text-base font-bold">{fullName}</p>
              <p className="text-xs opacity-70">MRN {patient?.mrn || "N/A"}</p>
            </div>

            {study?.instances && study.instances.length > 0 ? (
              <InstancesGallery instances={study.instances} ui={ui} />
            ) : (
              <div
                className="rounded-[22px] p-8 text-center text-xs opacity-60 border"
                style={{ borderColor: ui.border, backgroundColor: ui.card }}
              >
                No images have been uploaded for this study yet. Images are
                streamed directly from Backblaze B2 storage once uploaded (see
                streaming note below).
              </div>
            )}

            {viewer?.streamingHint && (
              <p className="text-[11px] opacity-50 px-1">
                {viewer.streamingHint}
              </p>
            )}

            {report && (
              <div
                className="rounded-[22px] p-5 border space-y-3"
                style={{ backgroundColor: ui.card, borderColor: ui.border }}
              >
                <div className="flex items-center gap-2">
                  <FileText size={16} style={{ color: PRIMARY_COLOR }} />
                  <p className="text-[10px] font-semibold uppercase tracking-wider opacity-50">
                    Report ({cap(report.status)})
                  </p>
                </div>
                {report.findings && (
                  <div>
                    <p className="text-[10px] font-semibold opacity-50 mb-1">
                      Findings
                    </p>
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">
                      {report.findings}
                    </p>
                  </div>
                )}
                {report.impression && (
                  <div>
                    <p className="text-[10px] font-semibold opacity-50 mb-1">
                      Impression
                    </p>
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">
                      {report.impression}
                    </p>
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] opacity-60 pt-1">
                  <span className="inline-flex items-center gap-1">
                    <Calendar size={12} /> Authored {formatWhen(report.authoredAt)}
                  </span>
                </div>

                <Can perm="radiology.sign">
                  {(report.status === "draft" || report.status === "preliminary") && (
                    <div className="flex flex-wrap gap-2 pt-2 border-t" style={{ borderColor: ui.border }}>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => report._id && signReport(report._id, false)}
                        className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold border transition hover:opacity-90 disabled:opacity-50"
                        style={{ borderColor: ui.border, backgroundColor: ui.inner }}
                      >
                        Sign (preliminary)
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => report._id && signReport(report._id, true)}
                        className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold text-white transition hover:opacity-90 disabled:opacity-50"
                        style={{ backgroundColor: PRIMARY_COLOR }}
                      >
                        Sign & finalize
                      </button>
                    </div>
                  )}
                </Can>
              </div>
            )}

            <Link
              href={`/dashboard/radiology/requests/${requestId}`}
              className="inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-bold text-white transition hover:opacity-90"
              style={{ backgroundColor: PRIMARY_COLOR }}
            >
              <Stethoscope size={14} /> View full order
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

export default function OhifViewerPage() {
  return (
    <Suspense
      fallback={<div className="p-6 text-sm opacity-70">Loading study...</div>}
    >
      <OhifViewerContent />
    </Suspense>
  );
}
