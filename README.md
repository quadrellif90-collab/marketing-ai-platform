# Studio55

**Marketing AI Platform**

Piattaforma commerciale per più aziende. Il primo workspace è Spiaggia 55 Bellaria. L’applicazione usa Appwrite Free a Francoforte per accesso, aziende, campagne e hosting.

- [Apri Studio55](https://studio55.fra.appwrite.run/laboratorio/)
- [Recupera le bozze dal vecchio indirizzo Studio55](https://studio55.quadrellif90.workers.dev/recupero-offline)
- [Campagne pubbliche di Spiaggia 55 Bellaria](https://studio55.fra.appwrite.run/laboratorio/p/spiaggia-55-bellaria)
- [Istruzioni per gli agenti](AGENTS.md)
- [Esercizio, collaudo e ripristino](docs/operations.md)
- [Roadmap e stato](docs/roadmap.md)

Accedi con il tuo account Appwrite. Per i titolari migrati da Supabase vale la password precedente. Dalla vista Oggi puoi aprire campagne, calendario e listino. Puoi creare campagne con varianti di testo e grafiche JPG, pubblicare pagine con richieste di prenotazione e lavorare sulle bozze offline. Ollama e LM Studio elaborano il testo dal dispositivo. OpenRouter Free usa una chiave personale e il solo router gratuito. Con ChatGPT o un altro servizio online puoi copiare il brief e riportare la risposta in Studio55.

### Assistente AI

Apri **Assistente AI** nel workspace. Da un incarico produce strategia, azioni, metriche, testo e direzione fotografica. Ogni piano completato online entra nella memoria aziendale. Seleziona un piano salvato per riprenderlo, oppure salva una revisione per registrare il testo e le decisioni aggiornati. Puoi trasferire testo e foto al laboratorio prima di pubblicare.

Il percorso di base funziona con la bozza guidata. Ollama e LM Studio supportano modelli locali. OpenRouter Free usa la chiave personale. Per creare foto da testo avvia [Stable Diffusion WebUI](https://github.com/AUTOMATIC1111/stable-diffusion-webui) sul PC con `--api --cors-allow-origins https://studio55.fra.appwrite.run,http://127.0.0.1:3000`. Usa un modello fotografico già installato e mantieni il servizio su `127.0.0.1:7860`. Il browser può chiedere accesso al servizio locale. Una foto può richiedere diversi minuti sul PC.

GitHub conserva i sorgenti e la cronologia. Il rilascio usa la funzione Appwrite esistente. Cloudflare mantiene i vecchi link e il recupero dal dispositivo. Il database precedente su Supabase è stato sospeso e resta disponibile per il recupero amministrativo.

## Sviluppo

### Riprendere da un PC o da un altro agente

Da un computer con accesso al repository privato, clona il ramo di lavoro prima di scollegarti.

```sh
git clone --branch lavoro-offline https://github.com/quadrellif90-collab/marketing-ai-platform.git Studio55
cd Studio55
```

Per una copia già presente usa `git switch lavoro-offline` e `git pull --ff-only` mentre sei online. Salva il lavoro offline con commit locali. Al ritorno della rete, pubblica i commit sul ramo con `git push origin lavoro-offline`, quindi integra le modifiche in `main` attraverso il normale flusso di revisione. Se il ramo è divergente, riconcilia la cronologia prima del push.

### Avviare Studio55 sul PC

Usa Git e Node.js 24. Esegui `npm ci` una prima volta con la rete disponibile. Il server locale usa il codice del ramo corrente.

```sh
npm run dev
```

Apri [Studio55 locale](http://127.0.0.1:3000/laboratorio/). L’anteprima della schermata iniziale si avvia anche offline. Per usare accesso, aziende e campagne Appwrite, copia `.env.example` in `.env.local` e compila `APPWRITE_LOCAL_KEY`. Crea la chiave nel progetto Appwrite con gli scope `rows.read`, `rows.write` e `sessions.write`. La chiave resta sul tuo PC, e il server accetta connessioni solo da quel PC. Con il progetto `studio55` le modifiche della dashboard locale operano sui dati reali dell’azienda selezionata. Usa un’azienda di prova per lo sviluppo. La PWA di produzione mantiene il suo flusso di bozze offline.

Prima del rilascio, esegui `npm run check`, `npm test` e `npx playwright install chromium` seguito da `npm run test:e2e`. Dopo aver ottenuto le dipendenze, puoi ripetere i test offline. L’agente che riprende il progetto parte da `main` e legge [AGENTS.md](AGENTS.md).

### Pubblicare direttamente su Appwrite

Per il rilascio usa una chiave diversa in `APPWRITE_DEPLOY_KEY`, con scope `functions.read` e `functions.write`. Dalla copia locale allineata al commit da distribuire, esegui `npm run deploy:appwrite` e confronta la revisione con [health](https://studio55.fra.appwrite.run/health). GitHub conserva il sorgente. Il Cloud di Codex o ChatGPT è facoltativo per l’intero flusso.

Licenza proprietaria. Consulta [LICENSE](LICENSE).
