# Studio55

**Marketing AI Platform**

Owner: Filippo Quadrelli. Private commercial project. Keep required infrastructure subscriptions at EUR 0; never activate paid tiers or paid advertising without explicit authorization. Use a single shared codebase for businesses across industries, including Spiaggia 55 Bellaria. Read README, docs and migrations before changes. Verify live resources, do not duplicate them. Commit tests and changes and distinguish verified work from planned work.

## Architecture
Il servizio operativo è il Worker Cloudflare `studio55-cloud` (`https://studio55-cloud.quadrellif90.workers.dev/laboratorio/`) con database Cloudflare D1 `studio55` (piano gratuito, EEUR): dati, account (PBKDF2-SHA-256) e sessioni nel cookie `__Host-studio55`. L’indirizzo `https://studio55-cloud.quadrellif90.workers.dev` è quello canonico: le vecchie rotte (`/`, `/studio`, `/studio/`, `/laboratorio` senza barra finale, `/p/:azienda`, `/media/campagne/:id.jpg`, `/media/campaigns/:id.jpg`) rispondono 302 verso l’equivalente `/laboratorio/...`, e le pagine pubbliche, i link di condivisione e il documento client Kilo usano questo indirizzo. Le pagine pubbliche espongono metadati Open Graph e Twitter Card con titolo, descrizione breve, URL canonico e immagine assoluta quando la campagna ha un JPEG, senza campi interni né dati di contatto. Il rilascio passa dal workflow `Studio55 Cloud` su GitHub Actions (verifica e test a ogni push; deploy con i segreti `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID`) oppure dalla console Cloudflare. Il progetto Appwrite Free `studio55` in Francoforte resta l’archivio in sola lettura con i dati esportati: il dominio `studio55.fra.appwrite.run` è congelato (HTTP 402, crediti di revisione codice esauriti fino al 7 gennaio 2027). Supabase `aaqawcgyallmpecwavpw` è la fonte ritirata e fuori dall’accesso dell’account collegato. I due Worker Cloudflare precedenti sono stati eliminati dopo la verifica del replay del giornale sul PC del titolare. Non modificare il Worker estraneo `athletedata-free` né progetti Supabase estranei.

## Product
Multi-tenant owner/admin/editor/viewer roles; catalog and PDF/CSV/JSON tariffs (verify prices), campaign drafts/approval/publication, prompts, roadmap, CRM with consent and opt-out, analytics, graphics, responsive PWA and public active campaigns per workspace. AI providers Workers AI, OpenRouter, Groq, Gemini, OpenAI-compatible endpoints and Ollama with explicit free-model allowlist, limits and manual template fallback. MCP scoped to tenant and authenticated; do not send customer PII to AI by default. No fake discounts or urgency. Publishing external campaigns requires confirmation and permissions. Coach Monday mornings, existing separate ChatGPT automation. Backup source/data, support agent changes from PC and iPhone.

## Engineering
Use least privilege and RLS, never expose service credentials. Test isolation, escalation, consent, publication and quota behavior. No secret/customer data in Git. Small commits, no force push, update status and roadmap. Original private PWA remains separate: https://spiaggia55-marketing-studio-2027.area-di-lavo-3477.chatgpt.site/ . Source import still pending.

## Stato operativo e ripresa

Rilascia con il workflow GitHub Actions su `main` (verifica e deploy automatici) oppure dalla console Cloudflare, verifica `/health` e collauda almeno accesso, workspace, pubblicazione e offline. GitHub conserva i sorgenti su `main` e `lavoro-offline`, allineati. Consulta [operazioni](docs/operations.md) e [roadmap](docs/roadmap.md) per revisione e attività aperte. Le sezioni storiche su Appwrite, Supabase e Worker precedenti erano in uso prima del porting; il progetto Appwrite resta l’archivio in sola lettura con i dati esportati (dominio congelato). Prima di pensare alla cancellazione definitiva di Supabase, conserva un backup separato con ripristino provato e verifica l’accesso del titolare.

