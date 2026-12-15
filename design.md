# Design: ProbashiShield AI

The locked system. Every Hallmark run reads this first and pages share it. Change it on purpose; the file is the rule.

## System
- Genre: editorial
- Shape of the first page: Map / Diagram
- Theme: Specimen (deal 3/3, seed migrant-worker-job-contract-de58·fcf5b76b·2026-12-15·r0)
- Axes: paper-oat / didone-editorial / ink-blue · posture: restrained · modes: light+dark

## Tokens
`web/src/tokens.css` is the source of truth. The roles:
```css
:root {
  --color-paper: oklch(96.5% 0.016 82);  --color-paper-2: oklch(93.5% 0.02 80);  --color-paper-3: oklch(89% 0.024 78);
  --color-ink: oklch(17% 0.012 60);  --color-ink-2: oklch(28% 0.014 60);  --color-muted: oklch(49% 0.014 65);
  --color-rule: oklch(80% 0.018 75);  --color-rule-2: oklch(66% 0.02 72);
  --color-accent: oklch(45% 0.18 262);  --color-accent-ink: oklch(97% 0.012 82);  --color-focus: oklch(50% 0.18 262);
  --font-display: "Bodoni Moda", "Noto Sans Bengali", ui-serif, Georgia, serif;
  --font-body: "Geist", "Noto Sans Bengali", ui-sans-serif, system-ui, sans-serif;
  --font-outlier: "Geist Mono", ui-monospace, monospace;
  --radius-card: 0;  --radius-pill: 0;  --rule-hair: 1px;  --shadow-card: none;
}
```
The dark-mode re-derivation (anchor hue preserved, +3.5% L elevation per layer, chroma reduced on accents), spacing scale, type scale, easings, and durations live in `web/src/tokens.css`.

## Controls
- Primary: solid `--color-ink` fill with `--color-paper` label · radius `0` · height `48px`
- Secondary: transparent fill with `1px solid var(--color-ink)` outline · same radius and height
- Signal link: `1px` `--color-accent` underline, no appended arrow punctuation

## Motion
- Character: severe (no bounces, no reveals hiding content at rest, instant focus rings, micro `120ms` press feedback); under reduced motion everything ends at once.

## Exports
`web/src/tokens.css` (Tailwind v4 `@theme static` + `:root` + `.dark` / `[data-mode="dark"]`) and `web/src/base.css` (imported into `@layer base` in `web/src/index.css`).
