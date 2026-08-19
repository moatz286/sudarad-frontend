# Sudarad UI Audit

Scope: React + Tailwind v4 frontend at `sudarad-frontend`. Backend is separate NestJS and out of scope. This audit covers Phase 1 (Login page, fixed), a completed Phase 2 forms/accessibility wave scoped to the four auth pages, and catalogues the rest of Phase 2 (still open — this document is the input for planning that remaining work, not a fix log for it).

Legend: `[x]` fixed in this pass, `[ ]` open.

## Phase 1 — Login page (fixed)

- [x] **Critical — src/components/auth/Login.tsx** — Password field had no show/hide toggle. Fixed in `25bf764`: eye/eye-off toggle mirroring `ResetPasswordPage.tsx`'s existing pattern, `aria-label`, no layout shift.
- [x] **Critical — src/components/auth/Login.tsx:151-157** — Login errors rendered raw backend text verbatim (`err.response?.data?.message`); backend distinguishes "Invalid credentials" from "Account is deactivated" on 401, which is a user-enumeration signal. Fixed in `4f6f329`: always shows one generic message for 401s, a generic fallback otherwise.
- [x] **High — Login.tsx, ForgotPasswordPage.tsx, ResetPasswordPage.tsx, Register.tsx** — No `autoComplete`/`inputMode` on email/password inputs. Fixed in `25bf764` and `146cbeb`.
- [x] **High — tailwind.config.js, src/index.css** — No brand color token existed; primary buttons/links/focus rings used stock Tailwind blue against a teal logo. Fixed in `e23fee2`: added a `brand` teal scale (50-950, derived from `public/sudarad-icon.png`'s actual pixel colors — base `#1b7b83`) and remapped the `--color-blue-*` CSS custom properties in both the dark and light theme blocks of `index.css`, so every existing `blue-*` utility class app-wide repaints as brand teal without a per-file change.
- [x] **Medium — Layout.tsx, Login.tsx footers** — T2h2Soft wordmark illegible at footer size, no responsive wrapping. Fixed in `d7ad026`: shrank the image, enlarged the accompanying text to `text-sm` so legibility doesn't depend on the tiny graphic, added `flex-wrap`.
- [x] **Medium — index.html** — No meta description, Open Graph/Twitter tags, or SVG favicon link despite `favicon.svg` existing unused on disk. Fixed in `313ee7a`.
- [x] **High — src/index.css** — The initial brand remap (`e23fee2`) only covered shades 50/100/200/500/600/700, which left `text-blue-400`/`blue-300` links (e.g. Login's "Forgot password?"/"Sign up") still rendering stock Tailwind blue. Caught by visual check after the fact, not by grep. Fixed in `1ef1a46`: extended the remap to the full 50-950 range (blue-300/400/800/900/950 added), both theme blocks.
- [x] **High — tailwind.config.js, src/index.css** — The initial brand-500 (`#32a4ae`) gave only 2.98:1 white-text contrast on button fills (AA needs 4.5:1) — a regression versus the old scale where blue-500/600 were identical. Login's hover state made it worse (lightened toward blue-400, 2.23:1). Fixed in `14ed819`: darkened brand-500 to `#277e86` (4.76:1) and changed Login's hover to darken (toward 700/600) instead of lighten. Not yet re-verified on any other button/gradient using `hover:to-blue-400` or `bg-blue-400` as a white-text fill elsewhere in the app — flagged below.

### Not fixed / deliberately deferred in Phase 1

- **Register.tsx raw error passthrough** (`~line 234-240`) was *not* changed to a generic message, unlike Login. Checked the backend (`auth.service.ts`): register failures throw deliberate, safe messages (`ConflictException('Email already registered')`, `ForbiddenException(...)`, DTO validation errors) — revealing "email already registered" is standard, expected registration UX, not the same account-enumeration risk as login. Treating it identically to Login would have been a regression, not a fix.
- **T2h2Soft footer link** — no URL exists anywhere in the repo. User opted to skip the link for this pass; text/logo legibility was fixed, but "Developed by T2h2Soft" is still not a clickable link. See Decisions needed.
- **og:image / twitter:image** use a relative path (`/sudarad-icon.png`) — works for local previews but social crawlers generally want absolute URLs, and the image is a square icon (1024×1024) rather than an ideal 1200×630 social card. See Decisions needed.
- **Register.tsx / ResetPasswordPage.tsx password toggles** already existed but lack `aria-label` (unlike the new Login toggle). Left alone — out of Phase 1's scope (Login-only), belongs in the Phase 2 forms/a11y wave below.

## Phase 2 — forms/accessibility wave on auth pages (done)

- [x] **Login.tsx, Register.tsx, ForgotPasswordPage.tsx, ResetPasswordPage.tsx** — every input now has a matching `label htmlFor`/`id` pair, and `aria-describedby` pointing at whichever error/hint/validation message actually applies (form-level API error, static helper text, or inline match/mismatch indicators). Fixed in `b4f9b85`. `FormField.tsx` was deliberately *not* adopted for these pages — it doesn't itself wire `htmlFor`/`id`/`aria-describedby` (see below), and these pages have distinct hand-rolled styling (Login's dark hero vs. the others' light cards) that a wrapper swap risked disturbing; wiring the attributes directly onto the existing markup was the smaller, safer diff.
- [x] Also fixed while in these files: build was broken (`57b7be2`, see below) and two real correctness bugs unrelated to forms but surfaced along the way (`e897a5b`, see below).

## Phase 2 — Full app audit (remaining, catalogued but not started)

### Critical
*(none identified beyond what Phase 1 already fixed)*

### High

- [x] ~~`FormField.tsx` doesn't wire `htmlFor`/`id`/`aria-describedby` itself~~ — Fixed in `50fe32c`: `id` is now a required prop; the label gets `htmlFor={id}`, and whichever message (error/success/helper) is showing gets `id={`${id}-description`}`. Its one consumer, `CenterSettings.tsx` (11 fields), is wired up to match. **Not visually verified in a browser** — the page sits behind auth and standing up the backend/DB to log in was out of scope for this pass; verified via `tsc` (id is required, so any missing usage would be a compile error), lint, and diff review only.
- **Every other form in the app** (studies, reports, admin, and any form not using `FormField`) still has the same zero-`htmlFor`/zero-`aria-describedby` gap the auth pages had. Not enumerated file-by-file yet — worth a repo-wide grep for `<label` without `htmlFor` before picking the next file(s).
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

## Build & lint health (found while working, not part of Phase 1/2 UI scope)

- [x] **`npm run build` (`tsc -b && vite build`) was broken on `development`** before this session touched anything (verified by stashing all changes and re-running — identical errors). 16 TypeScript errors across 12 unrelated files: a missing `useNavigate` import in `App.tsx`, an undefined `study` variable reference in `StudyUpload.tsx` (the chunked-upload completion handler never captured `completeChunkedUpload`'s return value — a real bug, not just a type error), several unused imports/vars, and `useRef<T>()` calls missing the initial-value argument the current `@types/react` requires. Fixed in `57b7be2`. `npm run build` now passes end-to-end.
- [x] **Two real bugs surfaced by `react-hooks` lint rules** while fixing the above, both pre-existing and unrelated to any Phase 1/2 UI work: `AccountantLayout.tsx`'s `SidebarContent` was defined inside the parent's render body, so React remounted its entire subtree on every render (e.g. every sidebar collapse/expand); and `AppTour.tsx`'s rAF tracking loop used a self-referencing `useCallback` the stricter hook-order lint rule flags as unsafe. Both fixed in `e897a5b`.
- [ ] **Full-repo `eslint .` still reports ~260 errors / ~27 warnings**, overwhelmingly `@typescript-eslint/no-explicit-any` (over 200 of them) plus a scattering of `react-hooks/set-state-in-effect` (calling `setState` synchronously at the top of a `useEffect` — a real pattern seen in both `Layout.tsx` and the untouched parts of `AppTour.tsx`, but not a functional bug, more a stricter-than-usual project lint rule most of the existing codebase predates). This looks like a lint-rule/config upgrade that was never followed by a full cleanup pass, not something introduced recently. Only the errors in files this session's work happened to touch were fixed (see above); a full pass is a separate, large, unbounded task — most of the volume is in files well outside Phase 1/2's scope (`StudyUpload.tsx` alone has 9 remaining `any`s, and that file is explicitly out-of-scope "upload pipeline code" per the original brief). Recommend scoping this as its own initiative if it's wanted, rather than folding it into UI work.

## Decisions needed

1. **T2h2Soft footer URL** — not found anywhere in the repo. Currently the footer text is not a link. Provide the URL if it should be clickable.
2. **og:image** — currently a relative path to the existing square `sudarad-icon.png`. Confirm whether that's acceptable long-term, or whether a dedicated 1200×630 social-card image should be created, and whether an absolute production URL should be substituted once the domain is finalized.
3. **Sign up vs. Request access** on the Login page — out of scope for this pass by instruction; flagging only, no recommendation acted on.
4. **Button migration scope** — direction already agreed with the user: new shared `Button` component + migrate the ~70 existing `.btn-*` usages only (not the full 406-button sweep). Revisit if broader consistency becomes a priority.
5. **How far to take Phase 2** — the forms/a11y wave is done for the auth pages; the rest of the app (every other form, `FormField.tsx` itself, modal focus-trap, hardcoded hex, button consolidation, responsiveness) is still open. Recommend picking the next wave explicitly rather than assuming "continue Phase 2" means all of it.
6. **Repo-wide `eslint .` cleanup (~260 errors)** — not part of this UI work; flag whether it's wanted as its own initiative. If so, `StudyUpload.tsx`'s `any` usages need an explicit scope exception since that file is otherwise marked out-of-scope.
