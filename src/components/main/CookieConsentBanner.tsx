"use client";

import React, { useEffect, useState } from "react";
import { Cookie, ShieldCheck, SlidersHorizontal, X } from "lucide-react";
import { getConsent, saveConsent } from "@/utils/cookies";
import { useLocale } from "@/i18n/provider";
import { localizePath } from "@/i18n/config";
import { PRIMARY_COLOR } from "@/constants/colors";

/**
 * Bilingual (EN / FR) Cookie Consent Banner & Preferences Manager.
 * - Shows automatically on first visit when no `medicules_cookie_consent` cookie exists.
 * - Listens for `cookie-settings:open` (dispatched by `openCookieSettings()`) so users
 *   can revisit and change their choices at any time from the footer or Cookie Policy page.
 */
export default function CookieConsentBanner() {
  const locale = useLocale();
  const isFr = locale === "fr";

  const [visible, setVisible] = useState(false);
  const [customizing, setCustomizing] = useState(false);
  const [preferences, setPreferences] = useState(true);
  const [analytics, setAnalytics] = useState(false);

  useEffect(() => {
    const existing = getConsent();
    if (!existing) {
      setVisible(true);
    } else {
      setPreferences(existing.preferences);
      setAnalytics(existing.analytics);
    }

    const onOpen = () => {
      const cur = getConsent();
      setPreferences(cur ? cur.preferences : true);
      setAnalytics(cur ? cur.analytics : false);
      setCustomizing(true);
      setVisible(true);
    };

    window.addEventListener("cookie-settings:open", onOpen);
    return () => window.removeEventListener("cookie-settings:open", onOpen);
  }, []);

  if (!visible) return null;

  const acceptAll = () => {
    saveConsent({ preferences: true, analytics: true });
    setPreferences(true);
    setAnalytics(true);
    setCustomizing(false);
    setVisible(false);
  };

  const rejectOptional = () => {
    saveConsent({ preferences: false, analytics: false });
    setPreferences(false);
    setAnalytics(false);
    setCustomizing(false);
    setVisible(false);
  };

  const saveCustom = () => {
    saveConsent({ preferences, analytics });
    setCustomizing(false);
    setVisible(false);
  };

  const cookiePolicyHref = localizePath("/legal/cookies", locale);

  return (
    <div
      role="dialog"
      aria-label={isFr ? "Préférences de cookies" : "Cookie preferences"}
      data-no-translate
      className="fixed inset-x-3 bottom-3 z-[80] mx-auto max-w-2xl rounded-2xl border border-white/15 bg-[#0c0c0e]/95 p-4 text-white shadow-2xl backdrop-blur-xl sm:inset-x-6 sm:bottom-5 sm:p-5"
    >
      <div className="flex items-start gap-3">
        <span
          className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
          style={{ backgroundColor: `${PRIMARY_COLOR}22`, color: PRIMARY_COLOR }}
        >
          <Cookie size={18} />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-sm font-semibold text-white sm:text-[15px]">
              {isFr ? "Nous respectons votre vie privée" : "We respect your privacy"}
            </h2>
            {getConsent() && (
              <button
                type="button"
                onClick={() => {
                  setCustomizing(false);
                  setVisible(false);
                }}
                aria-label={isFr ? "Fermer" : "Close"}
                className="rounded-lg p-1 text-white/50 transition hover:bg-white/10 hover:text-white"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <p className="mt-1 text-xs leading-relaxed text-white/70 sm:text-[13px]">
            {isFr
              ? "Medicules utilise des cookies essentiels pour sécuriser votre session et votre langue, ainsi que des cookies optionnels pour vos préférences d'affichage et l'analyse. Nous n'utilisons jamais les données de santé à des fins publicitaires. "
              : "Medicules uses essential cookies to keep your session and language secure, plus optional cookies for display preferences and analytics. We never use health data for advertising. "}
            <a
              href={cookiePolicyHref}
              className="underline decoration-white/30 underline-offset-2 transition hover:text-white"
            >
              {isFr ? "Politique de cookies" : "Cookie Policy"}
            </a>
          </p>

          {customizing && (
            <div className="mt-4 space-y-2.5 rounded-xl border border-white/10 bg-white/[0.03] p-3.5 text-xs">
              {/* Strictly Necessary */}
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-1.5 font-semibold text-white">
                    <ShieldCheck size={14} style={{ color: PRIMARY_COLOR }} />
                    {isFr ? "Strictement nécessaires" : "Strictly necessary"}
                  </div>
                  <p className="mt-0.5 text-white/60">
                    {isFr
                      ? "Authentification, sécurité de session, langue, consentement et chat pharmacien."
                      : "Authentication, session security, language, consent, and pharmacist chat."}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-white/80">
                  {isFr ? "Toujours actif" : "Always on"}
                </span>
              </div>

              {/* Preferences */}
              <label className="flex cursor-pointer items-start justify-between gap-4 border-t border-white/10 pt-2.5">
                <div>
                  <div className="font-semibold text-white">
                    {isFr ? "Préférences d'interface" : "Interface preferences"}
                  </div>
                  <p className="mt-0.5 text-white/60">
                    {isFr
                      ? "Mémorise le mode clair/sombre de la boutique et la disposition des outils."
                      : "Remembers storefront light/dark mode and dashboard layout positions."}
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={preferences}
                  onChange={(e) => setPreferences(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#29AB29]"
                />
              </label>

              {/* Analytics */}
              <label className="flex cursor-pointer items-start justify-between gap-4 border-t border-white/10 pt-2.5">
                <div>
                  <div className="font-semibold text-white">
                    {isFr ? "Analyses anonymisées" : "Aggregated analytics"}
                  </div>
                  <p className="mt-0.5 text-white/60">
                    {isFr
                      ? "Statistiques d'utilisation agrégées pour améliorer les performances (aucune donnée patient)."
                      : "Aggregated usage metrics to improve performance (never includes patient data)."}
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={analytics}
                  onChange={(e) => setAnalytics(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#29AB29]"
                />
              </label>
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={acceptAll}
              className="rounded-full px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90"
              style={{ backgroundColor: PRIMARY_COLOR }}
            >
              {isFr ? "Tout accepter" : "Accept all"}
            </button>
            <button
              type="button"
              onClick={rejectOptional}
              className="rounded-full border border-white/20 bg-white/5 px-4 py-2 text-xs font-medium text-white transition hover:bg-white/10"
            >
              {isFr ? "Essentiels uniquement" : "Necessary only"}
            </button>
            {customizing ? (
              <button
                type="button"
                onClick={saveCustom}
                className="rounded-full border border-white/25 bg-white px-4 py-2 text-xs font-semibold text-black transition hover:bg-white/90"
              >
                {isFr ? "Enregistrer mes choix" : "Save preferences"}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setCustomizing(true)}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium text-white/75 transition hover:bg-white/10 hover:text-white"
              >
                <SlidersHorizontal size={13} />
                {isFr ? "Personnaliser" : "Customize"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
