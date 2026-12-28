# Food Tracking

App Android per seguire un piano alimentare: kcal, percentuali dei macro e progressi fisici. I dati restano sul telefono, cifrati. L'app non usa Internet.

## Funzioni
- **Oggi**: spunti i pasti del piano, scegli una sostituzione, cambi i grammi o aggiungi altri cibi
- **Acqua**: pulsanti da 500 e 750 ml, quantità libera e annulla
- **Grafici**: kcal, percentuali dei macro e acqua su 7 o 30 giorni
- **Fisico**: peso, massa grassa e magra, acqua, angolo di fase e altri valori BIA nel tempo
- **Piano**: pasti per giorno della settimana, con sostituzioni; obiettivi automatici o manuali
- **Alimenti**: circa 80 inclusi con valori medi indicativi, tutti modificabili, più i tuoi
- PIN, impronta, backup cifrato, esportazione CSV

## Installazione
1. Scarica `Food-Tracking.apk` dalla release **latest** e aprilo sul telefono (Android 8 o successivo).
2. Consenti l'installazione da questa origine quando Android lo chiede.
3. Crea il PIN e importa un file, oppure crea il piano a mano.

Crea ogni tanto un backup da Impostazioni: disinstallare l'app elimina i dati.

## Firma dell'APK
Gli aggiornamenti si installano solo se ogni versione ha la stessa firma. La release viene pubblicata solo se in *Settings → Secrets and variables → Actions* ci sono:
- `ANDROID_KEYSTORE_B64`: file PKCS12 della chiave, in base64
- `ANDROID_KEYSTORE_PASSWORD`: la sua password

## Formato del file da importare
```json
{ "kind": "food-tracking-data", "v": 1,
  "plan": [ [ { "n": "Colazione", "free": false, "items": [ { "f": "yogurt-intero", "g": 200, "alts": [ { "f": "kefir", "g": 280 } ] } ] } ] ],
  "body": [ { "d": "2026-01-15", "w": 70, "fm": 10, "ffm": 60 } ] }
```
`plan` contiene 7 giorni, da lunedì. I codici degli alimenti sono in `web/js/foods.js`.

## Sviluppo
`npm ci`, `npm test`, `npm run sync`, poi `cd android && ./gradlew assembleDebug`. L'interfaccia è in `web/`, senza framework.

Vedi [sicurezza](SECURITY.md), [conformità](docs/COMPLIANCE.md) e [licenza MIT](LICENSE).
