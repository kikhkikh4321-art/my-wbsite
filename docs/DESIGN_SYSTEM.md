# MIZANUTRA Design System

This document captures the visual, typographic, accessibility, RTL, dark-mode, and clinical-honesty rules for **MIZANUTRA**.

## 1. Brand & Palette Tokens (`src/index.css`)

| Token | Light | Dark | Purpose |
| --- | --- | --- | --- |
| `--mz-primary` | `#0E4D45` | `#39C0B0` | Deep Mediterranean pine/emerald primary actions & active indicators |
| `--mz-accent` | `#C88A2E` | `#DFAC52` | Warm Algerian saffron gold accent (eyebrows, icons, featured markers) |
| `--mz-terracotta` | `#B85D19` | `#E58C4C` | Warm terracotta secondary accent (quick tiles & visual highlights) |
| `--mz-bg` | `#FAF8F3` | `#0A1110` | Warm limestone canvas / obsidian-pine dark canvas |
| `--mz-surface` | `#FFFFFF` | `#111B19` | Card, modal, table, and header surfaces |
| `--mz-ink-strong` | `#0F172A` | `#F8FAFC` | Primary headings & high-contrast metrics |
| `--mz-muted` | `#435263` | `#C0CFCB` | Body prose & secondary metadata |
| `--mz-good-*` | `#0B6342` | `#6EE7B7` | Allowed / low mineral tier (always paired with icon + text) |
| `--mz-mod-*` | `#8D3E08` | `#FCD34D` | Moderate / estimated / proxy disclosures (always paired with icon + text) |
| `--mz-high-*` | `#991B1B` | `#FCA5A5` | Avoid / high mineral tier / `research_needed` warnings |

All foreground/background pairs target **WCAG 2.1 AA** contrast (`>= 4.5:1` for text, `>= 3:1` for large text and UI controls).

## 2. Typography (Self-Hosted Only)

Fonts are bundled locally via `@fontsource/*` (zero external font CDNs):
- **Display (LTR)**: `Source Serif 4` (`--font-display`)
- **UI & Body (LTR)**: `Inter` (`--font-sans`)
- **Arabic (RTL)**: `IBM Plex Sans Arabic` (body `line-height: 1.68`, headings `line-height: 1.32`)
- **Tabular Data / IDs**: `IBM Plex Mono` (`font-variant-numeric: tabular-nums`)

Fluid display tokens:
- `--mz-text-hero`: `clamp(2rem, 3.8vw + 0.9rem, 3.1rem)`
- `--mz-text-h1`: `clamp(1.65rem, 2.2vw + 0.85rem, 2.35rem)`
- `--mz-text-h2`: `clamp(1.25rem, 1.2vw + 0.8rem, 1.65rem)`

## 3. Layout, Spacing & Mobile Targets

- Max content container width: `1240px`.
- Card border radius: `1rem` (`16px`); nested media/image containers: `0.75rem` (`12px`).
- Interactive controls & touch targets: minimum `44px` height on primary actions, quick tiles, mobile bottom tabs, and calculator inputs.
- Mobile bottom tab bar (`lg:hidden`): 5 tabs (`Dishes`, `Foods`, `Calculators`, `Diary`, `More`) with `env(safe-area-inset-bottom)` padding and bottom main clearance (`pb-16 lg:pb-0`).
- Zero horizontal overflow verified across `390px`, `768px`, and `1440px`.

## 4. RTL & Trilingual Parity

- Every UI string ships in English (`en`), French (`fr`), and Arabic (`ar`).
- Use logical spacing utilities (`ms-*`, `me-*`, `ps-*`, `pe-*`, `text-start`, `text-end`).
- Directional icons (`ArrowRight`, `ArrowUpRight`) mirror in RTL via `rtl:rotate-180` / `rtl:-scale-x-100`.
- Entrance slide offset `--mz-slide-x` flips from `-10px` (LTR) to `+10px` (RTL).

## 5. Honesty & Clinical Safeguards

The visual design **must never hide, collapse, or weaken**:
- The educational/clinical disclaimer banner.
- Data-origin badges (`reference_table`, `ingredient_calculated`, `estimated`, `research_needed`).
- Visible `Est.` / `Estim.` / `تقديري` tags on estimated or calculated potassium and phosphorus.
- Visible `Proxy value` tags on unconfirmed-specification foods exposing reference numbers.
- The `Draft — pending clinical review` banner and `Not yet expert-reviewed` labels.
- Live computed counts only (no hardcoded stats, no invented testimonials, no fake partner logos).

## 6. Motion & Print

- Subtle transitions (`160–240ms cubic-bezier(0.16, 1, 0.3, 1)`), View Transitions cross-fade, scroll-reveal (`.mz-reveal`), and hero count-up.
- **Strictly disabled** under `@media (prefers-reduced-motion: reduce)`.
- Clean `@media print` rules hide navigation, footers, and `.no-print` chrome so dish profiles, calculators, and condition guides print crisply.
