# Roadmap Studio55

## Stato operativo attuale

| Area | Stato |
| --- | --- |
| App, accesso e aziende | PWA su Cloudflare (Worker `studio55-cloud` e D1 `studio55`). Dashboard Oggi con avvio rapido, bozza da riprendere e richieste da assegnare. Portfolio multi-azienda, ruoli per Team, accessi per sede o marchio e indici pubblici. In Impostazioni → Sicurezza le sessioni attive del proprio account mostrano data di creazione, ultimo utilizzo e sessione corrente; Esci dagli altri dispositivi revoca le altre sessioni. Restano da verificare la nuova UI su iPhone reale e la gestione delle copie offline dopo un cambio di permessi. |
| Campagne | Analisi delle fonti web e social selezionate, con risultati per fonte e backup degli spunti approvati. Otto profili di settore per brief, output, kit e modulo pubblico. Laboratorio mobile con anteprime Post, Storia e Pagina pubblica. Stile Manifesto con foto, titolo e risparmio impaginati per formato. Avvio da listino, varianti, kit, link per canale, checklist di lancio, approvazione e pagine pubbliche. Le pagine pubbliche includono metadati Open Graph e Twitter Card con titolo, descrizione breve, URL canonico e immagine quando la campagna ha un JPEG. |
| CRM | Richieste su Cloudflare D1: il modulo pubblico salva consenso, versione e prova dell’informativa, canale e variante. Filtri per campagna, stato, canale e scadenza, note interne, promemoria, responsabile e motivo di chiusura, conteggi per canale e variante, vista «Da ricontattare oggi». In Impostazioni → Richieste, titolare e amministratore attivano un avviso email per le nuove richieste con l’indirizzo dell’account e la prova di invio; il messaggio contiene solo campagna, canale, data e collegamento alle Richieste. CSV aggregato senza dati di contatto; export CSV, estratto JSON della singola richiesta ed eliminazione riservati a titolare e amministratore. Verificato live il 25 dicembre 2026. |
| Contatti | In Impostazioni → Contatti, titolare e amministratore gestiscono la rubrica dell’azienda con nome, email, stato del consenso (concesso, in attesa, revocato), origine (richiesta, campagna, import) e data. I contatti delle richieste sono proposti senza duplicati; il CSV si importa con anteprima e correzione delle righe; il singolo contatto si esporta in JSON o si elimina. La pagina pubblica di iscrizione newsletter invia un’email di conferma con doppio consenso e un link di disiscrizione che aggiorna subito la lista di soppressione; nessun dato di contatto entra nei log o nella copia offline. Verificato live il 26 dicembre 2026. |
| Newsletter | In Impostazioni → Newsletter, titolare e amministratore compongono oggetto e testo, scelgono un segmento di contatti con consenso attivo, vedono l’anteprima e inviano una prova o l’invio vero tramite Resend. Ogni invio include il link di disiscrizione, salta revocati e in attesa, registra data, destinatari, consegnati ed errori senza duplicare l’invio e avvisa quando il dominio del mittente non è verificato. Verificato live il 26 dicembre 2026. |
| Statistiche | Le pagine pubbliche di campagna e profilo registrano in D1, senza cookie né dati personali, visualizzazioni, clic sui link e invii del modulo per campagna, canale e variante. La scheda della campagna e il riepilogo di Oggi mostrano tasso di conversione e confronto tra canali e varianti rispettando ruoli e ambito per sede; il titolare può azzerare i dati di una campagna senza toccare le richieste CRM. Verificato live il 26 dicembre 2026. |
| Video campagne | In **Reel e Storia animata** del Laboratorio, una campagna con testo e grafica genera un video verticale di massimo 15 secondi con titolo, foto, prezzo e invito all’azione animati nei colori del marchio. L’anteprima è nel browser; l’esportazione scarica WebM o MP4 senza servizi esterni e il video si condivide con il foglio nativo del dispositivo. La bozza conserva template e parametri e il JPG resta invariato. Verificato live il 27 dicembre 2026. |
| AI | Brief rapido con offerta, obiettivo e canale. Motore attivo visibile, impostazioni apribili. Su Cloudflare D1: memoria dei piani, preferenze e collegamenti personali cifrati (OpenRouter con OAuth o chiave, Kilo con OAuth e token rotanti, AI Horde) con segreto `STUDIO55_AI_VAULT_KEY`, coda foto per account e azienda, riscrittura e prova motore dal Worker sui soli modelli gratuiti. Ollama e LM Studio restano locali; Gemini OAuth richiede un progetto Google Cloud e un client autorizzato. Verificato live il 25 dicembre 2026; restano da provare il collegamento con account reali OpenRouter e Kilo e una generazione AI Horde reale. |
| Offline | Su Cloudflare: il service worker conserva il guscio dell’app (`/laboratorio/`, `studio.js`, `studio.css`, manifest); la copia IndexedDB cifrata con passphrase si attiva dalle impostazioni, scade dopo sette giorni dalla verifica online e conserva la coda delle bozze con i conflitti da confrontare (salvataggio della versione locale come nuova bozza). La sincronizzazione usa le API del nuovo Worker e richiede una sessione autorizzata. Quando è disponibile una nuova revisione, l’app mostra l’avviso non bloccante «Nuova versione disponibile» con Aggiorna, che pulisce la cache vecchia e ricarica senza toccare IndexedDB; l’avviso non ricarica da solo e riprova al ritorno online. Verificato live il 25 dicembre 2026; la registrazione del service worker resta da provare su iPhone o Safari/PWA reali. |
| Importazione listino | PDF con testo, XLSX, CSV, pagina HTTPS e testo incollato. Su Cloudflare: lettura fonti con DNS over HTTPS verificato, rifiuto degli indirizzi interni e controllo di ogni salto; analisi in blocco a due fonti con errori per pagina; lettori PDF e XLSX serviti dal Worker nel browser; anteprima con riscontro della fonte, selezione per riga e salvataggio delle voci scelte. Verificato live il 25 dicembre 2026. Per scansioni e fonti con accesso serve una copia leggibile; il modello AI per l’estrazione resta facoltativo. |
| Condivisione | Kit, copia testo, link e condivisione nativa. Le integrazioni di pubblicazione diretta Meta e LinkedIn appartengono alla versione storica e richiedono un’eventuale riattivazione dedicata. |
| Infrastruttura | Dal 25 dicembre 2026 Studio55 è online sul Worker Cloudflare `studio55-cloud` all’indirizzo canonico `https://studio55-cloud.quadrellif90.workers.dev/laboratorio/` (revisione allineata all’ultimo commit su `main`) con database Cloudflare D1 `studio55`: dati, account (PBKDF2-SHA-256) e sessioni nel cookie `__Host-studio55`. Le vecchie rotte (`/`, `/studio`, `/studio/`, `/p/:azienda`, `/media/campagne/:id.jpg`, `/media/campaigns/:id.jpg`, `/laboratorio` senza barra finale) reindirizzano all’equivalente `/laboratorio/...`; le pagine pubbliche, i link di condivisione e il client Kilo usano l’indirizzo canonico. Gli errori di servizio sono salvati in D1 (`studio-diagnostics`) con retention di 200 voci o 30 giorni e visibili in Impostazioni → Diagnostica. Supabase non è più usato e il progetto di fuel-coach è tornato alle sue tabelle. Il progetto Appwrite resta l’archivio in sola lettura con i dati esportati (crediti di revisione codice esauriti sul piano Free, ciclo fino al 7 gennaio 2027; dominio HTTP 402). GitHub conserva i sorgenti; GitHub Actions `Studio55 Cloud` verifica e rilascia automaticamente su `main` con i segreti `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID` (run `bca5cd0`, `5182a01` e `7808216` riuscite, binding e segreti conservati). Dettagli in [operations.md](operations.md) e [migrazione-servizi.md](migrazione-servizi.md). |
| Collaudi | Release Appwrite `v0.4.0` storica verificata in HTTPS con dati sintetici; il servizio Worker `0.6.0` è verificato live con accesso, pagine pubbliche, copia offline, backup portabile, copia periodica cifrata D1 con prova di ripristino, MCP autenticato, controllo privato di Auth e database, rilascio automatico, indirizzo canonico, redirect delle vecchie rotte e link canonici. Backup dei dati operativi reali verificato sul PC e ripristinato su un server Appwrite simulato isolato. Restano un ripristino reale in un progetto Appwrite separato, l’uso con il titolare su iPhone e la prova con collaboratori e provider effettivi. |

