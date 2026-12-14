"use client";

import React, {
  useEffect,
  useState,
  useRef,
  useCallback,
  useMemo,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Cropper from "react-easy-crop";
import {
  LogOut,
  User,
  Loader2,
  Save,
  ShieldAlert,
  Info,
  Stethoscope,
  KeyRound,
  Building2,
  Pencil,
  X,
  AlertTriangle,
  ShieldCheck,
  Shield,
  Laptop,
  Camera,
  ZoomIn,
  ChevronDown,
  Bell,
  Volume2,
  Mail,
  Smartphone,
  CheckCircle2,
  Trash2,
  Clock,
  Crown,
  Sparkles,
  Coins,
  Plus,
} from "lucide-react";
import { PRIMARY_COLOR } from "@/constants/colors";
import { useAppDispatch, useAppSelector } from "@/api/hooks";
import type { Gender } from "@/api/types";
import {
  fetchMe,
  updateMe,
  uploadProfilePicture,
  fetchNotificationPreferences,
  updateNotificationPreferences,
  unsubscribeEmails,
  deleteAccount,
  logout,
  clearUsersError,
  clearAuthError,
  fetchAiSettings,
  updateAiSettings,
  fetchAiCreditBalance,
  fetchAiCreditBundles,
  fetchAiCreditTransactions,
  initializeAiCreditTopup,
  verifyAiCreditTopup,
} from "@/api/slices";
import { useTheme } from "@/contexts/theme-context";
import { ToggleSwitch } from "@/components/ui/items";
import { useFacilityId } from "@/hooks/useFacilityId";

type TabId = "personal" | "notifications" | "security" | "permissions" | "ai";

const ACTION_LABELS: Record<string, string> = {
  view: "can view",
  write: "can add / edit",
  delete: "can delete",
  manage: "can manage",
  sign: "can sign",
  prescribe: "can prescribe",
  dispense: "can dispense",
  collect: "can collect",
  discount: "can discount",
  void: "can void",
  gateway: "can use gateway",
  reports: "can view reports",
  use: "can use",
  export: "can export",
  import: "can import",
};

const MODULE_DESCRIPTIONS: Record<string, string> = {
  dashboard:
    "Overview hub showing hospital KPIs, live activity summaries, and quick clinical shortcuts.",
  patients:
    "Patient registry, demographics, medical histories, and individual patient charts.",
  vitals:
    "Recording and tracking patient vital signs such as blood pressure, heart rate, temperature, and SpO2.",
  consultations:
    "Clinical encounters, SOAP notes, assessments, and care plans recorded during visits.",
  appointments:
    "Scheduling, rescheduling, and managing outpatient clinic bookings and queues.",
  wards:
    "Inpatient ward beds, room occupancy, admissions, transfers, and discharge flow.",
  emergency:
    "Urgent triage, trauma intake, emergency room queue, and rapid-response cases.",
  maternity:
    "Antenatal care, labor and delivery tracking, postnatal records, and maternal care.",
  theater:
    "Surgical schedules, operating room allocation, and perioperative records.",
  "blood bank":
    "Blood unit inventory, cross-matching, transfusion requests, and donor stock.",
  telemedicine:
    "Remote video/virtual consultations and online follow-up sessions with patients.",
  labs: "Diagnostic laboratory orders, sample tracking, test processing, and lab results.",
  radiology:
    "Imaging requests (X-ray, CT, MRI, ultrasound), scan status, and signed reports.",
  pharmacy:
    "Medication orders, e-prescriptions, drug inventory, and dispensing workflows.",
  billing:
    "Invoices, payments, insurance/claims, discounts, refunds, and financial records.",
  tasks:
    "Action items, follow-ups, and care tasks assigned to staff or departments.",
  handovers:
    "Shift change handovers, clinical status summaries, and continuity notes between shifts.",
  compliance:
    "Regulatory checklists, policy adherence, audit tracking, and hospital standards.",
  ai: "AI-assisted clinical tools such as drafting notes, summaries, or workflow helpers.",
  staff:
    "Hospital personnel directory, clinical staff profiles, and assignment details.",
  members:
    "Hospital user accounts, workspace membership, and role assignments.",
  settings: "Hospital configuration, preferences, and system-level options.",
  data: "Bulk data imports, exports, backups, and data portability tools.",
  feedbacks:
    "Patient or internal feedback logs, complaints, and satisfaction reviews.",
  icd: "ICD diagnosis code lookup and standardized clinical coding reference.",
  access:
    "Role-based access control, permissions, and security authorization rules.",
};

const ACTION_EXPLANATIONS: Record<string, string> = {
  view: "Read and view records or screens in this module.",
  write: "Create new entries and edit existing records in this module.",
  delete: "Permanently remove or delete records in this module.",
  manage:
    "Administer module workflows, configurations, assignments, or operations.",
  sign: "Electronically sign, approve, or finalize clinical/diagnostic reports.",
  prescribe: "Write and authorize new medication prescriptions.",
  dispense: "Fulfill and hand out prescribed medications from inventory.",
  collect: "Record and process patient payment collections.",
  discount: "Apply price reductions or discounts to bills/charges.",
  void: "Cancel or void an invoice, charge, or transaction.",
  gateway: "Process online/card payments through connected payment gateways.",
  reports: "View analytical reports, summaries, and module metrics.",
  use: "Access and run features provided by this tool/module.",
  export: "Download or export data files out of the system.",
  import: "Upload or import external data files into the system.",
};

function getModuleInfo(modName: string): string {
  const normalized = modName.trim().toLowerCase().replace(/_/g, " ");
  if (MODULE_DESCRIPTIONS[normalized]) {
    return MODULE_DESCRIPTIONS[normalized];
  }
  return `Clinical and operational records for the ${normalized} module.`;
}

function getActionInfo(action: string, modName?: string): string {
  const normalized = action.trim().toLowerCase();
  const modLabel = modName
    ? modName.replace(/_/g, " ").toUpperCase()
    : "this module";
  if (ACTION_EXPLANATIONS[normalized]) {
    return `${ACTION_EXPLANATIONS[normalized]} (${modLabel})`;
  }
  const readable = normalized.replace(/_/g, " ");
  return `Allows you to ${readable} within ${modLabel}.`;
}

function formatPermissionAction(action: string): string {
  const normalized = action.trim().toLowerCase();
  if (ACTION_LABELS[normalized]) {
    return ACTION_LABELS[normalized];
  }
  return `can ${normalized.replace(/_/g, " ")}`;
}

function formatPermissionKey(permKey: string): string {
  const parts = permKey.split(".");
  if (parts.length === 2) {
    const mod = parts[0].replace(/_/g, " ").toUpperCase();
    const actionLabel = formatPermissionAction(parts[1]);
    return `${mod} — ${actionLabel}`;
  }
  return permKey.replace(/[._]/g, " ").toUpperCase();
}

function getPermissionKeyInfo(permKey: string): string {
  const parts = permKey.split(".");
  if (parts.length === 2) {
    const mod = parts[0].replace(/_/g, " ");
    const action = parts[1];
    return `${getModuleInfo(mod)} Action: ${getActionInfo(action, mod)}`;
  }
  return `Grants access for ${permKey.replace(/[._]/g, " ")}.`;
}

// Helper function to create cropped image blob from canvas
async function getCroppedImg(
  imageSrc: string,
  pixelCrop: { x: number; y: number; width: number; height: number },
): Promise<File> {
  const image = new Image();
  image.src = imageSrc;
  await new Promise((resolve) => (image.onload = resolve));

  const canvas = document.createElement("canvas");
  canvas.width = pixelCrop.width;
  canvas.height = pixelCrop.height;
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("No 2d context");
  }

  ctx.drawImage(
    image,
    pixelCrop.x,
    pixelCrop.y,
    pixelCrop.width,
    pixelCrop.height,
    0,
    0,
    pixelCrop.width,
    pixelCrop.height,
  );

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("Canvas is empty"));
        return;
      }
      const file = new File([blob], "profile-cropped.jpg", {
        type: "image/jpeg",
      });
      resolve(file);
    }, "image/jpeg");
  });
}

function parseTab(raw: string | null): TabId {
  if (
    raw === "personal" ||
    raw === "notifications" ||
    raw === "security" ||
    raw === "permissions"
  ) {
    return raw;
  }
  return "personal";
}

