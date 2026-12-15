# Deployment and release checklist

## Local preview

1. Use Node.js 24.
2. Run `npm install`, then `npm start`.
3. Open `http://127.0.0.1:8713`.
4. Keep the GitHub Pages preview as a static demo; it does not provide account APIs.

## Vercel application

The project has a Node server entry point in `server.mjs`. Before deploying, confirm the Vercel project invokes that handler for API routes and serves `index.html`. Configure:

- `DATABASE_URL`: managed PostgreSQL connection string
- `ORIGIN`: exact HTTPS origin, for example `https://app.trendfyr.no`

The server requires HTTPS outside local development, uses same-origin checks for POST requests, and requires a database in Vercel. Store secrets as Vercel environment variables, never in Git.

After deployment, verify: the app loads, `/api/session` returns a guest session, signup/login works, profile changes persist across sessions, logout clears the session, and invalid origins are rejected.

## Domain

- `trendfyr.no`: WordPress marketing site
- `app.trendfyr.no`: Vercel application

Set the app subdomain DNS record to the target provided by Vercel and complete Vercel's domain verification before enabling HTTPS redirects. Keep the WordPress apex and www records separate.

## Market data and paid access

Do not sell access to price data or redistribute price history until the relevant provider's commercial and redistribution terms have been checked. The current technical calculations depend on user supplied JSON data. TradingView embeds are governed by TradingView's own coverage, delay, and feature restrictions.

Stripe settings are deliberately test-only: use a test secret and a monthly NOK 199 test price. Confirm checkout and cancellation behavior with test accounts. Do not switch to live keys until data rights, account recovery, privacy information, terms, cancellation, support, and production monitoring are ready.

## Release sequence

1. Deploy to a preview URL.
2. Run through the account and chart checks above.
3. Review the live page on desktop and mobile.
4. Confirm market data source and redistribution rights.
5. Configure production database backups and retention.
6. Obtain a human review of pricing, privacy, and subscription flows.
7. Only then promote the build and enable live billing.
