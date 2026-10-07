# Barakah ERP Frontend

Next.js frontend for Barakah ERP.

## Run Locally

Copy `.env.example` to `.env.local` and set:

- `NEXT_PUBLIC_API_TARGET`
- `NEXT_PUBLIC_SITE_URL`

```bash
npm install
npm run dev
```

The app runs on:

- `http://localhost:3000`

## Build

```bash
npm run build
```

## Type Check

```bash
npm run typecheck
```

## Structure

- `app/` route entrypoints
- `src/` shared UI, pages, layout, and components
- `lib/api-client-react/` generated API client
- `lib/auth-web/` local auth helper
- `assets/` local copied static assets

## Notes

- Frontend talks to the backend through Next.js rewrites on `/api/*`.
- The landing page login button opens `/login`, where the local demo account submits a real `POST /api/auth/login` request with email/password.
- Production should set `NEXT_PUBLIC_API_TARGET` to the deployed backend URL so the frontend never falls back to localhost.
- The current UI matches the existing Barakah ERP look and behavior.
- Supports English and Urdu (RTL) via `src/lib/i18n.tsx`; the sidebar and layout flip direction automatically in Urdu.
- Pages: Dashboard, Inventory (with bulk bill upload/OCR and bulk product import from CSV/Excel/PDF), Sales (multi-item, editable total, PDF bill download), Mechanic Bills (repair-shop job cards, below Sales in the sidebar), Bills (purchase/supplier bills), Reports, Salesmen, Suppliers, Zakat, Notes, Data Viewer, Subscription, Settings (moved to the bottom of the sidebar; includes per-shop Google Drive Backup setup).
- Bill OCR (`src/lib/bill-ocr.ts`) runs entirely client-side (tesseract.js for images, pdfjs-dist for PDFs) — no server-side OCR dependency or API key required.
- Bulk product import (`src/lib/product-import.ts`, `components/import-products-dialog.tsx`) parses CSV/Excel (`xlsx`) or PDF (`pdfjs-dist`) files client-side into an editable preview table — duplicate SKUs (existing inventory or within the same file) and invalid rows are flagged and excluded by default, every field stays editable, and only checked rows are sent to `POST /api/products/bulk`.
- Restricted/paused-subscription tenants stay read-only: `components/subscription-guard.tsx` shows a persistent banner and periodic reminder while still letting the user view their data.
- `components/chat-assistant.tsx` is a floating, draggable, bilingual AI chat widget; it can also navigate the app or search the signed-in user's own records when asked (tool-calling on the backend).
- `components/product-tour.tsx` shows a one-time spotlight tour of the sidebar to the shared demo account and to every account on its first sign-in (localStorage-tracked, no external library).
- `app/robots.ts` and `app/sitemap.ts` provide `robots.txt`/`sitemap.xml`; `app/layout.tsx` sets the Google Search Console verification meta tag.
