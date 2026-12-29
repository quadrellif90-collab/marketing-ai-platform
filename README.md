# Studio55

**Marketing AI Platform**

Piattaforma commerciale per più aziende. Il primo workspace è Spiaggia 55 Bellaria. L’applicazione gira sul Worker Cloudflare `studio55-cloud` con database Cloudflare D1 `studio55` (piano gratuito) per accesso, aziende, campagne e hosting. Appwrite resta l’archivio in sola lettura con i dati esportati. L’indirizzo canonico è `https://studio55-cloud.quadrellif90.workers.dev`: le vecchie rotte `/`, `/studio`, `/laboratorio` senza barra finale, `/p/:azienda`, `/media/campagne/:id.jpg` e `/media/campaigns/:id.jpg` reindirizzano al corrispondente `/laboratorio/...` del nuovo servizio; i link delle campagne pubblicate e quelli di condivisione usano questo indirizzo.

- [Apri Studio55](https://studio55-cloud.quadrellif90.workers.dev/laboratorio/)
- [Release ufficiali](https://github.com/quadrellif90-collab/marketing-ai-platform/releases)
- [Campagne pubbliche di Spiaggia 55 Bellaria](https://studio55-cloud.quadrellif90.workers.dev/laboratorio/p/spiaggia-55-bellaria)
- [Istruzioni per gli agenti](AGENTS.md)
- [Esercizio, collaudo e ripristino](docs/operations.md)
- [Roadmap e stato](docs/roadmap.md)

Accedi con il tuo account Studio55 (email e password gestite dal servizio; per gli account migrati dalla versione precedente vale la password esistente). Su telefono la barra in basso apre Oggi, Assistente e Campagne. In **Altro** trovi calendario, listino, archivio e impostazioni. Puoi creare campagne con varianti di testo e grafiche JPG, pubblicare pagine con richieste di prenotazione e lavorare sulle bozze offline.

Da **Oggi** puoi avviare una campagna o riaprire una bozza recente con la sua anteprima. Le scorciatoie aprono Assistente e Listino. La vista usa l’azienda e il profilo selezionati. Le richieste da assegnare aprono il CRM filtrato. In modalità offline puoi riprendere le bozze presenti nella copia del dispositivo.

### Campagne, identità e richieste

In **Impostazioni → Fonti web e social**, titolari e amministratori possono analizzare una pagina HTTPS pubblica, aggiungere i collegamenti trovati e salvare spunti per testi, direzione fotografica e composizione. Con **Analizza le fonti selezionate** puoi verificare l’intera lista e aprire i risultati di ogni pagina. Il backup cifrato conserva fonti e ispirazione. Se una pagina richiede accesso o blocca l’anteprima, aggiungi il link e inserisci una nota verificata. L’Assistente e le nuove grafiche usano i valori approvati. I colori impostati nell’Identità aziendale hanno la precedenza.

In **Impostazioni → Processi, settore e permessi AI** scegli il profilo dell’azienda. Sono disponibili stabilimento balneare, ristorazione, negozio, ospitalità, servizi professionali, benessere, eventi e attività generica. Il profilo determina i campi dell’Assistente e del Laboratorio, la direzione fotografica del piano, il kit e il modulo della nuova pagina pubblica. Puoi personalizzare i campi e usare i colori, il logo e la foto autorizzata della tua azienda.

Da **Listino e offerte → Crea campagna con AI**, scegli una voce, un obiettivo e una strategia. Puoi mettere in evidenza il valore, il risparmio verificato o la prenotazione. Inserisci il prezzo obiettivo, conferma la comparabilità se usi il risparmio e prepara piano e foto con i motori configurati. **Apri nel laboratorio campagne** trasferisce testo, foto e dati di listino in una nuova bozza da rivedere. Da lì puoi scaricare il kit, salvare, sottoporre a revisione e pubblicare.

Con **Listino e offerte → Importa listino e offerte**, carica un PDF con testo selezionabile, un Excel `.xlsx` o un CSV, incolla il testo oppure indica una pagina HTTPS pubblica. Per i fogli puoi usare le intestazioni `Voce`, `Prezzo`, `Dal`, `Al` e `Condizioni`. Le ultime tre sono facoltative. L’anteprima mostra il passaggio da cui provengono i dati e permette di correggerli. Solo le voci selezionate vengono aggiunte e le voci con nome e prezzo già presenti restano intatte. Il listino di destinazione segue l’azienda e il profilo attivi. Date e condizioni confluiscono nel brief della campagna. Le date del listino descrivono l’offerta e il calendario di pubblicazione si imposta nel Laboratorio.

L’estrazione di base funziona senza un account AI. Per un aiuto su testo meno strutturato, attiva **Usa il motore AI configurato**. Un modello locale elabora il testo sul dispositivo. Un modello online riceve il solo estratto della fonte e usa il livello gratuito configurato. La lettura PDF e Excel avviene nel browser. Per una scansione serve una copia con testo selezionabile. Per una pagina con accesso o caricamento dinamico, scarica il listino o incolla il testo.

Apri **Oggi → Nuova campagna**. Scegli un obiettivo, usa una voce del listino e verifica prezzo, condizioni e date. Il flusso passa all’anteprima con varianti esperienza, risparmio verificato e prezzo del pacchetto quando l’offerta è comparabile. Scarica post e storia o copia il messaggio WhatsApp. Dopo la pubblicazione puoi copiare il link. Le finestre di visibilità usano date inclusive in UTC.

Nel Laboratorio, **Composizione e taglio** offre copertina fotografica, pagina editoriale e vetrina. Puoi scegliere un titolo breve per il JPG, visualizzare la foto intera oppure regolare il punto focale. Passa da post verticale a quadrato, storia o orizzontale e scarica il JPG. Usa **Ricomponi il JPG salvato** per applicare le nuove impostazioni a una bozza con foto sorgente disponibile. Le nuove bozze conservano separatamente la foto sorgente compressa e il JPG approvato. Puoi cambiare formato dopo aver riaperto la bozza. La foto può provenire da una generazione dell’Assistente, dalla tua azienda o da un caricamento.

**Manifesto** separa la fotografia dal testo e riprende i colori del marchio. Lo stile automatico lo propone per il risparmio su un’offerta dichiarata comparabile. Il prezzo e il risparmio sono leggibili separatamente. La variante orientata al valore privilegia il beneficio confermato. Puoi impostare Manifesto come composizione del profilo oppure sceglierlo per una singola campagna.

Nel Laboratorio, **Reel e Storia animata** genera dalla campagna un video verticale di massimo 15 secondi con titolo, foto, prezzo e invito all’azione animati nei colori del marchio. L’anteprima è nel browser; **Esporta video** scarica un file WebM o MP4 e **Condividi video** usa il foglio di condivisione del dispositivo quando disponibile, senza servizi esterni. La bozza conserva template e durata e il JPG resta invariato.

Su telefono la grafica viene prima dei campi di modifica quando c’è una proposta. **Post** e **Storia** cambiano l’anteprima. **Formato da salvare** controlla il JPG della bozza e della pagina pubblica. **Pagina pubblica** apre l’anteprima dello stesso contenuto che vedrà il cliente. La conferma è disponibile online solo a chi ha il permesso di pubblicare. Le pagine pubbliche includono titolo, descrizione breve, immagine quando è salvata e collegamento canonico per le anteprime dei link su WhatsApp e social.

Con **Anteprima e pubblica** controlli la grafica, il testo, il prezzo, la visibilità e il modulo prima di confermare. In **Campagne** puoi cercare per titolo, filtrare per stato e usare **Duplica in bozza** per riutilizzare i contenuti. La copia riceve un nuovo collegamento al salvataggio e riparte senza le date della campagna di partenza.

Titolari e amministratori possono salvare tono, pubblico, colori, logo, foto autorizzata e decisioni nelle **Impostazioni → Identità aziendale**. In **Richieste** possono distinguere Nuova, Risposto, Confermata e Chiusa, e vedere i conteggi delle richieste caricate per campagna.

Nella campagna pubblicata, **Condividi per canale** genera link distinti per Instagram, Facebook, WhatsApp, email, Google e sito web. Se il cliente invia il modulo passando da quel link, trovi il canale in **Richieste**. Filtra le richieste caricate, annota il prossimo contatto e scarica il riepilogo CSV per canale. Il riepilogo conta richieste e conferme registrate; visite, clic sui link e invii del modulo sono misurati in D1 senza cookie né dati personali e compaiono come tasso di conversione e confronto per canale e variante nella scheda della campagna e in **Oggi**. Da **Oggi → Da ricontattare oggi** trovi le richieste aperte con promemoria scaduto o in scadenza oggi.

In **Impostazioni → Richieste**, titolari e amministratori possono attivare un avviso email per ogni nuova richiesta proveniente dai moduli pubblici, scegliendo l’indirizzo dell’account e provandolo con **Invia prova**. L’avviso riporta solo campagna, canale, data e collegamento alle Richieste, senza il testo del messaggio né i dati di contatto; senza un dominio verificato Resend consegna solo all’indirizzo del titolare.

In **Impostazioni → Uso offline** vedi il numero delle bozze in coda. Se la stessa campagna è cambiata online, confronta i due testi e salva la tua versione come nuova bozza, oppure scegli la versione online. La coda è cifrata sul dispositivo. Dopo la sincronizzazione la campagna è disponibile agli altri dispositivi autorizzati. Quando viene pubblicata una nuova versione, un avviso non bloccante **Nuova versione disponibile** offre **Aggiorna**: il tocco pulisce la cache vecchia e ricarica l’app mantenendo bozze e coda offline in IndexedDB.

In **Impostazioni → Sicurezza** vedi le sessioni attive del tuo account con data di creazione, ultimo utilizzo e sessione attuale. **Esci dagli altri dispositivi** revoca tutte le altre sessioni; la schermata richiede una sessione valida e non mostra token.

In **Impostazioni → Diagnostica**, titolari e amministratori vedono lo stato del servizio e il registro degli errori di servizio degli ultimi 30 giorni, con filtri per categoria, stato e periodo, dettaglio espandibile e **Svuota registro** dopo conferma.

In **Impostazioni → Contatti**, titolari e amministratori trovano la rubrica dell’azienda: i contatti delle richieste compaiono come proposte senza duplicati e si possono cercare, esportare in JSON o eliminare. **Importa CSV** mostra un’anteprima modificabile con nome, email e consenso prima di salvare. La pagina pubblica di iscrizione newsletter (`/laboratorio/iscrizione/:azienda`) invia un’email di conferma con doppio consenso e ogni messaggio include un link di disiscrizione che aggiorna subito la lista di soppressione. I dati di contatto restano online e non entrano nei log né nella copia offline.

In **Impostazioni → Newsletter**, titolari e amministratori compongono oggetto e testo, scelgono un segmento di contatti con consenso attivo, vedono l’anteprima e inviano una prova o l’invio vero tramite Resend. Ogni messaggio include il link di disiscrizione; i contatti revocati o in attesa vengono saltati, ogni invio registra data, destinatari, consegnati ed errori senza duplicare lo stesso invio e un avviso segnala quando il dominio del mittente non è verificato.

Le pagine pubbliche di campagna e profilo contano visualizzazioni, clic sui link e invii del modulo in D1 per campagna, canale e variante, senza cookie né dati personali. La scheda della campagna e il riepilogo di **Oggi** mostrano il tasso di conversione e il confronto tra canali e varianti rispettando ruoli e ambito per sede; il titolare può azzerare i dati di una campagna senza toccare le richieste CRM.

### Backup e ripristino

In **Impostazioni → Backup e ripristino**, titolari e amministratori possono scaricare un file cifrato con listino, campagne, grafiche, archivio editoriale e impostazioni aziendali. Conserva la passphrase separatamente. Per ripristinarlo, apri l’azienda di destinazione, verifica il file e controlla i conteggi prima di confermare. Puoi selezionare identità visiva, regole e modelli oppure fonti web e ispirazione. Il ripristino conserva le sezioni già configurate nella destinazione. Le campagne recuperate restano in bozza. Puoi riaprire lo stesso file per riprendere un trasferimento interrotto.

### Più aziende, team e approvazioni

Per un marchio o una sede, apri **Oggi → Configura profili e sedi** oppure **Impostazioni → Profili di campagna**. Imposta nome, tono, pubblico, colori, fonti, logo, foto e invito all’azione. I campi vuoti ereditano l’identità aziendale. Puoi scegliere un listino dedicato e compilare le voci da **Listino e offerte**. Il selettore accanto ad **Azienda** imposta il profilo attivo. L’Assistente conserva piani e code foto per profilo, il Laboratorio riapre una bozza nel profilo originale e le richieste mostrano il nome del profilo.

Attiva **Pagina pubblica delle campagne** nel profilo e condividi il link mostrato dopo il salvataggio. La pagina raccoglie le campagne pubblicate entro la finestra di visibilità della sede. Disattivare la pagina rimuove l’indice. Per sospendere anche una campagna aperta attraverso il suo link diretto, archiviala da **Campagne**. Un ripristino da backup richiede di riattivare manualmente l’indice nella destinazione.

In **Altro → Portafoglio aziende** puoi passare tra aziende e vedere le bozze, le approvazioni, le scadenze e le richieste da assegnare visibili al tuo ruolo. In **Impostazioni → Membri e inviti**, il titolare gestisce accessi e ruoli. L’approvatore accede a portafoglio e revisioni. L’operatore gestisce portafoglio e richieste, con responsabile, stato, promemoria e motivo della chiusura.

Seleziona **Solo le sedi selezionate** nell’invito o nella scheda del collaboratore per limitare editor, lettori, approvatori e operatori. Il titolare e gli amministratori gestiscono l’intera azienda. Per gli account con accesso per sede, l’archivio editoriale aziendale è riservato e le modifiche richiedono la connessione. Un editor con accesso per sede può aggiornare i listini dedicati e consultare il listino condiviso quando il profilo lo eredita.

In **Impostazioni → Processi, settore e permessi AI**, scegli un settore, modifica i campi dell’offerta e i nomi degli stati delle richieste. Puoi decidere chi pubblica, rendere obbligatoria la revisione e limitare i motori di testo e la lunghezza delle risposte online. **Invia in approvazione** salva la bozza. Se il kit cambia, serve una nuova approvazione. I commenti e le decisioni sono visibili nella schermata **Approvazioni**. Quando una campagna è già pubblicata, duplicala per approvare una nuova versione.

I controlli di lancio possono essere imposti dall’azienda o arrivare dal modello applicato. Puoi salvare una bozza incompleta. Prima di inviarla in approvazione o pubblicarla, compila i dati richiesti e conferma i controlli in fondo all’anteprima. Una modifica alla creatività o al testo richiede una nuova conferma. Se l’azienda richiede una seconda persona, chi ha inviato il lavoro non può approvarlo. Da **Oggi → Prossime azioni** puoi aprire revisioni, campagne approvate o richieste da assegnare.

Puoi salvare obiettivo, canale, formato, stile e checklist come modello. **Esporta struttura** prepara un JSON portabile senza clienti, listini, credenziali o testi aziendali. Se vuoi confrontare **Esperienza** e **Risparmio**, abilita il confronto su una campagna con listino comparabile e modulo attivo, poi condividi i due link distinti. Le varianti di confronto usano soltanto testo, con la stessa struttura. Nei risultati trovi richieste e conferme per variante. I dati sono osservativi e dipendono da come distribuisci i link.

### Assistente AI

Apri **Assistente AI** nel workspace. Da un incarico produce strategia, azioni, metriche, testo e direzione fotografica. Ogni piano completato online entra nella memoria aziendale. Seleziona un piano salvato per riprenderlo, oppure salva una revisione per registrare il testo e le decisioni aggiornati. Puoi trasferire testo e foto al laboratorio prima di pubblicare.

Per un nuovo piano bastano offerta, obiettivo e canale. L’obiettivo proposto segue il settore e può essere modificato o scritto a mano. In **Pubblico, istruzioni e memoria** puoi aggiungere contesto. In **Motori e modelli** puoi sostituire il motore indicato per il singolo incarico o aprire le Impostazioni AI. Un obiettivo predefinito passa al Laboratorio anche quando l’offerta è stata inserita a mano.

La **Bozza guidata** usa i dettagli verificati dell’offerta, il settore e il canale. Per Instagram propone una foto leggibile in verticale e una storia con il link. Per WhatsApp propone un messaggio breve ai contatti autorizzati. Le azioni dopo il lancio distinguono prenotazioni, vendite e ritorno dei clienti. Con **Risparmio verificato**, il Laboratorio aggiunge al testo gli importi ricavati dal listino e dal prezzo confermato.

Scegli **Genera piano e immagine** oppure **Genera solo l’immagine**. La foto viene mostrata e scaricata dentro Studio55. Nel **Motore per le immagini** puoi scegliere AI Horde online, Stable Diffusion locale o LocalAI.

- [AI Horde](https://aihorde.net/register) usa una coda comunitaria gratuita. Salva il token personale gratuito in **Impostazioni AI** e scegli il modello fotografico. La demo anonima richiede una scelta esplicita, perché AI Horde condivide le generazioni anonime. La coda può richiedere diversi minuti. Il riferimento della coda si conserva anche dopo la chiusura del browser. Accedi con lo stesso account e riapri l’Assistente. Puoi poi portare la foto nel laboratorio e salvarla nella campagna.
- [Stable Diffusion WebUI](https://github.com/AUTOMATIC1111/stable-diffusion-webui) usa un modello già installato sul PC. Avvialo su `127.0.0.1:7860` con `--api --cors-allow-origins https://studio55-cloud.quadrellif90.workers.dev,http://127.0.0.1:3000`.
- [LocalAI](https://localai.io/) usa un modello immagini locale con API compatibile OpenAI su `127.0.0.1:8080`. Abilita CORS per l’origine Studio55 e indica il nome del modello.

Per il testo puoi usare la bozza guidata, OpenRouter Free, Ollama o LM Studio. In **Altro → Impostazioni → Motori e collegamenti AI**, collega OpenRouter con OAuth oppure salva una chiave personale. Imposta il motore e scegli il router automatico o un modello gratuito dal catalogo. Il salvataggio è personale e vale anche da un altro dispositivo con lo stesso account Studio55. **Scollega** rimuove la chiave da Studio55. Per revocarla anche dal provider, usa la pagina delle chiavi OpenRouter.

In **Motori e collegamenti AI**, **Collega Kilo** usa il consenso OAuth ufficiale del gateway. Seleziona **Kilo Free** come motore testo e scegli un modello gratuito. A ogni generazione conferma che il brief non contenga dati personali o riservati. **Scollega Kilo** revoca l’autorizzazione salvata. Il catalogo cambia secondo le quote e la disponibilità dei gestori.

Per i motori locali, apri **Modelli installati su questo dispositivo** e usa **Cerca modelli locali**. Studio55 da telefono raggiunge i motori sul telefono. I motori installati sul PC funzionano dal browser del PC. Se vuoi usare ChatGPT con il tuo account, copia il brief dal laboratorio e riportane la risposta. Studio55 mantiene questo flusso separato dalle API dei provider.

Per provare il collegamento AI e il modello selezionato, usa **Prova motore testo**. La prova online invia un prompt sintetico e usa la quota gratuita del provider. Per ripetere il collaudo della UI, avvia `npm run dev` e poi `npm run test:native-ui`. Il test usa un workspace e risposte provider simulati. Per la valutazione opzionale dei piani installa `@voltagent/evals@2.0.5` in una cartella separata dal repository e indica il suo percorso assoluto in `STUDIO55_EVAL_DIRECTORY` prima di eseguire `node scripts/evaluate-plans.mjs`.

Su Windows x64, lo script [install-studio55-ai-windows.ps1](scripts/install-studio55-ai-windows.ps1) prepara Stable Diffusion CPU con un modello locale, [OpenDesign](https://open-design.ai/) e Ollama. Verifica gli SHA256 prima di installare. Esegui lo script da PowerShell nella cartella del repository. L’opzione `-DownloadOnly` salva prima i pacchetti verificati. `-PullTextModel` scarica anche il modello locale Qwen3 4B per Ollama. Dopo l’installazione, apri `Avvia-Studio55-Immagini.cmd` dalla cartella `Studio55AI` in `%LOCALAPPDATA%`. Nell’Assistente scegli **Stable Diffusion locale**. OpenDesign è un’app separata per lavorare sulle creatività.

GitHub conserva i sorgenti, la cronologia e le release. Il servizio è online sul Worker Cloudflare `studio55-cloud` con database D1 `studio55`; i Worker Cloudflare precedenti sono disattivati e il progetto Appwrite resta l’archivio in sola lettura con i dati esportati (dominio congelato). Consulta la guida operativa per lo stato degli archivi legacy.

Per attivare un’azienda nel pilot commerciale, segui la [procedura di avvio e consegna](docs/pilot-commerciale.md). Nel CRM, titolari e amministratori possono esportare una singola richiesta in JSON dalla sua scheda e gestirne l’eliminazione.

## Sviluppo

### Riprendere da un PC o da un altro agente

Clona il ramo di lavoro prima di scollegarti. Il repository risulta pubblico. Conserva credenziali, clienti e copie dei dati fuori da Git.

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

Apri [Studio55 locale](http://127.0.0.1:3000/laboratorio/). L’anteprima della schermata iniziale si avvia anche offline. Per usare i dati Appwrite esistenti, metti `STUDIO55_APPWRITE_PROXY=true` in `.env.local` e riavvia `npm run dev`. Poi accedi con lo stesso account di Studio55 online. Il server locale inoltra le richieste API della dashboard al sito Appwrite esistente e conserva la sessione del browser su loopback. Le modifiche operano sui dati reali dell’azienda selezionata. Usa un’azienda di prova per lo sviluppo. Il progetto Appwrite resta l’archivio in sola lettura con i dati esportati (dominio congelato, HTTP 402 fino al 7 gennaio 2027): per il servizio attuale usa il Worker Cloudflare.

Per il collegamento diretto alle API di un progetto Appwrite, copia `.env.example` in `.env.local` e configura endpoint, progetto e `APPWRITE_LOCAL_KEY`. Crea la chiave con gli scope `rows.read`, `rows.write` e `sessions.write`. La chiave resta sul PC. La PWA di produzione mantiene il suo flusso di bozze offline.

Prima del rilascio, esegui `npm run check` e `npm test`. Installa Chromium con `npx playwright install chromium`, avvia `npm run dev` e lancia `npm run test:native-ui` per Appwrite. `npm run test:e2e` verifica il percorso storico con servizi simulati. Con Docker, `age` e `age-keygen`, `bash tests/backup-restore.sh` esegue le suite PostgreSQL e prova il ripristino cifrato. Dopo aver ottenuto le dipendenze puoi ripetere questi test offline. L’agente che riprende il progetto parte da `main` e legge [AGENTS.md](AGENTS.md).

### Pubblicare su Cloudflare

Ogni push su `main` esegue il workflow `Studio55 Cloud`: verifica con `npm run check` e `npm test` e, se passano, prepara gli asset con `node scripts/build-cloud-assets.mjs`, pubblica il Worker con `wrangler deploy --var APP_REVISION:<commit>` e controlla `/health`. Il job di rilascio usa i segreti del repository `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID`; il token Cloudflare ha i permessi Workers Scripts Write e Account Settings Read sull’account. Se i segreti mancano, il rilascio viene saltato con un avviso nel riepilogo del workflow. In alternativa gli asset si preparano con `npm run build:cloud` e il Worker si carica dalla console Cloudflare.

### Pubblicare direttamente su Appwrite (storico)

Per il rilascio usa una chiave diversa in `APPWRITE_DEPLOY_KEY`, con scope `functions.read` e `functions.write`. Da un checkout pulito, esegui `npm run deploy:appwrite`. Il comando verifica il codice, compila un archivio dal commit, attende il build Appwrite e verifica HTTPS dopo l’attivazione. Conserva [health](https://studio55.fra.appwrite.run/health) come riferimento per la revisione attiva; il dominio Appwrite è congelato come archivio di lettura. GitHub conserva il sorgente. Il Cloud di Codex o ChatGPT è facoltativo per l’intero flusso.

Licenza proprietaria. Consulta [LICENSE](LICENSE).
