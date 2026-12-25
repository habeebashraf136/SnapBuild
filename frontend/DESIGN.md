# SnapBuild — Design System (`DESIGN.md`)

A sharp, restrained, utilitarian developer-tool aesthetic inspired by **Linear, Vercel, and Raycast**. Zero gradients, zero neon glows, zero glassmorphism blobs — crisp 1px hairline borders, tight spacing, monochrome neutral surfaces, and **one** restrained accent color.

---

## 1. Color Tokens (Semantic CSS Custom Properties)

Implemented via `:root` (Light mode default or `prefers-color-scheme`) and `.dark` on `<html>` (Tailwind v4 `@custom-variant dark (&:where(.dark, .dark *));`).

### Light Mode (`:root`)

| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--bg` | `#FAFAFA` | App shell / page canvas background |
| `--surface` | `#FFFFFF` | Primary cards, sidebar, top bars, modals |
| `--surface-elevated` | `#F4F4F5` | Inputs, nested tool rows, hover backgrounds, segmented tracks |
| `--border` | `#E4E4E7` | 1px hairline dividers, card borders, input outlines |
| `--text-primary` | `#09090B` | Headings, body copy, active nav, primary icons |
| `--text-muted` | `#52525B` | Secondary labels, timestamps, placeholders, inactive tabs |
| `--accent` | `#2563EB` | Primary accent, focus rings, active links (one restrained blue) |
| `--accent-hover` | `#1D4ED8` | Hover/active state for `--accent` |
| `--accent-foreground` | `#FFFFFF` | Text/icons rendered on `--accent` |
| `--success` | `#16A34A` | Live badge, completed steps, copied checkmark |
| `--success-muted` | `#ECFDF3` | Subtle light tint for live/success badges and banners |
| `--danger` | `#DC2626` | Error banners, destructive hover, runtime error bar |
| `--danger-muted` | `#FEF2F2` | Subtle light tint for error banners and runtime alerts |
| `--warning` | `#D97706` | Active building / publishing pulse indicator |
| `--warning-muted` | `#FFFBEB` | Subtle light tint for building/publishing badges |

### Dark Mode (`.dark`)

| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--bg` | `#09090B` | App shell / page canvas background |
| `--surface` | `#111113` | Primary cards, sidebar, top bars, modals |
| `--surface-elevated` | `#18181B` | Inputs, nested tool rows, hover backgrounds, segmented tracks |
| `--border` | `#27272A` | 1px hairline dividers, card borders, input outlines |
| `--text-primary` | `#FAFAFA` | Headings, body copy, active nav, primary icons |
| `--text-muted` | `#A1A1AA` | Secondary labels, timestamps, placeholders, inactive tabs |
| `--accent` | `#2563EB` | Primary accent, focus rings, active links |
| `--accent-hover` | `#3B82F6` | Hover/active state for `--accent` |
| `--accent-foreground` | `#FFFFFF` | Text/icons rendered on `--accent` (never `#09090B` on blue) |
| `--success` | `#22C55E` | Live badge, completed steps, copied checkmark |
| `--success-muted` | `#0D2418` | Subtle dark tint for live/success badges and banners |
| `--danger` | `#EF4444` | Error banners, destructive hover, runtime error bar |
| `--danger-muted` | `#2A1215` | Subtle dark tint for error banners and runtime alerts |
| `--warning` | `#F59E0B` | Active building / publishing pulse indicator |
| `--warning-muted` | `#291E0B` | Subtle dark tint for building/publishing badges |

> **Primary Button Rule:** Use crisp monochrome (`bg-[var(--text-primary)] text-[var(--bg)]`) for primary buttons in both light and dark modes, or `--accent` (`#2563EB`) with `--accent-foreground` (`#FFFFFF`).
> **Mobile Workspace Rule:** Below `768px` (`md`), collapse the split-screen workspace into a `Chat | Preview` tab switch (with `Files` accessible from the top bar toggle).

> **Contrast Rule:** All primary text on `--bg` / `--surface` exceeds WCAG AA **12:1**; muted text exceeds **5.5:1** in both light and dark modes. Scrollbar thumbs use `--border` and hover to `--text-muted`.

---

## 2. Typography

- **UI Sans (`--font-sans`):** `Inter`, `Plus Jakarta Sans`, ui-sans-serif, system-ui, sans-serif
- **Monospace (`--font-mono`):** `JetBrains Mono`, ui-monospace, SFMono-Regular, Menlo, monospace

