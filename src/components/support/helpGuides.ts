/* Quick guides shown in the Help chat. Short, step-by-step answers with exact menu paths. */

export type Guide = { q: string; steps: string[]; tip?: string };
export type GuideTopic = { id: string; title: string; guides: Guide[] };

export const HELP_TOPICS: GuideTopic[] = [
  {
    id: "start",
    title: "Getting started",
    guides: [
      { q: "Set up my hospital", steps: ["Sign in. A new account only sees \"Set up your hospital\".", "Click Set up your hospital.", "Enter the name, type (hospital, clinic or pharmacy), contacts and address, then save."], tip: "You can add more hospitals later from Hospitals Setup → Create Hospital." },
      { q: "Invite my staff", steps: ["Open Staff & Rosters → Staff Directory.", "Click Invite, enter their email and pick a role.", "They get an email; once they accept they appear in the directory."] },
      { q: "Join a hospital someone else set up", steps: ["Ask that hospital's admin to invite your email.", "Sign in and open Hospital Invitations.", "Accept the invite. The hospital appears in your sidebar switcher."] },
      { q: "Switch between hospitals", steps: ["Click the hospital name at the top of the sidebar.", "Pick the hospital you want to work in.", "Everything you see now belongs to that hospital only."] },
    ],
  },
  {
    id: "patients",
    title: "Patients & visits",
    guides: [
      { q: "Register a new patient", steps: ["Open Front Desk → Register Patient.", "Fill in name, date of birth, phone and next of kin.", "Save. The patient now appears in Patients Management → Patient Directory."] },
      { q: "Check a patient in", steps: ["Open Front Desk and search for the patient.", "Click Check in and choose the department or doctor.", "They join Appointments & Queue."] },
      { q: "Record vital signs (triage)", steps: ["Open the patient from the queue.", "Enter blood pressure, temperature, pulse, weight and urgency.", "Save. The doctor sees them at the start of the consultation."] },
      { q: "Run a consultation", steps: ["Open Doctor Workspace and pick the patient from your queue.", "Write history, examination and diagnosis.", "Add prescriptions and lab orders, then sign off."], tip: "AI tools can draft notes and check prescriptions for drug interactions." },
      { q: "Admit a patient", steps: ["From the consultation, choose Admit.", "Pick the ward and bed in Inpatients & Wards.", "Ward rounds and notes continue there until discharge."] },
    ],
  },
  {
    id: "lab-pharmacy",
    title: "Lab & pharmacy",
    guides: [
      { q: "Enter lab results", steps: ["Open Laboratory to see incoming orders.", "Open the order, take the sample and enter results.", "Save. The doctor is notified and sees them on the patient's record."] },
      { q: "Add drugs and prices", steps: ["Open Pharmacy → Drug Catalog & Pricing.", "Add each drug with its form, strength and selling price.", "Add stock in Drug Inventory & Stock."] },
      { q: "Dispense a prescription", steps: ["Open Pharmacy and find the prescription.", "Check the drugs and quantities, then dispense.", "Stock goes down automatically and the drugs are added to the bill."] },
      { q: "Reorder stock", steps: ["Open Pharmacy → Purchase Orders.", "Create an order to your supplier.", "When it arrives, receive it to add the stock."] },
    ],
  },
  {
    id: "store",
    title: "Online pharmacy store",
    guides: [
      { q: "Open my online store", steps: ["Open Pharmacy → Online Store (or Pharmacy Setup → Store).", "Choose the store name and web address, then delivery options.", "Pick which drugs to sell. Your shop goes live at shop.medicules.com/your-store-name."] },
      { q: "Handle a new order", steps: ["Paid orders appear in Online Store → Orders and up to 3 pharmacy emails are alerted.", "Confirm the order and prepare it.", "Mark it Ready for pickup, or Dispatch it with the rider's name, phone and vehicle."], tip: "Unpaid carts never show up as orders." },
      { q: "Update a rider's details", steps: ["Open the dispatched order.", "Click Update rider and change the details.", "The customer gets an updated email if they gave one."] },
      { q: "Refund a cancelled order", steps: ["A paid order that is cancelled is marked Refund due.", "Refund the customer through your Paystack dashboard.", "Keep the order code (e.g. ORD-00005) as your reference."] },
    ],
  },
  {
    id: "money",
    title: "Billing & payments",
    guides: [
      { q: "Take a payment", steps: ["Open Pay Point → Patient Invoices & POS.", "Find the patient's bill.", "Choose cash, card, transfer or HMO, and record the payment."] },
      { q: "Connect Paystack", steps: ["Open Pay Point → Paystack Gateway.", "Paste your own Paystack public and secret keys.", "Payments now go straight into your Paystack account."] },
      { q: "Set service prices", steps: ["Open Pay Point → Service Price Catalog.", "Add consultations, procedures and their prices.", "Lab tests are priced in the Lab Test Catalog."] },
      { q: "See financial reports", steps: ["Open Pay Point → Financial Reports.", "Pick a date range.", "Export if you need a copy."] },
    ],
  },
  {
    id: "access",
    title: "Roles, access & account",
    guides: [
      { q: "A menu item is missing", steps: ["Your role doesn't allow it.", "Ask your hospital admin to change your role or give you that permission in Hospitals Setup → Roles & Access."] },
      { q: "Change what a role can do", steps: ["Open Hospitals Setup → Roles & Access.", "Pick the role and tick or untick permissions.", "Save. Everyone with that role gets the change."] },
      { q: "Forgot my password", steps: ["On the login page, click Forgot password.", "Enter your email and follow the link we send.", "Set a new password and sign in."] },
      { q: "Change my plan", steps: ["Open Subscription.", "Pick a plan and pay.", "New limits apply straight away."] },
    ],
  },
];

export const AI_SUGGESTIONS = [
  "How do I invite a nurse?",
  "How do I open my online pharmacy?",
  "Why can't I see the Pharmacy menu?",
  "How do I connect Paystack?",
];
