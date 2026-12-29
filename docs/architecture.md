# Architecture

## Tree
- `src/app/` — app shell wiring: `router`, `providers`, `theme`.
- `src/features/<area>/` — feature pages (dashboard, customers, carriers, drivers, loads, shipments, finance, auth). Each exports an `index.tsx`.
- `src/shared/` — reusable building blocks: `components`, `api`, `hooks`, `types`, `utils`.
- `src/layouts/` — app-level layouts wrapping feature pages.

## Data flow
1. `main.tsx` mounts `App`.
2. `App` wraps `AppProviders` (theme + future query client) around `AppRouter`.
3. `AppRouter` maps paths to feature pages.
4. Feature pages import shared types from `src/shared/types`.

## Boundaries
- Features do not cross-import between features; they depend on `shared/` and `layouts/`.
- Build must pass (`npm run build`) before committing.
