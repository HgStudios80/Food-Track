# Conformità: privacy e sicurezza

Valutazione del 28 dicembre 2026, sulla base di quella di Training Track. Non è una consulenza legale.

| Norma | Si applica? | Cosa è stato fatto |
|---|---|---|
| **GDPR** (Reg. UE 2016/679) | L'uso personale rientra nell'esenzione domestica e lo sviluppatore non tratta dati. Le misure del corpo sono comunque dati sulla salute (art. 9). | Privacy by design (art. 25): dati solo locali e cifrati, nessun permesso di rete. Informativa, rettifica, portabilità in CSV, cancellazione singola e totale. |
| **Cyber Resilience Act** (Reg. UE 2024/2847) | No finché l'app è open source e non monetizzata. | Canale di segnalazione, dipendenze monitorate, azioni CI fissate, checksum dell'APK. |
| **Data Act, NIS2** | No: non è un prodotto connesso né un'organizzazione di settore essenziale. | Esportazione in formato aperto. |
| **Dispositivi medici** (Reg. UE 2017/745) | No, purché non faccia diagnosi o promesse mediche. | Avviso nell'app; solo somme e grafici, nessuna interpretazione. |

## Dati personali e questa repo
La repo è pubblica. Piani alimentari, BIA e backup non vanno mai caricati, nemmeno in issue o test: `.gitignore` esclude PDF ed esportazioni.
Se succede: rimuovere subito il file, riscrivere la cronologia, valutare la notifica al Garante entro 72 ore se riguarda altre persone (artt. 33-34) e annotare l'accaduto in privato.

## Da rivalutare se
si aggiungono rete, sincronizzazione, account, monetizzazione, dati di altre persone o funzioni che interpretano i dati in senso medico.
