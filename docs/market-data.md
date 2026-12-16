# Daglig kursgrunnlag

Konfigurer TRENDFYR_EOD_URL med HTTPS-adressen til en leverandøradapter som tillater analyse og visning til betalende medlemmer. TRENDFYR_EOD_TOKEN er en valgfri Bearer-token på serveren. Ingen nøkler i klienten. Uten kilde er filimport og grafmoduler tilgjengelige.

Appen spør ved markedsåpning i appen, hver time i en synlig fane og ved manuell oppdatering. Dette er klientstyrt oppdatering. Ekstern innsamling må skje hos leverandøren eller i adapteren.

GET med market=no, offset=0, limit=50. Senere sider har samme asof i format ÅÅÅÅ-MM-DD. Returner JSON med market, currency, asof, more (boolsk) og stocks. Hver aksje har t (katalogticker), n (navn), bars sortert stigende etter dato. Hver rad har [dato, høy, lav, slutt, volum, valgfri åpning]. Bruk daglige data justert for kapitalhendelser, med alle priser på samme skala som siste sluttkurs. Femtiraders sider unntatt siste, mindre enn 3,9 MB aksjedata per svar. Returner bare godkjente instrumenter og visningsfelt. Ikke send brukerinformasjon til datakilden.

Kontroller at siste handelsdag stemmer, og at tidssone, selskapshendelser, børs, noteringsvaluta og prisrettigheter er avklart før aktivering. Dagens kontroll bruker Oslo-tid kl. 19 og helg. Børsspesifikke helligdager er ikke lagt inn. Filer som er eldre enn den åpne filen eller mangler mer enn 10 prosent av tidligere radantall stoppes ved automatisk oppdatering. Ved samme dato kan man hente rettelser manuelt.

Følg kursfil leser en lokal JSON-fil på nytt ved endring mens fanen er åpen i støttede nettlesere. Filen må velges på nytt etter omlasting. Nettleseren må ha tilgang, og en ekstern kilde må oppdatere filen. Ingen kursfiler skal legges i Git.
