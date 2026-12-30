# Phase 8 validation

Baseline: 094802 source plus phases 1–7.
- Existing Node tests: 8 passed.
- TypeScript parser (JS/JSX syntax only): passed.
- Chromium static representative CSS fixture: 12/12 viewport/theme combinations passed all three geometry checks. This is not a running React application.
- npm ci offline blocked by uncached yargs-parser. Production build and authenticated page-by-page visual audit not completed.
- No backend or database changes.

Run npm ci, npm run check, node --test tests/*, npm run build and npm run dev. Verify all routes in both themes at 360, 390, 768, 1024, 1440 and 1920px, including dialogs, maps, exports and permissions with a test account.
