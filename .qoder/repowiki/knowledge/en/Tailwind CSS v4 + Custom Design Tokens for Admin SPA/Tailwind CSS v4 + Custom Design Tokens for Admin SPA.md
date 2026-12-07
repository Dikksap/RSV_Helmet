---
kind: frontend_style
name: Tailwind CSS v4 + Custom Design Tokens for Admin SPA
category: frontend_style
scope:
    - '**'
source_files:
    - frontend/src/index.css
    - frontend/vite.config.ts
    - frontend/package.json
    - frontend/src/components/public/Hangtag/hangtag.css
    - frontend/src/layouts/shell/Sidebar.tsx
    - frontend/src/layouts/shell/Topbar.tsx
    - frontend/src/layouts/shell/UserMenu.tsx
    - frontend/src/components/HomeTiles.tsx
---

## System Overview

The frontend (`frontend/`) is a React + Vite single-page application styled with **Tailwind CSS v4** (via `@tailwindcss/vite` plugin, declared in `vite.config.ts`). There is no SCSS/Sass pipeline, no CSS-in-JS library, and no component UI library — styling is composed entirely from Tailwind utility classes plus a small set of hand-written global styles.

## Key Files

- `frontend/src/index.css` — the single global stylesheet. It imports Tailwind via `@import "tailwindcss"`, declares all design tokens inside a `@theme` block, and defines base rules and admin-shell utilities.
- `frontend/vite.config.ts` — registers `tailwindcss()` as a Vite plugin; also enables the React Compiler Babel preset.
- `frontend/package.json` — dependencies include `tailwindcss ^4.3.3`, `@tailwindcss/vite ^4.3.3`, `@fontsource/inter`, `@fontsource/roboto`, and `@fortawesome/fontawesome-free` (icons).
- `frontend/src/components/public/Hangtag/hangtag.css` — an isolated print-oriented stylesheet for hangtag labels (mm-based sizing, `print-color-adjust: exact`, `@media print` overrides). This is the only other `.css` file under `src/`.
- `frontend/src/App.css` exists but is empty.

## Design Tokens & Theme

All brand tokens are centralized in the `@theme` block of `index.css`:

- **Colors**: `--color-navy-950` / `900` / `800` / `700` / `600` (dark sidebar palette), `--color-accent-400` / `500` / `600` (brand accent, e.g. `#00a8e8`), `--color-canvas` (`#f4f7fb`), `--color-ink-900` (`#0f172a`), `--color-ink-500` (`#64748b`).
- **Typography**: `--font-sans: "Inter", system-ui, -apple-system, "Segoe UI", sans-serif`.
- **Shadows**: `--shadow-shell`.
- **Animations**: `--animate-float`, `--animate-drift`, `--animate-ring`, `--animate-fade-in`, `--animate-sheet-in`, `--animate-menu-in`, each with matching `@keyframes` definitions.

These tokens are consumed throughout components via Tailwind's arbitrary-value syntax (e.g. `bg-[#1E3A5F]`, `text-navy-900`, `border-accent-500/50`) and via CSS variables on scoped elements (e.g. `.app-admin`, `.shell-scroll`).

## Styling Conventions Observed

1. **Utility-first everywhere** — Components compose layout, color, spacing, and typography directly in `className` strings using Tailwind utilities. No component-scoped CSS modules or styled-components are used.
2. **Brand colors via Tailwind token names** — The navy/accent/canvas/ink tokens are referenced by their generated class names (`navy-900`, `accent-500`, etc.) rather than raw hex values in most places; some legacy hard-coded hex values (e.g. `#1E3A5F`) still appear alongside them.
3. **Focus accessibility** — A shared `FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500/60"` constant is reused across shell components (`Sidebar.tsx`, `Topbar.tsx`, `UserMenu.tsx`) to standardize keyboard focus rings.
4. **Dark sidebar gradient** — The sidebar background uses a linear gradient between `--color-navy-900` and `--color-navy-950` defined in `.app-shell-sidebar` in `index.css`.
5. **Custom scrollbar styling** — Thin, always-visible scrollbars for wide tables are defined in `.app-admin :where(.overflow-x-auto)` / `.shell-scroll` selectors, with separate thumb styles for light vs dark contexts.
6. **Reduced-motion support** — `@media (prefers-reduced-motion: reduce)` blocks disable animations for both the admin shell and the landing-page reveal system.
7. **Landing-page reveal animation** — Elements with `[data-reveal]` inside `.reveal-scope` animate in via IntersectionObserver-driven class toggling, with configurable `--reveal-delay`, `--reveal-y`, `--reveal-scale` inline variables.
8. **Print-specific stylesheet** — `hangtag.css` is fully self-contained, uses millimeter units, sets `print-color-adjust: exact`, and includes `@media print` overrides for clean label printing.
9. **Icons** — FontAwesome 7 (`@fortawesome/react-fontawesome` + `free-solid-svg-icons`) is used for navigation/action icons.
10. **Fonts** — Inter and Roboto are loaded via `@fontsource/*`; the landing page references `adineue` (a local font) for display text.

## Architecture Notes

- There is no `tailwind.config.js` — configuration lives exclusively in the `@theme` block of `index.css` (Tailwind v4 style).
- No responsive breakpoints beyond Tailwind's defaults are customized; responsive behavior relies on Tailwind's built-in prefixes (`sm:`, `md:`, `lg:`, `xl:`).
- The app ships as a web SPA, an Electron desktop app, and a Capacitor Android app — the same CSS applies across all three targets.
- Component-level CSS is kept minimal; the only dedicated CSS module is `hangtag.css` for print output.