# CLAUDE.md — svcabs.net Engagement Sprint

Scope: three engagement features for svcabs.net. This file adds to the existing repo `CLAUDE.md` and does not replace it. If the two files conflict, the existing rules win. Flag the conflict; don't work around it.

## Non-negotiable repo rules (restated)

- **WhatsApp is the only booking channel.** Every CTA ends in a `wa.me/919444141019` link with prefilled text. No booking forms, no `mailto:`.
- **NAP must match exactly everywhere:** `S V CABS` · Adyar, Chennai 600020 · +91 44 2445 1902 · WhatsApp +91 94441 41019.
- **Shared CSS changes go into all six service pages in the same commit:** airport, local, outstation, corporate, wedding/events, hourly.
- **No SVG or AI-generated illustrations on service pages.** Animation means CSS motion on text, numerals, borders and real photos only.
- **No `object-fit: cover` on fleet tiles.**
- **Never invent a fare, number or claim.** Every price comes from `tariff.html` or the airport page's fare table. If a value is missing, stop and ask.
- Static HTML/CSS/vanilla JS. No frameworks, no build step, no new third-party scripts unless approved.

---

## Feature 1 — Instant fare estimate in the booking widget

**Goal:** show a price before the WhatsApp tap.

### Data
- Create `/assets/data/fares.json` as the **single source of truth** for widget prices. Fill it from the current tariff (PDF dated 8 Aug 2026, mirrored on `tariff.html`) and from the airport page's fare table.
- Shape:
  ```json
  {
    "updated": "2026-08-08",
    "airport": { "sedan": {"label": "Dzire / Etios", "from": 0}, "suv": {...}, "innova_crysta": {...} },
    "local":   { "sedan": {"pkg": "4 h / 40 km", "fare": 1400}, ... },
    "outstation": { "sedan": {"per_km": 15, "min_km_day": 250, "batta": 600}, ... }
  }
  ```
- `0` or missing = **not shown** (the widget falls back to "Get fare on WhatsApp"). Never display ₹0.
- Add a comment at the top of `tariff.html` and a line in this file: **any rate change updates `fares.json`, `tariff.html`, the PDF and the Excel workbook together.**

> **Rate changes:** any rate change updates `fares.json`, `tariff.html`, the PDF and the Excel workbook together.
>
> **As built:** `fares.json` kept its existing per-vehicle schema (CLAUDE.md §3.1 wins). The widget's chips are a `widget` block in it, and `node tools/build-fares.mjs` injects the figures into `index.html` between `FARES-WIDGET` markers. The page never fetches the JSON.

### UI behaviour
- Tabs: Local / Outstation / Airport (these already exist). Add a vehicle-type selector (segmented chips, not a dropdown on mobile).
- On selection, show an estimate line under the selector:
  - Airport: `Dzire to MAA — from ₹X`
  - Local: `Dzire · 4 h / 40 km — ₹1,400`
  - Outstation: `Dzire — ₹15/km · min 250 km/day + ₹600 driver batta`
- Number animates as a count-up (300–400 ms) when the vehicle changes. Respect `prefers-reduced-motion` (no count-up, instant swap).
- Under the price, in small type: `Indicative · tolls/parking at actuals · no advance · no surge`.
- The CTA button text changes to `Book this on WhatsApp`. The prefilled message carries the context:
  `Hi S V CABS, I'd like an Airport transfer — Dzire (shown from ₹X). Name: {name}. Pickup: `
- Name/phone fields stay. Don't require them; prefill them only if given.

### Acceptance
- No hardcoded prices in HTML/JS. Everything is read from `fares.json`.
- Works without JS: the widget degrades to the existing WhatsApp button.
- Lighthouse accessibility ≥ 95; chips are keyboard-navigable with `aria-pressed`.

---

## Feature 2 — "How a pilot works" (corporate page)

**Goal:** an admin/facilities manager understands the 1-week pilot in 10 seconds and can see a sample of what they'll get every month.

### Content (4 steps, exact order)
1. **Site survey** — We visit, map shift timings, headcount per shift and pickup clusters.
2. **Route plan** — Routes, vehicle mix and night-shift safety protocol shared for sign-off.
3. **1-week pilot** — Live operations on agreed routes. Named account contact, backup vehicle on standby.
4. **Monthly GST invoice + trip logs** — One invoice, with every trip logged and reconciled. Sample report below.

Copy can be tightened, but **don't add claims** (timelines, SLAs, % on-time) unless Vijay supplies the numbers.

### Animation spec (CSS + IntersectionObserver, no SVG illustrations)
- Desktop: horizontal 4-step track; mobile: vertical.
- A connector line **draws** step to step (`scaleX`/`scaleY` transform, ~600 ms per segment) as the section scrolls into view.
- Each step card fades and rises (opacity 0→1, translateY 16px→0) with a 120 ms stagger. A large step numeral (`01`–`04`) counts in.
- Step 3 gets a subtle pulse ring on its numeral (the pilot is the hook).
- Step 4 ends in a card: **"See a sample monthly report"** → downloads the MIS PDF.
- Runs once per page load. Fully disabled under `prefers-reduced-motion`. Use only `transform`/`opacity` (no layout thrash).
- Section CTA: `Start a 1-week pilot` → WhatsApp with the corporate prefill template from `WHATSAPP-TEMPLATES.md`.

### Sample MIS report — `/assets/docs/svcabs-sample-monthly-report.pdf`
- 2 pages, A4, S V CABS branding consistent with the tariff PDF.
- **Clearly watermarked "SAMPLE — illustrative data"** on every page. Fictional client ("Sample Client Pvt Ltd"), no real names, numbers or routes.
- Page 1 summary: trips by shift, on-time %, km run, vehicles used, incidents (0), night-shift women-drop count with escort compliance.
- Page 2: trip log table (date, shift, route, vehicle no. masked, driver ID, pickup/drop times, km) plus a GST invoice summary block showing how the invoice reconciles to the trip log.
- Structure must match what the new billing system will actually produce (trips = source of truth, invoice = computed view). Don't promise columns the system won't have.

### Acceptance
- PDF < 500 KB, opens in a new tab, linked with `download` and a descriptive filename.
- The section reads correctly with animation off.

---

## Feature 3 — Google reviews

**Goal:** third-party proof, but shown only once it's real.

- Add a config block in `/assets/data/site.json`:
  ```json
  "gbp": { "review_url": "", "maps_url": "", "rating": null, "count": null, "show_badge": false }
  ```
- **Always (once `review_url` is set):** a footer link `Review us on Google` and, on the contact section, `See us on Google Maps`.
- **Rating badge** (★ 4.8 · 37 Google reviews → links to GBP): render **only if `show_badge: true` and `count >= 10`**. Vijay updates rating/count by hand. No Places API, no third-party review widgets.
- Placement: under the hero trust line and above the contact section.
- **Do NOT add `aggregateRating` schema** for your own reviews. Google treats self-serving LocalBusiness review markup as ineligible.
- Add a printable QR/short-link card (`/assets/docs/review-card.pdf`) pointing to `review_url`, for drivers to hand to passengers after trips. Create it once `review_url` exists.

---

## Order of work
1. `fares.json` + widget (blocked only if the airport values are missing → ask).
2. Pilot section + animation.
3. Sample MIS PDF.
4. Google reviews scaffolding (ships hidden; switch on later).

## Definition of done (every feature)
- Tested at 360 px, 768 px and 1280 px; reduced-motion checked.
- No console errors; no broken `#` links introduced.
- NAP unchanged; every CTA ends in WhatsApp.
- If shared CSS was touched, all six service pages are updated in the same commit.