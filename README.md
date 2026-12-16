# Trendfyr

Trendfyr is a browser based technical analysis prototype for listed shares. It combines TradingView chart embeds with locally calculated indicators and user managed watchlists, notes, and a virtual portfolio.

## Run locally

Requirements: Node.js 24.

```sh
npm install
npm start
```

Open http://127.0.0.1:8713. GitHub Pages can serve a static preview, but account features require the Node server and PostgreSQL.

## Current product behavior

- TradingView provides chart embeds and market visualizations. Symbol coverage, delays, and available features depend on TradingView.
- Support, resistance, trend, and signal calculations use data loaded by the user from a JSON price file. The app stores that file in the browser.
- Favorites, notes, and virtual portfolio data are local by default. The server can sync profiles to an account when configured.
- Payment is disabled unless Stripe test settings are configured. Do not enable paid access until market data redistribution rights and production operations are verified.

## Configuration

For account functionality, set `DATABASE_URL` to a PostgreSQL connection string and set `ORIGIN` to the exact public HTTPS origin. On Vercel, configure the project to run the Node handler and supply these variables through encrypted environment settings.

Optional Stripe test settings:

- `STRIPE_TEST_KEY`: Stripe test secret key
- `STRIPE_TEST_PRICE`: recurring monthly NOK 199 test price ID

The server validates the test price before creating checkout. Keep secrets out of source control.

See [DEPLOYMENT.md](DEPLOYMENT.md) for deployment checks.
