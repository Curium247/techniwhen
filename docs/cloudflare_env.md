# TechniWhen v2 — Web & Cloudflare Workers Environment Guide

## 1. Prerequisites

| Tool / Runtime | Required Version | Notes |
|---|---|---|
| **Node.js (`node`)** | `v22.x` LTS (or `>= 20`) | Required for Vite, TypeScript, Vitest, and Wrangler. |
| **npm** | Bundled with Node.js | Use `npm ci` in CI or `npm install` locally inside `web/`. |
| **Wrangler (`wrangler`)** | `^4.14.4` (installed as a `devDependency`) | Used via `npx wrangler` for local Worker preview and deployment. |
| **Cloudflare Account** | Free Workers plan | Required only for live deployment to `*.workers.dev`. |

---

## 2. Local Development & Testing

All web commands run inside the `web/` directory:

```bash
cd web
npm ci
npm test              # Run Vitest unit & integration tests
npm run build         # TypeScript check (tsc --noEmit) + Vite production build
npm run dev:worker    # Local Cloudflare Worker + static assets preview
npm run deploy:dry-run
```

### Environment Variables (`web/.env.example`)
Copy `web/.env.example` to `web/.env.local` (gitignored) to customize build-time variables:
- `VITE_APP_CREATOR` — Creator name displayed in **Settings → About** (defaults to `Curium`).

---

## 3. Deploying to Cloudflare Workers (`*.workers.dev`)

1. Authenticate with Cloudflare (interactive OAuth):
   ```bash
   cd web
   npx wrangler login
   ```
2. Or set CI/non-interactive environment variables (never commit these):
   ```bash
   export CLOUDFLARE_API_TOKEN="<your-api-token>"
   export CLOUDFLARE_ACCOUNT_ID="<your-account-id>"
   ```
3. Deploy:
   ```bash
   npm run deploy
   ```

> **Note**: Cloudflare's **Workers Free Plan** includes `100,000` requests/day, unlimited static asset requests (via Workers Static Assets), and a `*.workers.dev` HTTPS subdomain (required for PWA Service Worker registration and install prompts).
