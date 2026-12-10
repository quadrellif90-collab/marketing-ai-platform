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

GitHub conserva i sorgenti e la cronologia. Il rilascio usa la funzione Appwrite esistente. Cloudflare mantiene i vecchi link e il recupero dal dispositivo. Il database precedente su Supabase è stato sospeso e resta disponibile per il recupero amministrativo.

## Sviluppo

### Riprendere da un PC o da un altro agente

Da un computer con accesso al repository privato, clona il ramo di lavoro prima di scollegarti.

```sh
git clone --branch lavoro-offline https://github.com/quadrellif90-collab/marketing-ai-platform.git Studio55
cd Studio55
```

Per una copia già presente usa `git switch lavoro-offline` e `git pull --ff-only` mentre sei online. Salva il lavoro offline con commit locali. Al ritorno della rete, pubblica i commit sul ramo con `git push origin lavoro-offline`, quindi integra le modifiche in `main` attraverso il normale flusso di revisione. Se il ramo è divergente, riconcilia la cronologia prima del push.

L’agente che riprende il progetto parte da `main`, legge [AGENTS.md](AGENTS.md) e consulta la [roadmap](docs/roadmap.md) per distinguere il rilascio confermato dalle operazioni ancora aperte. Configura i segreti del rilascio nativo in Appwrite. Per avviare i test offline prepara Node.js, le dipendenze e Chromium quando sei connesso.

Usa Node.js 24. Esegui `npm ci`, `npm run check`, `npm test` e `npx playwright install chromium` seguito da `npm run test:e2e`. La prova browser locale usa dati sintetici e un server locale. `tests/database.sql` esercita le policy sul database Supabase dentro una transazione con rollback.

Lo script `scripts/deploy-appwrite.mjs` prepara e pubblica il rilascio nativo. Verifica la revisione con [health](https://studio55.fra.appwrite.run/health). Le istruzioni per il Worker Supabase precedente sono nella guida operativa.

Licenza proprietaria. Consulta [LICENSE](LICENSE).
