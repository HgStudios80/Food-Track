# Sicurezza

## Segnalare una vulnerabilità
Non aprire una issue pubblica: usa **Security → Report a vulnerability** in questo repository. Riceverai una risposta entro 7 giorni. Riceve correzioni solo l'ultima versione.

## Come sono protetti i dati
| Rischio | Protezione |
|---|---|
| Copia dell'archivio dal telefono | AES-256-GCM. Chiave dati casuale, protetta da PIN (PBKDF2-SHA256, 600.000 iterazioni) insieme a un segreto in Android Keystore |
| Tentativi sul PIN | Almeno 6 cifre, PIN banali rifiutati, attesa crescente dopo 5 errori |
| Impronta | La chiave è in Keystore e richiede BiometricPrompt a ogni lettura; si invalida se cambiano le impronte registrate |
| Telefono lasciato aperto | Blocco dopo un tempo scelto dall'utente; anteprima nascosta nelle app recenti |
| Invio di dati in rete | Permesso `INTERNET` assente (controllato in CI) e Content Security Policy senza domini esterni |
| Backup cloud | Disattivato, come il trasferimento automatico tra telefoni |
| File importati ostili | Limite di 20 MB, dati ricostruiti campo per campo, testo sempre con escape |
| CSV aperti in un foglio di calcolo | Le celle che sembrano formule vengono neutralizzate |
| Dipendenze e CI | `npm audit`, Dependabot, azioni fissate per SHA, permessi minimi, checksum dell'APK |

## Limiti noti
- Un telefono già compromesso (root, malware con accesso allo schermo) può leggere i dati mentre l'app è sbloccata.
- I CSV non sono cifrati. I backup valgono quanto la password scelta.
- PIN dimenticato e nessun backup: i dati non si recuperano.
