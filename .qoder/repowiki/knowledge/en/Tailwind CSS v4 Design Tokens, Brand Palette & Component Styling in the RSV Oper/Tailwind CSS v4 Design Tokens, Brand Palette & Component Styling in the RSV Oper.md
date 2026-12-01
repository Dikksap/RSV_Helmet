---
kind: frontend_style
name: Tailwind CSS v4 Design Tokens, Brand Palette & Component Styling in the RSV Operator Frontend
category: frontend_style
scope:
    - '**'
source_files:
    - frontend/src/index.css
    - frontend/vite.config.ts
    - frontend/package.json
    - frontend/DESIGN.md
    - frontend/src/layouts/shell/Sidebar.tsx
---

## What system/approach is used

The frontend (`frontend/`) is styled with **Tailwind CSS v4** (via `@tailwindcss/vite` plugin) and a React/Vite application. There is no separate `tailwind.config.js`; all design tokens are declared inline through the Tailwind v4 `@theme` block in `src/index.css`. The app also uses:

- **Inter** font via `@fontsource/inter` (with Roboto as an additional dependency).
- **Font Awesome 7** (`@fortawesome/react-fontawesome` + solid/brands icon sets) for iconography.
- **Framer Motion** for component-level animations.
- A custom landing-page reveal animation system driven by CSS transitions on `[data-reveal]` elements plus IntersectionObserver logic in the public pages.
- No third-party UI component library (no MUI, shadcn, AntD, etc.) — components are hand-built in `src/components/`.

The build pipeline is Vite (`vite.config.ts`), which registers the `@tailwindcss/vite` plugin and enables the React Compiler preset via Babel.

## Key files and packages

- `frontend/src/index.css` — single source of truth for Tailwind theme tokens, brand palette, base styles, admin shell utilities, scrollbars, motion keyframes, and reduced-motion overrides.
- `frontend/vite.config.ts` — registers `@tailwindcss/vite`, React compiler, and basic SSL for mobile mode; outputs to `dist/app`.
- `frontend/package.json` — declares `tailwindcss ^4.3.3`, `@tailwindcss/vite ^4.3.3`, `@fontsource/inter`, Font Awesome 7, Framer Motion, Chart.js, jsPDF, jsQR, maplibre-gl, react-to-print, xlsx.
- `frontend/DESIGN.md` — repository-wide design document specifying brand colors, typography scale, spacing grid, breakpoints, accessibility targets (WCAG 2.2 AA), motion guidelines, and token usage rules.
- `frontend/src/layouts/shell/Sidebar.tsx` — representative example of how Tailwind utility classes compose the dark sidebar, active states, focus ring, and responsive collapsed state.
- `frontend/src/App.css` — effectively empty; global styling lives exclusively in `index.css`.

## Architecture and conventions

### Design tokens via Tailwind v4 `@theme`

All visual tokens are defined under `@theme` in `src/index.css`:

| Token group | Examples | Purpose |
|---|---|---|
| Fonts | `--font-sans: "Inter", system-ui, -apple-system, "Segoe UI", sans-serif` | Global typeface |
| Brand palette | `--color-navy-950/900/800/700/600`, `--color-accent-400/500/600`, `--color-canvas`, `--color-ink-900/500` | Primary, accent, canvas, ink |
| Shadows | `--shadow-shell` | Sidebar elevation |
| Animations | `--animate-float`, `--animate-drift`, `--animate-ring`, `--animate-fade-in`, `--animate-sheet-in`, `--animate-menu-in` | Landing page / shell motion |

These tokens are consumed directly as Tailwind utilities (e.g., `bg-navy-900`, `text-accent-500`, `shadow-shell`, `animate-float`).

### Base layer and global resets

Under `@layer base`, the app sets:

- `html` tap-highlight removal for touch devices.
- `body` background (`--color-canvas`), text color (`--color-ink-900`), and font family.
- Global `:focus-visible { outline: none }` — focus indicators are instead applied per-component via explicit `focus-visible:ring-*` classes (see the `FOCUS` constant in `Sidebar.tsx`).

### Admin shell styling

A dedicated `.app-admin` scope owns admin-specific globals:

- Thin, always-visible scrollbars for wide tables (`.app-admin :where(.overflow-x-auto)`, `.shell-scroll`).
- Dark gradient sidebar background using `linear-gradient(180deg, var(--color-navy-900), var(--color-navy-950))` plus `--shadow-shell`.
- Fade-bottom mask for the sidebar.
- Skip-link for keyboard accessibility.

### Motion and reduced motion

- Landing-page animations use CSS custom properties `--reveal-delay`, `--reveal-y`, `--reveal-scale` on `[data-reveal]` elements, toggled by an IntersectionObserver.
- All motion respects `prefers-reduced-motion: reduce`: animations collapse to `0.01ms`, transitions are disabled, and reveal elements become immediately visible.

### Responsive strategy

The documented breakpoints in `frontend/DESIGN.md` are Mobile `< 640px`, Tablet `640–1023px`, Desktop `≥ 1024px`, with a mobile-first approach. The implementation uses Tailwind's default breakpoint set rather than customizing them, so the codebase follows Tailwind's built-in `sm:`/`md:`/`lg:` utilities.

### Iconography

Icons come from Font Awesome 7 via `@fortawesome/react-fontawesome` with `fixedWidth` enabled. No SVG sprite or icon component abstraction is used — icons are imported individually per component.

### Accessibility conventions observed

- Semantic navigation with `aria-label`, `aria-expanded`, `aria-controls`, and `sr-only` labels.
- Keyboard shortcuts exposed visually (e.g., `Ctrl K` badge) and functionally.
- Focus rings applied explicitly per interactive element rather than relying on browser defaults.
- WCAG 2.2 AA target stated in `DESIGN.md`.

## Conventions and constraints

- **Global styles live only in `src/index.css`**; `App.css` is empty. New global CSS should be added there, not in component files.
- **Design tokens are declared in the Tailwind v4 `@theme` block** inside `src/index.css` and consumed via Tailwind class names (e.g., `bg-navy-900`, `text-accent-500`). Adding new colors or fonts should go through this block rather than ad-hoc hex values scattered across components.
- **Brand palette is fixed**: navy shades (`navy-950` through `navy-600`), accent (`accent-400/500/600`), canvas, and ink tokens are the authoritative colors. The comment in `index.css` points to `.agents/DESIGN.md` as the reference for the brand palette.
- **Typography**: Inter is the primary font; fallbacks are `system-ui, -apple-system, "Segoe UI", sans-serif`.
- **Spacing and layout** follow the 4px-based scale documented in `DESIGN.md` (4, 8, 12, 16, 24, 32, 48, 64, 80, 96, 128px); arbitrary spacing outside this scale should be avoided unless justified.
- **Breakpoints** follow Tailwind defaults aligned with the documented Mobile/Tablet/Desktop split (`< 640px`, `640–1023px`, `≥ 1024px`).
- **Motion**: decorative animations must respect `prefers-reduced-motion: reduce`; the existing `@media (prefers-reduced-motion: reduce)` blocks in `index.css` demonstrate the required pattern.
- **Accessibility**: interactive elements must expose keyboard focus (the codebase consistently applies `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500/60` via a shared `FOCUS` constant). The `DESIGN.md` mandates WCAG 2.2 AA contrast ratios and semantic HTML structure.
- **No external UI kit**: components are composed from Tailwind utility classes and FontAwesome icons; adding a new UI library requires updating `package.json` and integrating it through the same token/theme approach.