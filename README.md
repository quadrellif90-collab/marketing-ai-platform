# Studio55

**Marketing AI Platform**

Piattaforma commerciale privata per più aziende e settori. Il primo workspace è Spiaggia 55 Bellaria. L’applicazione usa Cloudflare Workers e il progetto Supabase Studio55 Platform in Francoforte.

- [Laboratorio campagne su Appwrite](https://studio55.fra.appwrite.run/laboratorio/)
- [Indirizzo principale su Cloudflare](https://studio55.quadrellif90.workers.dev/studio)
- [Interfaccia precedente su Appwrite](https://studio55.fra.appwrite.run/studio)
- [Istruzioni per gli agenti](AGENTS.md)
- [Esercizio, collaudo e ripristino](docs/operations.md)
- [Roadmap e stato](docs/roadmap.md)

GitHub conserva i sorgenti e la cronologia. Il laboratorio nativo si rilascia nella funzione Appwrite esistente. Cloudflare continua a ospitare lo Studio precedente durante la transizione.

## Sviluppo

### Riprendere da un PC o da un altro agente

Da un computer con accesso al repository privato, clona il ramo di lavoro prima di scollegarti.

```sh
git clone --branch lavoro-offline https://github.com/quadrellif90-collab/marketing-ai-platform.git Studio55
cd Studio55
```

Per una copia già presente usa `git switch lavoro-offline` e `git pull --ff-only` mentre sei online. Salva il lavoro offline con commit locali. Al ritorno della rete, pubblica i commit sul ramo con `git push origin lavoro-offline`, quindi integra le modifiche in `main` attraverso il normale flusso di revisione. Se il ramo è divergente, riconcilia la cronologia prima del push.

L’agente che riprende il progetto parte da `main`, legge [AGENTS.md](AGENTS.md) e consulta la [roadmap](docs/roadmap.md) per distinguere il rilascio confermato dalle operazioni ancora aperte. I segreti vanno assegnati dai rispettivi ambienti Cloudflare, Supabase e Appwrite. Per avviare i test offline prepara Node.js, le dipendenze e Chromium quando sei connesso.

Usa Node.js 24. Esegui `npm ci`, `npm run check`, `npm test` e `npx playwright install chromium` seguito da `npm run test:e2e`. La prova browser locale usa dati sintetici e un server locale. `tests/database.sql` esercita le policy sul database Supabase dentro una transazione con rollback.

Per avviare il Worker in locale usa Wrangler con `SUPABASE_URL` e `SUPABASE_PUBLISHABLE_KEY` di un progetto di test. `/health` espone la revisione, `/mcp` serve richieste JSON-RPC con un token Supabase e `/p/<slug>` espone le campagne attive.

Sul Worker condiviso, i titolari possono gestire modelli e profili in **Amministrazione → Integrazioni**. Le istruzioni operative descrivono l’attivazione della pubblicazione diretta da [Facebook e Instagram](docs/operations.md#pubblicazione-diretta-da-facebook-e-instagram) e da [LinkedIn](docs/operations.md#pubblicazione-diretta-da-un-profilo-linkedin).

Licenza proprietaria. Consulta [LICENSE](LICENSE).
