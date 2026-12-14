"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import api, { getErrorMessage } from "@/api/services";
import { PRIMARY_COLOR } from "@/constants/colors";

/* Opened from the "Reactivate my account" button in our deactivation / reminder emails. */
export default function ReactivateAccount() {
  const [state, setState] = useState<"working" | "done" | "error">("working");
  const [msg, setMsg] = useState("");
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    const token = new URLSearchParams(window.location.search).get("token") ?? "";
    if (!token) {
      setState("error");
      setMsg("This link is incomplete. Sign in with your email and password to restore your account.");
      return;
    }
    api
      .post("/auth/reactivate/link", { token })
      .then((r) => { setState("done"); setMsg(r.data.message); })
      .catch((e) => { setState("error"); setMsg(getErrorMessage(e, "This link could not be used.")); });
  }, []);

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-6 py-16 text-center">
      {state === "working" && <Loader2 size={40} className="animate-spin opacity-70" />}
      {state === "done" && <CheckCircle2 size={44} style={{ color: PRIMARY_COLOR }} />}
      {state === "error" && <XCircle size={44} className="text-red-500" />}
      <h1 className="mt-5 text-2xl font-bold tracking-tight">
        {state === "working" ? "Restoring your account…" : state === "done" ? "Your account is back" : "We couldn't restore it from this link"}
      </h1>
      {msg && <p className="mt-2 text-sm opacity-70">{msg}</p>}
      {state !== "working" && (
        <Link href="/login" className="mt-8 inline-flex h-11 items-center rounded-full px-6 text-sm font-semibold text-white" style={{ backgroundColor: PRIMARY_COLOR }}>
          {state === "done" ? "Sign in" : "Go to sign in"}
        </Link>
      )}
    </div>
  );
}
