# Periyar Taxi Aurora CRM
Application patch, not a stand-alone replacement project. Merge at project root.
## What's new
- Shared glass surfaces, typography, navigation, controls, login, profile, data tables, responsive layout and reduced-motion support. Existing page logic and permissions are preserved.
- Aurora, Dusk and Solid appearance selector; existing light/dark switch.
- Service Workspace at /service-workspace: five service categories, legacy Other, counts, no-driver drill-down, filters, booking presets, detail routes and page CSV.
- Booking preselection via ?service=LOCAL etc. Uses existing booking flow and checks.
- The previous Car Intelligence pages are included so existing car-history routes resolve.
## Setup
Run npm ci (or npm install) and npm run dev. Keep existing VITE_API_URL / Google Maps settings.
Install backend patch first. Existing DB needs no DDL.
## Scope and tests
The visual reference was reviewed via frame sampling (2fps) and source inspection. The design is distinct Periyar branding and uses CSS frosted surfaces rather than the reference's WebGL/GSAP engine. Existing individual page business logic was not rewritten. Production Vite build completed successfully. Full visual browser test blocked by missing Chromium executable. Test with your actual authenticated users before deploying.
