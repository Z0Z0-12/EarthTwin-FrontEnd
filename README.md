# Earth Twin Frontend

Interactive 3D environmental simulation interface built with React, TypeScript, CesiumJS, and Framer Motion.

This frontend powers:
- a cinematic landing experience,
- a globe-first simulation dashboard,
- AI-assisted planning/report workflows,
- and responsive pages for About, Demo, and Contact.

## What This App Does

Earth Twin helps users explore environmental impact before real-world decisions by combining:
- a navigable 3D Earth,
- location-aware zone interaction,
- infrastructure simulation controls,
- and AI-driven planning + analysis outputs.

## Core Features

- 3D Globe Experience
- Cesium-powered Earth rendering with atmosphere, lighting, and zone markers.
- Click/tap-to-enter interaction from landing page to dashboard.

- Smart Location Search
- Search city/country/landmark using Nominatim/OpenStreetMap.
- Camera flies to the selected place with altitude tuned by location type.

- Zone Intelligence Dashboard
- Global state panel plus zone-level metrics:
- sustainability, ecosystem health, biodiversity, pollution, traffic, temperature.
- Mobile-ready UI with collapsible panels and responsive layouts.

- Build & Simulate Workflows
- Infrastructure simulation types include:
- `road`, `highway`, `bridge`, `building`, `airport`, `solar_farm`, `dam`, `industrial`.
- Draw-on-map interactions (line/polygon), auto-parameter fill, and visualized outcomes on globe.

- AI Planning + Analysis
- AI Plan Builder flow (draft -> run simulation).
- Ask-AI zone explanation, improvement suggestions, and simulation report generation.
- Report view/download experience integrated in the dashboard.

- Product Pages
- `/about`: interactive 3D plant + card storytelling scene.
- `/demo`: demo video page (uses `public/demo-video.mp4`).
- `/contact`: contact and collaboration info page.

## Tech Stack

- React 19 + TypeScript
- Vite 8
- CesiumJS + `vite-plugin-cesium`
- Framer Motion
- React Three Fiber / Drei (for selected 3D scenes)
- Supabase Auth (`@supabase/supabase-js`)
- jsPDF (report export)
- React Router

## Project Routes

- `/` - Landing page
- `/dashboard` - Main simulation + AI workspace
- `/about` - About experience
- `/demo` - Demo video page
- `/contact` - Contact page

## Getting Started

### 1) Install dependencies

```bash
npm install
```

### 2) Configure environment variables

Copy `.env.example` to `.env` and set values:

```bash
cp .env.example .env
```

Required variables used by the app:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `NEXT_PUBLIC_API_BASE_URL`
- `VITE_CESIUM_ION_TOKEN`

Notes:
- `NEXT_PUBLIC_API_BASE_URL` should point to your backend base URL (without `/api/v1` is fine; the app appends it when needed).
- `VITE_CESIUM_ION_TOKEN` is required for Cesium assets/imagery access.

### 3) Start development server

```bash
npm run dev
```

Open `http://localhost:5173`.

## Available Scripts

- `npm run dev` - Start Vite dev server
- `npm run build` - Type-check and create production build
- `npm run preview` - Preview production build locally
- `npm run lint` - Run ESLint

## Demo Video Setup

The Demo page expects:

- `public/demo-video.mp4`

Replace this file with your own product demo video and keep the same filename, or update `VIDEO_SRC` in `src/pages/DemoPage.tsx`.

## Repository Structure (high level)

```text
src/
  api/                 # API client + typed responses
  auth/                # Auth provider/state
  components/
    layout/            # Navbar and shell components
    scene/             # 3D scene components (Earth, About plant)
    ui/                # Shared UI building blocks
  lib/                 # Env, PDF generation, helpers
  pages/               # Route pages
  hooks/               # Shared hooks (viewport, etc.)
```

## Deployment

This project is Vite-based and deploys cleanly to platforms like Vercel/Netlify.

Before deploying:
- Set the same environment variables in your hosting provider.
- Ensure Cesium token is configured for production domain usage.
- Confirm backend CORS allows your deployed frontend origin.

## Additional Documentation

See [DOCUMENTATION.md](./DOCUMENTATION.md) for deeper project context and implementation notes.
