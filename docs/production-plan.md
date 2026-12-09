# Plan: Gjøre appen klar for bruk (P-steg)

Status 4. desember 2026:

- Alarmen har ringt en hel natt på telefonen.
- Alarmen ringer etter en restart, også før telefonen er låst opp.
- Alarmen stopper av seg selv etter 15 minutter.

Fase A gjør appen trygg å bruke selv. Fase B trengs bare for Google Play. Ta ett
steg om gangen, og test hvert steg på telefonen før du går videre.

---

## Fase A: Trygg for deg selv (omtrent 4–5 dager)

### P1: Test ukealarmer på telefonen

- Lag en alarm som bare ringer i dag og i morgen. La den ringe begge dagene.
- Sjekk at den **ikke** ringer en dag som ikke er valgt.
- **Hvorfor:** Dette er ikke testet på ekte telefon. En feil her betyr at du
  ikke blir vekket.

### P2: Fjern bryterne som ikke gjør noe

- Disse innstillingene gjør ingenting i dag: **Sound**, **Vibration**, **Push
  Notifications** og **Background Mode**.
- Fjern dem, eller la dem virke. Det enkleste er å fjerne dem.
- **Export** og **Import** viser bare «coming soon». Fjern dem til de er laget.
- **Hvorfor:** En bryter som ikke virker, gir falsk trygghet.

### P3: Rett tidsvelgeren

- Feil fra `todos.js`: tidsvelgeren setter ikke alltid tiden du valgte.
- Finn ut når det skjer, rett feilen, og sjekk at tiden på alarmen blir den du
  valgte.
- **Hvorfor:** Feil tid er like ille som ingen alarm.

### P4: Pen alarmskjerm

- Skjermen som kommer opp når alarmen ringer, har grå standardknapper.
- Gi den samme Nothing-stil som widgeten: svart bakgrunn, klokkeslett i
  prikkskrift og store, tydelige knapper.
- Gjør **Stop** vanskeligere å treffe ved et uhell enn **Snooze**, for eksempel
  ved at du må sveipe.

### P5: Fokustimeren

- Pomodoro-timeren teller bare mens appen er åpen, og ringer ikke når den er
  lukket.
- La den bruke den samme timeren som fanen **Timer**, eller fjern den.

### P6: Dashboardet

- Mørk modus ser ikke bra ut på dashboardet. Gå gjennom farger og kontrast.
- «Focus session tracking coming soon» er bare tekst. Bytt det ut med et kort
  som viser fokustimeren og åpner fanen **Focus** når du trykker på det.

### P7: Alarmer på dato

- Som i Nothing sin klokke-app: en alarm som ringer på én bestemt dato, for
  eksempel 24. desember kl. 07:00.
- Native: `AlarmSpec` får et valgfritt felt `date`. `nextTrigger` bruker datoen
  når den er satt. Alarmen skrus av etter at den har ringt, slik engangsalarmer
  gjør i dag.
- JS: Legg til datovelger i skjermen for ny alarm og redigering. Vis datoen i
  lista og i widgeten.
- **Test:** Sett en alarm i morgen på en bestemt tid, og sjekk at den ikke
  ringer i dag.

### P8: Små feil fra `todos.js`

- Navigasjonslinja følger ikke mørk og lys modus.
- Knapper som bare er tekst, ser ikke ut som knapper.

---

## Fase B: Klar for Google Play (omtrent 1–2 uker)

### P9: Oppgrader Android-versjonen appen bygger for

- Appen bygger nå for Android 14 (`targetSdkVersion` 34). Play krever en nyere
  versjon.
- Oppgrader, og test alt på nytt: alarm, snooze, restart, fullskjerm og timer.
  Nye Android-versjoner endrer ofte reglene for alarmer og bakgrunnstjenester.
- **Ferdig 7. desember 2026:** appen bygger for Android 16 (API 36) og er
  installert på telefonen.

### P10: Egen signeringsnøkkel

- Appen er nå signert med en midlertidig utviklernøkkel.
- Lag en egen nøkkel, og ta sikkerhetskopi av den.
- Bruk Play App Signing.
- Bygg en `.aab`-fil i stedet for `.apk`.
- **Ferdig 7. desember 2026:**
  - Opplastingsnøkkelen ligger i `~/.android-keys/alarm-upload.jks`. Nøkkelen
    og passordet ligger også i 1Password: «Alarm app upload key».
  - Bygg for Play med `scripts/build-play-bundle.sh`. APK-er til telefonen
    bruker fortsatt utviklernøkkelen, så `pm install -r` virker som før.
  - Med Play App Signing kan Google gi deg en ny opplastingsnøkkel hvis du
    mister denne.
  - Når du går over til Play-versjonen, må den gamle appen avinstalleres.
    Eksporter alarmene først, og importer dem etterpå.

### P11: Krasj på iPhone og web

- Alarmkoden finnes bare for Android, så appen krasjer ved oppstart på iPhone og
  web.
