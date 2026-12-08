# Perpustakaan Freedom — Design System & Implementation Guide

## Brand & Aesthetic Direction
- **Identity:** Perpustakaan Jakarta Freedom (Freedom Institute, Wisma Bakrie Jakarta Selatan)
- **Visual Language:** Editorial academic precision paired with Freedom Institute Crimson (`#87000E` primary, `#FF1A24` emblem accent) on high-contrast neutral white/zinc surfaces (`#FFFFFF`, `#EDEEF0`, `#111827`).
- **Dials:**
  - **Energy:** Low-to-Moderate (calm, high-density research & desk productivity; crimson reserved for primary actions, active navigation, and urgent warnings)
  - **Rhythm:** Structured Asymmetric Split on Landing/OPAC, Persistent Sidebar + Workspace on Member & Admin Portals
  - **Motion:** Subtle, functional transitions (`150ms–200ms ease-out`) for focus rings, modal overlays, and segmented tabs; zero decorative looping animations

## Color Tokens (Mapped from Figma `01 Primitives` & `02 Semantic`)
- `--brand-primary`: `#87000E` (`crimson/700`) — Primary buttons, active sidebar items, key links
- `--brand-primary-hover`: `#6B1822` (`crimson/800`) — Hover & focus border
- `--brand-accent`: `#FF1A24` (`crimson/500`) — Brand emblem mark
- `--brand-tint`: `#FCE7E9` (`crimson/100`) — Highlighted card/row background
- `--surface-canvas`: `#FFFFFF`
- `--surface-subtle`: `#EDEEF0`
- `--surface-hover`: `#F3F4F6`
- `--surface-hero`: `#0E0506`
- `--text-primary`: `#111827`
- `--text-secondary`: `#1F2937`
- `--text-muted`: `#6B7280`
- `--text-placeholder`: `#6B7280` (4.83:1 on `#FFFFFF` — WCAG 2.1 AA compliant, resolving audit-001 finding #2)
- `--border-default`: `#D1D5DB`
- `--border-subtle`: `#E5E7EB`
- `--status-success`: `#16A34A`
- `--status-warning`: `#D97706`
- `--status-danger`: `#DC2626`

## Typography & Copy Discipline
- **Font Family:** `Inter`, system sans-serif fallback (`font-feature-settings: "cv02", "cv03", "cv04", "cv11"`)
- **Scale:** Display `36px–44px` (Landing Hero), Page Title `24px`, Section Title `16px–18px`, Body `14px`, Metadata `12px–13px`
- **UI Copy Rules:**
  - Never use em-dashes (`—`) in user-facing labels or DDC descriptions; use standard hyphens (`-`) or middle dots (`·`).
  - Every data panel defines explicit **Empty** (cause + primary CTA), **Loading**, and **Error** states.
  - Responsive layout supports desktop (`>=1024px`), tablet (`768px`), and mobile (`360px+`) with collapsible navigation drawer and stacked/scrollable tables.
