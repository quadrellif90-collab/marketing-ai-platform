# Studio55

**Marketing AI Platform**

Owner: Filippo Quadrelli. Private commercial project. Keep required infrastructure subscriptions at EUR 0; never activate paid tiers or paid advertising without explicit authorization. Use a single shared codebase for businesses across industries, including Spiaggia 55 Bellaria. Read README, docs and migrations before changes. Verify live resources, do not duplicate them. Commit tests and changes and distinguish verified work from planned work.

## Architecture
Cloudflare Workers hosts app, API, MCP and scheduled jobs. Supabase PostgreSQL/Auth/Storage primary in Frankfurt, project aaqawcgyallmpecwavpw. Cloudflare account already has unrelated athletedata-free Worker; do not modify it. Appwrite hosts the secondary Studio55 address and an encrypted passive journal. Both addresses use one active Supabase source. Implement versioned idempotent outbox, deletions, lag monitoring, controlled failover and failback; auth passwords/sessions not automatically portable. Appwrite project studio55 in Frankfurt, organization Free.

## Product
Multi-tenant owner/admin/editor/viewer roles; catalog and PDF/CSV/JSON tariffs (verify prices), campaign drafts/approval/publication, prompts, roadmap, CRM with consent and opt-out, analytics, graphics, responsive PWA and public active campaigns per workspace. AI providers Workers AI, OpenRouter, Groq, Gemini, OpenAI-compatible endpoints and Ollama with explicit free-model allowlist, limits and manual template fallback. MCP scoped to tenant and authenticated; do not send customer PII to AI by default. No fake discounts or urgency. Publishing external campaigns requires confirmation and permissions. Coach Monday mornings, existing separate ChatGPT automation. Backup source/data, support agent changes from PC and iPhone.

## Engineering
Use least privilege and RLS, never expose service credentials. Test isolation, escalation, consent, publication and quota behavior. No secret/customer data in Git. Small commits, no force push, update status and roadmap. Original private PWA remains separate: https://spiaggia55-marketing-studio-2027.area-di-lavo-3477.chatgpt.site/ . Source import still pending.

## Stato operativo e ripresa

La produzione usa il Worker `studio55` su `studio55.quadrellif90.workers.dev`. Mantieni l’indirizzo precedente come accesso di transizione per le copie PWA offline già preparate. Usa il riferimento reso da `/health` per identificare la revisione live. Il database è Studio55 Platform (`aaqawcgyallmpecwavpw`); confronta sempre i numeri delle migrazioni locali con quelli applicati prima di rilasciare. README, [operazioni](docs/operations.md) e [roadmap](docs/roadmap.md) riportano istruzioni e verifiche.

La registrazione dei ruoli è gestita dal titolare per utenti Supabase esistenti. Per pubblicare, passa da bozza ad approvata e conferma la pubblicazione. Le date controllano la visibilità pubblica anche quando il Worker non esegue Cron. La condivisione assistita apre la revisione sul canale. L’AI opera sul brief fornito dall’utente tramite limite atomico globale, aziendale e personale. Mantieni i provider opzionali disattivati finché l’account specifico offre un limite gratuito verificabile.

La replica privata usa `STUDIO_REPLICATION_TOKEN` per l’outbox e `APPWRITE_INGEST_TOKEN` per la funzione Appwrite. Conserva la chiave di recupero AES nel Vault e nei secret Cloudflare. Verifica coda, Cron e ripristino prima di usare la replica come nuova fonte dati.


GitHub conserva soltanto i sorgenti e lo storico. Verifica e rilascia direttamente su Cloudflare dal checkout o tramite il connettore. La messa in servizio integrale resta aperta fino al collaudo del failover dei dati, del backup di produzione e delle integrazioni social con i rispettivi accessi.

Il ripristino da dump cifrato è riproducibile con `tests/backup-restore.sh`. Il comando `scripts/replay-mirror.mjs` ricostruisce uno snapshot dai documenti cifrati Appwrite. Il ripristino del dump è verificato con dati sintetici. Il replay del giornale operativo è stato verificato su 452 eventi Appwrite. La roadmap distingue questi collaudi dall’attivazione e dal ripristino con i dati reali.

Per creare il workspace iniziale usa `public.provision_spiaggia55_workspace(uuid)` con un ID Auth confermato dal titolare. Il test `tests/onboarding.sql` usa il vero slug nel database isolato e annulla la transazione. Non eseguirlo sulla produzione dopo l’attivazione del workspace.

Il flusso **Attiva da email** consente di riscattare un link Auth del progetto direttamente dalla dashboard. La migrazione `claim_verified_spiaggia55_invitation` assegna il workspace iniziale esclusivamente all’account confermato designato in `private.spiaggia55_claim`.

Il workspace Spiaggia 55 è attivo. L’importazione idempotente della base del 2027 è documentata in docs/operations.md. L’archivio della PWA originale è locale al dispositivo. Usa un backup JSON recente e riconcilia eventuali modifiche prima di aggiornare record già migrati.

