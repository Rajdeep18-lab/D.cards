<div align="center">

  <img src="public/logo-mark.png" alt="D.CARD Logo" width="84" height="84" />

  <h1>D.CARD</h1>

  <p><strong>Compare debit cards, savings accounts, and current accounts across Indian banks — with fees, eligibility, side-by-side comparison, branch discovery, and AI-assisted guidance.</strong></p>

  <p>
    <a href="https://www.dcard.website"><strong>Live Site</strong></a>
    ·
    <a href="https://d-cards-wheat.vercel.app"><strong>Vercel Deployment</strong></a>
    ·
    <a href="#features"><strong>Features</strong></a>
    ·
    <a href="#getting-started"><strong>Getting Started</strong></a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/React-18.3-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 18.3" />
    <img src="https://img.shields.io/badge/Vite-5.4-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite 5.4" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 3.4" />
    <img src="https://img.shields.io/badge/Firebase-10.12-FFCA28?style=flat-square&logo=firebase&logoColor=black" alt="Firebase 10.12" />
    <img src="https://img.shields.io/badge/Gemini_AI-Serverless-4285F4?style=flat-square&logo=googlegemini&logoColor=white" alt="Gemini AI" />
    <img src="https://img.shields.io/badge/Deploy-Vercel-000000?style=flat-square&logo=vercel&logoColor=white" alt="Deploy Vercel" />
  </p>

  <br />

  <img src="verification-screenshots/navbar-desktop.png" alt="D.CARD Desktop Navigation Bar" width="100%" />

</div>

---

## Overview

**D.CARD** is a web platform for exploring and comparing Indian banking products across debit cards, savings accounts, and current accounts. It pairs structured product datasets (`src/data/`, JSON/CSV directories) with interactive filtering, side-by-side comparison views, a bank/branch explorer, multi-language support (English & Hindi), and serverless API routes deployed on Vercel.

## Features

- **Debit Card Discovery & Details (`/cards`, `/debit-cards/:id`)** — Filterable catalog with virtualized grids (`react-window`), quick-filter chips, smart search parsing, and detailed card views.
- **Savings & Current Accounts (`/savings-accounts`, `/current-accounts`)** — Browse account offerings with dedicated detail pages, eligibility checks, and savings calculators.
- **Side-by-Side Comparison (`/compare`, `/compare-savings`, `/compare-current`)** — Comparison docks and tables for evaluating multiple cards or accounts together.
- **Find My Bank & Branch Directory (`/find-my-bank`, `/banks`, `/banks/:id`)** — Location-based branch discovery backed by serverless endpoints (`api/banks/*`), geohash utilities, and MapTiler vector map integration.
- **AI Advisor (`/ai-advisor`)** — Server-side Google Gemini integration (`api/ai-advisor.js`, `@google/genai`, `gemini-2.5-flash`) with rate limiting (`api/rateLimiter.js`).
- **Authentication, Wishlist & Reviews** — Firebase Authentication (including Google sign-in and email verification), saved cards/favorites, user profile page, reviews, and data-issue reporting.
- **Internal Audit Cycle & Transparency** — Scheduled 15-day audit cycle tracking and explicit informational disclaimers for bank tariff verification.
- **Bilingual UI & SEO Pipeline** — English/Hindi localization (`src/locales/en.js`, `src/locales/hi.js`), sitemap generation (`scripts/generate-sitemap.js`), and SEO prerendering (`scripts/prerender-seo.js`).

## Screenshots

<div align="center">
  <img src="verification-screenshots/live-production-audit-cycle.png" alt="D.CARD 15-Day Audit Cycle and Platform Metrics" width="100%" />
  <br />
  <sub><em>D.CARD 15-day internal audit cycle view and verification breakdown</em></sub>
</div>

<br />

<div align="center">
  <img src="verification-screenshots/navbar-mobile-drawer.png" alt="D.CARD Mobile Navigation Drawer" width="280" />
  <br />
  <sub><em>Responsive mobile navigation drawer</em></sub>
</div>

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18.3, Vite 5.4, Tailwind CSS 3.4, React Router 7, Framer Motion, Lucide React, `react-window` |
| **Serverless API** | Vercel Serverless Functions (`api/`), Google Gemini (`@google/genai`), optional Upstash Redis rate limiting |
| **Data & Auth** | Firebase 10.12 (Auth + Firestore rules/indexes), Supabase SQL schemas (`supabase_schema.sql`), JSON/CSV bank & card directories |
| **Maps & Analytics** | MapTiler (vector maps & geocoding), `@vercel/analytics`, `@vercel/speed-insights` |
| **Build & SEO** | `vite-plugin-singlefile`, custom sitemap generator & SEO prerender scripts |
| **Hosting** | Vercel (`vercel.json` headers, redirects, and SPA rewrites) |

## Getting Started

**Prerequisites:** Node.js and `npm`.

```bash
git clone https://github.com/Rajdeep18-lab/D.cards.git
cd D.cards
npm install
cp .env.example .env
```

Fill in the values in `.env` (never commit `.env`), then start the development server:

```bash
npm run dev
```

### Useful Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Generate sitemap, build production bundle, and run SEO prerender |
| `npm run preview` | Preview the production build locally |
| `npm run test` | Run location validation and branch geocoding check scripts |

## Environment Variables

See `.env.example` for the template:

| Variable | Scope | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | Server only | Google Gemini API key for `api/ai-advisor.js` |
| `GEMINI_MODEL` | Server only | Gemini model identifier (example: `gemini-2.5-flash`) |
| `VITE_FIREBASE_*` | Client | Firebase web app config (`API_KEY`, `AUTH_DOMAIN`, `PROJECT_ID`, `STORAGE_BUCKET`, `MESSAGING_SENDER_ID`, `APP_ID`) |
| `MAPTILER_API_KEY` | Server / Geo | MapTiler vector maps & geocoding key |
| `UPSTASH_REDIS_REST_URL` / `TOKEN` | Server (optional) | Distributed rate limiting in `api/rateLimiter.js` |

## Project Structure

```text
D.cards/
├── api/                        # Vercel serverless routes (AI advisor, banks, nearby, rate limiter)
├── public/                     # Brand assets, bank logos, favicons
├── scripts/                    # Sitemap, SEO prerender, validation, geocoding & test scripts
├── src/
│   ├── components/             # UI components, modals, cards, auth & festive sections
│   ├── data/                   # Debit cards, savings & current account datasets
│   ├── hooks/                  # Auth, SEO & theme hooks
│   ├── lib/                    # Firebase & Supabase clients
│   ├── locales/                # English & Hindi translations
│   ├── pages/                  # Route-level pages
│   ├── services/               # Data, AI chat, auth, branch & wishlist services
│   └── utils/                  # Formatting, geohash, search & validation utilities
├── verification-screenshots/   # Captured desktop & mobile verification screenshots
├── .env.example                # Safe environment variable template
├── firebase.json               # Firebase & Firestore configuration
├── supabase_schema.sql         # Supabase database schema
└── vercel.json                 # Build, headers, redirects & SPA rewrites
```

## Disclaimer

Banking product data shown in D.CARD is for informational purposes only. Users should verify official fees, eligibility, limits, and terms directly with the respective banks before making financial decisions.

## License

No license file is currently included in this repository. All rights reserved by the repository author until a license is specified.

---

<div align="center">
  <sub>Built by <a href="https://github.com/Rajdeep18-lab">@Rajdeep18-lab</a> · <a href="https://www.dcard.website">www.dcard.website</a></sub>
</div>