Il ripristino da dump cifrato è riproducibile con `tests/backup-restore.sh`. Il comando `scripts/replay-mirror.mjs` ricostruisce uno snapshot dai documenti cifrati Appwrite. Il ripristino del dump è verificato con dati sintetici. Il replay del giornale operativo è stato verificato su 452 eventi Appwrite. La roadmap distingue questi collaudi dall’attivazione e dal ripristino con i dati reali.

Per creare il workspace iniziale usa `public.provision_spiaggia55_workspace(uuid)` con un ID Auth confermato dal titolare. Il test `tests/onboarding.sql` usa il vero slug nel database isolato e annulla la transazione. Non eseguirlo sulla produzione dopo l’attivazione del workspace.

Il flusso **Attiva da email** consente di riscattare un link Auth del progetto direttamente dalla dashboard. La migrazione `claim_verified_spiaggia55_invitation` assegna il workspace iniziale esclusivamente all’account confermato designato in `private.spiaggia55_claim`.

Il workspace Spiaggia 55 è attivo. L’importazione idempotente della base del 2027 è documentata in docs/operations.md. L’archivio della PWA originale è locale al dispositivo. Usa un backup JSON recente e riconcilia eventuali modifiche prima di aggiornare record già migrati.

Il layout originale è condiviso da tutti i workspace su /studio. Proposte AI usa il settore corrente e salva una bozza nel tenant attivo. ChatGPT si apre separatamente e non riceve il brief tramite URL.

Il guscio offline, la copia cifrata per dispositivo e il contratto di applicazione idempotente sono descritti in docs/operations.md. Mantieni i dati CRM fuori dalla copia locale e lascia le pubblicazioni online con conferma. La migrazione studio_offline_edits verifica il ruolo al momento della sincronizzazione. Quando il service worker rileva una revisione diversa da quella in cache, `studio.js` porta la revisione servita e l’app mostra l’avviso non bloccante «Nuova versione disponibile» con **Aggiorna**: il tocco pulisce le cache `studio55-native-*` vecchie e ricarica senza toccare IndexedDB, e l’avviso non ricarica mai da solo.

Il pannello Integrazioni usa impostazioni per workspace protette da RLS. Le chiavi OpenAI personali transitano per la sola richiesta con conferma di costo e restano in memoria nel browser. I collegamenti social supportano la condivisione assistita. La pubblicazione diretta da profilo personale LinkedIn usa OAuth e richiede un’app Developer con entrambi i prodotti, le credenziali Worker e un collaudo con profilo autorizzato. Mantieni i token cifrati per utente e azienda e la prenotazione dell’invio prima di ogni chiamata al provider.

L’integrazione Meta ha priorità per Facebook e Instagram professionale. Riutilizza la stessa migrazione di base per isolamento, cifratura e ricevute. Verifica prima di riattivare l’integrazione che `META_CONFIG_ID` rilasci token utente per Instagram e che il token Pagina sia usato per Facebook. L’app Meta e il collaudo esterno restano da attivare. La connessione GitHub ha rifiutato la rinomina del repository con HTTP 403. Conserva lo stesso repository e aggiorna i remoti solo dopo la rinomina amministrativa.

Per riprendere da un altro agente usa `main` e le istruzioni nel README. Il ramo `lavoro-offline` è il punto di partenza per il PC e può essere aggiornato con fast-forward quando la cronologia lo consente. Verifica la revisione applicativa su `/health` del Worker Cloudflare. I commit successivi di documentazione e test possono stare su GitHub senza un nuovo rilascio.

Meta usa il dominio canonico Cloudflare. Sul Worker sono già impostati `META_REDIRECT_URI` e `META_TOKEN_KEY`. Per completare l’attivazione serve accesso all’app Meta Developer esistente, inserimento di `META_APP_ID` e del secret `META_APP_SECRET`, ed eventualmente `META_CONFIG_ID` se viene usato Facebook Login for Business. Mantieni la stessa chiave di cifratura dopo l’attivazione per preservare i collegamenti.

