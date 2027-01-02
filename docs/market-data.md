# Daglige kursdata og scoring

Trendfyr skiller TradingView-visning fra sin egen analyse. Widgetene leverer ikke en maskinell kursfeed til Trendfyr. Ingen reelle kursdata eller leverandørnøkler følger med repoet.

## Aktivering

1. Inngå eller bekreft avtale for historiske dagskurser, maskinell analyse, mellomlagring og visning til betalende medlemmer. Bekreft marked, instrument-ID, valuta, justeringer og eventuell begrensning på videreformidling.
2. Konfigurer `TRENDFYR_EOD_URL` i Vercel med HTTPS-adressen til den avtalte adapteren. `TRENDFYR_EOD_TOKEN` er valgfri server-side Bearer-token.
3. Test et marked i forhåndsvisning med minst én hel sluttdag og kontroller at kurser, selskapsnavn, datoer, historikk, scorer og dekning stemmer mot leverandøren. Verifiser PostgreSQL-tilkobling og responstid.
4. Sett en tilfeldig, sterk `CRON_SECRET` som sensitiv Vercel-variabel. Legg først da inn et daglig Vercel cron-jobboppsett for de dekkede markedene, f.eks. `{"path":"/api/prices-cron?market=no","schedule":"30 20 * * 1-5"}`. Vercel kjører cron i UTC. Kontroller tidspunkt, helligdager, eventuelle forsinkelser og planens kostnadsgrenser før aktivering. Ikke aktiver cron uten avtalt kilde.
5. Det beskyttede endepunktet returnerer marked, bekreftet dato, antall noteringer og om oppdateringen mislyktes. Et uautorisert kall får 403. Kall må sende `Authorization: Bearer <CRON_SECRET>`. Hemmeligheten skal aldri inn i Git.

Støttede markedskoder: no, se, dk, fi, is, ngm, senok, seeur, ngmeur. Valutamapping og tickerkatalog følger appen uendret.

## Testfase: Yahoo uten lisens

For en gratis testfase kan serveren hente daglige sluttkurser fra Yahoo Finance selv. Yahoo tillater ikke kommersiell bruk, så kilden skal byttes til en lisensiert leverandør før noen betaler for tilgang.

- Slå på med `TRENDFYR_EOD_SOURCE=yahoo` i Vercel. En satt `TRENDFYR_EOD_URL` går alltid foran.
- Dekker no, se, dk, fi og is. ngm, senok og EUR-listene får fortsatt ingen sentral kilde.
- Kurser fra dagens handelsdag tas bare med etter kl. 18 norsk tid. Mangler Yahoo sluttkursen i dagsbaren, brukes sluttkursen fra samme handelsdag i Yahoos metadata.
- Vercel Cron kjører `/api/prices-cron` hverdager kl. 17:15-17:55 UTC (18:15-18:55 norsk vintertid, 19:15-19:55 sommertid), og Oslo på nytt kl. 06:15 UTC morgenen etter som sikkerhetsnett. Krever `CRON_SECRET` i Vercel.
- Med Yahoo som kilde utløser ikke medlemmer egne oppdateringer når et snapshot finnes, så appen laster raskt. Cron står for oppdateringen.
- Testet mot Yahoo 17.12.2026: Oslo 285 av 286 aksjer på ca. 4 sekunder, Stockholm 727 av 727 på ca. 9 sekunder. Yahoo kan strupe skyservere; sjekk første kjøring i Vercel-loggen.

## Leverandørkontrakt

GET med `market=no&offset=0&limit=50`. Senere sider har også `asof` i format ÅÅÅÅ-MM-DD. Returner JSON med market, currency, asof, more (boolsk) og stocks. Hver aksje har t (katalogticker), n (navn), bars sortert stigende etter dato. Hver rad har [dato, høy, lav, slutt, volum, valgfri åpning]. Bruk dagskurser justert for kapitalhendelser, alle priser på samme skala som siste sluttkurs. Femtiraders sider unntatt siste, maks 3,9 MB aksjedata per svar, 60 MB per marked. Send ikke brukerdata til adapteren.

## Oppdateringsmotor

- Appen leser delt serverlager ved markedsåpning, ved manuell oppdatering og hver time i en synlig fane. Første side kan utløse oppdatering; andre samtidige kall i samme instans gjenbruker jobben. Nytt forsøk begrenses til én gang per time ved klientstyrte oppdateringer.
- Alle sider valideres før en ny versjon publiseres. Validering omfatter marked, valuta, katalogticker, gyldige og stigende handelsdatoer, OHLCV, fremtidige datoer, duplikater, konsistent sideversjon, minst 85 prosent av radene med asof som siste kursdato og minst 90 prosent av sist bekreftede dekning. Dette siste kravet garanterer ikke full markedskatalog: se faktisk dekning i appen.
- Scoring (modell v1.1) beregnes server-side for hver aksje med tilstrekkelig, avsluttet historikk. Aksjer med eldre siste kursdato får ingen aktuell score. Appen beregner fra samme kursserie og bruker samme modell. Testen sammenligner browser- og servermodellen.
- Sammen med hvert snapshot lagres et lite sammendrag i `price_summaries` (score, nivåer, toppliste og demoaksjene). `/api/score` og `/api/demo` leser bare dette, ikke kurshistorikken på flere MB per marked. Et snapshot uten sammendrag får det ved første kall.
- Versjonen (`snapshot`) beregnes av innholdet. Gir en ny kjøring samme kurser, beholdes versjonen.
- Appen lagrer siste bekreftede kurser i nettleseren (IndexedDB, `feed:<marked>`) og sender versjonen som `known`. Er den gjeldende, svarer serveren `unchanged` uten kursdata. Den lagrede kopien vises aldri før serveren har bekreftet tilgang og versjon, og slettes ved utlogging. Kontroller at avtalen med dataleverandøren tillater lokal lagring hos medlemmet.
- Ved feil beholdes forrige snapshot. Hver snapshot-versjon er uforanderlig under sideinnlasting. Tidligere versjoner ryddes opp ved etterfølgende oppdatering etter 48 timer. Ny jobb oppdaterer kun hvis dato/dekning ikke går tilbake.
- Oppdateringen har en samlet tidsgrense på 45 sekunder for datainnhenting. Leverandører som er tregere må levere ferdige snapshots via en raskere adapter.
- Uten kilde er filimport og TradingView-grafer tilgjengelig. Appen viser eksplisitt om kilden ikke er koblet til eller siste oppdatering feilet. Siste dato vises alltid; appens datokontroll bruker Oslo-tid kl. 19 og helg, ikke full børskalender.
- Historisk scoregraf er en rekonstruksjon med dagens modell på tilgjengelig historikk, ikke en logg over faktisk publiserte scorer.

## Lokal test

`npm test` bruker syntetiske data, lokalt SQLite-minne og simulerte Stripe-responser. Den berører ikke produksjonsdata, betalingskontoer eller eksterne datakilder. `npm run build` bygger den offentlige siden uten medlemsmodell. Reell feed og betalt medlemstest må utføres før aktivering av dataleverandøren.

Følg kursfil leser en lokal JSON-fil på nytt ved endring mens fanen er åpen i støttede nettlesere. Filen må velges på nytt etter omlasting. Nettleseren må ha tilgang, og en ekstern kilde må oppdatere filen. Ingen kursfiler skal legges i Git.
