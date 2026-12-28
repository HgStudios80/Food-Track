# Food Tracking: progetto

Approvato il 28 dicembre 2026.

## Scopo
App Android personale per seguire il piano della nutrizionista: kcal del giorno, percentuali dei macro, progressi fisici dalle BIA. La repo è pubblica: nessun dato personale nel codice, nei test o nei documenti.

## Che cosa fa
- **Oggi**: pasti del piano per il giorno della settimana. Si spunta un alimento, si sceglie una sostituzione prevista, si cambiano i grammi, si aggiungono cibi liberi.
- **Acqua** (aggiunta su richiesta): in Oggi, pulsanti da 500 e 750 ml, quantità libera, annulla l'ultima; grafico dei litri al giorno.
- **Grafici**: kcal e percentuali dei macro per giorno, 7 e 30 giorni.
- **Fisico**: misure BIA (peso, massa grassa, magra, muscolare, acqua, angolo di fase, metabolismo basale) con grafico ed elenco.
- **Piano**: modifica di pasti, alimenti, sostituzioni; obiettivi calcolati dal piano o inseriti a mano.
- **Importazione** di un file con piano e BIA, backup cifrato, CSV.

## Regole
- L'obiettivo automatico è la somma del piano del giorno. Se il giorno ha un pasto libero, è la media dei giorni senza pasto libero.
- Il diario salva i valori nutrizionali del momento: modificare un alimento non cambia lo storico.
- I valori per 100 g inclusi sono medie indicative e si possono modificare.
- Nessun giudizio sul superamento dell'obiettivo: solo numeri. Nessuna indicazione medica.

## Sicurezza
- Archivio cifrato AES-256-GCM. La chiave dati è casuale ed è protetta da PIN (PBKDF2-SHA256, 600.000 iterazioni) insieme a un segreto custodito da Android Keystore.
- Impronta facoltativa: la chiave dati è salvata in Keystore e richiede BiometricPrompt a ogni lettura.
- Attesa crescente dopo 5 PIN errati. Blocco dopo un periodo in background. Anteprima nascosta nelle app recenti.
- Niente permesso INTERNET, niente backup cloud o trasferimento automatico (la chiave Keystore non si trasferisce: si usa il backup con password).
- CSP senza script o stili inline. File importati limitati e ricostruiti campo per campo.

## Approcci
1. **Capacitor come Training Track** (scelto): riusa struttura, stile e CI già collaudati.
2. Kotlin nativo: più integrato, ma tutto da rifare.

## Fuori dalla prima versione
Codice a barre, ricerca online, iPhone, sincronizzazione.
