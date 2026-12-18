# Sahayog Auto — Roadside Rescue & Doorstep Auto-Care (MERN)

Two-sided marketplace from the investor proposal: **Traveler** (motorist) app, **Garage Partner** portal and **Super Admin** control center.

```
backend/   Node.js + Express 5 + MongoDB (Mongoose) + Socket.IO + Cloudinary + eSewa
frontend/  React 19 + Vite + React Router + Leaflet (OpenStreetMap) + socket.io-client
```

## Run locally

```bash
# 1. API (port 5050)
cd backend
npm install
npm run seed        # creates settings + Super Admin (ADMIN_PHONE / ADMIN_PASSWORD in .env)
npm run dev

# 2. Web app (port 5173)
cd ../frontend
npm install
npm run dev         # VITE_API_URL in frontend/.env points at http://localhost:5050/api/v1
```

Open http://localhost:5173. Log in with any Nepali mobile number (`98XXXXXXXX`). While `OTP_DEV_MODE=true`, the OTP is shown on screen because no SMS gateway is configured yet.
Super Admin: http://localhost:5173/admin/login (default `9800000000` / `Admin@12345`, **change in `.env` before seeding production**).

## Feature map (proposal → code)

| Proposal | Where |
|---|---|
| 15-second Mobile + OTP onboarding, vehicle profile | `auth.controller.js`, `Login.jsx`, `Vehicles.jsx` |
| One-tap SOS dashboard (GPS, 6 issue types, photo, 15s voice note) | `SosHome.jsx`, `POST /requests/sos` |
| Live bidding in 5–30 km radius, compare by distance / ETA / rating / price, NPR 25/km travel fee | `dispatch.js`, `request.controller.js` (offers), `RequestDetail.jsx` |
| Real-time tracking, in-app chat, 4-digit arrival OTP handshake | `sockets/index.js`, `GarageRequest.jsx`, `Chat.jsx` |
| Itemized bill, eSewa / Khalti / Fonepay QR / cash, 5-star reviews | `issueInvoice`, `payment.controller.js`, `InvoiceView.jsx` |
| Offline highway mode: SMS SOS with compressed GPS + cached 15 km garage directory | `OfflineMode.jsx`, `POST /sms/inbound`, `GET /garages/offline-directory` |
| Digital Glovebox (Bluebook, Green Sticker, servicing, insurance) | `reminder.controller.js`, `Glovebox.jsx` |
| Garage multi-document KYC (Citizenship, PAN/VAT, storefront photos, GPS pin, specializations) | `garage.controller.js`, `GarageProfile.jsx` |
| SaaS subscription gate: NPR 500/month or NPR 5,000/year | `Garage.eligibleFilter`, `Subscription.jsx` |
| Loud dispatch alerts, navigation, earnings tracker | `GarageAlerts.jsx`, `GarageHome.jsx`, `Earnings.jsx` |
| Phase 2 doorstep services (4 categories, certified garages only) | `Doorstep.jsx`, `POST /requests/doorstep` |
| Admin KYC queue, live SOS telemetry map, revenue (10% SOS / 14% doorstep) | `admin.controller.js`, `AdminHome.jsx`, `AdminGarages.jsx` |
| Dynamic pricing & localization (per-km, commissions, plans, NPR/INR/USD, English/Nepali) | `Settings` model, `AdminSettings.jsx`, `lib/i18n.js` |

## Request lifecycle

`open` → (traveler accepts offer) `assigned` → (garage starts trip) `en_route` → (garage enters traveler's arrival OTP) `in_progress` → (garage issues invoice) `invoiced` → (eSewa verified or cash confirmed) `completed` → review.
Open SOS requests expire after 2 hours without acceptance.

## Offline SMS SOS format

The app composes `SOS <lat>,<lng> <CODE> [VEHICLE] [PLATE]`, e.g. `SOS 27.86800,84.58500 FT CAR BA2PA1234`.
Codes: `FT` flat tire, `DB` dead battery, `EN` engine, `OH` overheating, `TW` towing, `OF` out of fuel.
Point your SMS gateway (e.g. Sparrow SMS inbound) at `POST /api/v1/sms/inbound` with JSON `{ "from": "+97798...", "text": "..." }` and header `x-sms-token: <SMS_WEBHOOK_TOKEN>`.

## eSewa

Uses ePay v2 (HMAC-SHA256 signature with `SECRET`, product code `MERCHANT_ID`). After eSewa redirects to `/payment-success?data=…`, the frontend calls `POST /payments/esewa/verify`. That call checks the signature and confirms with eSewa's status API before it activates a subscription or completes a job. The redirect goes back to the same origin the user paid from if that origin is in `CORS_ORIGIN`, otherwise to `SUCCESS_URL` / `FAILURE_URL`.
Sandbox test login: eSewa ID `9806800001`, password `Nepal@123`, MPIN `1122`, token `123456`.

## Deploy

- **Frontend** → Vercel. Set `VITE_API_URL=https://<your-api-host>/api/v1`. `vercel.json` handles SPA routing.
- **Backend** → a long-running Node host (Render, Railway, Fly.io, a VPS). **Not Vercel serverless**: Socket.IO needs a persistent server for live alerts, tracking and chat. Add the frontend URL to `CORS_ORIGIN` (comma-separated).
- MongoDB Atlas: allow the API host's IP under Network Access.

## Going to production

- Configure `SPARROW_SMS_TOKEN` and set `OTP_DEV_MODE=false`.
- Replace `JWT_SECRET`, `SMS_WEBHOOK_TOKEN` and the admin password with strong values.
- Swap the eSewa sandbox URLs, `MERCHANT_ID` and `SECRET` for live credentials.
- Khalti / Fonepay currently use "garage confirms receipt". Direct gateway integrations are the next step.
