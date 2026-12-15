# ProbashiShield AI v2.0 UI/UX Architecture & 4-Device Responsive Plan

## 1. Design System Foundation (Hallmark Specimen + UI/UX Pro Max)
- **Theme & Material:** Hallmark **Specimen** editorial system infused with ProbashiShield Bangladesh passport emerald-green (`oklch(41% 0.135 156)` light / `oklch(68% 0.13 156)` dark) on warm oat paper (`oklch(96.8% 0.013 92)`), square `0px` hairline borders (`1px solid var(--color-rule)`), and zero glassmorphism or decorative AI slop.
- **Typography:** 3-family system (`Bodoni Moda` display at `400` weight, `Geist` + `Noto Sans Bengali` body at `16px+`, `Geist Mono` with `tabular-nums` for figures and codes).
- **Defaults & Parity:** Strict **Bangla (`bn`)** and **Light Mode (`light`)** defaults (`ps_lang_v2`, `ps_theme_v2`), with 1-click `বাংলা | EN` (including Bangla numerals `০-৯` via `digits()`/`fmtNum()`) and `দিন | রাত` (`Light | Dark`) switches across all 26 routes.
- **Accessibility & Craft:** Minimum `44x44px` (`48px` primary) touch targets, instant `:focus-visible` rings, `:active` tactile press feedback, `prefers-reduced-motion` support, `aria-hidden="true"` on decorative SVGs, zero em-dashes, and zero emojis.

## 2. Four-Device Responsive Layout Architecture
Every route and shared layout token in `web/src/base.css`, `web/src/tokens.css`, and `web/src/index.css` is structured around four explicit viewport tiers:

| Tier | Viewport Width | Container & Gutters | Layout & Navigation Behavior |
| :--- | :--- | :--- | :--- |
| **Mobile** | `< 768px` (`360px - 767px`) | `100%`, `--gutter: 16px`, `--gap-columns: 16px` | Single-column stacked cards, fixed bottom thumb-zone navigation bar (`md:hidden`), `48px+` touch targets, zero horizontal overflow (`overflow-x: clip`). |
| **Tablet** | `768px - 1023px` | `100%`, `--gutter: 24px`, `--gap-columns: 24px` | Balanced 2-column grids (`md:grid-cols-2`), touch-friendly drawer menu (`lg:hidden`), comfortable reading measure (`65ch`). |
| **Laptop** | `1024px - 1600px` (including `1600px`) | `1320px`, `--gutter: 40px`, `--gap-columns: 28px` | Proportioned hero height (`clamp(460px, 64svh, 580px)`) fitting `1280px`, `1366px`, `1440px`, and `1600px` screens without clipping, uncrowded top nav (`lg:flex`), `@custom-variant laptop`. |
| **Desktop** | `> 1600px` (`1601px - 2560px+`) | `1680px`, `--gutter: 80px`, `--gap-columns: 40px` | Expanded wide-screen editorial hierarchy (`desktop:grid-cols-5`, `desktop:min-h-[680px]`, `@custom-variant desktop`) so wide monitors feel purposefully composed. |

## 3. Core Public & Authenticated Routes (26 Prerendered Routes)
- **Public Routes:** `/`, `/audit`, `/agency`, `/laws`, `/tools` (200 tools + 195-country embassy directory), `/jobs`, `/verify`, `/demo`, `/docs`, `/opensource`, `/business-model`, `/privacy` (Bangladesh PDPA 2026 compliant), `/terms`, `/login`, `/register`, `/openapi.yaml`, `/docs/openapi.yaml`.
- **Authenticated Role Portals:** `/vault`, `/family`, `/cases`, `/eoc`, `/app`, `/settings`, `/admin`, `/admin/docs`.
