# Studio55

**Marketing AI Platform**

Piattaforma commerciale privata per più aziende e settori. Il primo workspace è Spiaggia 55 Bellaria. L’applicazione usa Cloudflare Workers e il progetto Supabase Studio55 Platform in Francoforte.

- [Indirizzo principale su Cloudflare](https://studio55.quadrellif90.workers.dev/studio)
- [Indirizzo secondario su Appwrite](https://studio55.fra.appwrite.run/studio)
- [Istruzioni per gli agenti](AGENTS.md)
- [Esercizio, collaudo e ripristino](docs/operations.md)
- [Roadmap e stato](docs/roadmap.md)

GitHub conserva i sorgenti e la cronologia. Il rilascio avviene direttamente su Cloudflare.

## Sviluppo

Usa Node.js 24. Esegui `npm ci`, `npm run check`, `npm test` e `npx playwright install chromium` seguito da `npm run test:e2e`. La prova browser locale usa dati sintetici e un server locale. `tests/database.sql` esercita le policy sul database Supabase dentro una transazione con rollback.

Per avviare il Worker in locale usa Wrangler con `SUPABASE_URL` e `SUPABASE_PUBLISHABLE_KEY` di un progetto di test. `/health` espone la revisione, `/mcp` serve richieste JSON-RPC con un token Supabase e `/p/<slug>` espone le campagne attive.

Sul Worker condiviso, i titolari possono gestire modelli e profili in **Amministrazione → Integrazioni**. Le istruzioni operative descrivono l’attivazione della pubblicazione diretta da [Facebook e Instagram](docs/operations.md#pubblicazione-diretta-da-facebook-e-instagram) e da [LinkedIn](docs/operations.md#pubblicazione-diretta-da-un-profilo-linkedin).

Licenza proprietaria. Consulta [LICENSE](LICENSE).
