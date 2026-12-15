# Trendfyr

Teknisk analyseplattform for aksjer, med Norge som første marked.

Trendfyr er en nettbasert analyseprototype med TradingView-integrasjon, lokal kursfilimport, tekniske indikatorer, favoritter, prøveportefølje og valgfrie brukerkontoer. Produktet skal utvikles med egne, dokumenterte analyseberegninger.

## Status

- [x] Markedsoversikt og aksjesøk
- [x] TradingView-grafer og instrumentvisning
- [x] Lokal import av historiske kursfiler
- [x] Egne beregninger av trend, støtte/motstand og tekniske signaler
- [x] Favoritter, notater og virtuell portefølje
- [x] Konto-API med passordhashing og profilsynkronisering
- [x] Stripe Checkout/Customer Portal-integrasjon i testmodus
- [ ] Produksjonsgodkjent markedsdata med kommersielle rettigheter
- [ ] Produksjonsbetaling, webhook-basert abonnementsstatus og kundetest
- [ ] Produksjonssetting av database, domene, overvåking og sikkerhetskontroller
- [ ] Full ende-til-ende-test på Vercel

**Viktig:** Dette er ikke en ferdig investeringstjeneste. Ikke åpne salg eller ta betalt før markedsdata, datalisens, personvern, sikkerhet, betaling og driftsoppsett er verifisert.

## Teknologi

- Klient: HTML, CSS og JavaScript i `index.html`
- Grafer: TradingView-widgeter og Lightweight Charts
- API: Node.js 24, `server.mjs`, Vercel serverless route i `api/[action].mjs`
- Database: PostgreSQL i drift (SQLite kun lokal utvikling)
- Betaling: Stripe Checkout og Customer Portal (testmodus inntil produksjonsoppsett er kontrollert)
- Personlig kursfil: Python-skript for lokal generering. Leverandørvilkår må avklares før data brukes kommersielt eller distribueres.

## Lokal utvikling

Krever Node.js 24.

```bash
npm install
npm run build
npm start
```

Åpne `http://127.0.0.1:8713`.

Uten `DATABASE_URL` bruker lokal kjøring SQLite-filen `private.sqlite`. På Vercel kreves PostgreSQL via `DATABASE_URL`.

## Dokumentasjon

Se [DEPLOYMENT.md](./DEPLOYMENT.md) for Vercel, database, domene og Stripe-testoppsett.

## Data og analyse

Kursfiler er en separat datakilde fra TradingView-grafene. En TradingView-widget gir ikke i seg selv rett til å hente ut, lagre eller videredistribuere markedsdata. Ikke bruk Yahoo Finance, Euronext eller andre leverandører til kommersiell distribusjon uten å kontrollere gjeldende vilkår og skaffe nødvendige avtaler.

Teknisk analyse er informasjon, ikke personlig investeringsrådgivning. Historiske mønstre og signaler garanterer ikke fremtidig avkastning. Ingen ordre sendes fra Trendfyr.

## Bidrag

Utvikling skjer i egne grener. Ikke legg API-nøkler, databasepassord, kundedata eller genererte kursfiler i Git.
