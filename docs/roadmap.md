# Roadmap Studio55

| Area | Stato |
| --- | --- |
| Dashboard, PWA, autenticazione, aziende e ruoli | Distribuiti. Test Chromium locale (375 e 1280 px) e test HTTPS autenticato in produzione con dati sintetici. |
| Pagina Studio per tutte le aziende | Layout dello Studio originale, pagina diretta, calendario, grafiche, Coach e archivio. Proposte per settore via gateway o brief per il proprio account ChatGPT. Preventivo stagionale in Spiaggia 55. |
| Lavoro offline e sincronizzazione | Copia cifrata per dispositivo, bozze e dati editoriali modificabili e coda sincronizzata con conflitti conservati. |
| Configurazione integrazioni | Pannello per azienda con permessi, modelli e profili social. Chiave OpenAI personale temporanea e con conferma costi. OAuth Meta e LinkedIn implementato. App Developer, permessi e collaudo con profili di prova ancora aperti. |
| Assistente e social | Conversazione con scelta modello online o Ollama locale. ChatGPT personale in scheda separata. Condivisione nativa e link ai social. L’adattatore OpenAI API richiede configurazione dedicata. |
| Cataloghi, listini, CRM, contenuti, prompt e advertising | CRUD con policy per azienda. Listini CSV, JSON e stampa PDF. Advertising come piano operativo. |
| Campagne, pagine pubbliche e automazioni | Approvazione, conferma, archiviazione e finestra di visibilità. Condivisione assistita. Pubblicazione diretta da Facebook, Instagram professionale e LinkedIn con conferma e ricevuta per rete. |
| AI e MCP | Gateway autenticato con quote, fallback manuale e MCP in sola lettura. Workers AI, modello manuale e MCP verificati in produzione. Provider esterni configurabili con chiavi dedicate. |
| Cloudflare e Supabase | Worker `studio55` sul nuovo indirizzo principale e migrazioni applicate a Studio55 Platform. Usa `/health` come riferimento per la revisione effettiva. |
| Appwrite | Progetto Free con indirizzo secondario e giornale cifrato. Il failover dati resta una procedura controllata. |
| Sicurezza, CI/CD e backup | RLS e test transazionali verificati su Supabase. GitHub è usato per il backup del sorgente. Rilascio diretto da Cloudflare. Ripristino cifrato verificato in un PostgreSQL 17 isolato con dati sintetici. Restano backup di produzione e prova del relativo ripristino. |
| Avvio commerciale | Workspace assegnato al titolare. Importazione della base originale verificata con 30 bozze, 32 attività, 384 tariffe, 4 contenuti e 1 prompt. Eventuali modifiche salvate sul dispositivo richiedono il backup JSON dell’Archivio originale. Registrazione pubblica da collaudare con una destinazione SMTP autorizzata. |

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
