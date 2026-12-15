# Deployment guide

## Intended domains

- `trendfyr.no`: WordPress-markedsside (separat webhotell).
- `www.trendfyr.no`: redirect/canonical alias to the marketing site.
- `app.trendfyr.no`: this application on Vercel.

Do not point the apex domain at this app if WordPress is intended to own the root domain. Configure DNS from the actual Vercel project domain instructions; do not guess the CNAME/A target. Preserve existing MX and email-related DNS records.

## Vercel project

Import the GitHub repository and deploy the application branch. The repository build command is `npm run build`, which copies `index.html` to `public/index.html`. API requests are served by `api/[action].mjs`.

Configure the following environment variables for the Vercel project:

| Variable | Required | Purpose |
|---|---:|---|
| `ORIGIN` | Yes | Exact canonical app origin, e.g. `https://app.trendfyr.no`. Must match the browser Origin header. |
| `DATABASE_URL` | Yes | PostgreSQL connection string. |
| `STRIPE_TEST_KEY` | Optional | Stripe test secret key. Never use a live key during test deployment. |
| `STRIPE_TEST_PRICE` | Optional | Stripe test recurring price ID. Current code checks NOK 199/month before checkout. |

Set environment variables for Preview and Production deliberately. Do not copy test credentials into Production.

## Database

Provision PostgreSQL with TLS and backups. The application creates its required tables at startup. Restrict database network access where supported. Verify backup restoration before launch.

## Stripe

The current implementation is deliberately gated by test credentials and test price configuration. Before any live billing:
1. Add and verify Stripe webhooks for subscription lifecycle events.
2. Derive subscription access from trusted server-side Stripe state.
3. Test checkout, cancellation, failed payment, renewal, portal and account deletion flows.
4. Complete the required business, tax, privacy and consumer disclosures.
5. Use production credentials only after a separate review and explicit launch approval.

Never put Stripe secret keys in frontend code or Git.

## Pre-launch checklist

- [ ] Confirm the deployed commit and Vercel project.
- [ ] Verify `https://app.trendfyr.no` and HTTPS.
- [ ] Verify `ORIGIN` exactly matches the app URL.
- [ ] Verify PostgreSQL connectivity, backups and restore.
- [ ] Test signup, login, logout, password change and cross-device profile sync.
- [ ] Test session expiry, rate limits and CSRF/origin rejection.
- [ ] Verify security headers and cookie behavior in production.
- [ ] Add monitoring, error reporting and an incident contact.
- [ ] Obtain written commercial rights for every market-data feed and chart/data redistribution use.
- [ ] Review privacy policy, terms, cookie use and financial-risk disclaimer.
- [ ] Keep sales disabled until all launch checks pass.

## Market data warning

The included Python scripts are for personal/local course-file generation and explicitly state that provider data must not be redistributed. They are not a production market-data pipeline. Obtain a commercial data agreement that explicitly covers storage, derived analytics, display, delayed/real-time distribution, end-user access and geographic markets before enabling paid access.