| Role | Size / Line-Height | Weight | Tracking | Font |
| :--- | :--- | :--- | :--- | :--- |
| Page Title (`h1`) | `20px` / `28px` | `600` | `-0.02em` | Sans |
| Section Heading (`h2`) | `15px` / `22px` | `600` | `-0.01em` | Sans |
| Body / Chat Text | `13px` / `20px` | `400` | `0` | Sans |
| Control / Nav Label | `12px` / `16px` | `500` | `0` | Sans |
| Metadata / Badge | `11px` / `14px` | `500` | `+0.01em` | Sans |
| URL / File Path / Logs | `12px` / `18px` | `400` | `0` | Mono |

---

## 3. Spacing, Layout & Borders

- **Spacing unit:** `4px` base grid (`4`, `8`, `12`, `16`, `20`, `24`, `32`).
- **Top Bar Height:** `48px` (`h-12`) across workspace & dashboard headers — tight, utilitarian.
- **Sidebar Width:** `240px` expanded (`w-60`), `52px` collapsed (`w-[52px]`).
- **Border Width:** Strictly `1px solid var(--border)` everywhere.
- **Border Radius:**
  - Controls, inputs, small buttons: `6px` (`rounded-md`)
  - Cards, modals, browser frame, dropdowns: `8px` (`rounded-lg`)
  - Prompt composer box: `10px` (`rounded-[10px]`)
  - Status badges / indicators: `9999px` (`rounded-full`)
- **Elevation:** Flat by default using `1px` borders; modals use a subtle single-layer shadow (`0 16px 40px -12px rgba(0,0,0,0.35)` in dark, `0 12px 32px -10px rgba(0,0,0,0.12)` in light).

---

## 4. Anti-AI-Slop Rules

- **No** purple/pink/indigo/cyan gradients anywhere.
- **No** glowing neon borders, blurred background orbs, or dot-grid mesh canvases.
- **No** oversized marketing hero copy or bloated card padding.
- **One** restrained accent (`#2563EB` light / `#3B82F6` dark); primary monochrome buttons (`--text-primary` background / `--bg` text) may also be used for high-craft neutrality.

---

## 5. Component Rules (Only Real SnapBuild Features)

1. **Buttons:** Height `32px` (default) or `28px` (compact toolbar). Variants: Primary (`bg-[var(--text-primary)] text-[var(--bg)]` or `bg-[var(--accent)] text-white`), Secondary (`border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-primary)]`), Ghost (`hover:bg-[var(--surface-elevated)] text-[var(--text-muted)]`).
2. **Inputs & Prompt Composer:** `1px solid var(--border)`, `bg-[var(--surface-elevated)]`, focus ring `1px solid var(--accent)`. Auto-grows vertically up to `240px`.
3. **Theme Toggle:** Compact `28px × 28px` icon button (`Sun` / `Moon`) in the top bar; toggles `.dark` on `document.documentElement`, persists in `localStorage` (`snapbuild_theme`), falls back to `prefers-color-scheme`, initialized inline in `index.html` to prevent white flash.
4. **Status Badges:** Compact pill (`rounded-full`, `text-[11px]`, `px-2 py-0.5`) with `6px` dot (`Ready` / `Live` = `--success`, `Building...` / `Publishing` = `--warning` pulse, `Draft` = `--text-muted`).
5. **Auth Screen (`/login`, `/register`, `AuthModal`):** Centered `380px` card, minimal `SnapBuild` bolt mark + wordmark, clean email/password inputs, single submit button, zero decorative glow.
6. **Home / Projects (`/`):** Clean left sidebar (project search + history + profile link + credits indicator) + main area with compact prompt composer, subtle starter chips, and tight `Projects | Templates` list/grid.
7. **Split-Screen Workspace (`/project/:projectId`):**
   - `48px` top bar: `Projects` back link, inline-editable title, status dot, theme toggle, `Preview | Files` segmented toggle.
   - Left pane (resizable): crisp chat timeline + collapsible SSE tool-activity group chips + auto-growing composer with `Send ↔ Stop` button.
   - Right pane: browser-frame preview with tight toolbar (Desktop / Tablet / Mobile icons, monospace URL bar, Reload, Copy URL, Open, and **Deploy** button) + clean read-only `FileExplorer` (with Copy & Download ZIP) on the `Files` tab.
   - Runtime error bar (only when iframe reports an error): compact `--danger` tinted strip with `Fix with Snap Build` button.
8. **Deploy / Publish Modal:** Compact `400px` centered dialog, pinned close `X` (`min-w-0 flex-1` on title), status badge, 3-step live progress during deploy, monospace live URL copy row + `Open` link, clean error state, and `Publish` / `Update` CTA.

