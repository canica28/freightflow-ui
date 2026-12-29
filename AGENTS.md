# Agent notes

## Layout
- `src/app/` — app-level wiring: `router`, `providers`, `theme`.
- `src/features/<area>/` — one directory per feature (dashboard, customers, carriers, drivers, loads, shipments, finance, auth). Each exports an `index.tsx` page.
- `src/shared/` — reusable building blocks: `components`, `api`, `hooks`, `types`, `utils`.
- `src/layouts/` — app-level layouts wrapping feature pages.

## Conventions
- TypeScript everywhere; no implicit any.
- Features import shared types from `src/shared/types`.
- Keep each feature directory self-contained; do not cross-import between features.
- Build must pass (`npm run build`) before committing.
