# Stripe setup for Trendfyr

The application uses Stripe Checkout for the monthly subscription and Stripe Billing Portal for self-service subscription management.

## Price

Three monthly plans, defined in `plans.mjs`:

| Plan | NOK/month | Price | Markets |
|---|---|---|---|
| Basis | 99 | `price_1UqCyu1dUUf2xfAhqwFsMgvb` | Oslo Børs |
| Premium | 199 | `price_1Un3Ns1dUUf2xfAhOMGGbw4A` | All Nordic markets |
| Ultra | 399 | `price_1UqCzB1dUUf2xfAhmkFjxYo2` | Nordic markets, US (Nasdaq) and export |

Optional overrides: `STRIPE_PRICE_BASIS`, `STRIPE_PRICE_ID` (Premium) and `STRIPE_PRICE_ULTRA`. Buy links: `https://app.trendfyr.no/?checkout=1&plan=basis|premium|ultra`. Upgrades use the Stripe Billing Portal and require "Customers can switch plans" to be enabled there for these three prices.

Trendfyr Premium:

- Product: `prod_Vogl51k8hDqKGD`
- Price: `price_1Un3Ns1dUUf2xfAhOMGGbw4A`

The application uses that price ID by default. Override it with `STRIPE_PRICE_ID` if the catalog price changes.

## Vercel environment variables

Set these only in Vercel Project Settings → Environment Variables. Do not commit values to Git.

- `STRIPE_SECRET_KEY`: live restricted key for production, test restricted key for previews
- `STRIPE_PRICE_ID`: optional override; the current live price is the application default
- `DATABASE_URL`: managed PostgreSQL connection string
- `ORIGIN`: the exact public app origin, such as `https://app.trendfyr.no`

Use matching key and price modes. The server accepts restricted keys (`rk_live_` / `rk_test_`) as well as secret keys (`sk_live_` / `sk_test_`). Existing `STRIPE_TEST_KEY` and `STRIPE_TEST_PRICE` variables remain supported for test environments.

For a restricted key, grant only the endpoints used by this app: create customers, create Checkout Sessions, create Billing Portal sessions, read prices, and read subscriptions. Never use a publishable key in the server.

## Current integration boundary

Checkout validates that the chosen price is active, monthly, recurring and matches the plan amount in `plans.mjs`. Subscription status is checked against Stripe when the account session is loaded.

Production billing still needs a verified webhook endpoint for subscription lifecycle and payment-risk events before launch, plus a final full checkout/cancellation review. Do not infer successful payment from a return to the app.

## Complimentary access

Set `TRENDFYR_COMPLIMENTARY_EMAILS` to a comma-separated list of existing account email addresses in the server environment only. These accounts have access without a Stripe subscription; the application still requires their existing login. New signups for reserved addresses are blocked to prevent someone else from claiming the entitlement. Remove an address and redeploy to revoke complimentary access. Do not grant access to an address until the account owner has established their account.

## Merverdiavgift (MVA)

MV Hansen Consult (org.nr. 934 227 115) er registrert i Merverdiavgiftsregisteret. Prisene til forbrukere er oppgitt inkludert MVA.

- Trendfyr Premium (SaaS): 25 % MVA, inkludert i 199 kr (159,20 kr + 39,80 kr MVA).
- E-boken: nullsats for elektroniske bøker (mval. § 6-4), 0 % MVA.

Opprett to faste skattesatser i Stripe (Product catalog → Tax rates), begge «inclusive», land Norge, type VAT:

- `MVA 25 %` → sett ID-en (`txr_…`) i Vercel som `STRIPE_TAX_RATE_PREMIUM`
- `MVA 0 % (e-bok)` → sett ID-en i Vercel som `STRIPE_TAX_RATE_EBOOK`

Når variablene er satt, legger Checkout satsen på linjen, slik at kvittering og faktura viser MVA-beløpet. Uten variablene oppfører Checkout seg som før. Legg også inn org.nr. og MVA-nummer (NO934227115MVA) under Settings → Business → Tax details, og «Org.nr. 934 227 115 MVA» i standard bunntekst for fakturaer.

Faste satser forutsetter salg til kunder i Norge. Salg av digitale tjenester til forbrukere i EU har moms i kjøperens land fra første krone og krever registrering i ordningen for ikke-EU-selgere (non-Union OSS) eller Stripe Tax med registreringer.
