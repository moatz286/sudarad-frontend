# Sudarad UI Audit

Scope: React + Tailwind v4 frontend at `sudarad-frontend`. Backend is separate NestJS and out of scope. This audit covers Phase 1 (Login page, fixed) and catalogues Phase 2 (full app, not yet started — this document is the input for planning that work, not a fix log for it).

Legend: `[x]` fixed in this pass, `[ ]` open.

## Phase 1 — Login page (fixed)

- [x] **Critical — src/components/auth/Login.tsx** — Password field had no show/hide toggle. Fixed in `25bf764`: eye/eye-off toggle mirroring `ResetPasswordPage.tsx`'s existing pattern, `aria-label`, no layout shift.
- [x] **Critical — src/components/auth/Login.tsx:151-157** — Login errors rendered raw backend text verbatim (`err.response?.data?.message`); backend distinguishes "Invalid credentials" from "Account is deactivated" on 401, which is a user-enumeration signal. Fixed in `4f6f329`: always shows one generic message for 401s, a generic fallback otherwise.
- [x] **High — Login.tsx, ForgotPasswordPage.tsx, ResetPasswordPage.tsx, Register.tsx** — No `autoComplete`/`inputMode` on email/password inputs. Fixed in `25bf764` and `146cbeb`.
- [x] **High — tailwind.config.js, src/index.css** — No brand color token existed; primary buttons/links/focus rings used stock Tailwind blue against a teal logo. Fixed in `e23fee2`: added a `brand` teal scale (50-950, derived from `public/sudarad-icon.png`'s actual pixel colors — base `#1b7b83`) and remapped the `--color-blue-*` CSS custom properties in both the dark and light theme blocks of `index.css`, so every existing `blue-*` utility class app-wide repaints as brand teal without a per-file change.
- [x] **Medium — Layout.tsx, Login.tsx footers** — T2h2Soft wordmark illegible at footer size, no responsive wrapping. Fixed in `d7ad026`: shrank the image, enlarged the accompanying text to `text-sm` so legibility doesn't depend on the tiny graphic, added `flex-wrap`.
- [x] **Medium — index.html** — No meta description, Open Graph/Twitter tags, or SVG favicon link despite `favicon.svg` existing unused on disk. Fixed in `313ee7a`.

### Not fixed / deliberately deferred in Phase 1

- **Register.tsx raw error passthrough** (`~line 234-240`) was *not* changed to a generic message, unlike Login. Checked the backend (`auth.service.ts`): register failures throw deliberate, safe messages (`ConflictException('Email already registered')`, `ForbiddenException(...)`, DTO validation errors) — revealing "email already registered" is standard, expected registration UX, not the same account-enumeration risk as login. Treating it identically to Login would have been a regression, not a fix.
- **T2h2Soft footer link** — no URL exists anywhere in the repo. User opted to skip the link for this pass; text/logo legibility was fixed, but "Developed by T2h2Soft" is still not a clickable link. See Decisions needed.
- **og:image / twitter:image** use a relative path (`/sudarad-icon.png`) — works for local previews but social crawlers generally want absolute URLs, and the image is a square icon (1024×1024) rather than an ideal 1200×630 social card. See Decisions needed.
- **Register.tsx / ResetPasswordPage.tsx password toggles** already existed but lack `aria-label` (unlike the new Login toggle). Left alone — out of Phase 1's scope (Login-only), belongs in the Phase 2 forms/a11y wave below.

## Phase 2 — Full app audit (catalogued, not started)

### Critical
*(none identified beyond what Phase 1 already fixed)*

### High

- **Zero accessible label association anywhere in the app.** Repo-wide: 0 usages of `htmlFor`, 0 usages of `aria-describedby`. `src/components/common/FormField.tsx` exists (handles label/hint/error/success visually) but doesn't wire `htmlFor`/`id`/`aria-describedby`, and is only adopted in 2 files. This is the single highest-value Phase 2 item — screen reader users cannot reliably associate labels/errors with inputs anywhere in the app.
- **~250 hardcoded hex color literals** outside the Tailwind/CSS-var system, in: `pages/CentersMapPage.tsx`, `pages/PublicViewerPage.tsx`, `components/studies/StudyUpload.tsx`, `components/studies/StudyList.tsx`, `components/centers/CentersMap.tsx`, `components/common/AppTour.tsx`, `components/admin/SystemReport.tsx`, `components/admin/AuditLogs.tsx`, plus `src/index.css` (expected, that's the token source). These don't inherit the new brand teal and are likely dark-theme-blind (no light/dark pair). `CentersMap.tsx`/`CentersMapPage.tsx` likely have map-library color props (not simple className swaps) — verify per-file before assuming a mechanical fix.
- **Two custom modals have no focus-trap or Escape-to-close**: `components/studies/ReportPreviewModal.tsx`, `components/common/ReportIssueModal.tsx` (framer-motion overlay divs, no `onKeyDown`/focus-trap logic at all). By contrast, `components/studies/EditStudyModal.tsx` and `components/common/DeleteConfirmationModal.tsx` use MUI `Dialog` and get this for free — verify neither has `disableEscapeKeyDown` overriding it.
- **`StudyList.tsx` list-fetch errors are silent.** Errors are only `console.error`'d (no visible banner, no retry). Empty state is plain text with no guidance/CTA. Loading state is a bare spinner div, no skeleton.

### Medium

- **Button inconsistency**: 406 raw one-off `<button className="...">` elements across 73 files, vs. ~70 usages of the existing `.btn-primary`/`.btn-secondary` CSS classes (in `src/index.css`), vs. 4 files also using MUI `<Button>` (e.g. `DeleteConfirmationModal.tsx` mixes MUI Button + `.btn-secondary` + raw Tailwind for its destructive action). Decision (already made with the user for a future pass): build one shared `Button` component (`primary`/`secondary`/`ghost`/`destructive` variants) and migrate the ~70 `.btn-*` usages to it; leave the 406 ad-hoc buttons for opportunistic conversion when their file is touched for another reason, not a dedicated sweep.
- **`ReportsPage.tsx` error banner has no retry action** (has loading/empty states already, just missing the retry button on its error banner).
- **No i18n/RTL scaffolding at all.** No i18n library, no `useTranslation`, no language switcher. The only `dir="rtl"` usage is two admin-only Arabic content-authoring fields in `components/admin/support/KnowledgeBaseManager.tsx` — not app-wide RTL. No Tailwind logical-property classes (`ps-`/`pe-`/`ms-`/`me-`) used anywhere. Per the source prompt, this should stay "prepare, don't implement": apply logical classes opportunistically in files touched for other reasons, not a dedicated 400+ file sweep.
- **Responsiveness at 360/390/768/1024/1440px has not been systematically checked** beyond the Login page and the two footers fixed in Phase 1. No specific breakages were catalogued elsewhere yet — a manual pass across `Layout.tsx`'s route list is needed before this can be scoped into concrete fixes.

### Low

- **`indigo-*` Tailwind classes** (used in some gradients paired with blue, e.g. `from-blue-600 to-indigo-600`) were intentionally left unchanged in the Commit 1 brand-token pass. Worth a visual check now that blue renders as teal — may look fine, may need `indigo-*` remapped too or those gradients simplified to teal-only.
- General dark-theme polish (mismatched surface colors, hover/active feedback consistency) — no specific instances catalogued yet; `index.css` already has a fairly comprehensive dark-theme override system, so this is likely a minor cleanup rather than a large gap.

## Decisions needed

1. **T2h2Soft footer URL** — not found anywhere in the repo. Currently the footer text is not a link. Provide the URL if it should be clickable.
2. **og:image** — currently a relative path to the existing square `sudarad-icon.png`. Confirm whether that's acceptable long-term, or whether a dedicated 1200×630 social-card image should be created, and whether an absolute production URL should be substituted once the domain is finalized.
3. **Sign up vs. Request access** on the Login page — out of scope for this pass by instruction; flagging only, no recommendation acted on.
4. **Button migration scope** — direction already agreed with the user: new shared `Button` component + migrate the ~70 existing `.btn-*` usages only (not the full 406-button sweep). Revisit if broader consistency becomes a priority.
5. **How far to take Phase 2** — this document intentionally stops at cataloguing. Recommend picking specific waves from the "High"/"Medium" sections above (forms/a11y and modal focus-trap look like the highest-value next steps) rather than committing to the entire list at once.
