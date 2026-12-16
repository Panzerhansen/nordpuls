# Daglig kursgrunnlag

Konfigurer TRENDFYR_EOD_URL med HTTPS-adressen til en leverandøradapter som tillater analyse og visning til betalende medlemmer. TRENDFYR_EOD_TOKEN er en valgfri Bearer-token på serveren. Ingen nøkler i klienten. Uten kilde er filimport og grafmoduler tilgjengelige.

Appen spør ved markedsåpning i appen, hver time i en synlig fane og ved manuell oppdatering. Dette er klientstyrt oppdatering. Ekstern innsamling må skje hos leverandøren eller i adapteren.

GET med market=no, offset=0, limit=50. Senere sider har samme asof i format ÅÅÅÅ-MM-DD. Returner JSON med market, currency, asof, more (boolsk) og stocks. Hver aksje har t (katalogticker), n (navn), bars sortert stigende etter dato. Hver rad har [dato, høy, lav, slutt, volum, valgfri åpning]. Bruk daglige data justert for kapitalhendelser, med alle priser på samme skala som siste sluttkurs. Femtiraders sider unntatt siste, mindre enn 3,9 MB aksjedata per svar. Returner bare godkjente instrumenter og visningsfelt. Ikke send brukerinformasjon til datakilden.

Kontroller at siste handelsdag stemmer, og at tidssone, selskapshendelser, børs, noteringsvaluta og prisrettigheter er avklart før aktivering. Dagens kontroll bruker Oslo-tid kl. 19 og helg. Børsspesifikke helligdager er ikke lagt inn. Filer som er eldre enn den åpne filen eller mangler mer enn 10 prosent av tidligere radantall stoppes ved automatisk oppdatering. Ved samme dato kan man hente rettelser manuelt.

Følg kursfil leser en lokal JSON-fil på nytt ved endring mens fanen er åpen i støttede nettlesere. Filen må velges på nytt etter omlasting. Nettleseren må ha tilgang, og en ekstern kilde må oppdatere filen. Ingen kursfiler skal legges i Git.


## Sentral kursdatabase (ny, valgfri)

Det eksisterende HTTPS-adaptergrensesnittet beholdes. Alternativt kan Trendfyr
hente godkjente EOD-øyeblikksbilder fra den eksisterende PostgreSQL-databasen.
Det kreves ikke en separat offentlig kurstjeneste. Appens medlemskontroll
og paginering på 50 instrumenter beholdes.

1. Avklar skriftlig med leverandøren at lisensen omfatter kommersiell analyse,
   historielagring og visning til betalende medlemmer. EODHD er en mulig adapter,
   ikke en allerede kjøpt tjeneste. Verifiser faktiske instrumenter, børs og
   valuta ved hjelp av leverandørens instrumentliste. Ikke gjett suffikser.
2. Opprett en privat JSON-fil per marked med Trendfyr-ticker som nøkkel og
   verifisert SYMBOL.EXCHANGE som verdi. Katalogen ligger i index.html.
   Importen krever minst 85 % av katalogens instrumenter. Minst 90 % av de
   importerte instrumentene må ha siste sluttkurs fra forventet handelsdag.
3. Kjør på en privat worker med Node 24 og installerte npm-avhengigheter.
   Legg DATABASE_URL (samme database som appen), EODHD_API_TOKEN og
   TRENDFYR_EOD_LICENSE_CONFIRMED=yes i workerens hemmelige miljøkonfigurasjon.
   Ikke legg nøkler, mappings eller kursfiler i Git.
4. Etter at leverandøren har bekreftet ferdige sluttkurser, kjør f.eks.:

   ```sh
   node scripts/publish-eod.mjs no 2026-12-15 /private/verified-no.json
   ```

   Datoen er et eksempel. Worker kan planlegges én gang per børsdag etter
   bekreftet leverandørtidspunkt, f.eks. på kveldstid i Europe/Oslo med dato
   fra børsens kalender. Helligdager skal hoppes over. Ingen cron er aktivert
   av denne PR-en. En manglende eller feilaktig sluttkurs stopper hele
   publiseringen; forrige gyldige øyeblikksbilde beholdes.
5. Før produksjonsbruk: kjør mot en separat testdatabase med lisensiert
   data, kontroller dekning, graf, faktisk siste sluttkurs og scorene.
   Sett TRENDFYR_EOD_DATABASE=1 på appserveren først etter verifisering.
   Denne innstillingen prioriteres over den gamle URL-adapteren. Fjern
   innstillingen for å gå tilbake, uten å endre medlemskontroll.

Historien reimporteres (opptil 756 observasjoner) hver gang, fordi justert
historie kan endres ved kapitalhendelser. Priser justeres for splitt og
utbytte og skaleres til siste rå sluttkurs. Volum er splittjustert av
leverandøren og beholdes uendret. Historisk pris × volum basert på denne
serien er et likviditetsestimat, ikke faktisk historisk omsetning. Se
https://eodhd.com/help/methodology og
https://eodhd.com/financial-apis/api-for-historical-data-and-volumes.

Hvert markedsbilde blir synlig atomisk per dato, og senere sider leser
samme dato selv om en nyere import blir publisert mellom sidekall. En
identisk repetisjon er tillatt; endringer til allerede publisert dato
avvises inntil vi innfører versjonering av pagineringsprotokollen. Det
kreves også oppryddingspolicy for eldre bilder før langvarig drift.

Kjør lokale tester uten hemmeligheter, ekte kursdata eller Stripe-betaling:

```sh
node --test tests/market-data.test.mjs tests/members.test.mjs
node build.mjs
```

Testene av databaseprotokollen bruker en in-memory testdobbel, ikke en
PostgreSQL-instans. Det må testes i staging før aktivering.

Med en separat PostgreSQL-testdatabase kan den faktiske SQL-protokollen
testes ved å sette TRENDFYR_TEST_DATABASE_URL og kjøre
`node --test tests/market-data.postgres.test.mjs`. Testen oppretter og
fjerner et separat, tilfeldig navngitt skjema; bruk aldri produksjons-URL.
