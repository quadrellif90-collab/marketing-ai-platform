# Roadmap

| Area | Stato |
| --- | --- |
| Dashboard, PWA, autenticazione, aziende e ruoli | Implementazione presente sul ramo principale. Test Worker e Chromium con dati sintetici. |
| Cataloghi, listini, CRM, contenuti, prompt e advertising | CRUD con policy per azienda. Listini CSV, JSON e stampa PDF. Advertising come piano operativo. |
| Campagne, pagine pubbliche e automazioni | Approvazione, conferma, archiviazione e finestra di visibilità. Condivisione assistita su Bluesky e LinkedIn. |
| AI e MCP | Gateway autenticato con quote, fallback manuale e MCP in sola lettura. Provider esterni configurabili con chiavi dedicate. |
| Cloudflare e Supabase | Worker dedicato e migrazioni applicate a Studio55 Platform. Usa `/health` come riferimento per la revisione effettiva. |
| Appwrite | Feed e consegna cifrata implementati. Accesso al progetto, Cron, prova di replica reale e failover da completare. |
| Sicurezza, CI/CD e backup | RLS e test transazionali, CI Chromium, workflow deploy e script backup presenti. Da verificare configurazione dei secret GitHub, backup reale e restore isolato. |
| Avvio commerciale | Account del titolare e workspace Spiaggia 55 da attivare. Import della PWA originale da verificare separatamente. |

La pubblicazione del Worker rende disponibile l’infrastruttura online. La messa in servizio completa richiede account reali, collaudo live, verifica di spesa e ripristini riusciti. Aggiorna questa pagina insieme ad AGENTS.md dopo ogni rilascio.
