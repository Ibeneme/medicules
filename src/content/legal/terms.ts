import type { LegalTranslations } from "./types";

export const terms: LegalTranslations = {
  en: {
    metaTitle: "Terms of Service",
    metaDescription:
      "The terms and conditions governing your use of Medicules EMR, hospital management modules, telemedicine, AI clinical tools, Pay Point billing, and Medicules Shop.",
    title: "Terms & Conditions",
    updated: "Last Updated: December 15, 2026",
    sections: [
      {
        h: "1. Acceptance of Terms",
        blocks: [
          {
            p: "Please read these Terms & Conditions (“Terms”) carefully before using the **Medicules** website (`medicules.com`), the Medicules EMR and hospital management platform, telemedicine rooms, AI clinical tools, Pay Point billing, **Medicules Shop** (`shop.medicules.com`), APIs, or any related services (collectively, the “Services”), operated by **Medicules Technologies, Limited.**",
          },
          {
            p: "By accessing or using the Services, you agree to be bound by these Terms. If you are accepting on behalf of a hospital, clinic, pharmacy, laboratory, or healthcare group, you represent that you have authority to bind that organization.",
          },
        ],
      },
      {
        h: "2. Scope of Services & Master Agreements",
        blocks: [
          {
            p: "These Terms govern public website visits, demo/trial access, Medicules Shop browsing/ordering, and standard platform subscriptions. If your organization has signed a separate Master Subscription Agreement or Enterprise Contract with Medicules, that signed agreement prevails in the event of a conflict.",
          },
        ],
      },
      {
        h: "3. Accounts, Roles & Module Security",
        blocks: [
          {
            p: "Organization administrators must assign each staff member an individual login with appropriate role-based permissions, enable module PIN/password protection where required, and promptly revoke access when staff depart or change roles. Credentials must never be shared.",
          },
          {
            p: "You are responsible for all activity occurring under your organization’s accounts and must notify us promptly at {email} if you suspect unauthorized access.",
          },
        ],
      },
      {
        h: "4. Customer Data Ownership & Privacy",
        blocks: [
          {
            p: "Clients retain full ownership of all patient records, clinical notes, lab/radiology studies, prescriptions, billing data, and files uploaded to the Services (“Customer Data”). You grant Medicules a limited licence solely to host, secure, transmit, and process Customer Data to deliver the Services in accordance with our Privacy Policy.",
          },
          {
            p: "As the healthcare provider, you act as the **data controller** under the Nigeria Data Protection Act 2023 (NDPA) and are responsible for lawful patient consent, statutory record-keeping, and responding to patient rights requests.",
          },
        ],
      },
      {
        h: "5. Clinical Responsibility, Telemedicine & AI Tools",
        blocks: [
          {
            p: "Medicules is a healthcare operations and record-keeping software platform. **Medicules does not practise medicine, does not provide medical advice, diagnosis, or treatment, and never replaces professional clinical judgment.**",
          },
          {
            ul: [
              "**Licensed Clinical Care:** All diagnoses, prescriptions, dosages, lab/radiology interpretations, ward/theatre decisions, and patient communications remain the sole responsibility of licensed healthcare professionals.",
              "**AI Decision-Support Disclaimer:** AI features (AI Diagnosis Helper, Medication Safety Check, Health Risk Predictor, and Medical Record Summary) are assistive tools only. Outputs may be incomplete or inaccurate and must always be independently verified by a qualified clinician before clinical action.",
              "**Telemedicine Visits:** Clinicians conducting video/audio consultations through Medicules are responsible for verifying patient identity, obtaining informed telemedicine consent, and ensuring clinical appropriateness.",
              "**Emergency & Downtime Continuity:** Do not rely on the Services as your sole life-critical system; maintain appropriate offline backup procedures for emergencies.",
            ],
          },
        ],
      },
      {
        h: "6. Medicules Shop (Online Pharmacy Storefronts)",
        blocks: [
          {
            p: "**Medicules Shop** (`shop.medicules.com`) enables licensed pharmacies running on Medicules to publish an online storefront, accept upfront online payments via Paystack, verify returning-patient IDs, chat with customers, and dispatch orders using their own riders (or supported delivery partners).",
          },
          {
            ul: [
              "**Independent Pharmacies:** Each store on Medicules Shop is owned and operated by an independent licensed pharmacy. That pharmacy — not Medicules — is solely responsible for product authenticity, pricing, stock accuracy, pharmacist counselling, prescription (Rx) verification, dispensing, refunds, and delivery.",
              "**Prescription Medicines (Rx):** Items marked Rx require a valid prescription verified by the pharmacy’s licensed pharmacist before confirmation or dispensing.",
              "**Upfront Payment:** Orders on Medicules Shop are paid online via Paystack before the pharmacy confirms and prepares the order. Unpaid carts are not orders.",
            ],
          },
        ],
      },
      {
        h: "7. Subscriptions, AI Credits, Paystack & Lifecycle",
        blocks: [
          {
            p: "Paid plans are billed monthly or annually based on the selected tier and facility configuration. Optional **AI Credits** are metered per AI request and may be topped up via Paystack. Payments for subscriptions, hospital bills (Pay Point / `/pay`), and Medicules Shop orders are processed by **Paystack** under Paystack’s own terms.",
          },
          {
            p: "If a subscription expires or goes unpaid, your workspace enters a **read-only window** (14 days after expiry of a paid plan, or 3 days if never paid) during which you may view and export records but cannot create new clinical records. After the read-only window, access is **locked** until payment is restored. Terminated accounts have an export window before permanent deletion within 90 days. Subscription and AI-credit fees are non-refundable except where required by law.",
          },
        ],
      },
      {
        h: "8. Acceptable Use",
        blocks: [
          { p: "You agree not to:" },
          {
            ul: [
              "Access, copy, or disclose patient records without a legitimate clinical or operational purpose",
              "Upload unlawful, fraudulent, or infringing content, or submit false HMO/insurance claims",
              "Reverse engineer, probe, bypass security controls/rate limits, or interfere with platform availability",
              "Use Medicules Shop to sell counterfeit, expired, unapproved, or unlawfully dispensed controlled substances",
            ],
          },
        ],
      },
      {
        h: "9. Intellectual Property",
        blocks: [
          {
            p: "All software, interfaces, designs, trademarks, logos, and documentation comprising the Services remain the exclusive property of **Medicules Technologies, Limited.** and its licensors. Nothing in these Terms transfers ownership of our intellectual property to you.",
          },
        ],
      },
      {
        h: "10. Disclaimers & Limitation of Liability",
        blocks: [
          {
            caps: "THE SERVICES ARE PROVIDED “AS IS” AND “AS AVAILABLE” WITHOUT WARRANTIES OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, OR NON-INFRINGEMENT.",
          },
          {
            caps: "TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, MEDICULES TECHNOLOGIES, LIMITED. SHALL NOT BE LIABLE FOR INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, OR FOR CLINICAL MALPRACTICE, DISPENSING ERRORS, OR THIRD-PARTY DELIVERY/PAYMENT FAILURES. OUR AGGREGATE LIABILITY FOR ANY CLAIM SHALL NOT EXCEED THE SUBSCRIPTION FEES PAID BY YOU TO MEDICULES IN THE TWELVE (12) MONTHS PRECEDING THE CLAIM.",
          },
        ],
      },
      {
        h: "11. Governing Law, Updates & Contact",
        blocks: [
          {
            p: "These Terms are governed by the laws of the **Federal Republic of Nigeria**, and any dispute shall be subject to the exclusive jurisdiction of the competent courts of Nigeria. We may update these Terms from time to time; continued use after updates take effect constitutes acceptance.",
          },
          {
            p: "Questions about these Terms? Contact us at {email}.",
          },
        ],
      },
    ],
  },

  fr: {
    metaTitle: "Conditions générales d'utilisation",
    metaDescription:
      "Conditions générales régissant l'utilisation du DME Medicules, des modules hospitaliers, de la télémédecine, des outils IA, du Point de paiement et de Medicules Shop.",
    title: "Conditions générales d'utilisation",
    updated: "Dernière mise à jour : 15 décembre 2026",
    sections: [
      {
        h: "1. Acceptation des conditions",
        blocks: [
          {
            p: "Veuillez lire attentivement les présentes Conditions générales d'utilisation (« Conditions ») avant d'utiliser le site web **Medicules** (`medicules.com`), la plateforme DME et de gestion hospitalière, les consultations de télémédecine, les outils cliniques IA, le Point de paiement, **Medicules Shop** (`shop.medicules.com`), nos API ou tout service associé (les « Services »), exploités par **Medicules Technologies, Limited.**",
          },
          {
            p: "En accédant aux Services ou en les utilisant, vous acceptez d'être lié par les présentes Conditions. Si vous les acceptez au nom d'un hôpital, d'une clinique, d'une pharmacie, d'un laboratoire ou d'un groupe de santé, vous déclarez être habilité à engager cet établissement.",
          },
        ],
      },
      {
        h: "2. Champ d'application et contrats-cadres",
        blocks: [
          {
            p: "Les présentes Conditions régissent la navigation sur le site public, les accès démo/essai, l'utilisation de Medicules Shop et les abonnements standards. Si votre établissement a signé un contrat d'abonnement Entreprise distinct avec Medicules, ce contrat prévaut en cas de divergence.",
          },
        ],
      },
      {
        h: "3. Comptes, rôles et sécurité des modules",
        blocks: [
          {
            p: "Les administrateurs d'établissement doivent attribuer à chaque membre du personnel un compte individuel doté des permissions adaptées à son rôle, activer la protection par code PIN/mot de passe par module si nécessaire et révoquer rapidement les accès lors d'un départ ou d'un changement de poste. Les identifiants ne doivent jamais être partagés.",
          },
          {
            p: "Vous êtes responsable de toute activité réalisée depuis les comptes de votre établissement et devez nous signaler immédiatement tout accès non autorisé à {email}.",
          },
        ],
      },
      {
        h: "4. Propriété des données clients et confidentialité",
        blocks: [
          {
            p: "Les Clients conservent l'entière propriété de tous les dossiers patients, notes cliniques, examens de laboratoire et de radiologie, ordonnances, factures et fichiers hébergés sur les Services (« Données clients »). Vous accordez à Medicules une licence limitée uniquement pour héberger, sécuriser, transmettre et traiter ces données afin de fournir les Services conformément à notre Politique de confidentialité.",
          },
          {
            p: "En tant qu'établissement de santé, vous agissez en qualité de **responsable du traitement** conformément au Nigeria Data Protection Act 2023 (NDPA) et êtes responsable du consentement des patients, de la conservation légale des dossiers et des réponses aux demandes de droits.",
          },
        ],
      },
      {
        h: "5. Responsabilité clinique, télémédecine et outils IA",
        blocks: [
          {
            p: "Medicules est un logiciel de gestion hospitalière et de dossiers médicaux. **Medicules n'exerce pas la médecine, ne fournit aucun avis médical, diagnostic ni traitement et ne remplace jamais le jugement clinique d'un professionnel de santé.**",
          },
          {
            ul: [
              "**Soins cliniques agréés :** Tous les diagnostics, ordonnances, posologies, interprétations d'analyses ou d'imagerie, décisions d'hospitalisation ou de bloc opératoire relèvent exclusivement de la responsabilité des professionnels de santé qualifiés.",
              "**Avertissement sur les outils IA :** Les fonctionnalités d'IA (Assistant de diagnostic IA, Vérification de sécurité médicamenteuse, Prédicteur de risque et Synthèse du dossier médical) sont uniquement des aides à la décision. Leurs résultats peuvent être incomplets ou inexacts et doivent toujours être vérifiés par un clinicien qualifié.",
              "**Téléconsultations :** Les cliniciens réalisant des consultations vidéo/audio sur Medicules sont responsables de la vérification de l'identité du patient, du consentement éclairé et de la pertinence clinique de la téléconsultation.",
              "**Urgences et continuité d'activité :** Ne comptez pas sur les Services comme unique système vital ; maintenez des procédures de secours hors ligne appropriées.",
            ],
          },
        ],
      },
      {
        h: "6. Medicules Shop (Boutiques de pharmacie en ligne)",
        blocks: [
          {
            p: "**Medicules Shop** (`shop.medicules.com`) permet aux pharmacies agréées utilisant Medicules de publier leur boutique en ligne, d'accepter les paiements en ligne via Paystack, de vérifier l'identifiant des patients existants, de discuter avec les clients et d'expédier les commandes via leurs coursiers (ou partenaires de livraison).",
          },
          {
            ul: [
              "**Pharmacies indépendantes :** Chaque boutique sur Medicules Shop appartient à une pharmacie agréée indépendante. Cette pharmacie — et non Medicules — est seule responsable de l'authenticité des produits, des prix, des stocks, du conseil pharmaceutique, de la vérification des ordonnances (Rx), de la délivrance, des remboursements et de la livraison.",
              "**Médicaments sur ordonnance (Rx) :** Les produits marqués Rx nécessitent une ordonnance valide vérifiée par le pharmacien agréé avant confirmation ou délivrance.",
              "**Paiement d'avance :** Les commandes sur Medicules Shop sont payées en ligne via Paystack avant confirmation et préparation. Les paniers impayés ne constituent pas des commandes.",
            ],
          },
        ],
      },
      {
        h: "7. Abonnements, crédits IA, Paystack et cycle de vie",
        blocks: [
          {
            p: "Les forfaits payants sont facturés mensuellement ou annuellement selon la formule choisie. Les **crédits IA** optionnels sont décomptés à l'utilisation et rechargeables via Paystack. Les paiements d'abonnements, factures hospitalières (Point de paiement / `/pay`) et commandes Medicules Shop sont traités par **Paystack** selon ses propres conditions.",
          },
          {
            p: "En cas d'expiration ou de non-paiement, l'espace passe en **mode lecture seule** (14 jours après l'expiration d'un forfait payé, ou 3 jours sans paiement initial) permettant la consultation et l'exportation des données sans nouvelle saisie clinique. À l'issue de cette période, l'accès est **verrouillé** jusqu'à régularisation. Les comptes résiliés disposent d'une fenêtre d'exportation avant suppression définitive sous 90 jours. Les frais d'abonnement et de crédits IA ne sont pas remboursables sauf obligation légale.",
          },
        ],
      },
      {
        h: "8. Utilisation acceptable",
        blocks: [
          { p: "Vous vous engagez à ne pas :" },
          {
            ul: [
              "Consulter, copier ou divulguer des dossiers patients sans motif clinique ou opérationnel légitime",
              "Publier des contenus illicites ou frauduleux, ou soumettre de fausses demandes de remboursement HMO/assurance",
              "Effectuer de l'ingénierie inverse, contourner les contrôles de sécurité ou perturber la disponibilité de la plateforme",
              "Utiliser Medicules Shop pour vendre des médicaments contrefaits, périmés, non autorisés ou des substances contrôlées sans cadre légal",
            ],
          },
        ],
      },
      {
        h: "9. Propriété intellectuelle",
        blocks: [
          {
            p: "L'ensemble des logiciels, interfaces, designs, marques, logos et documentations constituant les Services demeure la propriété exclusive de **Medicules Technologies, Limited.** et de ses concédants. Aucune disposition des présentes Conditions ne vous transfère de droits de propriété intellectuelle.",
          },
        ],
      },
      {
        h: "10. Exclusions de garantie et limitation de responsabilité",
        blocks: [
          {
            caps: "LES SERVICES SONT FOURNIS « EN L'ÉTAT » ET « SELON DISPONIBILITÉ », SANS GARANTIE D'AUCUNE SORTE, EXPRESSE OU IMPLICITE, Y COMPRIS QUANT À LA QUALITÉ MARCHANDE, L'ADÉQUATION À UN USAGE PARTICULIER OU L'ABSENCE DE CONTREFAÇON.",
          },
          {
            caps: "DANS TOUTE LA MESURE PERMISE PAR LA LOI, MEDICULES TECHNOLOGIES, LIMITED. NE SAURAIT ÊTRE TENUE RESPONSABLE DES DOMMAGES INDIRECTS, ACCESSOIRES, SPÉCIAUX OU CONSÉCUTIFS, NI DES ERREURS CLINIQUES, DE DÉLIVRANCE, DE LIVRAISON OU DE PAIEMENT TIERS. NOTRE RESPONSABILITÉ GLOBALE EST LIMITÉE AUX FRAIS D'ABONNEMENT VERSÉS À MEDICULES AU COURS DES DOUZE (12) MOIS PRÉCÉDANT LA RÉCLAMATION.",
          },
        ],
      },
      {
        h: "11. Droit applicable, modifications et contact",
        blocks: [
          {
            p: "Les présentes Conditions sont régies par les lois de la **République fédérale du Nigeria**, et tout litige relève de la compétence exclusive des tribunaux compétents du Nigeria. Nous pouvons mettre à jour ces Conditions ; votre utilisation continue après leur entrée en vigueur vaut acceptation.",
          },
          {
            p: "Pour toute question relative aux présentes Conditions, écrivez-nous à {email}.",
          },
        ],
      },
    ],
  },
};