export default function SettingsPage() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const searchParams = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    me,
    notificationPreferences,
    loading: usersLoading,
    error: usersError,
    message,
  } = useAppSelector((s) => s.users);
  const { user: authUser, loading: authLoading } = useAppSelector(
    (s) => s.auth,
  );
  const profile = (me || authUser) as any;

  const tabParam = parseTab(searchParams.get("tab"));
  const [tab, setTab] = useState<TabId>(tabParam);

  // ── AI & Credits tab ───────────────────────────────────────────────────────
  const { facilityId } = useFacilityId();
  const {
    settings: aiSettings,
    settingsLoading: aiSettingsLoading,
    credits: aiCredits,
    creditsLoading: aiCreditsLoading,
    bundles: aiBundles,
    transactions: aiTransactions,
  } = useAppSelector((s) => s.ai);
  const [topupBusy, setTopupBusy] = useState<number | null>(null);

  useEffect(() => {
    if (tab === "ai" && facilityId) {
      dispatch(fetchAiSettings({ facilityId }));
      dispatch(fetchAiCreditBalance({ facilityId }));
      dispatch(fetchAiCreditBundles({ facilityId }));
      dispatch(fetchAiCreditTransactions({ facilityId }));
    }
  }, [tab, facilityId, dispatch]);

  // Returning from a Paystack top-up redirect (?ref=...) — verify it, then refresh the balance and
  // drop the query param so a refresh doesn't re-verify an already-settled reference.
  useEffect(() => {
    const ref = searchParams.get("ref");
    if (tab === "ai" && facilityId && ref) {
      dispatch(verifyAiCreditTopup({ facilityId, reference: ref })).finally(() => {
        dispatch(fetchAiCreditBalance({ facilityId }));
        dispatch(fetchAiCreditTransactions({ facilityId }));
        router.replace("/dashboard/settings?tab=ai");
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, facilityId]);

  const toggleAiSetting = (key: "enabled" | "voiceConsultationEnabled", value: boolean) => {
    if (!facilityId || !aiSettings) return;
    dispatch(updateAiSettings({ facilityId, payload: { [key]: value } }));
  };

  const startTopup = async (credits: number) => {
    if (!facilityId) return;
    setTopupBusy(credits);
    try {
      const res = await dispatch(initializeAiCreditTopup({ facilityId, credits })).unwrap();
      window.location.href = res.data.authorizationUrl;
    } catch {
      setTopupBusy(null);
    }
  };

  const [isEditing, setIsEditing] = useState(false);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Active info tooltip id in Permissions tab
  const [activeInfoId, setActiveInfoId] = useState<string | null>(null);

  // Delete Account Modal & Flow States
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [sudoInput, setSudoInput] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const sudoTargetString = "DELETE-ACCOUNT-PERMANENT";

  // Custom Gender Dropdown Open State & Ref
  const [isGenderOpen, setIsGenderOpen] = useState(false);
  const genderDropdownRef = useRef<HTMLDivElement>(null);

  // Cropper states
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<any>(null);
  const [isUploading, setIsUploading] = useState(false);

  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    middleName: "",
    phone: "",
    countryCode: "+234",
    title: "",
    specialty: "",
    license: "",
    gender: "",
    bio: "",
  });

  // Notification Preferences State (Synced with Backend Schema)
  const [notifPrefs, setNotifPrefs] = useState({
    push: {
      emergency: true,
      labs: true,
      pharmacy: true,
      wards: true,
    },
    channels: {
      emailDigest: false,
      smsEmergency: false,
      inAppAudio: false, // Locked / Coming Soon
    },
  });
  const [notifSaved, setNotifSaved] = useState(false);
  const [isSavingNotif, setIsSavingNotif] = useState(false);
  const [isUnsubscribing, setIsUnsubscribing] = useState(false);
  const [unsubscribeSuccess, setUnsubscribeSuccess] = useState(false);

  const [saved, setSaved] = useState(false);

  const { theme, colors } = useTheme();

  const inputCls = `h-11 w-full rounded-xl px-3.5 text-sm outline-none transition-colors disabled:opacity-50 border`;
  const labelCls =
    "mb-1.5 block text-xs font-semibold tracking-tight opacity-75";

  const activeAccess = useMemo(() => {
    const activeCompanyId =
      profile?.access?.activeCompanyId ||
      profile?.activeCompanyDetails?.id ||
      profile?.activeCompany;
    const fromMap =
      activeCompanyId && profile?.access?.companies
        ? profile.access.companies[String(activeCompanyId)]
        : null;
    return profile?.access?.active || fromMap || null;
  }, [profile]);

  const roleSummary = useMemo(() => {
    const roleDetails =
      activeAccess?.roles || profile?.activeCompanyDetails?.roleDetails || [];
    const roleKeys: string[] =
      activeAccess?.roleKeys ||
      profile?.activeCompanyDetails?.roles ||
      (activeAccess?.role ? [activeAccess.role] : []) ||
      (profile?.role ? [profile.role] : []);

    const labels: string[] = [];
    if (Array.isArray(roleDetails) && roleDetails.length > 0) {
      for (const r of roleDetails) {
        if (typeof r === "string") {
          labels.push(r.replace(/_/g, " "));
        } else if (r?.name || r?.key) {
          labels.push(String(r.name || r.key).replace(/_/g, " "));
        }
      }
    } else if (Array.isArray(roleKeys) && roleKeys.length > 0) {
      for (const k of roleKeys) {
        labels.push(String(k).replace(/_/g, " "));
      }
    }

    return {
      labels: labels.length > 0 ? labels : ["medical staff"],
      keys: roleKeys,
      isOwner: Boolean(activeAccess?.isOwner),
      isSuperAdmin: Boolean(activeAccess?.isSuperAdmin),
    };
  }, [activeAccess, profile]);

  const permissionsList: string[] = useMemo(() => {
    const rawPerms =
      activeAccess?.permissions ||
      profile?.activeCompanyDetails?.permissions ||
      [];
    return Array.isArray(rawPerms) ? rawPerms : [];
  }, [activeAccess, profile]);

  const modulesEntries: Array<[string, string[]]> = useMemo(() => {
    const modObj = activeAccess?.modules;
    if (!modObj || typeof modObj !== "object") return [];
    return Object.entries(modObj).map(([modName, actions]) => [
      modName,
      Array.isArray(actions) ? actions : [],
    ]);
  }, [activeAccess]);

  useEffect(() => {
    if (isLoggingOut) return;
    dispatch(fetchMe());
    dispatch(fetchNotificationPreferences());
  }, [dispatch, isLoggingOut]);

  // Sync notification preferences state when fetched from backend
  useEffect(() => {
    if (notificationPreferences) {
      setNotifPrefs({
        push: {
          emergency: notificationPreferences.push?.emergency ?? true,
          labs: notificationPreferences.push?.labs ?? true,
          pharmacy: notificationPreferences.push?.pharmacy ?? true,
          wards: notificationPreferences.push?.wards ?? true,
        },
        channels: {
          emailDigest: notificationPreferences.channels?.emailDigest ?? false,
          smsEmergency: notificationPreferences.channels?.smsEmergency ?? false,
          inAppAudio: false, // Locked feature coming soon
        },
      });
    }
  }, [notificationPreferences]);

  // Close custom dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        genderDropdownRef.current &&
        !genderDropdownRef.current.contains(event.target as Node)
      ) {
        setIsGenderOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (!profile) return;
    setForm({
      firstName: profile.firstName || "",
      lastName: profile.lastName || "",
      middleName: profile.middleName || "",
      phone: profile.phone || "",
      countryCode: profile.countryCode || "+234",
      title: profile.title || "",
      specialty: profile.specialty || "",
      license: profile.licenseNumber || "",
      gender: profile.gender || "",
      bio: profile.bio || "",
    });
  }, [profile]);

  useEffect(() => {
    setTab(parseTab(searchParams.get("tab")));
    setActiveInfoId(null);
  }, [searchParams]);

  const set = (k: keyof typeof form, v: string) =>
    setForm((f) => ({ ...f, [k]: v }));

  const onSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    dispatch(clearUsersError());
    setSaved(false);
    const payload = {
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      middleName: form.middleName.trim() || undefined,
      phone: form.phone.trim(),
      countryCode: form.countryCode.trim(),
      title: form.title.trim() || undefined,
      specialty: form.specialty.trim() || undefined,
      licenseNumber: form.license.trim() || undefined,
      gender: (form.gender.trim() || undefined) as Gender | undefined,
      bio: form.bio.trim() || undefined,
    };
    try {
      await dispatch(updateMe(payload)).unwrap();
      setSaved(true);
      setIsEditing(false);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      console.error("[SETTINGS] updateMe failed", err);
    }
  };

  const handleSaveNotifications = async () => {
    setIsSavingNotif(true);
    setNotifSaved(false);
    dispatch(clearUsersError());
    try {
      await dispatch(updateNotificationPreferences(notifPrefs)).unwrap();
      setNotifSaved(true);
      setTimeout(() => setNotifSaved(false), 2500);
    } catch (err) {
      console.error("[SETTINGS] updateNotificationPreferences failed", err);
    } finally {
      setIsSavingNotif(false);
    }
  };

  const handleUnsubscribeEmails = async () => {
    setIsUnsubscribing(true);
    setUnsubscribeSuccess(false);
    dispatch(clearUsersError());
    try {
      await dispatch(unsubscribeEmails()).unwrap();
      setUnsubscribeSuccess(true);
      setNotifPrefs((prev) => ({
        ...prev,
        channels: { ...prev.channels, emailDigest: false },
      }));
      setTimeout(() => setUnsubscribeSuccess(false), 3000);
    } catch (err) {
      console.error("[SETTINGS] unsubscribeEmails failed", err);
    } finally {
      setIsUnsubscribing(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setImageSrc(reader.result as string);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const onCropComplete = useCallback(
    (_croppedArea: any, croppedAreaPixels: any) => {
      setCroppedAreaPixels(croppedAreaPixels);
    },
    [],
  );

  const handleConfirmCrop = async () => {
    if (!imageSrc || !croppedAreaPixels) return;
    setIsUploading(true);
    dispatch(clearUsersError());
    try {
      const croppedFile = await getCroppedImg(imageSrc, croppedAreaPixels);
      await dispatch(uploadProfilePicture(croppedFile)).unwrap();
      setSaved(true);
      setImageSrc(null);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      console.error("[SETTINGS] uploadProfilePicture failed", err);
    } finally {
      setIsUploading(false);
    }
  };

  const onLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    dispatch(clearAuthError());
    try {
      await dispatch(logout()).unwrap();
    } catch (err) {
      console.error("[SETTINGS] logout failed", err);
    } finally {
      setIsLogoutModalOpen(false);
      router.replace("/en/login");
    }
  };

  const handleSendOtp = () => {
    setOtpSent(true);
  };

  const handleConfirmDeleteAccount = async () => {
    if (sudoInput !== sudoTargetString || !deletePassword.trim()) return;
    setIsDeletingAccount(true);
    dispatch(clearUsersError());
    try {
      await dispatch(deleteAccount({ password: deletePassword })).unwrap();
      setIsDeleteModalOpen(false);
      router.replace("/en/login");
    } catch (err) {
      console.error("[SETTINGS] deleteAccount failed", err);
      setIsDeletingAccount(false);
    }
  };

  const busy = usersLoading || authLoading || isUploading;

  return (
    <div
      className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 transition-colors duration-200 overflow-x-hidden"
      style={{ color: colors.text }}
    >
      {/* Page header */}
      <div className="mb-6 sm:mb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.14em]" style={{ color: PRIMARY_COLOR }}>Settings</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Account settings</h1>
        <p className="mt-1.5 max-w-xl text-sm opacity-65">
          Your profile, sign-in security, alerts and what you can access, all in one place.
        </p>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-8">
        {/* Side navigation */}
        <aside className="min-w-0 lg:sticky lg:top-24">
          {/* who you are */}
          <div
            className="mb-3 hidden items-center gap-3 rounded-2xl border p-3 lg:flex"
            style={{ backgroundColor: colors.shadeBg, borderColor: theme === "dark" ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)" }}
          >
            {profile?.profilePicture ? (
              <img src={profile.profilePicture} alt="" className="h-10 w-10 shrink-0 rounded-xl object-cover" />
            ) : (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white" style={{ backgroundColor: PRIMARY_COLOR }}>
                {(profile?.firstName?.[0] || profile?.email?.[0] || "U").toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold">{[profile?.firstName, profile?.lastName].filter(Boolean).join(" ") || "Your account"}</div>
              <div className="truncate text-xs opacity-60">{profile?.email}</div>
            </div>
          </div>

          <nav
            className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:flex-col lg:gap-1 lg:overflow-visible lg:rounded-2xl lg:border lg:p-2 lg:pb-2"
            style={{ backgroundColor: undefined, borderColor: theme === "dark" ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)" }}
            aria-label="Settings sections"
          >
            {(
              [
                { id: "personal" as const, label: "Profile", hint: "Name, photo and contact", icon: User },
                { id: "notifications" as const, label: "Notifications", hint: "What we alert you about", icon: Bell },
                { id: "security" as const, label: "Security", hint: "Password and sessions", icon: KeyRound },
                { id: "permissions" as const, label: "Permissions", hint: "Your role and access", icon: Shield },
                { id: "ai" as const, label: "AI & Credits", hint: "Usage and limits", icon: Sparkles },
              ] as const
            ).map(({ id, label, hint, icon: Icon }) => {
              const on = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-current={on ? "page" : undefined}
                  ref={on ? (el) => { const row = el?.parentElement; if (el && row && row.scrollWidth > row.clientWidth) row.scrollTo({ left: el.offsetLeft - 16, behavior: "smooth" }); } : undefined}
                  onClick={() => {
                    setTab(id);
                    router.replace(`/dashboard/settings?tab=${id}`);
                  }}
                  className={`group flex shrink-0 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 text-left text-sm transition-all lg:border-transparent lg:py-2.5 ${on ? "font-semibold" : "opacity-70 hover:opacity-100"}`}
                  style={{
                    backgroundColor: on ? `${PRIMARY_COLOR}1a` : "transparent",
                    borderColor: on ? `${PRIMARY_COLOR}55` : theme === "dark" ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)",
                    color: colors.text,
                  }}
                >
                  <span
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-lg transition"
                    style={{ backgroundColor: on ? PRIMARY_COLOR : theme === "dark" ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)", color: on ? "#fff" : colors.text }}
                  >
                    <Icon size={15} />
                  </span>
                  <span className="min-w-0">
                    <span className="block whitespace-nowrap">{label}</span>
                    <span className="hidden text-xs font-normal opacity-60 lg:block">{hint}</span>
                  </span>
                </button>
              );
            })}
            <Link
              href="/dashboard/settings/trash"
              className="group flex shrink-0 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 text-left text-sm opacity-70 transition-all hover:opacity-100 lg:border-transparent lg:py-2.5"
              style={{ borderColor: theme === "dark" ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)", color: colors.text }}
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg" style={{ backgroundColor: theme === "dark" ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)" }}>
                <Trash2 size={15} />
              </span>
              <span className="min-w-0">
                <span className="block whitespace-nowrap">Trash</span>
                <span className="hidden text-xs font-normal opacity-60 lg:block">Restore deleted records</span>
              </span>
            </Link>
          </nav>
        </aside>

        {/* Section content */}
        <div className="w-full min-w-0">
          {tab === "personal" && (
            <div
              className="rounded-2xl border p-4 sm:p-6 lg:p-8 space-y-6"
              style={{
                backgroundColor: colors.shadeBg,
                borderColor:
                  theme === "dark"
                    ? "rgba(255,255,255,0.1)"
                    : "rgba(0,0,0,0.1)",
              }}
            >
              {/* Card Header & Edit Button */}
              <div
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b"
                style={{
                  borderColor:
                    theme === "dark"
                      ? "rgba(255,255,255,0.06)"
                      : "rgba(0,0,0,0.06)",
                }}
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="relative group shrink-0">
                    {profile?.profilePicture ? (
                      <img
                        src={profile.profilePicture}
                        alt="Profile"
                        className="flex h-14 w-14 items-center justify-center rounded-2xl object-cover border border-white/10"
                      />
                    ) : (
                      <div
                        className="flex h-14 w-14 items-center justify-center rounded-2xl text-white text-lg font-bold shrink-0"
                        style={{ backgroundColor: PRIMARY_COLOR }}
                      >
                        {(
                          form.firstName?.[0] ||
                          profile?.email?.[0] ||
                          "U"
                        ).toUpperCase()}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={busy}
                      className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 rounded-2xl flex items-center justify-center text-white transition-opacity cursor-pointer"
                      title="Update profile picture"
                    >
                      <Camera size={18} />
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleFileChange}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-base font-semibold truncate">
                      {form.firstName || form.lastName
                        ? `${form.firstName} ${form.lastName}`
                        : "Unnamed Practitioner"}
                    </p>
                    <p className="text-sm opacity-70 truncate">
                      {profile?.email}
                    </p>
                    <div
                      className="inline-flex items-center gap-1.5 mt-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold opacity-90 uppercase tracking-wider"
                      style={{
                        backgroundColor:
                          theme === "dark"
                            ? "rgba(255,255,255,0.1)"
                            : "rgba(0,0,0,0.06)",
                      }}
                    >
                      <Stethoscope size={11} />
                      <span>
                        {profile?.role?.replace(/_/g, " ") || "medical staff"}
                      </span>
                    </div>
                  </div>
                </div>

                {!isEditing ? (
                  <button
                    type="button"
                    onClick={() => setIsEditing(true)}
                    className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer transition-all hover:opacity-80"
                    style={{
                      borderColor:
                        theme === "dark"
                          ? "rgba(255,255,255,0.15)"
                          : "rgba(0,0,0,0.15)",
                      backgroundColor: colors.shadeBgSecond,
                    }}
                  >
                    <Pencil size={13} />
                    <span>Edit Profile</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer transition-all hover:opacity-80 opacity-70"
                    style={{
                      borderColor:
                        theme === "dark"
                          ? "rgba(255,255,255,0.15)"
                          : "rgba(0,0,0,0.15)",
                      backgroundColor: colors.shadeBgSecond,
                    }}
                  >
                    <X size={14} />
                    <span>Cancel</span>
                  </button>
                )}
              </div>

              {/* Success / Error Messages */}
              {usersError && (
                <div className="rounded-xl border border-red-500/40 bg-red-500/15 px-4 py-3 text-sm text-red-600 dark:text-red-300">
                  {usersError}
                </div>
              )}
              {saved && (
                <div
                  className="rounded-xl border px-4 py-3 text-sm font-medium"
                  style={{
                    backgroundColor: `${PRIMARY_COLOR}15`,
                    borderColor: `${PRIMARY_COLOR}40`,
                    color: PRIMARY_COLOR,
                  }}
                >
                  {message || "Professional profile updated successfully."}
                </div>
              )}

              {/* VIEW MODE */}
              {!isEditing ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-5 gap-x-6 py-2">
                  <div>
                    <span className="block text-xs font-medium opacity-50">
                      First name
                    </span>
                    <span className="text-sm font-medium mt-0.5 block truncate">
                      {form.firstName || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="block text-xs font-medium opacity-50">
                      Last name
                    </span>
                    <span className="text-sm font-medium mt-0.5 block truncate">
                      {form.lastName || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="block text-xs font-medium opacity-50">
                      Middle name
                    </span>
                    <span className="text-sm font-medium mt-0.5 block truncate">
                      {form.middleName || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="block text-xs font-medium opacity-50">
                      Professional title
                    </span>
                    <span className="text-sm font-medium mt-0.5 block truncate">
                      {form.title || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="block text-xs font-medium opacity-50">
                      Specialty
                    </span>
                    <span className="text-sm font-medium mt-0.5 block truncate">
                      {form.specialty || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="block text-xs font-medium opacity-50">
                      License
                    </span>
                    <span className="text-sm font-medium mt-0.5 block truncate">
                      {form.license || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="block text-xs font-medium opacity-50">
                      Gender
                    </span>
                    <span className="text-sm font-medium mt-0.5 block truncate capitalize">
                      {form.gender || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="block text-xs font-medium opacity-50">
                      Country code
                    </span>
                    <span className="text-sm font-medium mt-0.5 block truncate">
                      {form.countryCode || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="block text-xs font-medium opacity-50">
                      Phone number
                    </span>
                    <span className="text-sm font-medium mt-0.5 block truncate">
                      {form.phone || "—"}
                    </span>
                  </div>
                  <div className="sm:col-span-2 pt-2">
                    <span className="block text-xs font-medium opacity-50">
                      Professional Bio / Summary
                    </span>
                    <p className="text-sm opacity-80 mt-1 leading-relaxed break-words">
                      {form.bio || "No professional summary provided yet."}
                    </p>
                  </div>
                </div>
              ) : (
                /* EDIT MODE FORM */
                <form onSubmit={onSaveProfile} className="space-y-5">
                  <div
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border"
                    style={{
                      backgroundColor: colors.shadeBgSecond,
                      borderColor:
                        theme === "dark"
                          ? "rgba(255,255,255,0.08)"
                          : "rgba(0,0,0,0.08)",
                    }}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="flex h-10 w-10 items-center justify-center rounded-xl shrink-0"
                        style={{
                          backgroundColor: `${PRIMARY_COLOR}15`,
                          color: PRIMARY_COLOR,
                        }}
                      >
                        <Camera size={18} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold">Profile Picture</p>
                        <p className="text-[11px] opacity-60 truncate">
                          Upload and crop official photo (PNG, JPG)
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={busy}
                      className="w-full sm:w-auto px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer hover:opacity-80 transition-opacity"
                      style={{
                        borderColor:
                          theme === "dark"
                            ? "rgba(255,255,255,0.15)"
                            : "rgba(0,0,0,0.15)",
                        backgroundColor: colors.shadeBg,
                      }}
                    >
                      Choose Picture
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className={labelCls}>First name *</label>
                      <input
                        className={inputCls}
                        placeholder="e.g., Alexander"
                        value={form.firstName}
                        disabled={busy}
                        onChange={(e) => set("firstName", e.target.value)}
                        style={{
                          backgroundColor: colors.shadeBgSecond,
                          borderColor:
                            theme === "dark"
                              ? "rgba(255,255,255,0.12)"
                              : "rgba(0,0,0,0.12)",
                        }}
                        required
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Last name *</label>
                      <input
                        className={inputCls}
                        placeholder="e.g., Wright"
                        value={form.lastName}
                        disabled={busy}
                        onChange={(e) => set("lastName", e.target.value)}
                        style={{
                          backgroundColor: colors.shadeBgSecond,
                          borderColor:
                            theme === "dark"
                              ? "rgba(255,255,255,0.12)"
                              : "rgba(0,0,0,0.12)",
                        }}
                        required
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Middle name</label>
                      <input
                        className={inputCls}
                        placeholder="e.g., Chukwuma"
                        value={form.middleName}
                        disabled={busy}
                        onChange={(e) => set("middleName", e.target.value)}
                        style={{
                          backgroundColor: colors.shadeBgSecond,
                          borderColor:
                            theme === "dark"
                              ? "rgba(255,255,255,0.12)"
                              : "rgba(0,0,0,0.12)",
                        }}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Professional title</label>
                      <input
                        className={inputCls}
                        placeholder="e.g., Dr., Consultant, Nurse"
                        value={form.title}
                        disabled={busy}
                        onChange={(e) => set("title", e.target.value)}
                        style={{
                          backgroundColor: colors.shadeBgSecond,
                          borderColor:
                            theme === "dark"
                              ? "rgba(255,255,255,0.12)"
                              : "rgba(0,0,0,0.12)",
                        }}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Specialty</label>
                      <input
                        className={inputCls}
                        placeholder="e.g., Cardiology, Pediatrics"
                        value={form.specialty}
                        disabled={busy}
                        onChange={(e) => set("specialty", e.target.value)}
                        style={{
                          backgroundColor: colors.shadeBgSecond,
                          borderColor:
                            theme === "dark"
                              ? "rgba(255,255,255,0.12)"
                              : "rgba(0,0,0,0.12)",
                        }}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>License</label>
                      <input
                        className={inputCls}
                        placeholder="e.g., MD-123456"
                        value={form.license}
                        disabled={busy}
                        onChange={(e) => set("license", e.target.value)}
                        style={{
                          backgroundColor: colors.shadeBgSecond,
                          borderColor:
                            theme === "dark"
                              ? "rgba(255,255,255,0.12)"
                              : "rgba(0,0,0,0.12)",
                        }}
                      />
                    </div>

                    <div className="relative" ref={genderDropdownRef}>
                      <label className={labelCls}>Gender</label>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setIsGenderOpen(!isGenderOpen)}
                        className={`${inputCls} flex items-center justify-between text-left cursor-pointer`}
                        style={{
                          backgroundColor: colors.shadeBgSecond,
                          borderColor:
                            theme === "dark"
                              ? "rgba(255,255,255,0.12)"
                              : "rgba(0,0,0,0.12)",
                        }}
                      >
                        <span
                          className={form.gender ? "capitalize" : "opacity-40"}
                        >
                          {form.gender
                            ? form.gender.charAt(0).toUpperCase() +
                              form.gender.slice(1)
                            : "Select gender"}
                        </span>
                        <ChevronDown
                          size={16}
                          className={`transition-transform opacity-60 ${
                            isGenderOpen ? "rotate-180" : ""
                          }`}
                        />
                      </button>

                      {isGenderOpen && (
                        <div
                          className="absolute z-30 mt-1.5 w-full rounded-xl border shadow-lg overflow-hidden py-1"
                          style={{
                            backgroundColor: colors.shadeBg,
                            borderColor:
                              theme === "dark"
                                ? "rgba(255,255,255,0.15)"
                                : "rgba(0,0,0,0.15)",
                          }}
                        >
                          {[
                            { label: "Male", value: "male" },
                            { label: "Female", value: "female" },
                            { label: "Other", value: "other" },
                          ].map((option) => (
                            <button
                              key={option.value}
                              type="button"
                              onClick={() => {
                                set("gender", option.value);
                                setIsGenderOpen(false);
                              }}
                              className="w-full text-left px-3.5 py-2 text-sm transition-colors hover:opacity-100 flex items-center justify-between cursor-pointer"
                              style={{
                                backgroundColor:
                                  form.gender === option.value
                                    ? `${PRIMARY_COLOR}15`
                                    : "transparent",
                                color:
                                  form.gender === option.value
                                    ? PRIMARY_COLOR
                                    : colors.text,
                              }}
                            >
                              <span className="font-medium">
                                {option.label}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div>
                      <label className={labelCls}>Country code</label>
                      <input
                        className={inputCls}
                        placeholder="+234"
                        value={form.countryCode}
                        disabled={busy}
                        onChange={(e) => set("countryCode", e.target.value)}
                        style={{
                          backgroundColor: colors.shadeBgSecond,
                          borderColor:
                            theme === "dark"
                              ? "rgba(255,255,255,0.12)"
                              : "rgba(0,0,0,0.12)",
                        }}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Phone number</label>
                      <input
                        className={inputCls}
                        placeholder="e.g., 803 000 0000"
                        value={form.phone}
                        disabled={busy}
                        onChange={(e) => set("phone", e.target.value)}
                        style={{
                          backgroundColor: colors.shadeBgSecond,
                          borderColor:
                            theme === "dark"
                              ? "rgba(255,255,255,0.12)"
                              : "rgba(0,0,0,0.12)",
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <label className={labelCls}>
                      Professional Bio / Summary
                    </label>
                    <textarea
                      className={`${inputCls} h-28 py-2.5 resize-none`}
                      placeholder="Brief professional overview, certifications, or clinical background..."
                      value={form.bio}
                      disabled={busy}
                      maxLength={500}
                      onChange={(e) => set("bio", e.target.value)}
                      style={{
                        backgroundColor: colors.shadeBgSecond,
                        borderColor:
                          theme === "dark"
                            ? "rgba(255,255,255,0.12)"
                            : "rgba(0,0,0,0.12)",
                      }}
                    />
                    <div className="flex justify-end mt-1">
                      <span className="text-[11px] opacity-50">
                        {form.bio.length}/500 chars
                      </span>
                    </div>
                  </div>

                  <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <button
                      type="submit"
                      disabled={busy}
                      style={{ backgroundColor: PRIMARY_COLOR }}
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-xl px-6 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50 transition-all cursor-pointer"
                    >
                      {busy ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : (
                        <Save size={16} />
                      )}
                      {busy ? "Saving Changes…" : "Save Changes"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditing(false)}
                      className="h-11 px-5 rounded-xl text-sm font-medium border opacity-75 hover:opacity-100 transition-opacity cursor-pointer"
                      style={{
                        borderColor:
                          theme === "dark"
                            ? "rgba(255,255,255,0.15)"
                            : "rgba(0,0,0,0.15)",
                        backgroundColor: colors.shadeBgSecond,
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* NOTIFICATIONS TAB CONTENT */}
          {tab === "notifications" && (
            <div
              className="rounded-2xl border p-4 sm:p-6 lg:p-8 space-y-6"
              style={{
                backgroundColor: colors.shadeBg,
                borderColor:
                  theme === "dark"
                    ? "rgba(255,255,255,0.1)"
                    : "rgba(0,0,0,0.1)",
              }}
            >
              <div
                className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b"
                style={{
                  borderColor:
                    theme === "dark"
                      ? "rgba(255,255,255,0.06)"
                      : "rgba(0,0,0,0.06)",
                }}
              >
                <div>
                  <h2 className="text-base font-semibold">
                    Notification Preferences
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm opacity-70">
                    Configure real-time clinical push alerts, urgent emergency
                    warnings, and digests.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
                  <button
                    type="button"
                    onClick={handleUnsubscribeEmails}
                    disabled={isUnsubscribing}
                    className="flex-1 sm:flex-initial inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-xs font-semibold border hover:opacity-80 transition-all cursor-pointer shrink-0"
                    style={{
                      borderColor:
                        theme === "dark"
                          ? "rgba(255,255,255,0.2)"
                          : "rgba(0,0,0,0.2)",
                      backgroundColor: colors.shadeBgSecond,
                    }}
                  >
                    {isUnsubscribing ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Mail size={14} />
                    )}
                    <span>Unsubscribe Emails</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveNotifications}
                    disabled={isSavingNotif}
                    style={{ backgroundColor: PRIMARY_COLOR }}
                    className="flex-1 sm:flex-initial inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-55 transition-all cursor-pointer shadow-sm shrink-0"
                  >
                    {isSavingNotif ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Save size={14} />
                    )}
                    <span>Save Preferences</span>
                  </button>
                </div>
              </div>

              {notifSaved && (
                <div
                  className="rounded-xl border px-4 py-3 text-sm font-medium flex items-center gap-2"
                  style={{
                    backgroundColor: `${PRIMARY_COLOR}15`,
                    borderColor: `${PRIMARY_COLOR}40`,
                    color: PRIMARY_COLOR,
                  }}
                >
                  <CheckCircle2 size={16} />
                  <span>Notification preferences updated successfully.</span>
                </div>
              )}

              {unsubscribeSuccess && (
                <div
                  className="rounded-xl border px-4 py-3 text-sm font-medium flex items-center gap-2"
                  style={{
                    backgroundColor: `${PRIMARY_COLOR}15`,
                    borderColor: `${PRIMARY_COLOR}40`,
                    color: PRIMARY_COLOR,
                  }}
                >
                  <CheckCircle2 size={16} />
                  <span>Successfully unsubscribed from email digests.</span>
                </div>
              )}

              {/* Push Notifications Section */}
              <div className="space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider opacity-50">
                  Real-Time Push Alerts
                </h3>

                <div
                  className="rounded-xl overflow-hidden"
                  style={{
                    backgroundColor: colors.shadeBgSecond,
                  }}
                >
                  <div className="flex items-center justify-between p-4 border-b border-black/5 dark:border-white/5">
                    <div className="space-y-0.5 pr-4">
                      <p className="text-sm font-medium">
                        Critical Emergency & Siren Alerts
                      </p>
                      <p className="text-xs opacity-60">
                        Instant notifications for code blue, trauma triage, and
                        life-support triggers.
                      </p>
                    </div>
                    <ToggleSwitch
                      checked={notifPrefs.push.emergency}
                      onChange={(checked) =>
                        setNotifPrefs({
                          ...notifPrefs,
                          push: { ...notifPrefs.push, emergency: checked },
                        })
                      }
                    />
                  </div>

                  <div className="flex items-center justify-between p-4 border-b border-black/5 dark:border-white/5">
                    <div className="space-y-0.5 pr-4">
                      <p className="text-sm font-medium">
                        Laboratory Result Updates
                      </p>
                      <p className="text-xs opacity-60">
                        Notify immediately when stat or routine lab test results
                        are verified.
                      </p>
                    </div>
                    <ToggleSwitch
                      checked={notifPrefs.push.labs}
                      onChange={(checked) =>
                        setNotifPrefs({
                          ...notifPrefs,
                          push: { ...notifPrefs.push, labs: checked },
                        })
                      }
                    />
                  </div>

                  <div className="flex items-center justify-between p-4 border-b border-black/5 dark:border-white/5">
                    <div className="space-y-0.5 pr-4">
                      <p className="text-sm font-medium">
                        Pharmacy & Dispensing Orders
                      </p>
                      <p className="text-xs opacity-60">
                        Alerts regarding e-prescription readiness, stock
                        requests, and refills.
                      </p>
                    </div>
                    <ToggleSwitch
                      checked={notifPrefs.push.pharmacy}
                      onChange={(checked) =>
                        setNotifPrefs({
                          ...notifPrefs,
                          push: { ...notifPrefs.push, pharmacy: checked },
                        })
                      }
                    />
                  </div>

                  <div className="flex items-center justify-between p-4">
                    <div className="space-y-0.5 pr-4">
                      <p className="text-sm font-medium">
                        Wards & Patient Admission Updates
                      </p>
                      <p className="text-xs opacity-60">
                        Receive updates on bed transfers, admissions, and
                        discharge clearances.
                      </p>
                    </div>
                    <ToggleSwitch
                      checked={notifPrefs.push.wards}
                      onChange={(checked) =>
                        setNotifPrefs({
                          ...notifPrefs,
                          push: { ...notifPrefs.push, wards: checked },
                        })
                      }
                    />
                  </div>
                </div>
              </div>

              {/* Delivery Channels & Audio */}
              <div className="space-y-4 pt-2">
                <h3 className="text-xs font-bold uppercase tracking-wider opacity-50">
                  Channels & Audio Settings
                </h3>

                <div
                  className="rounded-xl overflow-hidden"
                  style={{
                    backgroundColor: colors.shadeBgSecond,
                  }}
                >
                  <div className="flex items-center justify-between p-4 border-b border-black/5 dark:border-white/5">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/10 text-blue-500 shrink-0">
                        <Mail size={16} />
                      </div>
                      <div className="space-y-0.5 pr-4 min-w-0">
                        <p className="text-sm font-medium truncate">
                          Daily Email Digest Summary
                        </p>
                        <p className="text-xs opacity-60">
                          Receive a consolidated daily report of patient care
                          metrics and shifts.
                        </p>
                      </div>
                    </div>
                    <ToggleSwitch
                      checked={notifPrefs.channels.emailDigest}
                      onChange={(checked) =>
                        setNotifPrefs({
                          ...notifPrefs,
                          channels: {
                            ...notifPrefs.channels,
                            emailDigest: checked,
                          },
                        })
                      }
                    />
                  </div>

                  <div className="flex items-center justify-between p-4 border-b border-black/5 dark:border-white/5">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-green-500/10 text-green-500 shrink-0">
                        <Smartphone size={16} />
                      </div>
                      <div className="space-y-0.5 pr-4 min-w-0">
                        <p className="text-sm font-medium truncate">
                          SMS Emergency Dispatch
                        </p>
                        <p className="text-xs opacity-60">
                          Forward high-priority crisis alerts directly to
                          registered mobile phone.
                        </p>
                      </div>
                    </div>
                    <ToggleSwitch
                      checked={notifPrefs.channels.smsEmergency}
                      onChange={(checked) =>
                        setNotifPrefs({
                          ...notifPrefs,
                          channels: {
                            ...notifPrefs.channels,
                            smsEmergency: checked,
                          },
                        })
                      }
                    />
                  </div>

                  {/* In-App Audio Chimes - Locked / Coming Soon */}
                  <div className="flex items-center justify-between p-4 opacity-75">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/10 text-amber-500 shrink-0">
                        <Volume2 size={16} />
                      </div>
                      <div className="space-y-0.5 pr-4 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium truncate">
                            In-App Audio Chimes
                          </p>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-600 dark:text-amber-400 shrink-0">
                            <Clock size={10} /> Coming Soon
                          </span>
                        </div>
                        <p className="text-xs opacity-60">
                          Play soft notification chimes when new messages or
                          critical alerts arrive.
                        </p>
                      </div>
                    </div>
                    <div className="pointer-events-none opacity-50 shrink-0">
                      <ToggleSwitch checked={false} onChange={() => {}} />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === "security" && (
            <div
              className="rounded-2xl border p-4 sm:p-6 lg:p-8 space-y-6"
              style={{
                backgroundColor: colors.shadeBg,
                borderColor:
                  theme === "dark"
                    ? "rgba(255,255,255,0.1)"
                    : "rgba(0,0,0,0.1)",
              }}
            >
              <div>
                <h2 className="text-base font-semibold">
                  Active Session Security
                </h2>
                <p className="mt-1 text-sm opacity-70">
                  Manage your active workstation session and authentication
                  clearance.
                </p>
              </div>

              {/* Active Session Badge */}
              <div
                className="flex items-center justify-between p-4 rounded-xl border"
                style={{
                  backgroundColor: colors.shadeBgSecond,
                  borderColor:
                    theme === "dark"
                      ? "rgba(255,255,255,0.08)"
                      : "rgba(0,0,0,0.08)",
                }}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-xl shrink-0"
                    style={{
                      backgroundColor: `${PRIMARY_COLOR}15`,
                      color: PRIMARY_COLOR,
                    }}
                  >
                    <Laptop size={20} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wider opacity-50">
                        Current Session
                      </span>
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold"
                        style={{
                          backgroundColor: `${PRIMARY_COLOR}15`,
                          color: PRIMARY_COLOR,
                        }}
                      >
                        <ShieldCheck size={11} /> Connected
                      </span>
                    </div>
                    <p className="text-sm font-medium truncate mt-0.5">
                      {profile?.email || "ikennaibenemee@gmail.com"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Termination Box */}
              <div className="rounded-xl bg-red-600 dark:bg-red-700 text-white p-5 space-y-4 shadow-md">
                <div className="flex items-center gap-2.5 font-semibold text-sm text-white">
                  <ShieldAlert size={18} />
                  <span>Terminate Active Session</span>
                </div>
                <p className="text-sm text-white/90 leading-relaxed">
                  Signing out will invalidate your authentication credentials on
                  this terminal workstation immediately. You will need your
                  secure login credentials to regain access.
                </p>
                <div>
                  <button
                    type="button"
                    onClick={() => setIsLogoutModalOpen(true)}
                    disabled={busy || isLoggingOut}
                    className="w-full sm:w-auto inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-white text-red-600 px-5 text-sm font-semibold hover:bg-white/90 disabled:opacity-50 transition-colors cursor-pointer shadow-sm"
                  >
                    <LogOut size={16} />
                    <span>Secure Log Out</span>
                  </button>
                </div>
              </div>

              {/* Delete Account Section */}
              <div
                className="rounded-xl border p-5 space-y-4"
                style={{
                  backgroundColor: colors.shadeBgSecond,
                  borderColor:
                    theme === "dark"
                      ? "rgba(239, 68, 68, 0.3)"
                      : "rgba(239, 68, 68, 0.2)",
                }}
              >
                <div className="flex items-center gap-2.5 font-semibold text-sm text-red-600 dark:text-red-400">
                  <Trash2 size={18} />
                  <span>Delete Account & Practitioner Profile</span>
                </div>
                <p className="text-xs opacity-75 leading-relaxed">
                  Deactivate your account and schedule it for deletion. You are
                  signed out straight away, but nothing is removed for 90 days:
                  sign in or use the link in our email to restore it any time
                  before then.
                </p>
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      setOtpSent(false);
                      setOtpCode("");
                      setSudoInput("");
                      setDeletePassword("");
                      setIsDeleteModalOpen(true);
                    }}
                    className="w-full sm:w-auto inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-red-600 hover:bg-red-700 text-white px-4 text-xs font-semibold transition-colors cursor-pointer shadow-xs"
                  >
                    <Trash2 size={15} />
                    <span>Delete Account</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* PERMISSIONS TAB CONTENT */}
          {tab === "permissions" && (
            <div
              className="rounded-2xl border p-4 sm:p-6 lg:p-8 space-y-6"
              style={{
                backgroundColor: colors.shadeBg,
                borderColor:
                  theme === "dark"
                    ? "rgba(255,255,255,0.1)"
                    : "rgba(0,0,0,0.1)",
              }}
            >
              <div
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b"
                style={{
                  borderColor:
                    theme === "dark"
                      ? "rgba(255,255,255,0.06)"
                      : "rgba(0,0,0,0.06)",
                }}
              >
                <div>
                  <h2 className="text-base font-semibold">
                    Roles &amp; Permissions
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm opacity-70">
                    Assigned roles, module access capabilities, and granted
                    permissions. Click any{" "}
                    <span className="font-semibold">info</span> icon to see what
                    each module or action does.
                  </p>
                </div>
                <span className="text-xs font-semibold opacity-70 shrink-0">
                  {permissionsList.length} permissions granted
                </span>
              </div>

              {/* Roles Badges */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider opacity-50">
                  Assigned Roles
                </h3>
                <div className="flex flex-wrap gap-2">
                  {roleSummary.labels.map((roleLabel) => (
                    <span
                      key={roleLabel}
                      className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold capitalize border"
                      style={{
                        backgroundColor: `${PRIMARY_COLOR}15`,
                        borderColor: `${PRIMARY_COLOR}35`,
                        color: PRIMARY_COLOR,
                      }}
                    >
                      <Stethoscope size={13} />
                      <span>{roleLabel}</span>
                    </span>
                  ))}
                  {roleSummary.isOwner && (
                    <span className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border border-amber-500/30 bg-amber-500/10 text-amber-500">
                      <Crown size={13} />
                      <span>Hospital Owner</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Module-by-module Capabilities */}
              {modulesEntries.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider opacity-50">
                    Module Access
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 gap-2.5">
                    {modulesEntries.map(([modName, actions]) => {
                      const infoId = `mod-${modName}`;
                      const isOpen = activeInfoId === infoId;
                      return (
                        <div
                          key={modName}
                          className="rounded-xl border p-3 space-y-2"
                          style={{
                            backgroundColor: colors.shadeBgSecond,
                            borderColor: isOpen
                              ? PRIMARY_COLOR
                              : theme === "dark"
                                ? "rgba(255,255,255,0.08)"
                                : "rgba(0,0,0,0.08)",
                          }}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-bold uppercase tracking-wide">
                              {modName.replace(/_/g, " ")}
                            </p>
                            <button
                              type="button"
                              onClick={() =>
                                setActiveInfoId(isOpen ? null : infoId)
                              }
                              aria-label={`Info about ${modName.replace(/_/g, " ")}`}
                              title={`About ${modName.replace(/_/g, " ")}`}
                              className="p-1 rounded-md opacity-70 hover:opacity-100 transition-opacity cursor-pointer shrink-0"
                              style={{
                                color: isOpen ? PRIMARY_COLOR : colors.text,
                              }}
                            >
                              <Info size={14} />
                            </button>
                          </div>

                          <p className="text-xs opacity-70 break-words">
                            {actions.length > 0
                              ? actions.map(formatPermissionAction).join(", ")
                              : "no access"}
                          </p>

                          {isOpen && (
                            <div
                              className="rounded-lg border p-2.5 text-[11px] leading-relaxed space-y-1.5"
                              style={{
                                backgroundColor: colors.shadeBg,
                                borderColor:
                                  theme === "dark"
                                    ? "rgba(255,255,255,0.1)"
                                    : "rgba(0,0,0,0.1)",
                              }}
                            >
                              <p className="opacity-90">
                                {getModuleInfo(modName)}
                              </p>
                              {actions.length > 0 && (
                                <ul className="space-y-1 pt-1 border-t border-black/5 dark:border-white/5 opacity-80">
                                  {actions.map((act) => (
                                    <li key={act}>
                                      <span className="font-semibold">
                                        {formatPermissionAction(act)}:
                                      </span>{" "}
                                      {getActionInfo(act, modName)}
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* All Granted Permission Keys */}
              {permissionsList.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider opacity-50">
                    All Granted Permissions
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {permissionsList.map((perm) => {
                      const infoId = `perm-${perm}`;
                      const isOpen = activeInfoId === infoId;
                      return (
                        <button
                          key={perm}
                          type="button"
                          onClick={() =>
                            setActiveInfoId(isOpen ? null : infoId)
                          }
                          title={getPermissionKeyInfo(perm)}
                          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-medium border opacity-90 hover:opacity-100 transition-all cursor-pointer"
                          style={{
                            backgroundColor: isOpen
                              ? `${PRIMARY_COLOR}15`
                              : colors.shadeBgSecond,
                            borderColor: isOpen
                              ? `${PRIMARY_COLOR}50`
                              : theme === "dark"
                                ? "rgba(255,255,255,0.1)"
                                : "rgba(0,0,0,0.1)",
                            color: isOpen ? PRIMARY_COLOR : colors.text,
                          }}
                        >
                          <span>{formatPermissionKey(perm)}</span>
                          <Info size={12} className="opacity-70 shrink-0" />
                        </button>
                      );
                    })}
                  </div>

                  {activeInfoId?.startsWith("perm-") && (
                    <div
                      className="rounded-xl border p-3 text-xs leading-relaxed flex items-start justify-between gap-3"
                      style={{
                        backgroundColor: colors.shadeBgSecond,
                        borderColor: `${PRIMARY_COLOR}40`,
                      }}
                    >
                      <div className="space-y-0.5">
                        <p className="font-semibold">
                          {formatPermissionKey(
                            activeInfoId.replace("perm-", ""),
                          )}
                        </p>
                        <p className="opacity-80">
                          {getPermissionKeyInfo(
                            activeInfoId.replace("perm-", ""),
                          )}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveInfoId(null)}
                        className="opacity-60 hover:opacity-100 cursor-pointer shrink-0"
                        aria-label="Close permission info"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {tab === "ai" && (
            <div
              className="rounded-2xl border p-4 sm:p-6 lg:p-8 space-y-6"
              style={{
                backgroundColor: colors.shadeBg,
                borderColor: theme === "dark" ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)",
              }}
            >
              <div>
                <h2 className="text-base font-semibold">AI features</h2>
                <p className="mt-1 text-xs sm:text-sm opacity-70">
                  Turn AI-assisted tools on or off for everyone in this hospital, and manage your Medicules AI Credits.
                </p>
              </div>

              {aiSettingsLoading && !aiSettings ? (
                <div className="flex items-center gap-2 text-xs opacity-60">
                  <Loader2 size={14} className="animate-spin" /> Loading AI settings…
                </div>
              ) : (
                <div className="space-y-3">
                  <ToggleSwitch
                    checked={aiSettings?.enabled !== false}
                    onChange={(v: boolean) => toggleAiSetting("enabled", v)}
                    label="AI features enabled"
                  />
                  <ToggleSwitch
                    checked={aiSettings?.voiceConsultationEnabled !== false}
                    onChange={(v: boolean) => toggleAiSetting("voiceConsultationEnabled", v)}
                    label="Voice-to-consultation AI assist"
                  />
                </div>
              )}

              <div
                className="rounded-xl border p-4 space-y-3"
                style={{ borderColor: theme === "dark" ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)" }}
              >
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Coins size={15} style={{ color: PRIMARY_COLOR }} /> Medicules AI Credits
                </div>
                {aiCreditsLoading && !aiCredits ? (
                  <div className="flex items-center gap-2 text-xs opacity-60">
                    <Loader2 size={14} className="animate-spin" /> Loading balance…
                  </div>
                ) : !aiCredits?.withAi ? (
                  <p className="text-xs opacity-60">
                    Your current plan doesn&apos;t include AI. Upgrade to a plan with AI enabled to get a weekly credit allowance and use AI features.
                  </p>
                ) : (
                  <>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                      <div>
                        <p className="opacity-55">Weekly</p>
                        <p className="text-base font-semibold">{aiCredits.weeklyBalance.toLocaleString()}</p>
                      </div>
                      <div>
                        <p className="opacity-55">Purchased</p>
                        <p className="text-base font-semibold">{aiCredits.purchasedBalance.toLocaleString()}</p>
                      </div>
                      <div>
                        <p className="opacity-55">Total</p>
                        <p className="text-base font-semibold">{aiCredits.totalBalance.toLocaleString()}</p>
                      </div>
                      <div>
                        <p className="opacity-55">Resets</p>
                        <p className="text-base font-semibold">
                          {new Date(aiCredits.nextWeeklyResetAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                        </p>
                      </div>
                    </div>

                    <div>
                      <p className="mb-2 text-xs font-medium opacity-70">Top up credits</p>
                      <div className="flex flex-wrap gap-2">
                        {aiBundles.map((b) => (
                          <button
                            key={b.credits}
                            type="button"
                            disabled={topupBusy !== null}
                            onClick={() => startTopup(b.credits)}
                            className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition hover:opacity-80 disabled:opacity-50"
                            style={{ borderColor: theme === "dark" ? "rgba(255,255,255,0.15)" : "rgba(0,0,0,0.12)" }}
                          >
                            {topupBusy === b.credits ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
                            {b.credits.toLocaleString()} credits — ₦{b.amount.toLocaleString()}
                          </button>
                        ))}
                      </div>
                      <p className="mt-2 text-[11px] opacity-50">
                        Top-up pricing is {aiCredits.topupMarkupMultiplier}x the underlying AI usage cost. Your weekly plan allowance isn&apos;t marked up.
                      </p>
                    </div>

                    {aiTransactions.length > 0 && (
                      <div>
                        <p className="mb-2 text-xs font-medium opacity-70">Recent activity</p>
                        <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                          {aiTransactions.slice(0, 20).map((t) => (
                            <div key={t._id} className="flex items-center justify-between text-[11px] opacity-70">
                              <span className="truncate pr-2">{t.description || t.type.replace(/_/g, " ")}</span>
                              <span className={`shrink-0 font-medium ${t.credits < 0 ? "text-red-500" : "text-emerald-500"}`}>
                                {t.credits > 0 ? "+" : ""}
                                {t.credits.toLocaleString()}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Guides & Context Panel */}
        <div className="space-y-6 lg:col-start-2">
          <div
            className="rounded-2xl border p-5 sm:p-6 space-y-4"
            style={{
              backgroundColor: colors.shadeBg,
              borderColor:
                theme === "dark" ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)",
            }}
          >
            <div className="flex items-center gap-2.5 font-semibold text-sm">
              <Info size={18} style={{ color: PRIMARY_COLOR }} />
              <span>Practitioner Identity Guide</span>
            </div>
            <p className="text-xs opacity-75 leading-relaxed">
              Your professional details are securely recorded across clinical
              notes, SOAP consultations, and digital e-Prescriptions generated
              within the hospital hospital network.
            </p>
            <div
              className="space-y-3 pt-3 border-t text-xs opacity-80"
              style={{
                borderColor:
                  theme === "dark"
                    ? "rgba(255,255,255,0.06)"
                    : "rgba(0,0,0,0.06)",
              }}
            >
              <div>
                <strong className="block font-semibold opacity-100 mb-0.5">
                  Professional Title:
                </strong>
                <span className="opacity-75">
                  Appears alongside your name on medical chart signatures and
                  reports.
                </span>
              </div>
              <div>
                <strong className="block font-semibold opacity-100 mb-0.5">
                  Profile Picture & Cropping:
                </strong>
                <span className="opacity-75">
                  Upload any photo to crop and adjust before saving your
                  official practitioner badge.
                </span>
              </div>
            </div>
          </div>

          <div
            className="rounded-2xl border p-5 sm:p-6 space-y-3"
            style={{
              backgroundColor: colors.shadeBg,
              borderColor:
                theme === "dark" ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)",
            }}
          >
            <div className="flex items-center gap-2.5 font-semibold text-sm">
              <Building2 size={18} className="opacity-70" />
              <span>Hospital Compliance</span>
            </div>
            <p className="text-xs opacity-75 leading-relaxed">
              All profile updates comply with strict data protection standards
              and audit log requirements. Unauthorized alterations to medical
              credentials are tracked automatically.
            </p>
          </div>
        </div>
      </div>

      {/* Delete Account Confirmation Modal */}
      {isDeleteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs overflow-y-auto">
          <div
            className="w-full max-w-md rounded-2xl border p-5 sm:p-6 space-y-5 shadow-2xl my-auto max-h-[90vh] overflow-y-auto"
            style={{
              backgroundColor: colors.shadeBg,
              borderColor:
                theme === "dark"
                  ? "rgba(255,255,255,0.15)"
                  : "rgba(0,0,0,0.15)",
            }}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-500/10 text-red-600 dark:text-red-400 shrink-0">
                  <AlertTriangle size={20} />
                </div>
                <h3 className="text-base font-bold text-red-600 dark:text-red-400">
                  Delete your account?
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsDeleteModalOpen(false)}
                className="opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3 text-xs opacity-80 leading-relaxed">
              <p>
                Your account will be <strong>deactivated now</strong> and{" "}
                <strong className="text-red-500">permanently deleted in 90 days</strong>{" "}
                ({new Date(Date.now() + 90 * 86400000).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}).
              </p>
              <ul className="list-disc space-y-1 pl-4">
                <li>You are signed out everywhere and can&apos;t sign in until you reactivate.</li>
                <li>Clinical notes, prescriptions and audit history you created stay with the hospital.</li>
                <li>In the last 14 days we email you every day with a one-click link to keep your account.</li>
                <li>After 90 days your personal details are removed for good. This can&apos;t be undone.</li>
              </ul>
              <p>
                To proceed, verify your account password and enter the email OTP
                code sent to (
                <span className="font-semibold">
                  {profile?.email || "your email"}
                </span>
                ).
              </p>
            </div>

            <div className="space-y-4 pt-2">
              {!otpSent ? (
                <button
                  type="button"
                  onClick={handleSendOtp}
                  className="w-full h-11 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors cursor-pointer shadow-sm flex items-center justify-center gap-2"
                >
                  <Mail size={15} />
                  <span>Send Deletion OTP to Email</span>
                </button>
              ) : (
                <div className="space-y-3 animate-fadeIn">
                  <div>
                    <label className={labelCls}>
                      Confirm Account Password *
                    </label>
                    <input
                      type="password"
                      placeholder="Enter your current password"
                      value={deletePassword}
                      onChange={(e) => setDeletePassword(e.target.value)}
                      className={inputCls}
                      style={{
                        backgroundColor: colors.shadeBgSecond,
                        borderColor:
                          theme === "dark"
                            ? "rgba(255,255,255,0.15)"
                            : "rgba(0,0,0,0.15)",
                      }}
                    />
                  </div>

                  <div>
                    <label className={labelCls}>Enter Email OTP Code *</label>
                    <input
                      type="text"
                      placeholder="e.g., 482910"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      className={inputCls}
                      style={{
                        backgroundColor: colors.shadeBgSecond,
                        borderColor:
                          theme === "dark"
                            ? "rgba(255,255,255,0.15)"
                            : "rgba(0,0,0,0.15)",
                      }}
                    />
                  </div>

                  <div>
                    <label className={labelCls}>
                      Copy & Paste Sudo String:{" "}
                      <code className="text-red-500 font-bold select-all bg-red-500/10 px-1 py-0.5 rounded break-all">
                        {sudoTargetString}
                      </code>
                    </label>
                    <input
                      type="text"
                      placeholder="Paste DELETE-ACCOUNT-PERMANENT here"
                      value={sudoInput}
                      onChange={(e) => setSudoInput(e.target.value)}
                      className={inputCls}
                      style={{
                        backgroundColor: colors.shadeBgSecond,
                        borderColor:
                          theme === "dark"
                            ? "rgba(255,255,255,0.15)"
                            : "rgba(0,0,0,0.15)",
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            <div
              className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-3 border-t"
              style={{
                borderColor:
                  theme === "dark"
                    ? "rgba(255,255,255,0.08)"
                    : "rgba(0,0,0,0.08)",
              }}
            >
              <button
                type="button"
                onClick={() => setIsDeleteModalOpen(false)}
                disabled={isDeletingAccount}
                className="h-10 px-4 rounded-xl text-xs font-semibold border opacity-75 hover:opacity-100 transition-opacity cursor-pointer"
                style={{
                  borderColor:
                    theme === "dark"
                      ? "rgba(255,255,255,0.15)"
                      : "rgba(0,0,0,0.15)",
                  backgroundColor: colors.shadeBgSecond,
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteAccount}
                disabled={
                  !otpSent ||
                  !deletePassword.trim() ||
                  !otpCode.trim() ||
                  sudoInput !== sudoTargetString ||
                  isDeletingAccount
                }
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-red-600 hover:bg-red-700 px-5 text-xs font-semibold text-white disabled:opacity-40 transition-colors cursor-pointer shadow-sm"
              >
                {isDeletingAccount ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    <span>Deleting Account…</span>
                  </>
                ) : (
                  <>
                    <Trash2 size={15} />
                    <span>Confirm & Delete</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Image Crop & Preview Modal */}
      {imageSrc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs overflow-y-auto">
          <div
            className="w-full max-w-lg rounded-2xl border p-5 sm:p-6 space-y-5 shadow-2xl flex flex-col my-auto max-h-[90vh] overflow-y-auto"
            style={{
              backgroundColor: colors.shadeBg,
              borderColor:
                theme === "dark"
                  ? "rgba(255,255,255,0.15)"
                  : "rgba(0,0,0,0.15)",
            }}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Crop Profile Picture</h3>
              <button
                type="button"
                onClick={() => setImageSrc(null)}
                className="opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="relative w-full h-64 sm:h-72 rounded-xl overflow-hidden bg-black">
              <Cropper
                image={imageSrc}
                crop={crop}
                zoom={zoom}
                aspect={1}
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onCropComplete={onCropComplete}
              />
            </div>

            <div className="flex items-center gap-3">
              <ZoomIn size={16} className="opacity-60 shrink-0" />
              <input
                type="range"
                value={zoom}
                min={1}
                max={3}
                step={0.1}
                aria-labelledby="Zoom"
                onChange={(e) => setZoom(Number(e.target.value))}
                className="w-full accent-[var(--primary)] cursor-pointer"
              />
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setImageSrc(null)}
                disabled={isUploading}
                className="h-10 px-4 rounded-xl text-xs font-semibold border opacity-75 hover:opacity-100 transition-opacity cursor-pointer"
                style={{
                  borderColor:
                    theme === "dark"
                      ? "rgba(255,255,255,0.15)"
                      : "rgba(0,0,0,0.15)",
                  backgroundColor: colors.shadeBgSecond,
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmCrop}
                disabled={isUploading}
                style={{ backgroundColor: PRIMARY_COLOR }}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl px-5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50 transition-colors cursor-pointer shadow-sm"
              >
                {isUploading ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    <span>Saving Picture…</span>
                  </>
                ) : (
                  <>
                    <Save size={15} />
                    <span>Crop & Save</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Logout Confirmation Modal */}
      {isLogoutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
          <div
            className="w-full max-w-md rounded-2xl border p-5 sm:p-6 space-y-5 shadow-2xl my-auto"
            style={{
              backgroundColor: colors.shadeBg,
              borderColor:
                theme === "dark"
                  ? "rgba(255,255,255,0.15)"
                  : "rgba(0,0,0,0.15)",
            }}
          >
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-500/10 text-red-600 dark:text-red-400 shrink-0">
                <AlertTriangle size={22} />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-bold truncate">
                  Confirm Secure Logout
                </h3>
                <p className="text-xs opacity-70 truncate">
                  Are you sure you want to end your active terminal session?
                </p>
              </div>
            </div>

            <p className="text-sm opacity-80 leading-relaxed">
              You will need to re-authenticate with your secure credentials to
              access patient charts and clinical tools again.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setIsLogoutModalOpen(false)}
                disabled={isLoggingOut}
                className="h-10 px-4 rounded-xl text-xs font-semibold border opacity-75 hover:opacity-100 transition-opacity cursor-pointer"
                style={{
                  borderColor:
                    theme === "dark"
                      ? "rgba(255,255,255,0.15)"
                      : "rgba(0,0,0,0.15)",
                  backgroundColor: colors.shadeBgSecond,
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onLogout}
                disabled={isLoggingOut}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-red-600 hover:bg-red-700 px-5 text-xs font-semibold text-white disabled:opacity-50 transition-colors cursor-pointer shadow-sm"
              >
                {isLoggingOut ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <LogOut size={15} />
                )}
                {isLoggingOut ? "Signing out…" : "Yes, Log Out"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
