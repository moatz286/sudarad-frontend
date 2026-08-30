# Sudarad — web frontend

Web client for the Sudarad teleradiology platform: role-based dashboards for
Medical Center Admins, Radiologists, Registrars, Accountants, and the System
Admin, covering study upload, claim/report workflows, payments, and payouts.
React + TypeScript + Vite.

See the backend repo's README for the platform's roles and end-to-end
workflow — this app is a client of that API, not a separate source of truth.

## Local setup

```bash
$ npm install
$ npm run dev
```

The API base URL comes from `VITE_API_URL` (see `src/api/axios.ts`); with it
unset, the app — and `checkApiHealth()` in `src/utils/apiHealth.ts`, which
reuses the same constant — both default to the **staging** API
(`https://sudarad-api-staging-157257014255.me-central1.run.app/api/v1`).
Point at production with:

```bash
$ VITE_API_URL=https://sudarad-api-prod-157257014255.me-central1.run.app/api/v1 npm run dev
```

## Structure

- `src/components/auth` — login/register, `AuthContext`/`useAuth`.
- `src/components/studies` — study list/upload/detail, study requests.
- `src/components/reports` — report list/detail/authoring, second opinions.
- `src/components/centers`, `src/components/radiologists` — center and
  radiologist management screens.
- `src/pages/accountant` — pricing approval, payments, payouts.
- Post-login routing is role-based: `/admin/dashboard`, `/center/dashboard`,
  `/radiologist/dashboard`, `/registrar/dashboard`, `/accountant/dashboard`
  (see `src/components/auth/Login.tsx`).

## Build & deploy

```bash
$ npm run build   # tsc -b && vite build
$ npm run lint
```

Deploys to Google Cloud Run via `.github/workflows/deploy.yml`: the
`development` branch deploys to `sudarad-web-staging`, `main` deploys to
`sudarad-web-prod` (region `me-central1`, project `sudarad`). Custom domain:
`sudarad.io`.

No automated test suite exists yet for this app (no Jest/Cypress/Playwright
configured).
