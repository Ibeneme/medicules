# Medicules

Hospital management software for clinics and hospitals: patient records, clinical notes, billing, lab, pharmacy, wards and telemedicine in one web app.

**Live site:** [medicules.vercel.app](https://medicules.vercel.app)

This repository is the web app. It talks to a separate API, which is not public.

## What's inside

| Area | What it covers |
|---|---|
| **Clinical** | Consultations, triage, emergency, maternity, theatre, wards, radiology and labs |
| **Pharmacy** | Dispensing, prescriptions, stock, expiry dates, controlled drugs, suppliers and purchase orders |
| **Billing** | Patient billing, HMO, payment links and Paystack payments |
| **Telemedicine** | Scheduled video visits, session notes and a join link for patients |
| **AI tools** | Clinical summaries, diagnostics, drug interactions and risk scoring |
| **Storefronts** | A public online shop for each pharmacy |
| **Platform admin** | Tenants, pricing, announcements, support and audit logs |

The public site is in English and French.

## How access works

Each screen is tied to a permission such as `pharmacy.dispense`, not to a job title. One table, [`route-access.ts`](src/lib/access/route-access.ts), maps every dashboard URL to the permission it needs, and any URL missing from the table is denied. The API makes the final decision; the web app hides what a person can't use.

[ACCESS-CONTROL-WEB.md](ACCESS-CONTROL-WEB.md) explains it in full.

## Tech stack

Next.js 16, React 19, TypeScript, Redux Toolkit, Tailwind CSS 4, Socket.IO, GSAP and Framer Motion.

## Run it locally

You need Node.js 20.9 or later, and a running Medicules API to sign in.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [localhost:3000](http://localhost:3000).

> **Set `NEXT_PUBLIC_API_URL` before you start.** The example file points to the hosted API, so change it to your own API while developing.

| Setting | Purpose |
|---|---|
| `NEXT_PUBLIC_API_URL` | API address used by the browser |
| `API_URL_INTERNAL` | Optional private API address used by the web server |
| `NEXT_PUBLIC_SITE_URL` | Public address of this app, used for links and the sitemap |
| `NEXT_PUBLIC_SHOP_URL` | Base address for pharmacy storefronts |
| `SHOP_HOSTS` | Host names that serve storefronts, separated by commas |
| `NEXT_PUBLIC_TENANT_BILLING_ENABLED` | Shows or hides the subscription screens |

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Build for production |
| `npm start` | Serve the production build |
| `npm run lint` | Check code style |
| `node scripts/check-route-access.mjs` | Fail if a dashboard page has no permission rule |

## Project structure

```text
src/
  app/[lang]/      Public site, in English and French
  app/dashboard/   Hospital app
  app/landlord/    Platform admin
  app/shop/        Pharmacy storefronts
  app/pay/         Payment links
  api/             API client and Redux slices
  lib/access/      Permission rules
  i18n/            Translations
```
