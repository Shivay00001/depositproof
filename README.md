# DepositProof — Move-out security-deposit evidence pack (B2C)

Built by [VisionQuantech](https://visionquantech.com) — AI agents, apps & tools for small businesses.

Mobile-first PWA that helps renters document property condition, preserve a dated
evidence trail, track jurisdiction deadlines, and generate a demand letter if the
deposit is withheld. **MVP: California.**

> ⚖️ **Legal safety (product rule, enforced in UI):** DepositProof is not a law
> firm and nothing in the app is legal advice. Every legal surface shows the
> disclaimer, cites the official source with access date, and tells the user to
> verify with an official source. The app never promises photos guarantee a refund.

## What's built

| Screen | What it does |
|---|---|
| 📋 Case | Tenant/landlord/address/lease/move-out/deposit/jurisdiction + optional cloud sync |
| 📸 Checklist | 11 rooms, required + optional shots, per-shot camera capture, EXIF timestamp reading, progress bar |
| 🗂 Docs | Document vault (lease, receipts, inspection notes…) + timestamped landlord communication log |
| ⏰ Timeline | Jurisdiction deadline timeline (CA: 21-day rule, Cal. Civil Code §1950.5, $125 receipt rule) |
| ✉️ Letter | Guided demand-letter generator from user facts, cites statute + official source, copy/download |
| 📦 Export | PDF evidence pack (cover, index, timestamped photo pages, docs, comm log, letter) + JSON backup. Free, unlimited — no paywall |

## Stack ($0)

- **Frontend:** vanilla JS PWA in `public/` — works fully offline, data in localStorage + IndexedDB (photos as blobs). No build step.
- **PDF export:** jsPDF via CDN, client-side only (photos never leave the device for export).
- **Backend (optional sync):** Cloudflare Worker in `worker/` (`/api/case` upsert/fetch, `/api/remind`, daily cron emailing 3-day-before-deadline reminders via Resend).
- **DB:** Supabase (`supabase/schema.sql`) — free tier.

## Run locally

```bash
cd public && python3 -m http.server 8080
# open http://localhost:8080 (use a phone on the same network for camera capture)
```

## Deploy

```bash
# 1. Static PWA -> Cloudflare Pages
npx wrangler pages deploy public --project-name depositproof
# 2. Worker (optional, for sync + reminders)
cd worker && npx wrangler secret put SUPABASE_URL && npx wrangler secret put SUPABASE_SERVICE_KEY && npx wrangler secret put RESEND_API_KEY
npx wrangler deploy
# 3. Supabase: run supabase/schema.sql in the SQL editor; create the `depositproof` storage bucket
# 4. In the app: Case tab -> Cloud sync -> paste Worker URL -> "Back up now"
```

## Tests

```bash
node test/lib.test.js    # 21 assertions: timeline math, demand-letter content, checklist progress, jurisdictions
node test/exif.test.js   # EXIF timestamp parser against a synthetic JPEG + a real phone photo (needs test/fixtures)
node test/pdf.test.js    # evidence-pack PDF build: real jsPDF, real photos, validated with pypdf (needs: cd test && npm install)
```

## Before launch checklist

- [ ] Re-verify CA rules against https://selfhelp.courts.ca.gov/guide-security-deposits-california and bump `accessed` dates in `public/lib.js`
- [ ] Jurisdiction review process per state before enabling NY/TX/FL/WA/IL
- [ ] Privacy policy + terms (evidence photos are sensitive)