Il layout originale è condiviso da tutti i workspace su /studio. Proposte AI usa il settore corrente e salva una bozza nel tenant attivo. ChatGPT si apre separatamente e non riceve il brief tramite URL.

Il guscio offline, la copia cifrata per dispositivo e il contratto di applicazione idempotente sono descritti in docs/operations.md. Mantieni i dati CRM fuori dalla copia locale e lascia le pubblicazioni online con conferma. La migrazione studio_offline_edits verifica il ruolo al momento della sincronizzazione.

Il pannello Integrazioni usa impostazioni per workspace protette da RLS. Le chiavi OpenAI personali transitano per la sola richiesta con conferma di costo e restano in memoria nel browser. I collegamenti social supportano la condivisione assistita. La pubblicazione diretta da profilo personale LinkedIn usa OAuth e richiede un’app Developer con entrambi i prodotti, le credenziali Worker e un collaudo con profilo autorizzato. Mantieni i token cifrati per utente e azienda e la prenotazione dell’invio prima di ogni chiamata al provider.

L’integrazione Meta ha priorità per Facebook e Instagram professionale. Riutilizza la stessa migrazione di base per isolamento, cifratura e ricevute. Verifica prima di riattivare l’integrazione che `META_CONFIG_ID` rilasci token utente per Instagram e che il token Pagina sia usato per Facebook. L’app Meta e il collaudo esterno restano da attivare. La connessione GitHub ha rifiutato la rinomina del repository con HTTP 403. Conserva lo stesso repository e aggiorna i remoti solo dopo la rinomina amministrativa.

Per riprendere da un altro agente usa `main` e le istruzioni nel README. Il ramo `lavoro-offline` è il punto di partenza per il PC e può essere aggiornato con fast-forward quando la cronologia lo consente. Verifica la revisione applicativa su `/health` per entrambi i domini. I commit successivi di documentazione e test possono stare su GitHub senza un nuovo rilascio.

Meta usa il dominio canonico Cloudflare. Sul Worker sono già impostati `META_REDIRECT_URI` e `META_TOKEN_KEY`. Per completare l’attivazione serve accesso all’app Meta Developer esistente, inserimento di `META_APP_ID` e del secret `META_APP_SECRET`, ed eventualmente `META_CONFIG_ID` se viene usato Facebook Login for Business. Mantieni la stessa chiave di cifratura dopo l’attivazione per preservare i collegamenti.

Il flusso Campagne prepara e mostra la creatività prima della pubblicazione. Il Laboratorio salva il JPEG nella bozza e Meta usa il media pubblico della campagna su Facebook e Instagram. Mantieni conferma esplicita, salvataggio atomico e isolamento delle bozze. Il JPEG separato va incluso nei dump PostgreSQL.

## Produzione nativa Appwrite

Il nuovo punto di accesso Appwrite è `/laboratorio/`. L’entry point `appwrite.mjs` serve il laboratorio. `/studio` e i vecchi link pubblici reindirizzano all’equivalente Appwrite. I rilasci di questa versione vanno sulla funzione Appwrite `studio55`, con gli scope precedenti del mirror e `rows.read`, `rows.write`, `sessions.write`. Includi HTML e CSS nell’archivio di rilascio. Il piano Free consente l’uso delle tabelle private nel database già esistente `studio55-mirror`. La creazione di un secondo database è stata rifiutata dal limite Free.

Appwrite Auth fornisce sessioni e Appwrite Teams separa le aziende. Verifica il ruolo in ogni endpoint autenticato e conserva la credenziale Appwrite solo nel cookie HttpOnly del dominio. Il motore offerte calcola prezzo, sconto e margine. Ollama e LM Studio operano in locale. Per ChatGPT e gli altri servizi online la dashboard fornisce il brief da copiare con l’account personale. Non inserire chiavi online nel browser. Le anteprime e gli export delle tre varianti funzionano anche senza AI. Mantieni il costo obbligatorio a zero.

Spiaggia 55 Bellaria è stata migrata nel Team nativo conservando UUID, email verificata, password bcrypt e ruolo titolare. Appwrite contiene 30 campagne, 384 voci di listino, 32 attività, 4 contenuti e 1 prompt, confrontati con la fonte. La migrazione conserva lo stato e la finestra pubblica. Il pannello Archivio e importazione serve anche per recuperare bozze dai JSON locali di altri dispositivi. Segui la sezione Porting nativo nella guida operativa prima di modificare i servizi legacy.

Per il vecchio dominio usa `redirect-worker.mjs` con il solo binding di revisione. Il recupero `/recupero-offline` legge IndexedDB sul dominio originale e non esporta token o sessioni. La funzione Appwrite offre `/mcp` con JWT utente e applica i ruoli di Appwrite Teams.