Il flusso Campagne prepara e mostra la creatività prima della pubblicazione. Il Laboratorio salva il JPEG nella bozza e Meta usa il media pubblico della campagna su Facebook e Instagram. Mantieni conferma esplicita, salvataggio atomico e isolamento delle bozze. Il JPEG separato va incluso nei dump PostgreSQL.

## Produzione nativa Appwrite (storico)

Il punto di accesso Appwrite era `/laboratorio/` su `https://studio55.fra.appwrite.run`, oggi dominio congelato (HTTP 402) e archivio in sola lettura con i dati esportati. L’entry point `appwrite.mjs` serve il laboratorio. `/studio` e i vecchi link pubblici reindirizzavano all’equivalente Appwrite. I rilasci di questa versione vanno sulla funzione Appwrite `studio55`, con gli scope precedenti del mirror e `rows.read`, `rows.write`, `sessions.write`. Includi HTML e CSS nell’archivio di rilascio. Il piano Free consente l’uso delle tabelle private nel database già esistente `studio55-mirror`. La creazione di un secondo database è stata rifiutata dal limite Free.

Appwrite Auth fornisce sessioni e Appwrite Teams separa le aziende. Verifica il ruolo in ogni endpoint autenticato e conserva la credenziale Appwrite solo nel cookie HttpOnly del dominio. Il motore offerte calcola prezzo, sconto e margine. Ollama e LM Studio operano in locale. Per ChatGPT e gli altri servizi online la dashboard fornisce il brief da copiare con l’account personale. Il pannello nativo Impostazioni AI salva preferenze e collegamenti personali OpenRouter OAuth o chiave, Kilo OAuth e AI Horde. Il server consente il router openrouter/free e modelli :free, senza usare fallback a pagamento. Le credenziali sono cifrate con AES-256-GCM in studio-ai-connections e non devono entrare negli export, nella PWA o nei log. Conserva invariata la variabile segreta Appwrite STUDIO55_AI_VAULT_KEY tra i deploy. Le anteprime e gli export delle tre varianti funzionano anche senza AI. Mantieni il costo obbligatorio a zero.

Spiaggia 55 Bellaria è stata migrata nel Team nativo conservando UUID, email verificata, password bcrypt e ruolo titolare. Appwrite contiene 30 campagne, 384 voci di listino, 32 attività, 4 contenuti e 1 prompt, confrontati con la fonte. La migrazione conserva lo stato e la finestra pubblica. Il pannello Archivio e importazione serve anche per recuperare bozze dai JSON locali di altri dispositivi. Segui la sezione Porting nativo nella guida operativa prima di modificare i servizi legacy.

Per il vecchio dominio usa `redirect-worker.mjs` con il solo binding di revisione. Il recupero `/recupero-offline` legge IndexedDB sul dominio originale e non esporta token o sessioni. La funzione Appwrite offre `/mcp` con JWT utente e applica i ruoli di Appwrite Teams.

Nella dashboard Appwrite, Oggi è la prima vista dell’azienda. Il calendario usa la data editoriale, indipendente dalla visibilità della pagina pubblica. Il brief riusa le voci di listino e può essere salvato senza prezzo. Il confronto con il listino richiede un prezzo obiettivo e la conferma di comparabilità. Le campagne migrate possono essere aperte con testo, canale e data originali.

Il riepilogo Oggi riusa la panoramica Appwrite e i permessi di azienda e sede. L’anteprima di una bozza viene richiesta tramite lo stesso endpoint autenticato della campagna. Offline si leggono le bozze della copia cifrata del dispositivo. Lo stile blu è per la dashboard interna. Conserva l’identità delle aziende e dei profili nelle creatività e nelle pagine pubbliche.

Il flusso ordinario usa GitHub per il sorgente, `npm run dev` su loopback per lo sviluppo e `npm run deploy:appwrite` per il rilascio dal PC. Usa `.env.local` ignorato da Git e credenziali Appwrite separate. La produzione non usa le variabili `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` o `STUDIO_PRIMARY_ORIGIN` nella funzione.

