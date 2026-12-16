# Twelve Data – private Oslo pilot

Branch: preview/twelve-data-oslo. Only Vercel Preview, with deployment protection enabled. Never merge as a live market-data rollout.

The server adapter requests EQNR, DNB and NHY from XOSL in NOK using the secret TWELVE_DATA_API_KEY. It requests adjusted daily history (up to 756 bars), discards the current session, checks exact MIC/currency/symbol/interval and validates OHLCV using market-data.mjs, then executes model-core.mjs v1.1. No raw quote data or score values are exposed by the diagnostic. No database or Stripe calls.

Open /api/twelve-preview on this branch deployment to inspect the sanitized results, or /api/twelve-preview?view=1 for an automatically refreshed diagnostic page. Refreshes are coalesced and cached for an hour per warm runtime instance. Cold starts and separate instances can make additional requests. This is not a persistent scheduled ingestion job or a streaming connection.

Do not enable customer display or non-display commercial analysis until the data provider confirms rights, including derived results, and the market coverage and bar adjustments are verified. The primary exchange may not provide time-series data under the evaluation plan. Missing/denied symbols are reported separately; never silently substitute ADRs, currencies or synthetic data.

Production rollout gates:
- Verify data entitlement and official close/volume provenance for all instruments and corporate actions.
- Provision a separate preview database before persistence, with no production credentials.
- Expand catalog mapping beyond the fixed pilot; verify expected coverage and same-day consistency.
- Add a licensed adapter to the existing shared snapshot refresh workflow, scheduled from a durable worker with global rate limiting, retries and exchange calendar.
- Persist timestamps, source/venue, freshness and actual published scores; add separate intraday quote/OHLCV processing, not daily bars pretending to be live.
- Run replay tests and explicit commercial approval before changing production.

Run `node --test tests/twelve-data.test.mjs tests/market-data.test.mjs tests/market-ui.test.mjs` with no actual key required.
