import type { LegalTranslations } from "./types";

export const privacy: LegalTranslations = {
  en: {
    metaTitle: "Privacy Policy",
    metaDescription:
      "How Medicules collects, uses, shares, and protects personal and health data across our EMR platform, telemedicine, AI clinical tools, Pay Point billing, and Medicules Shop.",
    title: "Privacy Policy",
    updated: "Last Updated: December 15, 2026",
    sections: [
      {
        h: "1. Introduction & Scope",
        blocks: [
          {
            p: "Welcome to **Medicules** (“Medicules,” “we,” “us,” or “our”), operated by **Medicules Technologies, Limited.** We provide a cloud-based electronic medical records (EMR) and healthcare operations platform for hospitals, clinics, pharmacies, laboratories, radiology centres, dental practices, and multi-branch healthcare groups (“Clients”).",
          },
          {
            p: "This Privacy Policy explains how we collect, use, store, share, and protect Personal Data across all Medicules products and websites (collectively, the “Services”), including:",
          },
          {
            ul: [
              "Our public marketing website (`medicules.com`), demo requests, and bilingual (English and French) portals",
              "The Medicules EMR & hospital management dashboard (patients, front desk, triage, vitals, consultations, clinical notes, ICD-11 diagnoses, laboratory, radiology/DICOM, pharmacy, wards/beds, maternity/ANC/NICU, surgical theatre, emergency/ambulance, staff, and compliance)",
              "Telemedicine video and audio consultations and patient join links",
              "AI-assisted clinical decision-support tools (diagnosis helper, medication interaction check, health risk scoring, and medical record summaries)",
              "Pay Point billing, invoicing, public payment links, and optional HMO/insurance workflows",
              "Medicules Shop (`shop.medicules.com`), our online pharmacy storefront platform, order tracking, patient-ID checkout, and live pharmacist chat",
            ],
          },
          {
            p: "When we process Patient Data on behalf of a healthcare provider using Medicules, we act as a **data processor** under the **Nigeria Data Protection Act 2023 (“NDPA”)** and, where applicable, the **EU/UK GDPR**. The healthcare provider (our Client) is the **data controller** and determines why and how Patient Data is processed. For website visitors, demo requests, account administration, billing, support tickets, and platform security logs, Medicules acts as a **data controller**.",
          },
          {
            p: "Patients seeking access to, correction of, or deletion of their medical records should contact the hospital, clinic, or pharmacy (the Client) that holds their records directly.",
          },
        ],
      },
      {
        h: "2. Personal Data We Collect or Receive",
        blocks: [
          {
            p: "Depending on how you interact with the Services, we collect or process the following categories of data:",
          },
          {
            ul: [
              "**Patient & Clinical Data (Sensitive Health Data):** Identity and contact details (name, Patient Card No. / MRN, date of birth, gender, phone, email, address, next of kin, family group), clinical records (triage, vitals, allergies, SOAP notes, ICD-11 diagnoses, procedures, attachments), laboratory requests and results, radiology orders and DICOM imaging studies, e-prescriptions and dispensing history, ward admissions/discharges, maternity/ANC/NICU records, surgical theatre logs, emergency/ambulance records, billing/invoices, and HMO/insurance cover details.",
              "**Client Staff & Account Data:** Name, work email, phone number, role, department, professional licence/credentials, hashed passwords, optional module PINs, facility memberships, device/browser details, IP address, login history, and role/access audit logs.",
              "**Medicules Shop Customer Data:** Name, phone number, optional email, delivery address, order items, prescription flags, optional Patient ID + phone verification (to link an order to an existing clinic record), rider dispatch details, and messages sent through the pharmacist live chat.",
              "**Telemedicine Media & Session Data:** Temporary audio/video streams transmitted during live virtual consultations (via browser camera and microphone permissions), session timestamps, and clinician-authored session notes.",
              "**Website, Demo & Support Data:** Contact details and hospital information submitted via demo request forms, support chat widgets, or feedback/complaint forms.",
              "**Payment & Subscription Data:** Subscription plan, billing history, AI-credit balances, and payment references. Card numbers and bank credentials are processed directly by **Paystack** — Medicules does not store raw payment card numbers or CVVs.",
            ],
          },
        ],
      },
      {
        h: "3. How We Use Personal Data",
        blocks: [
          { p: "We process Personal Data strictly for legitimate, specified purposes:" },
          {
            ul: [
              "Operating, maintaining, and securing the EMR platform, clinical modules, Pay Point billing, telemedicine rooms, and Medicules Shop storefronts",
              "Authenticating staff logins, enforcing role-based permissions and module PINs, and maintaining tamper-evident clinical and financial audit trails",
              "Generating clinician-requested AI summaries, interaction checks, risk scores, or diagnostic aids using metered AI credits",
              "Processing pharmacy storefront orders, verifying returning-patient IDs, sending order confirmations, and enabling live pharmacist chat",
              "Processing subscriptions, AI-credit top-ups, and hospital/pharmacy payments via Paystack",
              "Responding to demo inquiries, support tickets, and platform announcements",
              "Detecting fraud, preventing abuse, complying with legal obligations, and producing strictly de-identified, aggregated metrics to improve reliability",
            ],
          },
          {
            p: "We do **not** sell Personal Data, we do **not** use Patient Data for advertising or marketing, and we do **not** use identifiable Patient Data to train third-party AI foundation models.",
          },
        ],
      },
      {
        h: "4. AI Clinical Tools & Automated Assistance",
        blocks: [
          {
            p: "When an authorized clinician invokes an AI feature (such as Medical Record Summary, AI Diagnosis Helper, Medication Safety Check, or Health Risk Predictor), only the clinical context required for that request is processed to return the response inside the Client’s workspace.",
          },
          {
            p: "AI outputs are **clinical decision-support aids only** and never make autonomous medical decisions. We require our AI infrastructure sub-processors to treat data confidentially and not retain or train models on Patient Data.",
          },
        ],
      },
      {
        h: "5. How We Share Personal Data",
        blocks: [
          { p: "We share Personal Data only where necessary to deliver the Services or comply with law:" },
          {
            ul: [
              "**With the Client & Authorized Staff:** Within the boundaries of the hospital’s role-based access and module security controls.",
              "**With Independent Pharmacies on Medicules Shop:** When you place an order or chat on a pharmacy’s storefront (`shop.medicules.com/<store>`), your order and chat details go to that licensed pharmacy to verify prescriptions, dispense medicines, and arrange pickup or delivery.",
              "**With Infrastructure & Payment Sub-Processors:** Vetted cloud hosting, database, real-time messaging, email delivery, AI inference, and payment providers (including **Paystack**), bound by confidentiality and data-protection obligations.",
              "**With Client-Connected Third Parties:** HMOs, insurers, delivery partners, or laboratory/imaging systems enabled by the Client.",
              "**Legal & Safety Disclosures:** Where required by Nigerian law, court order, regulatory authority (including the NDPC), or to prevent imminent harm or fraud.",
            ],
          },
        ],
      },
      {
        h: "6. Security & Breach Notification",
        blocks: [
          {
            p: "We protect health and account data using TLS encryption in transit, encrypted storage, strict tenant isolation between hospitals, role-based access controls, optional per-module PIN/password locks, security headers (CSP), and immutable login/access/billing audit logs.",
          },
          {
            p: "If we become aware of a personal data breach affecting data we process for a Client, we will notify the affected Client without undue delay so they can fulfil their legal obligations, including notifications to the **Nigeria Data Protection Commission (NDPC)** and affected individuals.",
          },
        ],
      },
      {
        h: "7. Cross-Border Data Transfers",
        blocks: [
          {
            p: "Our cloud hosting and infrastructure sub-processors may process data in secure data centres outside Nigeria. Whenever Personal Data is transferred internationally, we apply safeguards aligned with the NDPA and NDPC guidelines (and GDPR where applicable), including contractual data-protection clauses and encryption.",
          },
        ],
      },
      {
        h: "8. Data Retention & Account Lifecycle",
        blocks: [
          {
            p: "We retain Patient Data for as long as a Client’s subscription remains active. Healthcare providers are legally responsible for statutory medical-record retention periods and can export their data at any time via **Data Management**.",
          },
          {
            p: "If a subscription expires or goes unpaid, the account enters a limited **read-only window** (14 days after expiry of a paid subscription, or 3 days if never paid) before being locked. Following termination and the export window, Patient Data is permanently deleted within **ninety (90) days**, unless a longer period is required by law or agreed in writing. Limited billing, security, and audit records may be retained longer for legal and accounting compliance.",
          },
        ],
      },
      {
        h: "9. Your Data Protection Rights",
        blocks: [
          {
            p: "Under the NDPA (and GDPR where applicable), individuals have rights to access, rectify, erase, restrict, or object to processing of their Personal Data, to data portability, to withdraw consent (including cookie preferences), and to lodge a complaint with the **Nigeria Data Protection Commission (NDPC)** or another competent supervisory authority.",
          },
          {
            p: "If you are a Patient of a hospital or pharmacy using Medicules, please direct your request to that healthcare provider first; we will assist them promptly. For requests where Medicules is the data controller (website, demo, account, or cookie inquiries), contact us at {email}.",
          },
        ],
      },
      {
        h: "10. Children’s Privacy",
        blocks: [
          {
            p: "Our Services are intended for healthcare professionals and adults (18+). Pediatric patient records may be entered and managed inside the EMR strictly by licensed healthcare providers with appropriate parental or guardian consent under applicable medical and data-protection law.",
          },
        ],
      },
      {
        h: "11. Changes to This Policy & Contact",
        blocks: [
          {
            p: "We may update this Privacy Policy as our platform and applicable laws evolve. Material changes will be reflected by updating the date above and, where appropriate, via in-app notice or email.",
          },
          {
            p: "Questions or privacy requests? Email our Data Protection team at {email}.",
          },
        ],
      },
    ],
  },

  fr: {
    metaTitle: "Politique de confidentialité",
    metaDescription:
      "Comment Medicules collecte, utilise, partage et protège les données personnelles et de santé sur sa plateforme DME, la télémédecine, les outils IA, le point de paiement et Medicules Shop.",
    title: "Politique de confidentialité",
    updated: "Dernière mise à jour : 15 décembre 2026",
    sections: [
      {
        h: "1. Introduction et champ d'application",
        blocks: [
          {
            p: "Bienvenue sur **Medicules** (« Medicules », « nous », « notre »), exploité par **Medicules Technologies, Limited.** Nous fournissons une plateforme cloud de dossiers médicaux électroniques (DME) et de gestion hospitalière destinée aux hôpitaux, cliniques, pharmacies, laboratoires, centres de radiologie, cabinets dentaires et groupes de santé multi-sites (« Clients »).",
          },
          {
            p: "La présente Politique de confidentialité explique comment nous collectons, utilisons, stockons, partageons et protégeons les Données personnelles sur l'ensemble des produits et sites Medicules (les « Services »), notamment :",
          },
          {
            ul: [
              "Notre site web public (`medicules.com`), les formulaires de demande de démonstration et nos interfaces bilingues (anglais et français)",
              "Le tableau de bord DME et de gestion hospitalière Medicules (patients, accueil, triage, constantes vitales, consultations, notes cliniques SOAP, diagnostics CIM-11, laboratoire, radiologie/DICOM, pharmacie, services/lits, maternité/CPN/USIN, bloc opératoire, urgences/ambulance, personnel et conformité)",
              "Les consultations vidéo et audio de télémédecine et les liens d'accès patient",
              "Les outils cliniques assistés par IA (aide au diagnostic, vérification d'interactions médicamenteuses, évaluation des risques et synthèses de dossier médical)",
              "La facturation Point de paiement, les factures, les liens de paiement publics et les modules optionnels HMO/assurance",
              "Medicules Shop (`shop.medicules.com`), notre plateforme de boutiques de pharmacie en ligne, suivi de commande, paiement par identifiant patient et chat en direct avec un pharmacien",
            ],
          },
          {
            p: "Lorsque nous traitons des Données patients pour le compte d'un établissement de santé utilisant Medicules, nous agissons en tant que **sous-traitant** au sens du **Nigeria Data Protection Act 2023 (« NDPA »)** et, le cas échéant, du **RGPD**. L'établissement de santé (notre Client) est le **responsable du traitement** et décide des finalités et moyens du traitement. Pour les visiteurs du site web, demandes de démo, gestion de compte, facturation, tickets de support et journaux de sécurité, Medicules agit en tant que **responsable du traitement**.",
          },
          {
            p: "Les patients souhaitant accéder à leur dossier médical, le corriger ou le supprimer doivent contacter directement l'hôpital, la clinique ou la pharmacie (le Client) qui détient leur dossier.",
          },
        ],
      },
      {
        h: "2. Données personnelles que nous collectons ou recevons",
        blocks: [
          {
            p: "Selon votre utilisation des Services, nous collectons ou traitons les catégories de données suivantes :",
          },
          {
            ul: [
              "**Données patients et cliniques (données de santé sensibles) :** Identité et coordonnées (nom, numéro de carte patient / MRN, date de naissance, sexe, téléphone, e-mail, adresse, proche à prévenir, groupe familial), dossier clinique (triage, constantes vitales, allergies, notes SOAP, diagnostics CIM-11, actes, pièces jointes), demandes et résultats de laboratoire, examens de radiologie et images DICOM, ordonnances électroniques et délivrances, admissions et sorties, suivi maternité/CPN/USIN, bloc opératoire, urgences/ambulance, facturation et couvertures HMO/assurance.",
              "**Données du personnel et des comptes Clients :** Nom, e-mail professionnel, téléphone, rôle, service, numéro de licence professionnelle, mots de passe chiffrés, codes PIN de module optionnels, établissements rattachés, appareil/navigateur, adresse IP, historique de connexion et journaux d'audit.",
              "**Données clients Medicules Shop :** Nom, numéro de téléphone, e-mail facultatif, adresse de livraison, articles commandés, indication d'ordonnance, vérification optionnelle par identifiant patient et téléphone (pour relier la commande au dossier clinique), informations du coursier et messages échangés via le chat pharmacien.",
              "**Données de télémédecine :** Flux audio et vidéo temporaires transmis lors des consultations en direct (via les autorisations caméra et microphone du navigateur), horodatages et notes cliniques de séance.",
              "**Site web, démonstrations et support :** Coordonnées et informations sur l'établissement envoyées via les demandes de démo, le chat de support ou les formulaires de retour.",
              "**Données de paiement et d'abonnement :** Forfait, historique de facturation, solde de crédits IA et références de paiement. Les numéros de carte bancaire et identifiants bancaires sont traités directement par **Paystack** — Medicules ne stocke jamais les numéros de carte ni les cryptogrammes CVV.",
            ],
          },
        ],
      },
      {
        h: "3. Comment nous utilisons les données personnelles",
        blocks: [
          { p: "Nous traitons les Données personnelles uniquement à des fins déterminées et légitimes :" },
          {
            ul: [
              "Exploiter, maintenir et sécuriser la plateforme DME, les modules cliniques, le Point de paiement, la télémédecine et les boutiques Medicules Shop",
              "Authentifier les connexions du personnel, appliquer les contrôles d'accès par rôle et codes PIN de module, et tenir des journaux d'audit cliniques et financiers",
              "Générer à la demande du clinicien des synthèses IA, vérifications d'interactions, scores de risque ou aides au diagnostic via les crédits IA",
              "Traiter les commandes de pharmacie en ligne, vérifier l'identifiant des patients existants, envoyer les confirmations et assurer le chat avec le pharmacien",
              "Gérer les abonnements, recharges de crédits IA et paiements via Paystack",
              "Répondre aux demandes de démo, tickets de support et diffuser les annonces de la plateforme",
              "Prévenir la fraude, respecter nos obligations légales et produire des statistiques strictement anonymisées et agrégées pour améliorer la fiabilité",
            ],
          },
          {
            p: "Nous ne **vendons jamais** de Données personnelles, nous n'utilisons **jamais** les Données patients à des fins publicitaires ou marketing, et nous n'utilisons **jamais** de Données patients identifiables pour entraîner des modèles d'IA tiers.",
          },
        ],
      },
      {
        h: "4. Outils cliniques IA et assistance automatisée",
        blocks: [
          {
            p: "Lorsqu'un clinicien autorisé utilise une fonctionnalité IA (Synthèse du dossier médical, Assistant de diagnostic IA, Vérification de sécurité médicamenteuse ou Prédicteur de risque), seul le contexte clinique nécessaire à la requête est traité afin d'afficher la réponse dans l'espace du Client.",
          },
          {
            p: "Les résultats de l'IA constituent uniquement une **aide à la décision clinique** et ne remplacent jamais le jugement médical. Nos sous-traitants d'infrastructure IA sont tenus à la confidentialité et ne conservent ni n'entraînent leurs modèles sur les Données patients.",
          },
        ],
      },
      {
        h: "5. Partage des données personnelles",
        blocks: [
          { p: "Nous ne partageons les Données personnelles que dans les cas strictement nécessaires :" },
          {
            ul: [
              "**Avec le Client et son personnel autorisé :** Selon les rôles, permissions et codes PIN configurés par l'établissement.",
              "**Avec les pharmacies indépendantes sur Medicules Shop :** Lorsque vous passez commande ou discutez sur une boutique (`shop.medicules.com/<store>`), vos informations sont transmises à cette pharmacie agréée afin de vérifier l'ordonnance, délivrer les médicaments et organiser le retrait ou la livraison.",
              "**Avec nos sous-traitants techniques et de paiement :** Hébergeurs cloud, bases de données, messagerie temps réel, envoi d'e-mails, inférence IA et prestataires de paiement (notamment **Paystack**), soumis à des obligations strictes de confidentialité et de protection des données.",
              "**Avec les tiers connectés par le Client :** Mutuelles/HMO, assureurs, coursiers ou systèmes de laboratoire/imagerie activés par le Client.",
              "**Obligations légales et sécurité :** Lorsque la loi nigériane, une décision judiciaire ou une autorité compétente (dont la NDPC) l'exige, ou pour prévenir une fraude ou un danger imminent.",
            ],
          },
        ],
      },
      {
        h: "6. Sécurité et notification des violations",
        blocks: [
          {
            p: "Nous protégeons les données de santé et de compte grâce au chiffrement TLS en transit, au stockage chiffré, à l'isolation stricte entre établissements, au contrôle d'accès basé sur les rôles, aux codes PIN/mots de passe par module, aux en-têtes de sécurité (CSP) et aux journaux d'audit immuables.",
          },
          {
            p: "En cas de violation de données personnelles affectant les données traitées pour un Client, nous en informons le Client sans délai injustifié afin qu'il puisse respecter ses obligations légales, y compris la notification à la **Nigeria Data Protection Commission (NDPC)** et aux personnes concernées.",
          },
        ],
      },
      {
        h: "7. Transferts internationaux de données",
        blocks: [
          {
            p: "Nos prestataires d'hébergement cloud peuvent traiter des données dans des centres de données sécurisés situés hors du Nigeria. Tout transfert international s'effectue avec des garanties conformes au NDPA et aux directives de la NDPC (et au RGPD le cas échéant), notamment des clauses contractuelles de protection des données et le chiffrement.",
          },
        ],
      },
      {
        h: "8. Conservation des données et cycle de vie du compte",
        blocks: [
          {
            p: "Nous conservons les Données patients tant que l'abonnement du Client reste actif. Les établissements de santé sont responsables du respect des durées légales de conservation des dossiers médicaux et peuvent exporter leurs données à tout moment via **Gestion des données**.",
          },
          {
            p: "En cas d'expiration ou de non-paiement d'un abonnement, le compte passe en **mode lecture seule** (14 jours après l'expiration d'un abonnement payé, ou 3 jours si aucun paiement n'a été effectué) avant d'être verrouillé. Après résiliation et expiration du délai d'exportation, les Données patients sont définitivement supprimées sous **quatre-vingt-dix (90) jours**, sauf obligation légale ou demande écrite contraire. Des journaux limités de facturation, sécurité et audit peuvent être conservés plus longtemps à des fins légales et comptables.",
          },
        ],
      },
      {
        h: "9. Vos droits en matière de protection des données",
        blocks: [
          {
            p: "En vertu du NDPA (et du RGPD le cas échéant), vous disposez de droits d'accès, de rectification, d'effacement, de limitation, d'opposition, de portabilité des données, de retrait du consentement (y compris pour les cookies) et de réclamation auprès de la **Nigeria Data Protection Commission (NDPC)** ou de toute autre autorité compétente.",
          },
          {
            p: "Si vous êtes patient d'un établissement ou d'une pharmacie utilisant Medicules, veuillez adresser votre demande directement à cet établissement ; nous l'accompagnerons rapidement. Pour toute demande où Medicules est responsable du traitement, écrivez-nous à {email}.",
          },
        ],
      },
      {
        h: "10. Protection des mineurs",
        blocks: [
          {
            p: "Nos Services s'adressent aux professionnels de santé et aux adultes (18 ans et plus). Les dossiers pédiatriques sont saisis et gérés dans le DME exclusivement par des professionnels de santé agréés, avec le consentement parental ou légal requis.",
          },
        ],
      },
      {
        h: "11. Modifications et contact",
        blocks: [
          {
            p: "Nous pouvons mettre à jour la présente Politique de confidentialité pour refléter l'évolution de la plateforme ou de la législation. Toute modification importante sera indiquée par la date de mise à jour ci-dessus et, le cas échéant, par notification dans l'application ou par e-mail.",
          },
          {
            p: "Pour toute question ou demande relative à la vie privée, contactez notre équipe à {email}.",
          },
        ],
      },
    ],
  },
};
