# Security Policy

## Scope

**techniwhen** is a read-only schedule viewer (PWA + Cloudflare Worker proxy + legacy Android app) that fetches publicly accessible school timetable pages from `techni.shahaf.site` and stores user preferences strictly on-device.

## Reporting a Vulnerability

If you discover a security or privacy issue:

1. **Do not** open a public GitHub issue with sensitive details.
2. Report it privately using **GitHub Security Advisories** (the *Security → Report a vulnerability* tab in the repository).
3. Include steps to reproduce, affected component (`web/src/worker`, `web/src/client`, or `app/`), and potential impact.

## Best Practices for Self-Hosting

- Never commit `.dev.vars`, `.env.local`, `CLOUDFLARE_API_TOKEN`, or Android `.keystore`/`.jks` files.
- Keep `wrangler` and npm dependencies up to date.
