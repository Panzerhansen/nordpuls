# Durable private market-data evaluation

The member app, TradingView widgets, Stripe and production database are untouched.

## Configure a dedicated empty Preview database
1. Create an empty Neon project/branch on the existing Free plan; do not clone customer records. Verify no new paid resource. Obtain the pooled connection string with sslmode=require.
2. Set TRENDFYR_PREVIEW_DATABASE_URL to it, Sensitive, Preview only, ideally scoped to preview/twelve-data-oslo. Do not reuse TRENDFYR_DATABASE_URL or DATABASE_URL. The code refuses equal pooled/unpooled production hostnames and missing SSL.
3. Set a strong random TRENDFYR_PREVIEW_JOB_SECRET, Sensitive, Preview only, same branch. Do not put the secret in Git, logs, URL or chat.
4. Redeploy this Preview. Default mode is **synthetic**, never contacts providers or stores vendor data. The separate flag TRENDFYR_PREVIEW_STORAGE_ALLOWED=true is only for an approved private evaluation **after** provider permission to store data is documented. Not a commercial activation flag.

## Running and checking
The authenticated POST /api/market-preview-job claims one UTC-day slot atomically in the isolated DB, then persists immutable normalized histories for the seven mapped instruments and the selected series. The GET endpoint (same bearer authorization) reads the latest status without triggering API calls. Both endpoints refuse production. No raw price series, score values or keys are returned. The original diagnostic /api/twelve-preview no longer calls upstream providers on browser refresh.

The worker is available as `node scripts/market-preview-worker.mjs --once` for an authorized one-off test; run `node scripts/market-preview-worker.mjs` on a private always-running worker to check daily after 06:00 UTC on weekdays. It expects the explicit Preview environment markers and separate database credentials. It takes no data or secrets on the command line. Alternatively schedule authenticated POST requests to the Preview job using a private scheduler supporting the Vercel-protected deployment; Vercel Schedules (beta) supports Preview, but check current cost and authentication before enabling. No recurring service or additional paid product was provisioned.

The database primary key enforces one batch/day, even across concurrent invocations or crashes; no retry after error. The fixed seven-symbol allowlist limits this app to at most seven requests per provider per claimed batch (no retries), below the documented free EODHD 20/day and Twelve Data 8/min limits. This does not see usage by other apps/previous deployments, so use dedicated key and account quota monitoring. A partially failed job retains previous immutable history; only complete job reports should be consumed. Synthetic and actual histories are distinguished by mode.

## Verification and coverage
Run `node --test tests/market-store.test.mjs tests/provider-engine.test.mjs tests/twelve-data.test.mjs tests/market-data.test.mjs tests/market-ui.test.mjs`. File-backed SQLite tests exercise the portable SQL, reopen persistence and concurrent claiming; actual Neon PostgreSQL execution remains pending until the isolated URL is configured.

The mapping audit enumerates all existing market catalogs, but maps only verified pilot symbols: EQNR, DNB, NHY, VOLV_B, NOVO_B, NOKIA, and AAPL (US evaluation only, no member US catalog). Unverified symbols are not assigned guessed IDs. Prices are end-of-day only; no claim of live data or complete exchange calendar. Production data display, new commercial storage, full market coverage, scheduler activation, and license approvals are separate release gates.

### Vercel integrated database and build smoke test
When the Neon integration was given the prefix TRENDFYR_PREVIEW_DATABASE_URL, its actual connection variable is TRENDFYR_PREVIEW_DATABASE_URL_DATABASE_URL. This automatically injected URL takes precedence over the manually entered one. A production host reference is required for the isolation comparison; no connection to the production database is opened. Both the environment and designated branch must match. The integration's production scope should be removed before eventual rollout; this PR does not change any Vercel production configuration.

On the designated Preview branch, the build runs a synthetic-only migration and smoke check, with two independent connections contending for the daily claim. It closes the first pool, reads persisted histories and finite scores through the other, and verifies a subsequent attempt is rejected. It logs counts only and never calls the market-data vendors. A failed check blocks the Preview build. This is a deployment-triggered test, not a recurring hosted job. The existing private worker is still the recurrence mechanism and must be hosted/scheduled separately.

The catalog audit now includes 33 proposed listing-review candidates (23 Nordic, 10 US) in addition to the seven active pilot mappings. They have proposed exchange identifiers and currencies but no provider-verified symbol mapping, and cannot enter the provider request path. Confirm actual provider symbol/MIC/currency/coverage before adding any to the fixed quota-limited allowlist.
