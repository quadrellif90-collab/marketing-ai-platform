# Memoria operativa di Studio55

## 10 dicembre 2026 · Assistente AI e passaggio al PC

Implementati piani marketing, memoria per azienda, revisioni e passaggio di testo e foto al laboratorio. La funzione Appwrite usa la tabella privata `studio-ai-tasks` nel database `studio55-mirror`. La tabella ha indice su `studio` e nessun permesso pubblico. I test coprono convalida, cronologia, autorizzazione e reinvio dello stesso task.

L’Appwrite pubblico ha attivato il commit `4d43f68`. Chromium ha verificato su un’azienda di prova l’avvio su mobile, la creazione di un piano, la lettura delle decisioni dopo il reload, la ricezione di un’immagine di prova e il passaggio al laboratorio. La suite Node comprende 32 test superati. Il lavoro ordinario si riprende da `lavoro-offline`.

Le foto usano Stable Diffusion WebUI sul PC. Il modello si installa separatamente. La risposta del motore fotografico è stata simulata nei test browser. L’account Desktop Commander `DESKTOP-STOSU0D` risultava offline e il clone sul PC resta aperto. La guida di configurazione è nel README.

Per il prossimo incarico aggiorna questo registro indicando risultati, verifica effettiva, dipendenze aperte e revisioni interessate.

## 10 dicembre 2026 · Foto direttamente nell’Assistente

Aggiunti il comando per generare solo la foto e il flusso piano più foto. Il provider online è AI Horde gratuito, con selezione modello, coda nello Studio e demo anonima esplicita. Le alternative locali sono Stable Diffusion e LocalAI. Il browser invia al provider il solo prompt fotografico. I test coprono consenso, protocollo, ricezione dell’immagine e passaggio nel laboratorio.

La produzione Appwrite esegue `c815ab2`. Chromium ha verificato entrambi i comandi e il trasferimento della foto al laboratorio con una risposta campione. Una richiesta reale è stata accettata da AI Horde e la sua posizione in coda è apparsa nella dashboard Appwrite. Alla chiusura del collaudo la richiesta anonima era ancora in attesa. La suite Node comprende 33 test superati.