Sul PC Windows del titolare, esegui rendering Stable Diffusion, test di backup cifrato e suite Chromium in sequenza se la memoria virtuale è limitata. Verifica prima i collegamenti Desktop Commander Remote e Studio55 già presenti sul Desktop. Conserva gli artefatti di collaudo fuori da Git.

## Memoria di lavoro

Prima di un nuovo incarico leggi [il registro dei task](docs/task-log.md). Alla chiusura di ogni task aggiungi esito, verifiche, risorse toccate e ciò che resta da fare nello stesso commit o nel commit di consegna. Per l’assistente del prodotto, usa la tabella privata `studio-ai-tasks` e l’autorizzazione per Team. Tieni credenziali, notizie sui clienti e immagini fuori dal registro Git.

Per il pilot commerciale segui [Avvio e consegna](docs/pilot-commerciale.md). La singola richiesta CRM si esporta solo in sessione, per titolari e amministratori della stessa azienda. Mantieni i campi interni fuori dall’estratto e i dati dei clienti fuori dai log, dai test live e dalle release.

L’Assistente può creare solo la foto oppure piano e foto in un’unica azione. Le foto usano AI Horde da browser con token personale gratuito o demo esplicitamente autorizzata, oppure motori loopback Stable Diffusion e LocalAI. I token eventualmente salvati nelle Impostazioni AI appartengono al singolo account, fuori dalla memoria aziendale. La coda immagini usa uno slot cifrato per account e azienda e conserva un riferimento locale per la riapertura di emergenza. Il JPEG si può scaricare, trasferire al laboratorio e salvare nella campagna. Le bozze offline conflittuali si confrontano nelle Impostazioni senza sovrascrivere l’originale. Le riscritture concorrenti di campagne usano versioni e transazioni Appwrite.

In sviluppo, `STUDIO55_APPWRITE_PROXY=true` abilita l’accesso locale ai dati reali tramite la sessione di Studio55 online. L’inoltro consente solo le rotte native della dashboard e delle campagne sul dominio Appwrite di Studio55. Il listener resta su loopback. Conserva la modalità con chiave per chi sviluppa su un progetto Appwrite dedicato.


Kilo usa OAuth 2.1 con PKCE e il documento client pubblico su `/laboratorio/oauth/kilo-client.json`. Mantieni l’ambito `kilo-gateway:inference` e i soli modelli `kilo-auto/free` o `:free`. Prima di ogni chiamata richiedi conferma per il brief e ometti la memoria dell’azienda. Serializza il rinnovo dei token rotanti nel database e non ritentare una rotazione con esito sconosciuto. La prova locale VoltAgent è documentata nella roadmap. L’esecuzione di Studio55 resta indipendente da VoltAgent e VoltOps.

Il click su Anteprima e pubblica prepara una singola copia del payload. La conferma invia gli stessi testo, grafica e opzioni mostrati nel dialogo. La duplicazione non riusa ID, versione o date della campagna di partenza.

Post e Storia nel Laboratorio selezionano l’anteprima. Il controllo Formato da salvare determina il formato del JPEG nel payload e nella pagina pubblica. Il dialogo di anteprima pubblica è disponibile in sola lettura offline o con ruoli che non pubblicano. La conferma usa lo snapshot del dialogo e resta soggetta ai permessi server.

I link campagna possono riportare il parametro canale con valori ammessi da booking-insights. Il modulo salva la provenienza dichiarata dal link. Mantieni note interne, email e date di contatto fuori da pagine pubbliche, prompt AI, copia offline e CSV aggregati.

I ruoli Appwrite approver/operator sono limitati lato server prima delle sezioni interne. Le politiche aziendali sono nel workspace esistente. Mantieni le revisioni associate al fingerprint di contenuto, le richieste fuori da AI e copie offline e i modelli esportati privi di dati cliente. I confronti usano due varianti verificabili senza assegnazione casuale.

