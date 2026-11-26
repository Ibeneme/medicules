"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Square, Loader2, Sparkles, X, Check } from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/api/hooks";
import { runVoiceConsultation, clearAiResult, type VoiceConsultationResult } from "@/api/slices";
import { useFacilityId } from "@/hooks/useFacilityId";
import { useAiAccess, Notice, Disclaimer } from "@/components/ai/ai-ui";
import { PRIMARY_COLOR } from "@/constants/colors";

function formatClock(totalSeconds: number) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/**
 * Record (or upload) a voice note, send it to the voice-to-consultation AI endpoint, and let the
 * clinician review the transcript + extracted fields before applying them to the consultation form.
 * Renders nothing if voice AI isn't available for this role/plan/workspace (see useAiAccess).
 */
export function VoiceConsultationRecorder({
  patientId,
  onApply,
}: {
  patientId?: string;
  onApply: (fields: VoiceConsultationResult["fields"]) => void;
}) {
  const dispatch = useAppDispatch();
  const { facilityId } = useFacilityId();
  const access = useAiAccess("voice_consultation");
  const { data, loading, error } = useAppSelector((s) => s.ai.voice);
  const settings = useAppSelector((s) => s.ai.settings);

  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const [applied, setApplied] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      mediaRecorderRef.current?.state === "recording" && mediaRecorderRef.current.stop();
    };
  }, []);

  function submitClip(blob: Blob, filename: string) {
    setApplied(false);
    if (facilityId && blob.size > 0) {
      dispatch(runVoiceConsultation({ facilityId, patientId, audio: blob, filename }));
    }
  }

  async function startRecording() {
    setMicError(null);
    dispatch(clearAiResult("voice"));
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "";
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        submitClip(blob, "consultation-note.webm");
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setSeconds(0);
      timerRef.current = setInterval(() => setSeconds((s) => s + 1), 1000);
    } catch {
      setMicError("Couldn't access your microphone. Check your browser's permission for this site, or upload a recording instead.");
      setRecording(false);
    }
  }

  function stopRecording() {
    if (mediaRecorderRef.current?.state === "recording") mediaRecorderRef.current.stop();
    setRecording(false);
    if (timerRef.current) clearInterval(timerRef.current);
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) submitClip(file, file.name);
  }

  function discard() {
    dispatch(clearAiResult("voice"));
    setApplied(false);
  }

  function apply() {
    if (!data) return;
    onApply(data.fields);
    setApplied(true);
  }

  // Hidden entirely if the role can't use it, or the workspace itself turned voice assist off —
  // neither of those is something paying would fix, so there's nothing useful to show here.
  // A plan without AI, or AI credits run out, DOES get shown — as a "pay to proceed" notice below
  // — rather than the feature just silently vanishing with no explanation.
  if (!access.loaded) return null;
  if (!access.enabled || !access.allowed) return null;
  if (settings && settings.voiceConsultationEnabled === false) return null;

  const needsPlanUpgrade = !access.planHasAi;
  const outOfCredits = access.outOfCredits;

  return (
    <div className="rounded-2xl border p-4 space-y-3" style={{ borderColor: "rgba(128,128,128,0.18)" }}>
      <div className="flex items-center gap-2">
        <Sparkles size={15} style={{ color: PRIMARY_COLOR }} />
        <p className="text-sm font-semibold">AI Voice Assist</p>
        <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide" style={{ backgroundColor: `${PRIMARY_COLOR}1f`, color: PRIMARY_COLOR }}>
          Beta
        </span>
      </div>
      <p className="text-xs opacity-60">
        Record or upload a spoken note and the AI will transcribe it and pre-fill the fields below for you to review.
      </p>

      {needsPlanUpgrade && (
        <Notice tone="warn" action={{ label: "Upgrade plan", href: "/dashboard/subscription" }}>
          AI tools aren&apos;t included in this facility&apos;s current plan. Pay to upgrade to use voice assist.
        </Notice>
      )}
      {!needsPlanUpgrade && outOfCredits && (
        <Notice tone="warn" action={{ label: "Top up AI credits", href: "/dashboard/settings?tab=ai" }}>
          Your workspace is out of Medicules AI Credits this week. Pay to top up credits to keep using AI features.
        </Notice>
      )}
      {micError && <Notice tone="warn">{micError}</Notice>}
      {error && <Notice tone="error">{error}</Notice>}

      {!needsPlanUpgrade && !data && (
        <div className="flex flex-wrap items-center gap-2">
          {!recording ? (
            <button
              type="button"
              disabled={loading || outOfCredits}
              onClick={startRecording}
              className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
              style={{ backgroundColor: PRIMARY_COLOR }}
            >
              {loading ? <Loader2 size={14} className="animate-spin" /> : <Mic size={14} />}
              {loading ? "Processing…" : "Record voice note"}
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-white transition"
              style={{ backgroundColor: "#dc2626" }}
            >
              <Square size={12} fill="white" /> Stop ({formatClock(seconds)})
            </button>
          )}
          <button
            type="button"
            disabled={loading || recording || outOfCredits}
            onClick={() => fileInputRef.current?.click()}
            className="rounded-full px-4 py-2 text-xs font-medium opacity-70 transition hover:opacity-100 disabled:opacity-40"
            style={{ border: "1px solid rgba(128,128,128,0.25)" }}
          >
            Upload a recording
          </button>
          <input ref={fileInputRef} type="file" accept="audio/*" className="hidden" onChange={handleFileUpload} />
        </div>
      )}

      {data && (
        <div className="space-y-3">
          <div className="rounded-xl p-3 text-xs leading-relaxed opacity-80" style={{ backgroundColor: "rgba(128,128,128,0.08)" }}>
            <p className="mb-1 font-semibold opacity-60 flex items-center gap-1">
              <Mic size={12} /> Transcript ({Math.round(data.durationSeconds)}s)
            </p>
            {data.transcript}
          </div>
          <div className="text-xs space-y-1 opacity-80">
            {data.fields.title && <p><span className="font-semibold">Title:</span> {data.fields.title}</p>}
            {data.fields.diagnosis && <p><span className="font-semibold">Diagnosis:</span> {data.fields.diagnosis}</p>}
            {data.fields.recommendedDrugs.length > 0 && (
              <p><span className="font-semibold">Drugs suggested:</span> {data.fields.recommendedDrugs.map((d) => d.name).join(", ")}</p>
            )}
            {data.fields.limitations.length > 0 && (
              <p className="opacity-60">Note: {data.fields.limitations.join("; ")}</p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {!applied ? (
              <button
                type="button"
                onClick={apply}
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90"
                style={{ backgroundColor: PRIMARY_COLOR }}
              >
                <Check size={13} /> Apply to form
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold" style={{ color: "#059669" }}>
                <Check size={13} /> Applied
              </span>
            )}
            <button
              type="button"
              onClick={discard}
              className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium opacity-70 transition hover:opacity-100"
            >
              <X size={13} /> Discard & try again
            </button>
          </div>
          <Disclaimer text={data.disclaimer} />
        </div>
      )}
    </div>
  );
}
