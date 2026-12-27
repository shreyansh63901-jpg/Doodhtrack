# DoodhTrack

**Fresh milk. Clear records. Simple management.**

A complete, responsive, production-minded milk delivery management platform for Indian dairy suppliers built with React, TypeScript, Vite, Tailwind CSS, TanStack Query, Recharts, jsPDF, and Firebase (Auth, Firestore, Cloud Functions, Cloud Scheduler, FCM, Hosting).

---

## Architecture Highlights

- **Integer paise accounting:** All monetary fields (`pricePerUnitPaise`, `totalAmountPaise`, `balancePaise`, `amountPaise`) use integer paise — never floating-point rupees.
- **IST business time, UTC storage:** Timestamps are stored as UTC ISO strings (or Firestore `serverTimestamp()`) and rendered in `Asia/Kolkata` (`DD MMM YYYY`, 12-hour `AM/PM`).
- **Deterministic IDs & idempotency:**
  - Deliveries: `del_{businessId}_{subscriptionId}_{YYYY-MM-DD}`
  - Invoices: `inv_{businessId}_{customerId}_{YYYY-MM}`
  - Approval workflow uses `idempotencyKey = approve_{requestId}` inside a Firestore transaction.
- **Immutable history:** Product price updates append to `productPriceHistory`. Subscription edits/approvals supersede the prior version (`effectiveTo = effectiveFrom - 1 day`) and link via `previousSubscriptionId`. Issued invoices are locked.
- **Two runtime modes:**
  - **Demo / Seed Mode** (active automatically when `.env.local` Firebase keys are unset): Clearly labeled banner, realistic Indian seed dataset (Greenleaf Dairy Farms, Rahul Sharma's 10 Dec 2026 change request, Nov 2026 bills, pending UPI claim).
  - **Live Firebase Mode**: Connects to Firebase Auth, Cloud Firestore, FCM, and Cloud Functions (`functions/`).

---

## Local Development

```bash
npm install
npm run dev
```

Run checks and tests:

```bash
npm run typecheck
npm test
npm run build
```

---

## Firebase Setup Instructions

1. Create a Firebase project in the Firebase Console (recommended region: `asia-south1`).
2. Enable **Authentication** (Email/Password), **Cloud Firestore**, **Cloud Messaging**, and **Cloud Functions** (Blaze plan required for Cloud Scheduler / external WhatsApp calls).
3. Copy `.env.example` to `.env.local` and fill in your public Firebase Web App config (`VITE_FIREBASE_*` and `VITE_FIREBASE_VAPID_KEY`).
4. Set `VITE_ENABLE_DEMO_MODE=false` for production builds.
5. Deploy Firestore security rules & composite indexes:
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes
   ```
6. Install & build Cloud Functions:
   ```bash
   cd functions && npm install && npm run build
   firebase deploy --only functions
   ```
7. Deploy web hosting:
   ```bash
   npm run build
   firebase deploy --only hosting
   ```

---

## Meta WhatsApp Business Cloud API Setup

WhatsApp credentials must **never** be placed in frontend `VITE_*` variables. Store them in Firebase Functions Secrets:

```bash
firebase functions:secrets:set WHATSAPP_ACCESS_TOKEN
firebase functions:secrets:set WHATSAPP_PHONE_NUMBER_ID
firebase functions:secrets:set WHATSAPP_VERIFY_TOKEN
```

Approve the following message templates in Meta Business Manager:
- `delivery_reminder_v1` — `"Hi {{1}}, your delivery is scheduled for {{2}} today..."`
- `out_for_delivery_v1` — `"Your delivery is on the way..."`
- `delivery_completed_v1`
- `partial_delivery_v1`
- `missed_delivery_v1`
- `subscription_change_approved_v1`
- `payment_reminder_v1`

Until these secrets are set, the UI honestly displays **Not configured** on `/admin/notifications` and `/admin/settings`.

---

## Automated Tests

Tests cover financial precision, RBAC & customer isolation, deterministic delivery generation, honest notification wording, partial/missed billing rules, the complete **Rahul Sharma 10 Dec 2026** quantity change approval scenario (all 8 edge cases), monthly billing locking, and UPI payment verification.
