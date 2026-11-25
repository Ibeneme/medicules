"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Heart,
  Thermometer,
  Wind,
  X,
} from "lucide-react";
import { useAppDispatch } from "@/api/hooks";
import { addPatientVital } from "@/api/slices";
import { getErrorMessage } from "@/api/services";
import { PRIMARY_COLOR } from "@/constants/colors";

export interface VitalsTargetPatient {
  _id: string;
  firstName?: string;
  lastName?: string;
  mrn?: string;
}

interface VitalInputState {
  temperature: string;
  bloodOxygenSaturation: string;
  pulseRate: string;
  bloodPressureSystolic: string;
  bloodPressureDiastolic: string;
}

const EMPTY_VITALS: VitalInputState = {
  temperature: "",
  bloodOxygenSaturation: "",
  pulseRate: "",
  bloodPressureSystolic: "",
  bloodPressureDiastolic: "",
};

export function RecordVitalsModal({
  open,
  patient,
  facilityId,
  ui,
  onClose,
  onSaved,
}: {
  open: boolean;
  patient: VitalsTargetPatient | null;
  facilityId: string;
  ui: {
    text: string;
    card: string;
    inner: string;
    border: string;
  };
  onClose: () => void;
  onSaved?: () => void | Promise<void>;
}) {
  const dispatch = useAppDispatch();
  const [form, setForm] = useState<VitalInputState>(EMPTY_VITALS);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setForm(EMPTY_VITALS);
      setErrorMsg(null);
      setSubmitting(false);
    }
  }, [open, patient?._id]);

  if (!open || !patient) return null;

  const patientName =
    `${patient.firstName || ""} ${patient.lastName || ""}`.trim() || "Patient";

  const updateField = (field: keyof VitalInputState, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errorMsg) setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!facilityId || !patient._id) return;

    const payload: Record<string, number> = {};
    if (form.temperature.trim() !== "") {
      payload.temperatureC = Number(form.temperature);
    }
    if (form.bloodOxygenSaturation.trim() !== "") {
      payload.spo2 = Number(form.bloodOxygenSaturation);
    }
    if (form.pulseRate.trim() !== "") {
      payload.pulse = Number(form.pulseRate);
    }
    if (form.bloodPressureSystolic.trim() !== "") {
      payload.bpSystolic = Number(form.bloodPressureSystolic);
    }
    if (form.bloodPressureDiastolic.trim() !== "") {
      payload.bpDiastolic = Number(form.bloodPressureDiastolic);
    }

    if (Object.keys(payload).length === 0) {
      setErrorMsg("Enter at least one vital reading before saving.");
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      await dispatch(
        addPatientVital({
          facilityId,
          patientId: patient._id,
          payload,
        }),
      ).unwrap();
      if (onSaved) {
        await onSaved();
      }
      onClose();
    } catch (err) {
      setErrorMsg(getErrorMessage(err, "Could not save patient vitals."));
    } finally {
      setSubmitting(false);
    }
  };

  const inputStyle = {
    backgroundColor: ui.inner,
    borderColor: ui.border,
    color: ui.text,
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="record-vitals-modal-title"
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl border p-5 sm:p-6 space-y-5 shadow-xl"
        style={{
          backgroundColor: ui.card,
          borderColor: ui.border,
          color: ui.text,
        }}
      >
        <div
          className="flex items-start justify-between gap-3 border-b pb-4"
          style={{ borderColor: ui.border }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="flex h-10 w-10 items-center justify-center rounded-2xl shrink-0"
              style={{ backgroundColor: ui.inner, color: PRIMARY_COLOR }}
            >
              <Activity size={20} />
            </span>
            <div className="min-w-0">
              <h2
                id="record-vitals-modal-title"
                className="text-base sm:text-lg font-bold truncate"
              >
                Record New Vitals
              </h2>
              <p className="text-xs opacity-65 truncate">
                Patient of concern:{" "}
                <span className="font-semibold opacity-100">{patientName}</span>
                {patient.mrn ? ` · MRN ${patient.mrn}` : ""}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="flex h-8 w-8 items-center justify-center rounded-full border transition hover:opacity-80 shrink-0"
            style={{ backgroundColor: ui.inner, borderColor: ui.border }}
            aria-label="Close record vitals modal"
          >
            <X size={15} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMsg && (
            <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-500">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium opacity-80">
              <Thermometer size={14} className="text-orange-500" />
              Temperature (°C)
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={form.temperature}
              onChange={(e) => updateField("temperature", e.target.value)}
              placeholder="e.g. 36.6"
              className="w-full rounded-2xl border px-4 py-2.5 text-xs sm:text-sm outline-none"
              style={inputStyle}
            />
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium opacity-80">
              <Wind size={14} className="text-blue-500" />
              Blood Oxygen Saturation (%)
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={form.bloodOxygenSaturation}
              onChange={(e) =>
                updateField("bloodOxygenSaturation", e.target.value)
              }
              placeholder="e.g. 98"
              className="w-full rounded-2xl border px-4 py-2.5 text-xs sm:text-sm outline-none"
              style={inputStyle}
            />
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium opacity-80">
              <Heart size={14} className="text-pink-500" />
              Pulse Rate (bpm)
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={form.pulseRate}
              onChange={(e) => updateField("pulseRate", e.target.value)}
              placeholder="e.g. 75"
              className="w-full rounded-2xl border px-4 py-2.5 text-xs sm:text-sm outline-none"
              style={inputStyle}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium opacity-80">
                <Activity size={14} className="text-emerald-500" />
                Systolic (mmHg)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={form.bloodPressureSystolic}
                onChange={(e) =>
                  updateField("bloodPressureSystolic", e.target.value)
                }
                placeholder="e.g. 120"
                className="w-full rounded-2xl border px-4 py-2.5 text-xs sm:text-sm outline-none"
                style={inputStyle}
              />
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium opacity-80">
                <Activity size={14} className="text-emerald-500" />
                Diastolic (mmHg)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={form.bloodPressureDiastolic}
                onChange={(e) =>
                  updateField("bloodPressureDiastolic", e.target.value)
                }
                placeholder="e.g. 80"
                className="w-full rounded-2xl border px-4 py-2.5 text-xs sm:text-sm outline-none"
                style={inputStyle}
              />
            </div>
          </div>

          <div
            className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-4 border-t"
            style={{ borderColor: ui.border }}
          >
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-full px-5 py-2.5 text-xs font-semibold border transition hover:opacity-80"
              style={{ backgroundColor: ui.inner, borderColor: ui.border }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-bold text-white transition hover:opacity-90 disabled:opacity-40"
              style={{ backgroundColor: PRIMARY_COLOR }}
            >
              <CheckCircle2 size={14} />
              <span>
                {submitting ? "Saving Vitals..." : "Save & Update Vitals"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
