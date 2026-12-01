# ELEG LAMOUR — international fashion e-commerce (Next.js + Firebase)

Custom Next.js 15 (App Router, TypeScript, Tailwind) storefront with Firebase Auth/Firestore, Cloudinary media, Flutterwave payments, Resend email. No prebuilt commerce engine.

> **Status honesty:** this source was written in a sandbox with **no network access**, so `npm install`, `tsc`, `eslint`, `next build` and all runtime flows were **not run**. Expect to fix small type/lint errors on first build. See "First-run checklist".

## Quick start
```bash
npm install
cp .env.example .env.local      # fill in values (see below)
npm run dev                     # http://localhost:3000
```
With **no env at all** the storefront runs on built-in **demo data** (placeholder images, demo shipping zone); checkout, accounts and admin need Firebase (and Flutterwave for payment).

## Services
**Firebase** – create project → enable Authentication (Email/Password) and Firestore. Web config → `NEXT_PUBLIC_FIREBASE_*`. Service account key → `FIREBASE_ADMIN_*`. Deploy rules/indexes: `npx firebase deploy --only firestore` (uses `firestore.rules`, `firestore.indexes.json`).
**Admin bootstrap** – set `BOOTSTRAP_ADMIN_EMAIL` (+ `BOOTSTRAP_ADMIN_PASSWORD` once) and run `npm run bootstrap-admin` (load env first, e.g. `node --env-file=.env.local scripts/bootstrap-admin.mjs`). Then remove the password from env. Sign in at `/admin`. Additional staff: Admin → Staff (owner only).
**Demo stock** – `node --env-file=.env.local scripts/seed.mjs` gives demo stocked variants 10 units each.
**Cloudinary** – cloud name/key/secret. Uploads are signed server-side (`/api/cloudinary/sign`, admin only). Product `images` store Cloudinary public IDs.
**Flutterwave** – use TEST keys first. Set `FLW_SECRET_KEY`, `FLW_PUBLIC_KEY`, and a secret hash in Dashboard → Settings → Webhooks, copied to `FLW_WEBHOOK_HASH`; webhook URL: `https://YOUR_DOMAIN/api/webhooks/flutterwave`. `FLW_SETTLEMENT_CURRENCIES` must list currencies your account can actually charge; others settle in `FLW_FALLBACK_CURRENCY`. **Live payments require Flutterwave merchant approval and live keys — not activated by this code.** M-Pesa is offered only for KES + Kenya.
**Resend** – `RESEND_API_KEY`, verified sending domain, `EMAIL_FROM`. Without a key, emails are skipped with a log warning.
**Exchange rates** – `EXCHANGE_RATE_API_KEY` (exchangerate-api.com v6). Cached 6h in memory and Firestore. No rates → site shows KES only (no hardcoded rates).
**Analytics** – GA4 / Meta Pixel IDs are optional and load only after cookie consent.

## Architecture notes
- Prices are KES integers; display conversion is cosmetic. `POST /api/checkout` recomputes prices, discounts, shipping and stock server-side.
- Stock: `inventory/{sku}` (`onHand`, `reserved`). Checkout reserves in a Firestore transaction; verified payment commits; failure/expiry releases (cron `/api/cron/release-reservations` every 15 min via `vercel.json`, needs `CRON_SECRET`).
- Payments: webhook checks `verif-hash`, then **re-verifies with Flutterwave** by `tx_ref`; amount/currency checked; idempotent via transactional claim; events logged in `payment_events`.
- Sourced items create `procurement` records after payment; fulfilment is tracked per order item; partial shipments supported (`/admin/orders`).
- Admin: every `/api/admin/*` route re-checks `admin_users/{uid}` server-side; all actions audited in `admin_logs`. Client Firestore rules deny everything privileged.
- Shipping: configure real zones/rates in Admin → Shipping. The only built-in zone is a labelled **demo** one.

## Deploy (Vercel)
Push to GitHub → import in Vercel → add all env vars → deploy. Set `NEXT_PUBLIC_APP_URL` to the production URL; add the webhook URL in Flutterwave.

## First-run checklist
1. `npm run typecheck && npm run lint && npm run build` and fix any errors.
2. Deploy Firestore rules/indexes; bootstrap admin.
3. Add real products/images/shipping zones in `/admin`; replace placeholder policy copy in `/info/*` (templates, need legal review).
4. Test a full Flutterwave test-mode order incl. webhook.

## Known gaps
Admin has no dedicated "create procurement" form (records are auto-created per sourced order item; edit them inside the order). Address book, quick-view modal and an image-zoom lightbox are not implemented (hover zoom only). Reviews are moderation-only (no public submission form). Staff accounts require the user to exist in Firebase Auth first. Demo imagery is absent (placeholders) — add licensed photography via Cloudinary.
