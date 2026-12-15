import type { LegalTranslations } from "./types";

export const cookies: LegalTranslations = {
  en: {
    metaTitle: "Cookie Policy",
    metaDescription:
      "How Medicules uses cookies, local storage, and your consent choices across medicules.com, the EMR dashboard, and Medicules Shop.",
    title: "Cookie Policy",
    updated: "Last Updated: December 15, 2026",
    sections: [
      {
        h: "1. What Are Cookies & Local Storage?",
        blocks: [
          {
            p: "Cookies are small text files stored on your device when you visit a website. Along with browser storage (such as IndexedDB and local storage), we use them to keep your Medicules session secure, remember your language (English or French), save optional layout preferences, and keep your pharmacist chat or unsaved drafts working smoothly.",
          },
        ],
      },
      {
        h: "2. Categories of Cookies We Use",
        blocks: [
          {
            ul: [
              "**Strictly Necessary Cookies (Always Active):** Required for core security and functionality. These include `mb_access_token` and `mb_refresh_token` (authentication and session security), `mb_lang` (your chosen language), `medicules_cookie_consent` (remembers your cookie choices for 1 year), and `shop-chat:<store>` (preserves your live pharmacist chat session on Medicules Shop). The platform cannot operate without these.",
              "**Preferences Cookies (Optional — Consent Required):** Remember display and workspace choices such as `shop-theme` (light or dark mode in Medicules Shop), `help-btn-pos` (position of the help button), and `emr_floating_carts_pos_*` (position of floating clinical carts in the dashboard). If you turn Preferences off, these cookies are automatically cleared.",
              "**Analytics Cookies (Optional — Consent Required):** Help us measure aggregated page visits and feature performance so we can improve usability. We **never** send patient records, diagnoses, prescriptions, or other health data to analytics tools.",
              "**No Advertising or Targeting Cookies:** We do not place advertising or cross-site tracking cookies inside the Medicules EMR dashboard or Medicules Shop, and we never sell personal or health data.",
            ],
          },
        ],
      },
      {
        h: "3. Local Device Storage (Drafts)",
        blocks: [
          {
            p: "To prevent accidental data loss during clinical workflows, Medicules may temporarily store unsaved drafts (such as in-progress consultation or prescription forms) in your browser’s local storage / IndexedDB on your device until submitted or cleared.",
          },
        ],
      },
      {
        h: "4. Third-Party Cookies (Payments)",
        blocks: [
          {
            p: "When you complete an online payment for a subscription, AI credits, a hospital invoice, or a Medicules Shop order, **Paystack** may set essential security and fraud-prevention cookies governed by Paystack’s own privacy and cookie policies.",
          },
        ],
      },
      {
        h: "5. Managing Your Consent & Preferences",
        blocks: [
          {
            p: "You can accept all cookies, keep strictly necessary cookies only, or customize your preferences at any time using our **Cookie Settings** control (in the website footer or the button below). Turning a non-essential category off immediately stops new cookies in that category and deletes existing ones. You can also control or delete cookies through your browser settings.",
          },
        ],
      },
      {
        h: "6. Contact Us",
        blocks: [
          {
            p: "If you have questions about how Medicules uses cookies or handles consent, contact us at {email}.",
          },
        ],
      },
    ],
  },

  fr: {
    metaTitle: "Politique relative aux cookies",
    metaDescription:
      "Comment Medicules utilise les cookies, le stockage local et vos choix de consentement sur medicules.com, le tableau de bord DME et Medicules Shop.",
    title: "Politique relative aux cookies",
    updated: "Dernière mise à jour : 15 décembre 2026",
    sections: [
      {
        h: "1. Qu'est-ce qu'un cookie et le stockage local ?",
        blocks: [
          {
            p: "Les cookies sont de petits fichiers texte enregistrés sur votre appareil lorsque vous visitez un site web. Avec le stockage du navigateur (IndexedDB et stockage local), nous les utilisons pour sécuriser votre session Medicules, mémoriser votre langue (anglais ou français), enregistrer vos préférences d'affichage optionnelles et maintenir votre discussion avec le pharmacien ou vos brouillons non enregistrés.",
          },
        ],
      },
      {
        h: "2. Catégories de cookies que nous utilisons",
        blocks: [
          {
            ul: [
              "**Cookies strictement nécessaires (toujours actifs) :** Indispensables à la sécurité et au fonctionnement de base. Ils incluent `mb_access_token` et `mb_refresh_token` (authentification et sécurité de session), `mb_lang` (langue sélectionnée), `medicules_cookie_consent` (mémorisation de vos choix pendant 1 an) et `shop-chat:<store>` (conservation de votre discussion en direct avec le pharmacien sur Medicules Shop). La plateforme ne peut pas fonctionner sans eux.",
              "**Cookies de préférences (facultatifs — consentement requis) :** Mémorisent vos choix d'interface tels que `shop-theme` (mode clair/sombre sur Medicules Shop), `help-btn-pos` (position du bouton d'aide) et `emr_floating_carts_pos_*` (position des paniers flottants dans le tableau de bord). Si vous désactivez cette catégorie, ces cookies sont automatiquement supprimés.",
              "**Cookies d'analyse (facultatifs — consentement requis) :** Nous aident à mesurer de manière agrégée la fréquentation et les performances des fonctionnalités. Nous ne transmettons **jamais** de dossiers patients, diagnostics, ordonnances ou données de santé aux outils d'analyse.",
              "**Aucun cookie publicitaire ou de ciblage :** Nous n'utilisons aucun cookie publicitaire ou de suivi intersites dans le DME Medicules ni sur Medicules Shop, et nous ne vendons jamais de données personnelles ou de santé.",
            ],
          },
        ],
      },
      {
        h: "3. Stockage local sur l'appareil (brouillons)",
        blocks: [
          {
            p: "Afin d'éviter toute perte de saisie lors des flux cliniques, Medicules peut stocker temporairement les brouillons non enregistrés (consultations ou ordonnances en cours) dans le stockage local / IndexedDB de votre navigateur jusqu'à leur validation ou suppression.",
          },
        ],
      },
      {
        h: "4. Cookies tiers (paiements)",
        blocks: [
          {
            p: "Lorsque vous effectuez un paiement en ligne (abonnement, crédits IA, facture hospitalière ou commande Medicules Shop), **Paystack** peut déposer des cookies essentiels de sécurité et de prévention de la fraude régis par ses propres politiques.",
          },
        ],
      },
      {
        h: "5. Gérer votre consentement et vos préférences",
        blocks: [
          {
            p: "Vous pouvez tout accepter, conserver uniquement les cookies strictement nécessaires ou personnaliser vos choix à tout moment via **Paramètres des cookies** (dans le pied de page ou via le bouton ci-dessous). La désactivation d'une catégorie non essentielle bloque immédiatement les nouveaux cookies concernés et supprime ceux déjà enregistrés. Vous pouvez également gérer les cookies depuis les réglages de votre navigateur.",
          },
        ],
      },
      {
        h: "6. Nous contacter",
        blocks: [
          {
            p: "Pour toute question sur notre utilisation des cookies ou la gestion du consentement, écrivez-nous à {email}.",
          },
        ],
      },
    ],
  },
};