La checklist di lancio al momento dell’invio unisce i controlli aziendali ai controlli del modello. Mantieni disponibile il salvataggio incompleto in bozza. Il payload submitReview salva contenuto e stato con una scrittura. Il secondo approvatore, se richiesto, deve avere un ID diverso da quello di chi ha inviato la versione.


Il backup portabile del Laboratorio usa `workspace-backup.mjs` e Web Crypto sul dispositivo. Mantieni anteprima della destinazione, ID ripetibili per il ripristino, salvataggio in bozza e versioni Appwrite per listino e archivio. Il perimetro è listino, campagne con JPEG, voci editoriali, identità visiva e configurazione aziendale. Applica la configurazione selezionata in un’unica transazione e proteggi le sezioni già impostate. Le procedure amministrative per recuperare l’intero progetto sono separate.


Da Listino e offerte, «Crea campagna con AI» salva nel brief la fonte con nome e importo, l’obiettivo e la strategia. Rivalida la fonte prima della generazione e del passaggio al Laboratorio. Mantieni i riferimenti interni fuori dal prompt e usa soltanto importi verificati per la strategia risparmio. La foto e il piano confluiscono in una nuova bozza, mentre il rilascio passa dall’anteprima ordinaria.

Il piano guidato usa istruzioni di lancio e composizione per canale, fatti verificati nel testo e azioni di seguito coerenti con l’obiettivo. I provider ricevono le stesse indicazioni. Kilo riceve il profilo generico del settore, senza l’invito all’azione personalizzato dell’azienda. Nei piani con risparmio, il Laboratorio aggiunge la riga degli importi dopo aver rivalidato il listino.

Il brief rapido parte da offerta, obiettivo e canale. L’obiettivo predefinito viene dal settore e si conserva al passaggio al Laboratorio anche senza listino. L’obiettivo libero dei piani precedenti si riapre come personalizzato. Mantieni motori, modelli e istruzioni facoltative nelle sezioni apribili e il motore attivo visibile nel riepilogo.


I profili di settore sono in `business-workspace.mjs`. Risolvi il profilo dall’impostazione esplicita, poi dalla descrizione del settore per le aziende precedenti. Mantieni il profilo associato alla nuova campagna lato server. I dati dei campi di settore entrano nel testo quando sono inseriti nel brief dell’Assistente e rivisti nel Laboratorio. La pagina pubblica legge il testo approvato e la configurazione del modulo, senza leggere direttamente i campi di lavoro.


Il Laboratorio Appwrite usa `campaign-graphics.mjs` per comporre i JPG in locale. Conserva il file pubblico appiattito e i parametri di modifica con la foto sorgente compressa separata. Il JPEG pubblico resta nella normale anteprima e nel fingerprint di revisione. Rispetta il limite del corpo richiesta applicando i limiti separati alla grafica e alla sorgente. Le foto di dimostrazione non fanno parte dei dati aziendali.


Fonti web e social conserva i collegamenti e solo gli spunti salvati dal responsabile. L’anteprima dei contenuti pubblici usa DNS e indirizzo vincolato nella richiesta HTTPS con controllo di ogni reindirizzamento. Mantieni HTML, account social, foto e dati estratti fuori dal prompt finché il titolare o amministratore non sceglie gli spunti. Nessun prezzo, servizio o disponibilità ricavato dalle fonti diventa un fatto pubblicabile senza verifica nel brief.


L’analisi da Fonti web e social riusa la stessa anteprima HTTPS, con al massimo due fonti contemporanee per operazione e con errori mostrati per pagina. L’analisi si può interrompere tra gruppi. Le fonti e gli spunti salvati fanno parte del backup cifrato, come scelta indipendente. Il ripristino preserva le fonti già configurate nella destinazione.

L’importazione listino riusa la lettura HTTPS vincolata dell’origine pubblica e analizza PDF testuali e XLSX nel browser. Il modello è facoltativo e propone solo importi in euro riconducibili al testo sorgente. Mantieni la conferma per riga e il controllo della versione del listino. Non aggiornare voci esistenti in base a un’importazione. Conserva date e condizioni nel backup e falle confluire nel brief da listino.


