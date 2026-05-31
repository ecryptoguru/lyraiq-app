# LyraIQ App — Code Review & Optimization Plan

> **Task:** Deep code review, UI/UX improvements, performance optimizations, and security hardening.  
> **Status:** PENDING APPROVAL  
> **Date:** 2026-05-28  

---

## Phase 1: Frontend — UI/UX & Accessibility

### 1.1 Error Boundary Fixes
- **File:** `src/app/error.tsx`
  - **Issue:** Returns `<html>` and `<body>` from an Error Boundary. Next.js error.tsx is rendered *inside* the layout, so it should not re-declare `<html>`/`<body>`.
  - **Fix:** Remove `<html>` and `<body>` wrappers; keep only the inner content div.
- **File:** `src/app/not-found.tsx`
  - **Issue:** Hardcoded `bg-gray-950`, `text-gray-100`, `bg-indigo-600` — not theme-aware. Breaks in light mode.
  - **Fix:** Replace with design-system tokens (`bg-background`, `text-foreground`, `bg-primary`, etc.).

### 1.2 Invalid HTML Nesting
- **File:** `src/app/(authenticated)/dashboard/page.tsx`
  - **Issue:** `<h2><CardTitle>...</CardTitle></h2>` — `CardTitle` renders an `<h3>` (or similar heading) by default, causing nested heading violations.
  - **Fix:** Remove outer `<h2>` wrapper; pass `asChild` or use `className` directly on CardTitle.

### 1.3 Accessibility Improvements
- **File:** `src/components/layout/sidebar.tsx`
  - **Issue:** `aria-hidden="true"` on icons inside interactive links is redundant; screen readers already ignore decorative icons.
  - **Fix:** Keep `aria-hidden` but ensure link text is sufficient. Add `aria-label` to nav sections if needed.
- **Global:** Add `prefers-reduced-motion` guard for `.stagger-children` — currently the media query only covers `@keyframes`, but `.stagger-children` uses `animation-delay` on arbitrary children.

### 1.4 Client Component Bloat
- **Issue:** 27 `"use client"` directives. Many authenticated pages (dashboard, feed, settings) are client components only because they call `useQuery` from convex/react.
- **Strategy:** Keep the pattern for now (Convex hooks require client components), but mark boundaries clearly. No immediate structural change needed without server-side Convex data fetching layer.

---

## Phase 2: Performance Optimizations

### 2.1 Script Injection Safety
- **File:** `src/app/layout.tsx`
  - **Issue:** `dangerouslySetInnerHTML` for the theme flicker-prevention script. While the script is static, it's still an XSS vector if the file is ever modified carelessly.
  - **Fix:** Use `next/script` with `strategy="beforeInteractive"` or keep the inline script but extract it to a static `.js` file in `public/`.

### 2.2 CSS Bundle
- **File:** `src/app/globals.css`
  - **Issue:** `--color-chart-1: var(--chart-2);` (line 25) — typo, should be `var(--chart-1)`.
  - **Fix:** Correct the variable mapping.
- **Issue:** `.card-lift:hover` box-shadow for `.light` uses `.light` class selector, but the app uses `html` class `light` only when explicitly set. Tailwind v4 `dark` mode is class-based on `<html>`; there is no `.light` class.
  - **Fix:** Use `:not(.dark) .card-lift:hover` or rely on default (light mode) styles.

### 2.3 Loading States
- **File:** `src/app/(authenticated)/layout.tsx`
  - **Issue:** Auth loading state uses bare `animate-pulse` divs with no `role="status"` or `aria-live`.
  - **Fix:** Add `role="status" aria-live="polite" aria-label="Loading"` to the spinner container.

---

## Phase 3: Backend — Code Quality & Security

### 3.1 Console Logging in Production
- **Files:** `convex/workflows/newMentionResponse.ts`, `convex/lib/outputValidation.ts`, `convex/lib/piiScrubbing.ts`, `convex/lib/skillManifest.ts`, `convex/quality/selfCheckCriteria.ts`
  - **Issue:** `console.log` / `console.warn` left in backend code. Convex logs are visible but noisy.
  - **Fix:** Replace with structured logger or remove non-critical logs.

### 3.2 Schema Validation
- **File:** `convex/schema.ts`
  - **Issue:** `severity: v.string()` for compliance rules — should be `v.union(v.literal("error"), v.literal("warning"), v.literal("info"))` for stricter typing.
  - **Fix:** Narrow string unions where enumerated values are known.

### 3.3 Unused Imports & Dead Code
- **File:** `src/app/(authenticated)/layout.tsx`
  - **Issue:** `useWorkspace` imported but unused? Need to verify.
- **Action:** Run lint + typecheck to catch unused variables and missing deps.

---

## Phase 4: Verification

| Check | Command |
|-------|---------|
| TypeScript | `npx tsc --noEmit` |
| ESLint | `npm run lint` |
| Build | `npm run build` |
| Security Scan | `python .agents/skills/vulnerability-scanner/scripts/security_scan.py .` |
| Lint Validate | `python .agents/skills/lint-and-validate/scripts/lint_runner.py .` |

---

## Implementation Order

1. Fix error boundaries + not-found theme tokens (low risk, high UX impact)
2. Fix invalid HTML nesting in dashboard (low risk)
3. Fix CSS token typo + card-lift selector (low risk)
4. Clean up console.logs in convex (low risk)
5. Harden theme script injection (low risk)
6. Add accessibility attributes (low risk)
7. Run full verification suite

---

## Approval Required

Do you approve this plan? (Y/N)
- **Y:** Start Phase 2 implementation
- **N:** I'll revise the plan
