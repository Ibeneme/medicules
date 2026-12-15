"use client";

import React from "react";
import { SlidersHorizontal } from "lucide-react";
import { openCookieSettings } from "@/utils/cookies";
import { useLocale } from "@/i18n/provider";
import { PRIMARY_COLOR } from "@/constants/colors";

export function CookieSettingsButton() {
  const isFr = useLocale() === "fr";
  return (
    <button
      type="button"
      onClick={() => openCookieSettings()}
      data-no-translate
      className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
      style={{ backgroundColor: PRIMARY_COLOR }}
    >
      <SlidersHorizontal size={15} />
      {isFr ? "Gérer mes préférences de cookies" : "Manage cookie preferences"}
    </button>
  );
}