Mantieni distinti il titolo pubblico e l’eventuale titolo breve grafico. La vetrina e la pagina editoriale proteggono la foto dall’eccesso di ritaglio in modalità automatica. Nei formati editoriali non orizzontali, la foto verticale intera usa una cornice che segue le sue proporzioni. Riempimento esplicito mantiene il ritaglio e il punto focale. Per una grafica già salvata, conserva lo snapshot e richiedi una ricomposizione esplicita se l’utente vuole usare il renderer nuovo.

Manifesto usa un pannello di testo separato dalla foto e lascia margine al contenuto nella storia. Mantieni separati prezzo e risparmio e ricavali dal motore di verifica. L’automatismo sceglie Manifesto solo per risparmi comparabili. Il profilo o il Laboratorio possono selezionarlo esplicitamente con qualsiasi strategia.


I profili di campagna vivono nel workspace Appwrite, con dati aziendali ereditati quando i campi sono vuoti. Il server valida l’ID per azienda, mantiene immutabile il legame della campagna e verifica il prezzo sul listino del profilo. Le code foto usano uno slot per account, azienda e profilo. Gli accessi per sede usano ruoli aggiuntivi nella stessa membership Appwrite. Applica la verifica anche alle richieste, alle revisioni, all’Assistente e al MCP tramite API native. Le membership precedenti conservano l’accesso aziendale. Gli account limitati alla sede lavorano online. Gli indici `/laboratorio/sede/:azienda/:profilo` si attivano dalle impostazioni e mostrano soltanto campagne attive del profilo. Mantieni compatibili la campagna storica senza profilo e il ripristino dei riferimenti da backup. Il ripristino non attiva gli indici pubblici.


Per le rotte pubbliche riusa le due regole Firewall Appwrite già configurate per autenticazione e richieste. Mantieni i controlli in memoria come secondo livello. Applica la POST con consenso booleano nel browser e sul server. Dopo rifiuti permanenti della coda offline, conserva la modifica e passa alle bozze successive. Le varianti pubbliche riusano il JPEG approvato. I rilasci devono contenere il commit nell’archivio, attendere il build e verificare HTTPS.

Nelle viste Appwrite per sede, applica permessi e filtri prima di contare le righe della pagina. Il cursore riparte dall’ultima riga consumata e la ricerca è limitata a tre lotti per chiamata. Mantieni il comportamento dei client legacy che ricevono un array. La pagina pubblica conserva `pagina` numerico e mostra soltanto le campagne attive del profilo.

La copia offline nativa ha validità di sette giorni dalla verifica online dell’azienda. Mantieni `verifiedAt` nella copia cifrata e rinnovalo solo dopo una risposta Appwrite autorizzata. Le modifiche locali non aggiornano la data. Se il ruolo diventa limitato o l’accesso è revocato, separa lo snapshot dalla coda: rimuovi i dati consultabili e conserva le modifiche cifrate affinché ogni invio venga autorizzato dal server.

Il ripristino nativo usa `scripts/restore-appwrite.mjs` solo in un progetto Appwrite isolato. Esegui prima `plan`, poi conferma l’ID di destinazione con `restore`. Conserva gli ID e le membership confermate, tieni bloccati gli account fino alla verifica del titolare e riattiva a parte inviti e provider AI. Non usare dati reali in un progetto di collaudo o nel repository.

L’informativa dei moduli pubblici è configurata per azienda e modificabile da titolari e amministratori. Se il modulo invia la versione, accetta solo quella che il server ricava dal testo e dal link correnti. Conserva nel CRM il testo presentato, la versione e la data di acquisizione. Mantieni i dati di contatto e la prova fuori dalle pagine pubbliche, dai prompt, dai riepiloghi aggregati esportati e dalla copia offline.

Gli avvisi email delle richieste sono configurati per azienda nel workspace (`requestAlert`) da titolare o amministratore con l’indirizzo dell’account, e usano Resend. Invia al massimo un avviso per richiesta, con campagna, canale, data e collegamento alle Richieste, senza messaggio né dati di contatto; un errore di invio non deve bloccare il salvataggio della richiesta.