- Velg én løsning: stopp bygging for iPhone og web, eller la appen vise «Bare
  for Android».

### P12: Begrunnelser for tillatelser

Google krever skjemaer for tre ting appen bruker:

- **Eksakte alarmer** (`USE_EXACT_ALARM`): Godkjent for vekkerklokker. Skriv at
  appen er en vekkerklokke.
- **Fullskjerm** (`USE_FULL_SCREEN_INTENT`): Godkjent for alarmer.
- **Bakgrunnstjeneste for lyd** (`mediaPlayback`): Krever en forklaring, og
  kanskje en kort video av alarmen som ringer.

### P13: Personvern

- Skriv en personvernerklæring. Den kan være kort, fordi appen ikke sender data
  noe sted. Den må ligge på en nettside.
- Fyll ut Googles skjema om datasikkerhet. Svar at appen ikke samler inn data.

### P14: Varsler om krasj

- Legg til en tjeneste som rapporterer krasj, for eksempel Sentry. Da får du
  vite om alarmen svikter hos andre.
- Personvernerklæringen må nevne denne tjenesten.

### P15: Automatiske tester

- Test `nextTrigger` i Kotlin, fordi den regner ut når alarmen skal ringe, og er
  lett å gjøre feil i. Dekk ukedager, midnatt, sommertid og vintertid.
- Test JS-koden som gjør om «07:30» og dager til tall.

### P16: Butikksiden

- Ikon, skjermbilder, kort beskrivelse og lang beskrivelse.
- Last opp til **intern test** først, deretter **lukket test**. Nye
  utviklerkontoer må ha en lukket test med flere testere i 14 dager før appen
  kan publiseres.

---

## Fase C: Oppgrader Expo (fra 52 til 58)

Appen er seks Expo-versjoner bak. Jo lenger vi venter, jo vanskeligere blir
det. Ta én versjon om gangen, og test på telefonen etter hver.

### E0: La Expo lage `android/`-mappa selv

- I dag er `android/` redigert for hånd. Da må endringene gjøres på nytt ved
  hver oppgradering.
- Flytt de fire endringene til `app.json` og en liten config-plugin:
  - SDK 36: `expo-build-properties`.
  - Tillatelser som fjernes: `android.blockedPermissions`.
  - Opplastingsnøkkelen: en plugin i `plugins/`.
  - Lenkeadressen er allerede i `app.json`.
- Sjekk: `npx expo prebuild --clean` skal gi samme app som før. Sammenlign
  tillatelser og signering i den ferdige APK-en.

### E1–E6: Én Expo-versjon om gangen

For hver versjon, 53, 54, 55, 56, 57 og 58:

1. Les hva som er endret i versjonen (Expo sin changelog).
2. `npx expo install expo@^<versjon> --fix`, så `npx expo prebuild --clean`.
3. Rett feil: `npx tsc`, de 15 enhetstestene og bygg.
4. Test i emulatoren, og så på telefonen:
   - alarm, snooze og stopp, også med låst skjerm
   - timer og fokustimer
   - widget og themes
5. Commit. Hvis noe går galt, gå tilbake bare ett steg.

Kjente store endringer:

- **53:** React 19, og den nye arkitekturen er standard.
- **54:** React Native 0.81. `expo-file-system` får nytt API, så
  `lib/backup.ts` må endres. Reanimated 4 trenger `react-native-worklets`.
- **55:** Den gamle arkitekturen er helt borte.

Etterpå: oppgrader hver gang det kommer en ny Expo-versjon, omtrent to ganger
i året. Da tar det et par timer i stedet for dager.

## Senere (ikke nødvendig)

- En ekstra widget i vanlig Android-stil (Material You) for telefoner som ikke
  er Nothing. Den bruker systemfargene fra bakgrunnsbildet og vanlig skrift i
  stedet for prikkskrift. Begge widgetene ligger i widgetlista, så brukeren
  velger selv.
- Volumknappene stopper eller slumrer alarmen. Etter en restart vises **Stop**
  først når PIN-koden er tastet, mens lyden kommer før. Test først om knappene
  virker før opplåsing.
- Velge egen alarmlyd.
- Velge snooze-lengde.
- Oversettelse til norsk (i18n).
- Låse telefonen i 10 minutter etter at alarmen har ringt, så du ikke begynner å
  sjekke e-post.
- Sikkerhet (fra sjekken 7. desember 2026, lav risiko):
  - 179 sårbarheter i avhengigheter. Alle ligger i byggeverktøy på PC-en
    (Expo CLI, Metro, Babel), ikke i appen. Fikses ved å oppgradere Expo.
  - Appen på telefonen er signert med `debug.keystore` fra det offentlige
    repoet. Det forsvinner når du går over til Play-versjonen.
  - Native-koden logger alarmnavn med `Log.d`. Bare `adb` kan lese loggen.

## Kjente begrensninger

- Widgeten viser ikke noe før telefonen er låst opp etter en restart. Det er en
  grense i Android.