## Cronologia della migrazione

Il rilascio del 2026-12-08 ha pubblicato `fab3075f936118ea01af59e4944901a12c362d54`. Il collaudo HTTPS ha verificato login, ruolo aziendale, opt-out CRM, MCP, Workers AI, approvazione, pubblicazione e archiviazione. L’account e il workspace sintetici sono stati rimossi. Il browser locale ha verificato anche l’installabilità e i layout a 375 e 1280 px. Chromium non ha accettato il certificato del proxy nell’esecuzione browser remota. Il test HTTPS di produzione ha usato il trust store dell’ambiente.

Il [tentativo di CI ospitata](https://github.com/quadrellif90-collab/marketing-ai-platform/actions/runs/48098196948) non ha ricevuto un runner. La piattaforma è stata distribuita tramite il connettore Cloudflare con le verifiche eseguite nell’ambiente Cloud. La messa in servizio completa richiede account reali, collaudo live, verifica di spesa e ripristini riusciti. Aggiorna questa pagina insieme ad AGENTS.md dopo ogni rilascio.

La migrazione `20261209091027_linkedin_social_connections` è applicata a Supabase. Il test di pubblicazione usa risposte simulate del provider, senza pubblicare messaggi reali. Lo Studio rende disponibile il collegamento dopo la configurazione dell’app LinkedIn sul Worker.

La migrazione `20261209091842_meta_social_connections` è applicata a Supabase. Il test Node verifica la scelta della pagina e la pubblicazione su Facebook e Instagram con Graph API simulata. Chromium verifica l’apertura del callback e la scelta e rimozione della pagina. Il collaudo esterno attende l’accesso Meta Developer e una pagina di prova. Per Instagram è richiesto un URL JPEG pubblico.

Il [job GitHub](https://github.com/quadrellif90-collab/marketing-ai-platform/actions/runs/48268372239) è stato bloccato prima degli step. La connessione GitHub non dispone di permessi amministrativi sui runner. Appwrite richiede una sessione Cloud con accesso all’organizzazione. Nessun piano a pagamento è stato attivato. Per il backup reale servono accesso TLS PostgreSQL, chiave pubblica age e destinazione esterna autorizzata.

Studio55 è il nome pubblico e Marketing AI Platform il sottotitolo. Il Worker usa il nome `studio55` e l’indirizzo precedente consente di sincronizzare i dispositivi che avevano preparato la copia offline. L’inventario iniziale conta 452 eventi in attesa di replica e zero consegnati. Il dominio Appwrite è `studio55.fra.appwrite.run`. La rinomina del repository esistente è in attesa di permessi amministrativi.

Nel rilascio `2cda1a9` lo Studio è stato collaudato sui due host con autenticazione Supabase, pagine pubbliche e asset PWA. La prima replica Appwrite ha consegnato 452 eventi e la ricostruzione verificata comprende 30 campagne e 384 voci di listino. Il piano Appwrite risulta Free. Il connettore Cloudflare non dispone dell’accesso alla fatturazione.

La coda di produzione è stata verificata a zero dopo il collaudo. Il trigger Cloudflare è registrato ogni cinque minuti. L’esecuzione automatica del campione non è comparsa durante la finestra di verifica. Verifica le invocazioni pianificate e il ritardo dell’outbox prima di usare la replica come piano di ripristino operativo.

La ripresa del sorgente è documentata nel README e il ramo `lavoro-offline` segue l’ultimo riferimento di consegna. Per Meta, il callback pubblico e la chiave di cifratura sono impostati sul Worker Cloudflare. L’accesso al pannello Meta e le credenziali dell’app Developer restano da configurare per il collaudo con una pagina reale.

La pubblicazione delle campagne mostra anteprima con grafica e testo. Lo Studio compone il JPEG mancante e permette di salvarne uno personalizzato dal Laboratorio. La pagina pubblica serve l’immagine nella finestra attiva e Meta usa il JPEG per i post organici. Il collaudo Meta con una pagina reale richiede ancora l’attivazione dell’app Developer.

## Laboratorio campagne Appwrite

Il laboratorio nativo su `/laboratorio/` comprende account Appwrite, aziende, listino, motore prezzi, varianti, export, pagina pubblica e richieste interne. I motori facoltativi sono Ollama e LM Studio sul dispositivo. Il database Free riusa la risorsa esistente con tabelle separate. L’importazione personale del catalogo e delle bozze precedenti è disponibile da JSON.

Il collaudo HTTPS su Appwrite ha verificato accesso, azienda, listino, salvataggio, pubblicazione, richieste e archiviazione con dati QA. Chromium ha verificato larghezze 375 e 1280 px, download del kit, immagine pubblica e sincronizzazione di una bozza dopo il ritorno online. La risorsa è sul piano Free. Per le aziende già in Supabase, restano la registrazione nativa e l’importazione dell’archivio.


## Porting nativo di Spiaggia 55 Bellaria

Appwrite è il primario operativo per lo Studio campagne. Sono stati migrati e confrontati il titolare, il workspace, 30 campagne, 384 voci di listino, 32 attività, 4 contenuti e 1 prompt. La password precedente è stata trasferita con bcrypt. Una prova con un account separato ha verificato lo stesso metodo. Le campagne pubblicate mantengono stato, finestra e permalink. L’archivio editoriale è consultabile dalla dashboard nativa.

Il flusso AI nativo comprende Ollama e LM Studio, il brief per l’account ChatGPT o altri servizi online e il generatore locale di varianti con grafica ed export. La conferma del titolare e il recupero delle eventuali bozze rimaste sui vecchi dispositivi precedono la dismissione definitiva dei servizi di recupero.

Entrambi gli indirizzi Cloudflare reindirizzano ad Appwrite e mantengono `/recupero-offline` all’origine. La prova in browser ha esportato soltanto le modifiche in coda, senza credenziali di sessione. Supabase è stato sospeso. I dati restano disponibili per recupero amministrativo. Appwrite offre MCP con token JWT utente e accesso in sola lettura alle aziende e alle campagne autorizzate.

Il collaudo del rilascio Appwrite `bffa82b` ha verificato la dashboard a 375 e 1280 px, la navigazione fra archivio e impostazioni, la pagina pubblica migrata, l’isolamento aziendale e il salvataggio offline cifrato con sincronizzazione al rientro. Il CRM nativo offre le richieste di prenotazione. CRM avanzato, automazioni esterne, ulteriori provider AI online e prova di ripristino completo da copia separata restano attività aperte. Le API social erano parte del sistema storico e la versione Appwrite produce materiali da esportare e condividere.

L’Appwrite nativo supporta OpenRouter con il router gratuito e chiave personale per singola richiesta. Il test copre l’inoltro al solo modello gratuito.

Il flusso Appwrite riprende la vista Oggi e il menu laterale dello Studio. Il calendario recupera le date editoriali. Nel brief si può richiamare una voce di listino o preparare una campagna senza prezzo, con grafica ed export. La riscrittura AI riceve anche settore e canale.

Lo sviluppo locale usa `npm run dev` e può puntare ad Appwrite. Il rilascio parte dal PC con `npm run deploy:appwrite`. GitHub e Appwrite sono sufficienti per il lavoro ordinario. La configurazione legacy Cloudflare e Supabase è stata rimossa dalla funzione Appwrite.

L’Assistente AI produce piani strutturati e memorizza ogni task o revisione completati online. Offre un flusso senza chiavi, Ollama, LM Studio e OpenRouter Free per i piani. Il motore fotografico locale usa il prompt generato e passa il JPEG alla campagna. Il collaudo con un modello fotografico installato sul PC e la sincronizzazione offline della memoria dell’assistente sono attività aperte.

L’Assistente genera immagini dentro Studio55 con AI Horde online, Stable Diffusion o LocalAI. Gli editor possono scegliere un motore indipendente dal modello usato per il testo. La coda AI Horde è riprendibile nella stessa scheda.


## 12 dicembre 2026 · Studio mobile e Impostazioni AI native

La nuova navigazione mobile espone Oggi, Assistente e Campagne. Impostazioni AI gestisce OpenRouter con OAuth PKCE o chiave, preferenze per i modelli gratuiti, token AI Horde e ricerca dei motori locali. Le credenziali personali sono cifrate nella tabella privata Appwrite. ChatGPT resta disponibile tramite brief e account personale. Restano da verificare il consenso con un account OpenRouter reale e il flusso nel browser nativo del telefono del titolare.


## 12 dicembre 2026 · OAuth dei provider e valutazione VoltAgent

- **Kilo** supporta OAuth 2.1 pubblico con PKCE, token rotanti e revoca. Studio55 usa la risorsa inference con i soli modelli gratuiti. L’autorizzazione reale richiede il consenso dell’utente.
- **Gemini** supporta OAuth per la Gemini API. L’attivazione diretta richiede un progetto Google Cloud con API abilitata, client OAuth, schermata del consenso e verifica del livello gratuito. [Google](https://ai.google.dev/gemini-api/docs/oauth)
- **ChatGPT e Claude** hanno credenziali distinte dalle API di inferenza. Il login Codex non autorizza chiamate generiche OpenAI API. Anthropic vieta il login Claude.ai per app di terze parti. [OpenAI](https://developers.openai.com/api/reference/overview#authentication) · [Anthropic](https://code.claude.com/docs/en/legal-and-compliance)
- **OpenCode Console, Z.ai e DeepSeek** documentano API key per l’inferenza. Nessun OAuth pubblico per queste API è stato identificato nelle guide consultate. [OpenCode](https://opencode.ai/docs/console/models/) · [Z.ai](https://docs.z.ai/api-reference/introduction) · [DeepSeek](https://api-docs.deepseek.com/)

Il pilot locale di `@voltagent/evals@2.0.5` ha valutato due piani sintetici senza API, credenziali o VoltOps. Il controllo esige almeno tre azioni e rileva che il validatore attuale accetta un piano con una sola azione. Punteggio 0,5 su 1 atteso. In modalità sviluppo il pacchetto tenta di aggiornare il registro da models.dev. Con `NODE_ENV=production` e fetch bloccato, il pilot ha concluso con zero chiamate. Prima di introdurre il framework a runtime, verificare un caso che richiede stato persistente o approvazione tra più sessioni. La funzione Appwrite attuale ha un timeout di 30 secondi e le immagini possono rimanere in coda per minuti. [VoltAgent Workflows](https://voltagent.dev/docs/workflows/overview/) · [VoltAgent Evals](https://github.com/VoltAgent/voltagent/tree/main/packages/evals)


## 12 dicembre 2026 · Flusso rapido, kit e ripresa del lavoro

Le sette migliorie del brainstorming usano i dati e l’infrastruttura già presenti. Il collaudo guidato copre un listino sintetico, varianti, export, identità aziendale, ripresa foto, richieste e conflitti offline. Il tempo obiettivo di cinque minuti va confermato con una campagna reale preparata dal titolare su telefono. I conteggi per campagna si riferiscono alle richieste caricate. La valutazione VoltAgent è disponibile come test locale facoltativo.

### Revisione della pubblicazione

Anteprima pubblica prima della conferma, ricerca per titolo e stato e duplicazione in bozza. Le versioni storiche si riusano senza trascinare le date già impostate. Il test mobile copre conferma e annullamento.

### Risultati delle campagne e follow-up

Link per canale, attribuzione delle richieste, conteggi per fonte e campagna, note interne, promemoria, filtri ed export aggregato. I risultati si basano sui moduli ricevuti tramite Studio55 e sulle conferme registrate manualmente.

### Studio multi-azienda e processi configurabili

Il portafoglio riassume i dati operativi disponibili al ruolo. Ogni azienda può configurare campi di settore, nomi delle fasi CRM, regole di revisione e motori. I modelli copiabili preservano soltanto la struttura. Le approvazioni sono associate al contenuto effettivo della campagna. Le varianti Esperienza e Risparmio hanno link espliciti e conteggi osservativi. Quota e capacità vanno misurate con l’uso reale di più aziende sul piano Free.

### Controlli di lancio e passaggi tra ruoli

Checklist del modello e dell’azienda, invio atomico dall’anteprima, secondo approvatore facoltativo, rientro diretto dalla revisione alla bozza o alla pubblicazione, coda delle prossime azioni. Restano da misurare il tempo di preparazione sul telefono reale e il carico per azienda del piano Free.


## 14 dicembre 2026 · Interventi dopo l’audit

Configurate sul piano Free le due regole Appwrite per autenticazione e moduli pubblici. Il rilascio nativo incorpora il commit nell’archivio, verifica i test e attende il build prima di attivarlo. La coda offline lascia procedere le bozze valide oltre quelle da controllare. Le varianti pubbliche mantengono il JPEG approvato. Restano scadenza delle copie locali, query indicizzate per sede e collaudo con utenti, telefoni e provider reali. Il ripristino amministrativo Appwrite e la decisione sulla visibilità GitHub restano aperti.

L’export amministrativo offline aggiunge tabelle native, richieste, memoria AI e inventario di account e ruoli al percorso di recupero. Restano la configurazione della chiave di sola lettura, la destinazione reale della copia e il ripristino di prova in ambiente isolato.

## 14 dicembre 2026 · Navigazione per sede

Campagne, CRM, memoria AI e revisioni cercano i risultati autorizzati fino a tre lotti di righe per richiesta. Oggi distingue i riepiloghi di bozze e richieste quando sono parziali. La pagina pubblica di sede esamina 100 righe per pagina e conserva i parametri `pagina` e `canale`. I campi indicizzati per profilo, stato e pubblicazione restano da introdurre con una migrazione e una prova di carico.

## 14 dicembre 2026 · Durata delle copie offline

La copia Appwrite nativa richiede verifica dei permessi ogni sette giorni e la riapertura delle copie precedenti richiede un primo sblocco online. Lo snapshot viene rimosso quando la verifica rileva un accesso revocato o limitato alla sede. La coda cifrata resta recuperabile dopo il ritorno online, subordinata ai permessi effettivi. Restano il collaudo con iPhone e PC del titolare e il ripristino amministrativo Appwrite in ambiente isolato.


## 14 dicembre 2026 · Ripristino amministrativo Appwrite

Il comando di ripristino autentica la copia cifrata, controlla lo schema e rifiuta l’origine e la produzione. L’anteprima è in sola lettura. Il comando rilegge i record a fine operazione e può riprendere da un’interruzione senza sovrascrivere dati divergenti. Gli account richiedono riattivazione verificata. Restano da eseguire una copia reale verso la destinazione operativa e il collaudo con i dati effettivi.

## 14 dicembre 2026 · Informativa e richieste pubbliche

I moduli pubblici leggono il testo e l’eventuale link HTTPS configurati dall’azienda. Nel CRM le richieste nuove includono la versione accettata, il testo, il link e la data quando il modulo ha trasmesso la versione. Un modulo aperto prima della modifica deve essere ricaricato. Restano da definire per ogni azienda il testo definitivo e il ciclo di conservazione, esportazione individuale e cancellazione dei dati.


## 14 dicembre 2026 · Diagnostica Appwrite

Controllo privato di Auth e TablesDB con il token di monitor, riferimenti di incidente e cronologia diagnostica in memoria limitata per istanza. Il rilascio può verificare le dipendenze dopo l’attivazione. Restano aperti la conservazione persistente, le notifiche e il collaudo con credenziali utente reali.

## 14 dicembre 2026 · Motore immagini sul PC del titolare

Collaudata la generazione da Studio55 in Chrome su Windows con Stable Diffusion CPU e il preset ordinario di 512 × 512 e dodici passaggi. La foto è stata scaricata dal pulsante dell’Assistente e decodificata dal browser. Il collaudo ha usato una sessione e un’azienda sintetiche. Restano aperti il collaudo su iPhone con l’account del titolare e la sincronizzazione offline della memoria dell’assistente.

## 14 dicembre 2026 · Preparazione del pilot commerciale

L’estratto individuale dal CRM esporta in JSON i dati presentati con la richiesta e la prova dell’informativa, quando presente. Titolari e amministratori possono scaricarlo dalla scheda della richiesta. La procedura di avvio assistito copre ruoli, listino, prima campagna, verifica dei contatti e copie cifrate. La capacità sul piano Free va misurata durante i primi avvii. Il checkout automatico e la fatturazione in-app restano fuori dal pilot.

## 25 dicembre 2026 · Appwrite congelato, passaggio a Cloudflare e Supabase

Il dominio `studio55.fra.appwrite.run` risponde 402 `router_limit_exceeded`: la console indica l’esaurimento dei crediti di revisione codice del piano Free (accesso API sospeso) mentre gli altri consumi restano sotto i limiti. I dati sono intatti: 30 campagne, due righe di azienda di cui una alias, un team, un account, 452 righe di giornale. Il ciclo si rinnova il 7 gennaio 2027. Prodotto e verificato l’archivio cifrato `.studio55-backup` dei dati, custodito fuori dal repository pubblico con passphrase separata.

Scritta l’analisi in [migrazione-servizi.md](migrazione-servizi.md) con dieci milestone: export e custodia dei dati, nuova casa su Cloudflare Workers con Supabase Free (accesso, dati, pagine pubbliche), team e inviti, CRM completo, Assistente e impostazioni AI, fonti e importazione listino, copia offline, backup e ripristino, MCP e diagnostica, link pubblici e documentazione. Nessun servizio modificato e nessun costo attivato.

## 25 dicembre 2026 · CRM delle richieste su Cloudflare D1

Il modulo pubblico e il CRM delle richieste funzionano sul database D1: la richiesta viene salvata con consenso, versione e prova dell’informativa, canale e variante. Il CRM filtra per campagna, stato, canale e scadenza, salva note interne, promemoria, responsabile e motivo di chiusura, esporta il CSV aggregato senza contatti ed esporta in JSON o elimina la singola richiesta solo per titolare e amministratore. I conteggi per canale e variante e la vista «Da ricontattare oggi» seguono i permessi e l’ambito per sede. L’elenco è paginato con cursore anche con più di 50 richieste. Dati sintetici rimossi da D1 dopo il collaudo.

## 25 dicembre 2026 · Assistente e impostazioni AI su Cloudflare D1

Preferenze, collegamenti cifrati, memoria dei piani e coda foto funzionano su D1 con il segreto del Worker `STUDIO55_AI_VAULT_KEY`. Kilo OAuth usa l’indirizzo del Worker e conserva il client tra i rinnovi; le richieste ai provider passano dal Worker e usano solo modelli gratuiti, con conferma del brief per Kilo. Verificati salvataggio cifrato, isolamento tra account, ambiti per profilo, ruoli della memoria, cataloghi gratuiti OpenRouter e Kilo, prova motore, validazioni di riscrittura e apertura e chiusura dei collegamenti. Restano il collegamento con account reali OpenRouter e Kilo e una generazione AI Horde reale. Dati sintetici rimossi da D1.

## 25 dicembre 2026 · Fonti pubbliche e importazione listino su Cloudflare D1

La lettura delle pagine pubbliche sul nuovo runtime usa DNS over HTTPS, rifiuta gli indirizzi interni prima di ogni richiesta e controlla ogni reindirizzamento HTTPS. L’analisi in blocco resta a due fonti contemporanee con errori per pagina. I lettori PDF e XLSX sono serviti dal Worker e funzionano nel browser; importazione da pagina, testo, CSV, XLSX e PDF, anteprima e salvataggio delle sole voci selezionate sono verificati live. Dati sintetici rimossi da D1.

## 25 dicembre 2026 · Copia offline cifrata su Cloudflare D1

Riportata sul nuovo Worker la copia offline cifrata nativa. `/laboratorio/sw.js` conserva il guscio dell’app nella cache `studio55-native-<revisione>` con prima la rete e poi la cache; l’archivio IndexedDB `studio55-native-offline` usa PBKDF2-SHA-256 con 600.000 iterazioni e AES-256-GCM legato all’email, e la copia si attiva da Impostazioni con una passphrase. La validità è di sette giorni dalla verifica online; le bozze in coda si sincronizzano al ritorno online tramite le API del Worker con sessione autorizzata, con conservazione delle versioni in conflitto e salvataggio della versione locale come nuova bozza. La gestione degli errori di sincronizzazione è stata resa tollerante a risposte mancanti o rifiutate. Verificati live script e guscio in cache, attivazione, cifratura senza testo in chiaro, modifica offline in coda, sincronizzazione, conflitto, passphrase errata, scadenza a sette giorni e blocco dell’accesso offline dopo il reset della sessione; dati sintetici rimossi da D1. La registrazione del service worker non è stata provata nel browser in-app (API assente): da verificare su iPhone o PWA.

## 25 dicembre 2026 · Allineamento del rilascio e dei servizi

Corretto il test del redirect manuale delle richieste AI: falliva sul runner e da solo bloccava ogni push (21 run fallite con altrettante email GitHub). Il workflow `Studio55 Cloud` ora usa `actions/checkout@v5` e `actions/setup-node@v5`, salta il rilascio con un avviso se i segreti Cloudflare mancano e verifica `/health` sull’indirizzo reale del Worker. Aggiunti i segreti del repository `CLOUDFLARE_API_TOKEN` (token «Studio55 GitHub Actions», permessi Workers Scripts Write e Account Settings Read) e `CLOUDFLARE_ACCOUNT_ID`: la run del commit `bca5cd0` ha superato verifica e deploy conservando binding e segreti del Worker (`keep_vars = true`). Reso compatibile il client generato con il bundle del Worker (shim `__name`) e la risoluzione dei lettori PDF e XLSX. Allineati README, AGENTS e guida operativa al servizio Cloudflare; il dominio Appwrite resta l’archivio congelato (HTTP 402) e i vecchi Worker rispondono 404. Restano la registrazione del service worker su iPhone/Safari e il passaggio dei vecchi indirizzi pubblici al nuovo dominio.

## 25 dicembre 2026 · Backup portabile, strumenti amministrativi e copia periodica

Il backup portabile cifrato del Laboratorio esporta e ripristina sul database D1 listino, campagne con JPEG, voci editoriali e sezioni di impostazioni, con anteprima di origine e destinazione; il ripristino ripetuto salta le copie già presenti. Verificato live su aziende sintetiche, poi rimosse da D1. Aggiunti gli strumenti amministrativi Supabase per export cifrato e ripristino in un progetto isolato con piano, ripresa e verifica in lettura, collaudati su un progetto simulato; resta la prova su un progetto Supabase reale isolato. La copia cifrata periodica del database D1 gira da GitHub Actions ogni domenica e su richiesta, verifica il ripristino in SQLite isolato con integrità e conteggi e conserva l’artifact per 90 giorni: prima run riuscita con 32 righe, 1 team, 1 membership e 1 utente verificati.

## 25 dicembre 2026 · MCP e diagnostica sul Worker Cloudflare

Il server MCP sul Worker (`POST /mcp`) accetta il token di sessione del nuovo servizio (64 esadecimali) in `Authorization: Bearer` e applica i permessi dell’account su D1: `list_workspaces` mostra solo le aziende delle membership confermate, `list_campaigns` solo le campagne visibili del ruolo e della sede richieste, senza dati dei contatti. Verificato live con una sessione temporanea: `tools/list`, azienda Spiaggia 55 Bellaria, prime 10 campagne, token errato `401` e sessione rimossa. `/_internal/readiness` con `STUDIO55_MONITOR_TOKEN` verifica Auth (`studio_users`) e database (`studio_rows`) con query riservate senza restituire righe; `/health` resta leggero con stato, versione e revisione. Gli ultimi 32 errori restano in memoria per istanza con riferimento casuale, categoria della rotta, stato, revisione, durata, dipendenza (`auth`, `tables`, `other`) e stato a monte, senza percorsi, credenziali o dati dei clienti.

## 25 dicembre 2026 · Link pubblici al nuovo indirizzo

L’indirizzo `https://studio55-cloud.quadrellif90.workers.dev` è quello canonico: `src/studio-handoff.mjs` e `src/redirect-worker.mjs` reindirizzano con 302 le vecchie rotte `/`, `/studio`, `/studio/`, `/laboratorio` senza barra finale, `/p/:azienda`, `/media/campagne/:id.jpg` e `/media/campaigns/:id.jpg` verso l’equivalente `/laboratorio/...`, senza inoltrare la query. Le pagine pubbliche (campagna, alias, indice di sede), l’app, il link di condivisione in sviluppo, il documento client Kilo e lo script Windows per i motori locali usano il nuovo indirizzo. README, AGENTS, guida operativa e guida al pilot descrivono il servizio Cloudflare; il progetto Appwrite resta l’archivio in sola lettura con i dati esportati. Verificato live il 25 dicembre 2026 (revisione `7808216`): `/health`, canonical su app, alias e campagna, redirect 302 delle vecchie rotte, client Kilo canonico, readiness `ready`; verifica e deploy automatici riusciti con il nuovo test `tests/canonical.test.mjs`.


## 25 dicembre 2026 · Avvisi email per le nuove richieste

In Impostazioni → Richieste, titolari e amministratori scelgono l’indirizzo dell’account e attivano l’avviso email per ogni nuova richiesta ricevuta dai moduli pubblici; il pulsante Invia prova verifica l’invio. Il messaggio contiene solo campagna, canale, data e collegamento alle Richieste, senza testo né dati di contatto; Resend consegna al solo indirizzo del titolare finché non è verificato un dominio. Una richiesta genera al massimo un avviso, anche in caso di invio duplicato, e un errore di invio non blocca il salvataggio. Verificato live il 25 dicembre 2026 (revisioni `36bd9d1` e `ce7b84b`): salvataggio e ripristino dell’avviso, prova email accettata da Resend, collegamento diretto al pannello Richieste; il percorso completo è coperto da `tests/request-alert.test.mjs`. Restano la verifica con un dominio Resend verificato per indirizzi diversi da quello del titolare e la prova live con una campagna che raccoglie richieste.


## 25 dicembre 2026 · Anteprime social delle campagne

Le pagine pubbliche delle campagne includono Open Graph e Twitter Card con titolo, descrizione breve del testo pubblico, URL canonico e immagine assoluta sull’indirizzo canonico quando la campagna ha un JPEG salvato; gli indici di alias e sede hanno titolo, descrizione e URL canonico senza immagine. I valori sono codificati e non espongono note interne, campi di lavoro o dati di contatto. Verificato live il 25 dicembre 2026 (revisione `0aa3179`) su campagna pubblicata e alias; i casi con immagine, indice di sede, descrizione troncata, escaping e assenza di campi interni sono coperti da `tests/canonical.test.mjs`. Restano la prova con i crawler esterni di WhatsApp o social e un indice di sede attivo con dati reali.


## 25 dicembre 2026 · Sessioni attive e ultimo utilizzo

In Impostazioni → Sicurezza l’utente vede le sessioni attive del proprio account con data di creazione, ultimo utilizzo e indicazione della sessione corrente, e con **Esci dagli altri dispositivi** revoca tutte le altre. D1 conserva `last_used_at` in `studio_sessions`, aggiornato a ogni richiesta autenticata; l’elenco e la revoca richiedono una sessione valida, filtrano per account e non espongono token né hash. Verificato live il 25 dicembre 2026 (revisione `0097ede`): elenco di 13 sessioni con sessione attuale e ultimo utilizzo, `401` senza sessione, revoca delle altre 12 mantenendo valida quella corrente; coperto da `tests/sessions.test.mjs`. Resta la prova da un secondo dispositivo reale con browser distinto.


## 25 dicembre 2026 · Avviso di nuova versione

Il service worker conserva una nuova revisione in una cache diversa e, all’attivazione con cache precedenti, invia ai client la revisione e la cache da usare; `studio.js` porta la revisione servita e l’app mostra l’avviso non bloccante «Nuova versione disponibile» con **Aggiorna** solo quando differisce. Il tocco elimina le cache vecchie e ricarica senza toccare IndexedDB; l’avviso non ricarica da solo e il controllo degli aggiornamenti riprova al ritorno online se era avvenuto offline. Verificato live il 25 dicembre 2026 (revisione `de96739`): revisione iniettata in `studio.js`, avviso dopo controllo offline→online, testo in modifica conservato senza reload, tocco che svuota le cache e ricarica con IndexedDB preservato; il controllo del service worker è coperto da `tests/update.test.mjs`. Restano la prova reale in un browser con service worker e su iPhone/Safari.


## 25 dicembre 2026 · Registro degli errori di servizio

Ogni risposta di servizio con stato almeno 500 o 429 viene salvata dal Worker in D1 in righe riservate `studio-diagnostics` con data, riferimento casuale, categoria, stato, revisione, durata, dipendenza e stato a monte, senza percorsi, query, credenziali o dati dei clienti; la retention elimina le voci oltre 30 giorni e mantiene al massimo le 200 più recenti. In Impostazioni → Diagnostica, titolare e amministratore vedono lo stato del servizio, filtrano per categoria, stato e periodo, aprono il dettaglio e possono svuotare il registro dopo conferma. Verificato live il 25 dicembre 2026 (revisione `16a752c`): un errore 429 di accesso è stato salvato, mostrato dall’API e dalla schermata, filtrato e rimosso con Svuota registro; coperto da `tests/diagnostics-log.test.mjs`. Restano le notifiche automatiche degli errori.



## 26 dicembre 2026 · Rubrica contatti, consensi e iscrizione newsletter

In **Impostazioni → Contatti**, titolari e amministratori vedono la rubrica per azienda con nome, email, stato del consenso (`concesso`, `in attesa`, `revocato`), origine (`richiesta`, `campagna`, `import`) e data. I contatti delle richieste esistenti sono proposti al volo senza duplicati; l’elenco a schede ha ricerca, **Importa CSV** con anteprima modificabile e correzione delle righe, e il dettaglio con **Esporta** in JSON ed **Elimina** (che lascia una riga di soppressione per i contatti proposti dalle richieste). La pagina pubblica `/laboratorio/iscrizione/:azienda` invia un’email di conferma con doppio consenso e ogni messaggio include un link di disiscrizione che imposta subito `revocato` nella lista di soppressione. I token restano fuori dall’elenco; nomi, email e note non entrano nella diagnostica né nella copia offline. Verificato live il 26 dicembre 2026 (revisione `6a6deca`): elenco vuoto con «Nessun contatto», anteprima CSV e import di un contatto sintetico, scheda con Esporta/Elimina, pagina pubblica, conferma, disiscrizione con stato `revocato` in D1 e rimozione dei dati sintetici; coperto da `tests/contacts.test.mjs`. Restano la prova con un dominio Resend verificato per indirizzi diversi da quello del titolare e l’invio delle newsletter (milestone successiva).



## 26 dicembre 2026 · Invio newsletter ai contatti consenzienti

In **Impostazioni → Newsletter**, titolari e amministratori compongono una newsletter con oggetto e testo, scelgono un segmento tra i contatti con consenso attivo (tutti o per origine: campagna, import, richiesta), vedono l’anteprima e inviano una prova all’indirizzo dell’account o l’invio vero tramite Resend. Ogni messaggio include il link di disiscrizione del contatto, i revocati e gli in attesa vengono saltati e il token mancante viene generato e salvato. Gli invii sono registrati in D1 (`studio-newsletters`) con data, oggetto, segmento, destinatari, consegnati ed errori, senza email né token; lo stesso contenuto e segmento non viene inviato due volte. Un avviso segnala quando il dominio del mittente non è verificato. Verificato live il 26 dicembre 2026 (revisione `e7db31c`): composer con conteggio destinatari e anteprima, prova accettata da Resend all’indirizzo del titolare, invio reale con 2 destinatari, 1 consegnato e 1 errore per mittente non verificato, registro invii, avviso dominio e ripetizione senza duplicato; dati sintetici rimossi da D1; coperto da `tests/newsletter.test.mjs`. Restano la prova con un dominio Resend verificato per invii a più destinatari reali e la gestione di liste molto numerose rispetto ai limiti di invio del provider.

## 26 dicembre 2026 · Misura visite e conversioni delle campagne

Le pagine pubbliche di campagna e profilo registrano in D1 (`studio-analytics`) visualizzazioni, clic sui link tracciati e invii del modulo per campagna, canale e variante, senza cookie né dati personali. La scheda della campagna, l’elenco campagne e il riepilogo di Oggi mostrano visualizzazioni, clic, invii e tasso di conversione con confronto tra canali e varianti, rispettando i permessi e l’ambito per sede; il titolare e l’amministratore possono azzerare i dati di una campagna senza toccare le richieste CRM. Verificato live il 26 dicembre 2026 (revisioni `4c90286` e `bc252d7`): vista di una campagna e di una pagina profilo, clic tracciato da profilo e alias, invio del modulo con variante Risparmio, conversione 100% nel dettaglio, statistiche in Oggi e nella scheda campagna, azzeramento via API con richieste CRM intatte e rimozione dei dati sintetici da D1; coperto da `tests/analytics.test.mjs`. Restano la prova del tracciamento clic su iPhone/Safari reali e una protezione anti-spam dedicata per l’endpoint pubblico degli eventi.

## 27 dicembre 2026 · Esporta Reel e Storie animate dalla campagna

Nel Laboratorio, **Reel e Storia animata** compone dalla campagna corrente un video verticale di massimo 15 secondi animando con movimento leggero titolo, foto, prezzo e invito all’azione nei colori del marchio. L’anteprima è nel browser; **Esporta video** scarica un file WebM o MP4 senza servizi esterni e **Condividi video** usa il foglio di condivisione nativo con il file video, ripiegando sul download se non disponibile. La bozza conserva il template (`reel` o `story`) e la durata tra 5 e 15 secondi nel campo `motion`, il JPEG resta invariato e le stesse impostazioni passano nel backup e nel ripristino. Verificato live il 27 dicembre 2026 (revisione `0bc68ab`): anteprima dei due template, salvataggio e riapertura con template Storia e durata 9, JPEG identico byte per byte, esportazione MP4 720 × 1280 sotto i 6 secondi per una richiesta di 5 con condivisione del file tramite `navigator.share`; bozza reale ripristinata allo stato iniziale; coperto da `tests/motion.test.mjs` (95 test superati, verifica e deploy riusciti). Restano la prova del foglio di condivisione su iPhone reale e l’esportazione WebM nei browser senza MP4.