Le sessioni D1 conservano solo l’hash del token in `studio_sessions` con `created_at`, `last_used_at` aggiornato a ogni richiesta autenticata ed `expires_at` a 30 giorni. **Impostazioni → Sicurezza** mostra all’utente solo le sessioni attive del proprio account con data di creazione, ultimo utilizzo e sessione corrente, e **Esci dagli altri dispositivi** elimina tutte le righe dello stesso account tranne quella corrente. Non esporre token né hash nelle risposte dell’elenco.

Mantieni `/health` leggero e usa `/_internal/readiness` con il segreto dedicato quando controlli le dipendenze in produzione. Nei riferimenti diagnostici conserva solo categorie predefinite e stati. Escludi percorsi reali, query, credenziali, brief e contatti. I log nativi Appwrite possono conservare il percorso delle richieste. Gli errori di servizio (stato almeno 500 o 429) sono salvati dal Worker in D1 in righe riservate `studio-diagnostics` con data, riferimento casuale, categoria, stato, revisione, durata, dipendenza e stato a monte, con retention di 30 giorni e al massimo 200 voci; **Impostazioni → Diagnostica** è riservata a titolare e amministratore e offre elenco, filtri, dettaglio e **Svuota registro**.

La rubrica contatti usa righe D1 `studio-contacts` con ID derivato da azienda ed email normalizzata; i contatti delle richieste sono proposti al volo senza duplicati e l’eliminazione di un contatto derivato lascia una riga di soppressione. La rubrica e l’importazione CSV (solo dopo anteprima e correzione) sono riservate a titolare e amministratore; la pagina pubblica `/laboratorio/iscrizione/:azienda` gestisce il doppio consenso via email e la disiscrizione immediata con stato `revocato`. Mantieni nomi, email, note e token fuori da log, diagnostica e copia offline.

Le newsletter si inviano da **Impostazioni → Newsletter** tramite Resend con il mittente `STUDIO55_EMAIL_FROM`. Il server considera solo i contatti con stato `concesso`, genera e salva il token di disiscrizione mancante, include in ogni email il link `/laboratorio/iscrizione/:azienda/disiscrizione?c=…&t=…` e salta revocati, in attesa ed eliminati. Ogni invio è registrato in righe D1 `studio-newsletters` con data, oggetto, segmento, destinatari, consegnati ed errori, senza email né token; lo stesso contenuto e segmento non viene inviato due volte grazie a un ID idempotente. Segnala quando il dominio del mittente non è verificato senza esporre indirizzi o messaggi di errore con dati personali.

Le statistiche delle campagne vivono in righe D1 `studio-analytics` aggregate per azienda, campagna, canale e variante, senza cookie né dati personali: visualizzazioni delle pagine pubbliche di campagna e profilo, clic sui link tracciati dal browser sul posto e invii del modulo confermati. `GET /laboratorio/api/aziende/:id/statistiche` e il dettaglio per campagna rispettano sempre i profili ammessi dal ruolo; l’azzeramento `DELETE .../statistiche/:campaignId` è riservato a titolare e amministratore e non tocca `studio-requests`. La scheda della campagna e il riepilogo di Oggi mostrano tasso di conversione e confronto tra canali e varianti.

Reel e Storia animata nascono nel Laboratorio dalla campagna corrente: `src/campaign-graphics.mjs` compone i fotogrammi verticali animando titolo, foto, prezzo e invito all’azione nei colori del marchio, mentre il browser esporta un video WebM o MP4 con `canvas.captureStream` e `MediaRecorder`, senza servizi esterni. Il payload della campagna conserva `motion` con `template` (`reel` o `story`) e `duration` tra 5 e 15 secondi, normalizzata dal server; il JPEG salvato non cambia. Backup, ripristino e importazione dell’archivio conservano `motion`. La condivisione usa `navigator.share` con il file video quando disponibile e ripiega sul download.
