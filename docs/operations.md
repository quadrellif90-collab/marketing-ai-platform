# Esercizio e rilascio

> Stato al 25 dicembre 2026: il servizio operativo è il Worker Cloudflare `studio55-cloud` con D1 `studio55`, descritto in [Studio55 su Cloudflare (Worker e D1)](#studio55-su-cloudflare-worker-e-d1). Il dominio Appwrite `studio55.fra.appwrite.run` è congelato (HTTP 402, rinnovo crediti il 7 gennaio 2027) e resta l’archivio di lettura; Supabase non è più usato. Le sezioni su Appwrite e Supabase che seguono documentano lo stack storico e le procedure di recupero.

## Porting nativo e continuità

Lo stack nativo Appwrite usava `https://studio55.fra.appwrite.run/laboratorio/` per gestire le aziende e le nuove campagne con Auth, Teams e le tabelle private di `studio55-mirror`. La revisione attiva si verifica su `/health` del servizio corrente. Il rilascio Appwrite richiede variabili Appwrite e funziona senza Supabase o Workers AI. Le istruzioni Cloudflare e Supabase nelle sezioni successive documentano il servizio corrente e lo stack storico.

La migrazione di Spiaggia 55 Bellaria conserva gli UUID di account, azienda e campagne, l’email verificata, il ruolo titolare e la password bcrypt. Il confronto dei record in Appwrite ha verificato 30 campagne, 384 voci di listino, 32 attività, 4 contenuti e 1 prompt. Il dataset non conteneva file Storage, immagini creative o contatti. L’unica campagna registrata come pubblicata conserva le date originali. La pagina pubblica visibile dipende da quelle date. Il vecchio permalink usa `/laboratorio/p/spiaggia-55-bellaria` e conserva le ancore campagna.

Per le modifiche offline del vecchio Studio usa un export già ottenuto dall’origine precedente e importalo nell’azienda corrispondente. Confronta le bozze o le voci editoriali con la copia online. Gli indirizzi Cloudflare erano origini distinte e sono disattivati dal 14 dicembre 2026. Eventuali bozze rimaste soltanto nella memoria del browser di un’origine storica richiedono un recupero dedicato. La copia offline nativa del servizio corrente usa l’origine del Worker Cloudflare; le copie storiche restano legate al dominio Appwrite.

In **Impostazioni → Motori e collegamenti AI**, la configurazione personale usa OpenRouter OAuth con PKCE S256 o chiave API e il token facoltativo di AI Horde. Il modello impostato si applica al piano e al comando **Rielabora con l’AI**. Studio55 esegue soltanto richieste OpenRouter Free, soggette alle quote del provider. L’Assistente separa i motori testo e immagini. Il comando **Cerca modelli locali** interroga soltanto i servizi loopback sul dispositivo corrente. ChatGPT usa copia e incolla con l’account personale.

Nella funzione Appwrite `studio55`, `STUDIO55_AI_VAULT_KEY` è un valore segreto casuale di 32 byte in base64url. Il database Free contiene la tabella privata `studio-ai-connections`, colonna text `payload` obbligatoria. I valori sono cifrati con AES-256-GCM e associati alla riga dell’account e dello slot. La chiave deve restare stabile tra rilasci. In caso di perdita, le credenziali e le preferenze esistenti richiedono un ripristino amministrativo o la riconfigurazione dagli account. Un’anteprima locale che inoltra le API all’Appwrite esistente non necessita del segreto.

Il server MCP nativo è `POST https://studio55.fra.appwrite.run/mcp`. Usa un JWT di breve durata creato dalla sessione utente Appwrite via `POST /account/jwt`, inviato come Bearer. Offre `list_workspaces` e `list_campaigns` con i ruoli Appwrite. I dati dei contatti sono esclusi.

Kilo usa il client OAuth pubblico documentato in [Kilo Gateway](https://kilo.ai/docs/gateway/oauth). I token restano cifrati nella stessa tabella dei collegamenti. La funzione usa una riga di blocco per account durante collegamento, rotazione e revoca. Registra il tentativo prima della rotazione e salva il nuovo valore prima di usarlo. Un esito incerto richiede un nuovo consenso. In caso di timeout dell’infrastruttura che lasci un blocco orfano, attendi oltre il timeout massimo della funzione e rimuovi esclusivamente la riga il cui ID è l’hash SHA-256 troncato a 36 caratteri di `studio55-ai:<account-id>:lock-kilo`. Controlla prima timestamp e account. Se il consenso è stato revocato nel portale Kilo, un nuovo collegamento sostituisce le credenziali locali.

Rilascia con `npm run deploy:appwrite` da un checkout pulito. Per un caricamento tramite Console, genera l’archivio verificato con `npm run deploy:appwrite -- --archive /percorso/studio55.tar.gz`, fuori dalla cartella Git. Carica sull’esistente funzione `studio55` con attivazione disabilitata. Attendi lo stato `ready`, annota il deployment corrente, attiva il nuovo e verifica `/health`, dashboard, rifiuto della sessione assente e una pagina pubblica reale. Se una verifica fallisce, riattiva il deployment precedente. Il comando con chiave di deploy esegue questi controlli in automatico. Configura l’origine della funzione in Appwrite prima del rilascio. Il backup portabile in **Impostazioni** salva listino, campagne e archivio editoriale. Leggi la procedura qui sotto.


### Sviluppo e rilascio sul PC

Segui il [README](../README.md) per clonare il ramo `lavoro-offline`, configurare `.env.local` e avviare l’anteprima. Per il rilascio usa `npm run deploy:appwrite`; il comando indica l’ID Appwrite del deployment e il commit, poi `/health` conferma quale revisione è attiva. In una nuova macchina puoi clonare anche da un file Git bundle con `git clone -b lavoro-offline /percorso/Studio55.bundle Studio55`. Dopo un clone dal bundle assegna al remote `origin` l’URL del repository GitHub in modo da poter inviare i commit quando torni online.

Nel database Appwrite risiedono i dati operativi e il journal cifrato di migrazione. Conserva le copie dei dati fuori da Git. Una copia dei dati operativi del 14 dicembre 2026 è stata decifrata e verificata sul PC Windows del titolare, in `%LOCALAPPDATA%\Studio55\Backup`, con passphrase protetta da DPAPI in `%LOCALAPPDATA%\Studio55\Keys`. DPAPI richiede l’utente Windows che ha protetto la passphrase. Per rendere il recupero indipendente dal PC, custodisci anche la passphrase e l’archivio in due destinazioni protette e distinte.

## Studio55 su Cloudflare (Worker e D1)

Il servizio è online dal 25 dicembre 2026: Worker Cloudflare `studio55-cloud` all’indirizzo `https://studio55-cloud.quadrellif90.workers.dev/laboratorio/` con database Cloudflare D1 `studio55` (piano gratuito, regione EEUR) per dati e account. Supabase non è più usato: le tabelle `studio_*` create nel progetto di `fuel-coach` sono state rimosse e quel progetto è tornato alle sue due tabelle. File: `cloudflare.mjs` (Worker: asset statici e `/laboratorio/api`), `src/d1-backend.mjs` (client compatibile con i percorsi Appwrite su D1, password PBKDF2-SHA-256 con Web Crypto, sessioni con hash in tabella), `src/supabase-backend.mjs` (adattatore Supabase, non più usato in produzione), `supabase/cloud/001_studio55_cloud.sql` (schema Postgres di riferimento), `scripts/build-cloud-assets.mjs`, `.github/workflows/studio55-cloud.yml`.

- Tabelle D1: `studio_rows` (kind, id, studio, payload, created_at, updated_at), `studio_teams`, `studio_memberships`, `studio_sessions`, `studio_users`, `studio_tx`, `studio_tx_rows`. Solo il Worker, con il binding D1 `DB`, legge e scrive.
- Accesso: email e password verificate dal Worker su `studio_users`; la sessione vive in `studio_sessions` (token casuale, solo hash SHA-256 in tabella) nel cookie `__Host-studio55`. Recupero password con token monouso in `studio_recoveries` (un’ora) e collegamento via email (`?userId=…&secret=…`).
- Membri e inviti: la schermata Membri del titolare invita per email, cambia ruolo (titolare, amministratore, editor, lettore, approvatore, operatore) con ambito per sede e revoca l’accesso. L’invito crea l’account in attesa; la persona apre il collegamento, crea l’accesso con la stessa email e accetta. L’invio passa da Resend (segreto `RESEND_API_KEY` nel Worker, mittente `STUDIO55_EMAIL_FROM`, oggi `onboarding@resend.dev`): senza un dominio verificato Resend consegna solo all’indirizzo del titolare; per gli altri il Worker restituisce il collegamento, mostrato in Membri con «Copia link».
- Richieste CRM: il modulo pubblico di una campagna pubblicata registra in `studio_rows` (`studio-requests`) nome, email, messaggio, consenso, versione e prova dell’informativa, canale (`canale`) e variante (`variante` dei confronti). La sezione Richieste mostra filtri per campagna, stato, canale e scadenza, note interne, promemoria, responsabile e motivo di chiusura; conteggi per canale e variante e vista «Da ricontattare oggi» dipendono dalle richieste visibili al ruolo e alla sede. Il CSV aggregato riporta solo canale, richieste e confermate, senza dati di contatto; export CSV, estratto JSON della singola richiesta ed eliminazione sono riservati a titolare e amministratore. Verificato sul Worker con D1 il 25 dicembre 2026 (revisione 259deb6).
- Assistente e AI: preferenze per account, collegamenti OpenRouter (OAuth PKCE o chiave), Kilo (OAuth PKCE con rinnovo serializzato del token rotante e conferma del brief) e AI Horde, e coda foto per account, azienda e profilo sono cifrati con AES-256-GCM in D1 (righe `studio-ai-connections`) con il segreto del Worker `STUDIO55_AI_VAULT_KEY` (32 byte in base64url, 43 caratteri), che deve restare stabile tra i rilasci. I piani dell’Assistente sono righe `studio-ai-tasks` per azienda e profilo: lettura ai ruoli dell’azienda, scrittura a titolare, amministratore ed editor, eliminazione a titolare e amministratore. Riscrittura online e prova motore passano dal Worker e ammettono solo modelli gratuiti; il documento client Kilo è servito su `/laboratorio/oauth/kilo-client.json` per l’indirizzo corrente. Verificato sul Worker con D1 il 25 dicembre 2026 (revisione 975824c).
- Fonti e listino: la lettura delle pagine pubbliche risolve ogni nome con DNS over HTTPS, rifiuta indirizzi privati, riservati o non Internet prima di ogni richiesta e segue al massimo quattro reindirizzamenti HTTPS con redirect manuale, verificando il DNS a ogni salto; il corpo HTML è limitato a 1 MB. L’analisi in blocco nel browser invia al massimo due fonti contemporanee e mostra l’esito o l’errore per ogni pagina. L’importazione listino (pagina HTTPS, PDF testuale, XLSX, CSV o testo incollato) mostra le voci candidate e salva solo quelle selezionate; i lettori PDF e XLSX sono serviti dal Worker in `/laboratorio/lettori/` dal modulo `cloud-assets/catalog-reader-assets.generated.mjs` generato da `npm run build:cloud`. Verificato sul Worker con D1 il 25 dicembre 2026 (revisione 0b06d02).
- Copia offline e service worker: il Worker serve `/laboratorio/sw.js` (scope `/laboratorio/`), che conserva il solo guscio dell’app — `/laboratorio/`, `studio.js`, `studio.css`, `manifest.webmanifest` — nella cache `studio55-native-<revisione>` con rete prima e cache poi, e rimuove le cache delle revisioni precedenti. La copia cifrata resta in IndexedDB (`studio55-native-offline`, archivio `vaults`, chiave derivata dalla passphrase con PBKDF2-SHA-256 600.000 iterazioni e AES-256-GCM, legata all’email dell’account) e si attiva da **Impostazioni → Uso offline** con una passphrase di almeno 12 caratteri. Vale sette giorni dall’ultima verifica online dell’azienda: scaduta, l’app chiede di rientrare online con lo stesso account e sbloccarla. Le modifiche alle bozze in coda si sincronizzano al ritorno online con la sessione autorizzata tramite le API del Worker; in caso di conflitto l’app conserva entrambe le versioni e permette di salvare quella locale come nuova bozza. Verificato sul Worker con D1 il 25 dicembre 2026 (revisione 0b06d02; correzione della gestione errori di sincronizzazione in be9b07d, verificata su `/health`, accesso e asset): script del service worker e guscio in cache, cifratura e sblocco della copia, coda offline, sincronizzazione, conflitto e scadenza a sette giorni. La registrazione del service worker non è stata provata in questo browser perché non espone l’API.
- Configurazione del Worker: binding D1 `DB` (id `f50bc827-47e3-4f37-a2de-09382c2f8835`) e variabile `APP_REVISION` impostata dal rilascio. `/health` riporta versione e revisione.
- Dati: Spiaggia 55 Bellaria con listino di 384 voci, 30 campagne, team e membership del titolare. Copiati dall’archivio Appwrite tramite Supabase e poi in D1 il 25 dicembre con l’API D1 della console.
- Rilascio: il workflow GitHub Actions `Studio55 Cloud` esegue `npm run check` e `npm test` a ogni push su `main`; se passano, prepara gli asset con `node scripts/build-cloud-assets.mjs`, pubblica con `wrangler deploy --var APP_REVISION:<commit>` usando i segreti `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID` e verifica `/health`. `wrangler.toml` imposta `keep_vars = true` per conservare i segreti del Worker. In alternativa si può pubblicare dalla console Cloudflare dopo `node scripts/build-cloud-assets.mjs`. Verificato il 25 dicembre 2026: verifica e deploy del commit `bca5cd0` riusciti con binding e segreti conservati.
- Il progetto Appwrite congelato resta l’archivio di lettura dei dati esportati.

## Protezioni sulle rotte pubbliche

Appwrite Free include due regole Firewall. Studio55 le usa per i soli POST di autenticazione e richieste delle campagne, con limiti per IP nelle finestre di cinque minuti. Studio55 applica anche un limite locale a ogni istanza per email e campagna. Le soglie in memoria ripartono al riavvio. Dopo un cambio di traffico controlla i rifiuti ordinari e il consumo del piano.

## Diagnostica della produzione

`/health` espone revisione e disponibilità del processo. Il controllo privato `/_internal/readiness` verifica che Auth respinga correttamente una richiesta senza sessione e che la chiave runtime legga la tabella delle aziende. La query cerca un ID riservato e non restituisce righe al chiamante. Il controllo non equivale a un login reale o a una prova di scrittura. Senza la chiave del monitor, risponde `404` prima di interrogare Appwrite.

Configura `STUDIO55_MONITOR_TOKEN` come segreto della funzione e nel gestore di segreti dell’operatore. Usa 32 byte casuali codificati Base64URL. Conserva lo stesso valore nei due ambienti, fuori da Git. Per ruotarlo aggiorna il segreto Appwrite e quello dell’operatore insieme. Il comando di rilascio usa il controllo privato dopo l’attivazione se il token è configurato sul PC.

```sh
node --env-file-if-exists=.env.local scripts/check-studio55.mjs
```

Il controllo mostra anche gli ultimi 32 errori di servizio o limiti applicati dalla singola istanza. Ogni voce contiene riferimento casuale, categoria della rotta, stato, revisione, durata e dipendenza, se rilevata. Il browser mostra i primi otto caratteri del riferimento con l’errore. La cronologia in memoria si azzera al riavvio e può variare tra istanze. I log nativi della funzione restano disattivati: i metadati Appwrite possono includere il percorso originale delle richieste, utilizzato anche dagli inviti e dal recupero password. Mancano ancora raccolta persistente e notifiche automatiche.

## Informativa dei moduli pubblici

In **Impostazioni → Informativa dei moduli**, il titolare o un amministratore può inserire il testo mostrato prima dell’accettazione e un link HTTPS. Un’impostazione vuota mostra il testo base del modulo. L’aggiornamento si applica ai moduli pubblici attivi dell’azienda. Se il testo o il link cambiano tra apertura e invio, il modulo chiede di ricaricare la pagina. Nel CRM **Informativa accettata** mostra la versione e il contenuto trasmessi con la richiesta. Le richieste precedenti conservano soltanto i dati di consenso che erano già stati registrati.

## Export amministrativo Appwrite

Lo script `scripts/backup-appwrite.mjs` cifra cinque tabelle native, incluse richieste e memoria AI, insieme a inventario degli account e membership. Le connessioni AI sono già cifrate nelle righe esportate. La chiave della cassaforte va conservata separatamente oppure si riconnettono i provider dopo il ripristino. Password, sessioni e segreti degli inviti sono esclusi. La funzione corrente salva i JPEG nelle righe campagna. Il bucket Storage indipendente e il journal storico seguono le proprie copie.

Usa Node 24, una chiave dedicata con `rows.read`, `teams.read` e `users.read` e una passphrase di almeno 20 caratteri. Salva il file fuori dal checkout su un volume che supporta hard link. Per l’export scegli un periodo senza modifiche. Il controllo confronta due letture successive delle risorse e interrompe l’operazione se divergono. Imposta `APPWRITE_BACKUP_KEY` e `STUDIO55_BACKUP_PASSPHRASE` soltanto nella sessione o in un gestore dei segreti. La verifica stampa conteggi, evitando record e credenziali.

```sh
node --env-file-if-exists=.env.local scripts/backup-appwrite.mjs export /percorso-protetto/studio55.studio55-backup
node scripts/backup-appwrite.mjs verify /percorso-protetto/studio55.studio55-backup
```

La verifica autentica l’archivio e controlla l’inventario. Per una prova completa usa un progetto Appwrite isolato senza traffico utenti, con il database `studio55-mirror` e le tabelle private qui sotto. Riusa la risorsa di collaudo esistente se è vuota e disponibile. Il comando rifiuta il progetto d’origine e il progetto di produzione `studio55`. Mantieni il progetto isolato fino alla verifica di domini, permessi, credenziali email e percorsi pubblici.

| Tabella | Colonna obbligatoria `payload` | Colonna obbligatoria `studio` | Sicurezza riga |
| --- | --- | --- | --- |
| `studio-workspaces` | longtext | — | Disattivata |
| `studio-campaigns` | longtext | stringa 36 e indice key | Disattivata |
| `studio-requests` | longtext | stringa 36 e indice key | Disattivata |
| `studio-ai-tasks` | mediumtext | stringa 36 e indice key | Attivata |
| `studio-ai-connections` | text | — | Disattivata |

Le tabelle devono essere abilitate e senza permessi diretti a livello di tabella. Gli indici `studio` possono avere un nome diverso purché siano di tipo `key` e indicizzino la sola colonna `studio`. Aspetta che colonne e indici siano disponibili.

Imposta `APPWRITE_RESTORE_ENDPOINT`, `APPWRITE_RESTORE_PROJECT_ID`, `APPWRITE_RESTORE_KEY` e `STUDIO55_BACKUP_PASSPHRASE` in una sessione o in un file protetto fuori dal repository. Per l’anteprima bastano `tables.read`, `rows.read`, `users.read` e `teams.read`. Al comando di ripristino aggiungi `rows.write`, `users.write` e `teams.write`. L’endpoint richiede HTTPS, con l’eccezione di un server di prova su loopback.

```sh
node --env-file=/percorso-protetto/ripristino.env scripts/restore-appwrite.mjs plan /percorso-protetto/studio55.studio55-backup
node --env-file=/percorso-protetto/ripristino.env scripts/restore-appwrite.mjs restore /percorso-protetto/studio55.studio55-backup id-progetto-isolato
```

Il piano stampa conteggi senza scrivere. Il ripristino conserva ID, dati applicativi, permessi privati, titolarità e ruoli delle membership confermate. Appwrite rigenera i timestamp di sistema. Un tentativo ripetuto crea i record mancanti e si ferma se trova dati estranei o divergenti. Al termine il comando rilegge la destinazione. Gli account vengono creati senza password, bloccati e lasciati da verificare. Prima di riabilitarli, riconcilia l’identità e lo stato nell’archivio e avvia il recupero password con il titolare. Ricrea gli inviti pendenti e ricollega i provider AI sulla destinazione autorizzata. Il comando lascia fuori le connessioni AI per evitare di riutilizzare token attivi in due progetti.

Resta da custodire una copia reale su una destinazione separata e provare il recupero amministrativo con i dati effettivi. GitHub conserva il sorgente e la procedura.


## Validità delle copie offline Appwrite

Dopo sette giorni dall’ultima verifica riuscita dell’azienda, Studio55 blocca l’apertura della copia. Per rinnovarla, accedi online con lo stesso account e sblocca la copia esistente in **Impostazioni → Uso offline**. Le bozze in coda restano cifrate. Il ritorno online verifica sessione e azienda prima della sincronizzazione. Se il ruolo è limitato a una sede, è un ruolo solo operativo o l’azienda è stata revocata, Studio55 rimuove lo snapshot consultabile interessato. Ogni scrittura in coda resta soggetta ai permessi Appwrite correnti.

La scadenza è applicata dall’app e usa l’orologio del dispositivo. Su un dispositivo disconnesso il server può verificare una revoca solo alla riconnessione. Le esportazioni già scaricate vanno gestite separatamente. La procedura di recupero Cloudflare delle copie storiche resta disponibile.

## Ambienti e revisione

| Servizio | Risorsa |
| --- | --- |
| GitHub | `quadrellif90-collab/marketing-ai-platform`, branch `main` e `lavoro-offline` allineati, copia dei sorgenti; GitHub Actions `Studio55 Cloud` verifica e rilascia su `main` |
| Cloudflare | Worker `studio55-cloud` online su `https://studio55-cloud.quadrellif90.workers.dev/laboratorio/` con D1 `studio55`, revisione allineata all’ultimo commit su `main`; i Worker precedenti `marketing-ai-platform` e `studio55` sono eliminati |
| Supabase | `aaqawcgyallmpecwavpw`, archivio legacy. L’account collegato non dispone di accesso per verificare un dump o completare la cancellazione |
| Appwrite | Progetto `studio55` a Francoforte, piano Free, `studio55.fra.appwrite.run` congelato (HTTP 402) fino al rinnovo del 7 gennaio 2027, archivio di lettura |

La release Appwrite `v0.5.0` è storica: esegue il commit `6e59eb7` (deployment `6b1ffbc827e2356a960c`). Per il rollback Appwrite è pronto `6b1ff295861865f9b293` (`v0.4.1`). Il servizio corrente si verifica su `/health` del Worker Cloudflare; Appwrite resta sul piano Free come archivio. Le sezioni seguenti documentano lo stack storico e le procedure di recupero.

Il journal storico separato si trova sul PC del titolare in `%LOCALAPPDATA%\Studio55\Backup\Studio55-journal-2026-12-14.jsonl`. La chiave AES è protetta da DPAPI in `%LOCALAPPDATA%\Studio55\Keys\Studio55-journal-2026-12-14.dpapi`. Sullo stesso utente Windows, il replay ha autenticato 452 eventi e ricostruito la sequenza finale `518`. Conserva anche l’archivio Appwrite operativo. Il journal copre le entità marketing migrate e il dump completo Supabase include anche gli schemi e le risorse del progetto di origine. Per esportare e dismettere il progetto Supabase serve accesso amministrativo al progetto esatto.

Il ruolo `profile-scoped` nelle membership Appwrite indica che l’accesso è limitato ai profili rappresentati dai ruoli derivati dall’ID del profilo. Le pagine pubbliche di sede si attivano per profilo e sono separate dalle pubblicazioni delle singole campagne. Nessuna tabella aggiuntiva. Una restrizione aggiorna immediatamente le richieste API. Il browser rimuove i record della copia locale quando carica l’azienda con i nuovi permessi e la copia cifrata è aperta. Le copie già esportate o i dispositivi scollegati richiedono gestione separata.

## Accesso e dati

Crea o identifica il primo account reale in Supabase Auth con l’identità confermata dal titolare. Per Spiaggia 55 Bellaria usa `select public.provision_spiaggia55_workspace(<uuid-titolare-verificato>)` tramite accesso amministrativo. La funzione restituisce lo stesso workspace alle ripetizioni e rifiuta account non verificati o cambi di titolare. Le altre aziende si creano dal dashboard. Per ogni membro già presente in Auth il titolare inserisce l’ID dell’utente e assegna il ruolo. La sessione vive in memoria e il reload richiede un nuovo accesso. I contatti e i consensi sono visibili a titolare e amministratori. Le revoche sono eventi nel CRM. Il CRM non effettua invii.

Il catalogo esporta le voci visualizzate in CSV e JSON e tramite stampa del browser in PDF. I prezzi sono memorizzati in centesimi. L’area advertising gestisce piani. Dopo approvazione e conferma, il database pubblica sul sito solo le campagne comprese nella finestra di visibilità. La condivisione su Bluesky e LinkedIn apre l’interfaccia del canale con conferma.


Per gli inviti Auth, configura `https://studio55.quadrellif90.workers.dev/` tra le destinazioni autorizzate in Supabase e selezionala come redirect dell’invito. All’apertura del link la dashboard chiede all’utente di confermare l’indirizzo e scegliere una password. Il token del link viene rimosso dalla barra degli indirizzi e tenuto in memoria per completare l’attivazione. Verifica che il redirect di Supabase punti alla dashboard prima di inviare l’invito.


Se il redirect è indisponibile, l’utente può scegliere **Attiva da email** e incollare il link originale di verifica nella dashboard. La pagina accetta solo link del progetto configurato e verifica il codice direttamente con Supabase. Per l’attivazione iniziale di Spiaggia 55 l’operatore può assegnare l’ID Auth designato in `private.spiaggia55_claim`. Solo l’account corrispondente, dopo verifica email, può riscattare la riga. L’attivazione crea il workspace, quindi consuma l’assegnazione nella stessa transazione.

## AI e MCP

`GET /api/ai` elenca i provider configurati per una sessione valida. Il client invia via `POST` `workspace_id`, `provider` e `prompt` (massimo 2.000 caratteri). Il gateway applica per giorno UTC 40 chiamate globali, 12 per azienda e 5 per utente per azienda. Limita la generazione a 512 token e offre un modello manuale quando la quota termina o il provider fallisce.

Workers AI usa Llama 3.1 8B Fast. OpenRouter usa il router `openrouter/free` con `OPENROUTER_API_KEY`. Groq e Gemini richiedono le rispettive chiavi e `GROQ_FREE_ENABLED=true` oppure `GEMINI_FREE_ENABLED=true`. Configura un endpoint HTTPS OpenAI-compatible con `CUSTOM_AI_URL`, `CUSTOM_AI_MODEL`, `CUSTOM_AI_KEY` e `CUSTOM_AI_ZERO_COST=true` solo se è sotto il controllo dell’operatore e può operare a costo zero, ad esempio un Ollama già esistente esposto dietro autenticazione HTTPS. Conserva le chiavi come secret di Cloudflare.

Per `POST /mcp` usa il JWT utente nell’header `Authorization: Bearer …`. Il server offre `initialize`, `ping`, `tools/list` e `tools/call`. Gli strumenti `list_workspaces` e `list_campaigns` ereditano le policy Supabase e sono di sola lettura. Il client deve fornire un JWT valido e ottenere un nuovo token quando scade.

## CI, deploy e rollback

Esegui `npm run check`, `npm test` e `npm run test:e2e` nel checkout di rilascio. Distribuisci direttamente con il connettore Cloudflare o `node scripts/deploy.mjs` con `CLOUDFLARE_ACCOUNT_ID`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` e `PRODUCTION_URL` impostati e `CLOUDFLARE_API_TOKEN` come secret dell'ambiente. Il comando verifica la revisione su `/health`. GitHub conserva il sorgente. I workflow Actions di verifica e deploy sono rimossi.

L'indirizzo canonico è `https://studio55.quadrellif90.workers.dev`. Imposta `STUDIO_PRIMARY_ORIGIN` su questo valore anche nel Worker precedente. L'indirizzo `https://marketing-ai-platform.quadrellif90.workers.dev` resta disponibile per sincronizzare le copie offline già presenti e per i link pubblici esistenti. Sul vecchio Worker imposta `STUDIO_LEGACY_ADDRESS=true` per mostrare il link al nuovo indirizzo. Apri prima la piattaforma precedente e completa la sincronizzazione della coda sul dispositivo, poi accedi al nuovo indirizzo e prepara nuovamente la copia offline. Le sessioni, l'archivio IndexedDB e l'installazione PWA seguono l'origine del browser.

Il nome previsto del repository è `quadrellif90-collab/studio55`. Al momento la rinomina amministrativa è bloccata dal permesso della connessione GitHub. Dopo la rinomina usa `git remote set-url origin https://github.com/quadrellif90-collab/studio55.git` anche nelle copie offline. Mantieni i branch e lo storico del repository esistente.

Per il rollback seleziona la versione Worker precedente dalle distribuzioni Cloudflare e verifica `/health`, autenticazione e campagna pubblica. Mantieni le migrazioni additive per consentire il rollback del Worker. Se devi modificare dati o schema, prova prima il ripristino in PostgreSQL isolato.

`tests/database.sql` verifica isolamento, escalation, consensi, transizioni, quote e feed di replica usando una transazione con rollback. `tests/replication-access.sql` verifica il rifiuto delle chiamate prive della credenziale di replica e la separazione dai permessi diretti sulle tabelle. `tests/live.mjs` verifica il flusso HTTPS. Imposta anche `E2E_VERIFY_CLOUDFLARE_AI=1` per provare una generazione reale con Workers AI. `tests/live.mjs` e `tests/e2e.mjs` supportano `E2E_URL`, `E2E_EMAIL`, `E2E_PASSWORD` e `E2E_WORKSPACE` prefissato `qa-`. Il collaudo live crea dati e pubblica brevemente una campagna sintetica. Usa un account dedicato e rimuovi i dati del workspace al termine.

## Backup

### Archivio portabile del Laboratorio

Titolari e amministratori aprono **Impostazioni → Backup e ripristino** con una sessione online. Il browser scarica un file `.studio55` cifrato con AES-256-GCM. La derivazione usa PBKDF2-SHA-256 con 600.000 iterazioni e sale casuale. La passphrase resta nel browser durante l’operazione e va custodita a parte. Il limite è di 500 campagne e 24 MB di dati prima della cifratura. Se il limite viene superato, l’export si interrompe con un messaggio. Verificato sul Worker Cloudflare con D1 il 25 dicembre 2026: esporta e ripristina listino, campagne con JPEG, voci editoriali e tutte le sezioni di impostazioni; l’anteprima mostra origine, destinazione e conteggi e il ripristino ripetuto salta le copie già presenti.

Prima di confermare il ripristino, verifica azienda di origine, destinazione e conteggi. Il listino aggiunge le coppie nome/prezzo mancanti. Le campagne recuperate hanno un nuovo ID, sono bozze e ripartono senza date di pubblicazione o approvazioni. Le attività conservano lo stato di completamento. Le voci originali ancora presenti nella stessa azienda e le copie già ripristinate vengono saltate. Se alcune scritture riescono prima di un’interruzione, riprendi con lo stesso file e la stessa destinazione.

L’archivio portabile comprende anche identità visiva con logo e foto autorizzata, settore, campi delle offerte, etichette delle richieste, regole di lancio, motori AI ammessi, modelli, fonti web, ispirazione e profili di campagna con listini dedicati. L’anteprima permette di selezionare queste sezioni indipendentemente dai contenuti. Se una sezione è già configurata, la sua versione esistente viene conservata. Il server applica le sezioni selezionate con una singola scrittura versionata. I file precedenti si aprono con lo stesso flusso. Il ripristino amministrativo dell’intero progetto Cloudflare comprende anche richieste e consensi CRM, membri, memoria AI, credenziali e sessioni: è coperto dalla copia cifrata D1 qui sotto. Per Appwrite resta la procedura amministrativa dedicata. Il JSON del vecchio Studio si apre in **Archivi JSON precedenti**.

### Strumento amministrativo Supabase

Per il progetto Supabase con lo schema `supabase/cloud/001_studio55_cloud.sql`, `scripts/backup-supabase.mjs` esporta e `scripts/restore-supabase.mjs` ripristina righe `studio_rows`, `studio_teams`, `studio_memberships` e account Auth in formato cifrato `STUDIO55-SUPABASE-BACKUP-1` (AES-256-GCM con scrypt, passphrase di almeno 20 caratteri in `STUDIO55_BACKUP_PASSPHRASE`). L’export si esegue con `SUPABASE_BACKUP_URL`, `SUPABASE_BACKUP_PROJECT_ID` e `SUPABASE_BACKUP_KEY`; `node scripts/backup-supabase.mjs verify` riapre il file e stampa i conteggi. Il ripristino usa `SUPABASE_RESTORE_URL`, `SUPABASE_RESTORE_PROJECT_ID` e `SUPABASE_RESTORE_KEY`: `plan` non scrive, `restore` richiede l’ID del progetto di destinazione come conferma e rifiuta sorgente e progetti noti `yfevncleekmwuxxfvjja` e `aaqawcgyallmpecwavpw`. La destinazione deve essere isolata e avere lo schema già applicato; lo strumento rifiuta dati divergenti, crea gli account senza password (da reimpostare), mappa le membership per email, salta inviti e righe `studio-ai-connections` (credenziali cifrate con un’altra chiave), riprende dopo un’interruzione e verifica in lettura. Il collaudo automatico usa un progetto Supabase simulato in locale; la prova su un progetto Supabase reale isolato resta da fare quando disponibile.

### Copia cifrata periodica Cloudflare D1

Il workflow `.github/workflows/studio55-backup.yml` esporta il database D1 `studio55` ogni domenica alle 03:30 UTC e su richiesta. Usa i segreti del repository `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_D1_TOKEN` (token «Studio55 Backup», permesso D1 Write) e `STUDIO55_D1_BACKUP_PASSPHRASE` (almeno 20 caratteri, custodita separatamente). `node scripts/backup-d1.mjs export` usa l’API di export D1, cifra il dump SQL in `STUDIO55-D1-BACKUP-1` con AES-256-GCM e scrypt, ripristina subito il dump in un database SQLite isolato, esegue `PRAGMA integrity_check` e confronta i conteggi di ogni tabella; `verify` ripete decifratura e prova di ripristino. Il workflow carica il file cifrato come artifact GitHub `studio55-d1-backup-<run>` con conservazione di 90 giorni (limite del repository). Verificato il 25 dicembre 2026: prima run riuscita con 8 tabelle, 32 righe, 1 team, 1 membership, 1 utente, integrità `ok` e artifact caricato.

### Dump e replica storici

Esegui `bash scripts/backup.sh studio55.dump.age` con `pg_dump` 17, `age`, `SUPABASE_DB_URL` e `BACKUP_AGE_RECIPIENT` impostati. Lo script salva gli schemi `public`, `private`, `auth` e `storage` in un archivio cifrato senza file dump in chiaro. Usa una connessione con verifica TLS del server (`verify-full`) e il certificato del database. Conserva la chiave privata age separatamente. La copia del database include i metadati Storage. Se l’app adotta bucket, esporta e conserva separatamente i file. Il ripristino su Supabase gestito richiede una procedura verificata per gli schemi gestiti Auth e Storage.

Valida cifratura e catalogo con `age --decrypt --identity <chiave> <dump.age> | pg_restore --list`. Prova il restore su PostgreSQL isolato e registra data, tabelle, conteggi e anomalie. Un archivio cifrato senza prova di ripristino non soddisfa il collaudo dei backup.

Ripeti il collaudo locale con `bash tests/backup-restore.sh`, Docker, `age` e `age-keygen`. Lo script prepara lo schema Supabase `extensions`, applica tutte le migrazioni in un container PostgreSQL 17 senza rete ed esegue le sette suite SQL. Poi crea i dati sintetici, esegue il backup cifrato, ripristina in un secondo database e confronta i conteggi. Il container, l’archivio e la chiave del collaudo vengono rimossi al termine. Pianifica la prova contro il dump reale quando la destinazione autorizzata è disponibile.

## Replica passiva Appwrite

L’outbox Supabase accoda automaticamente gli eventi delle tabelle marketing con snapshot o tombstone. Il Worker replica lotti di 8 eventi, cifrati con AES-GCM, e conferma la consegna dopo scrittura Appwrite. Una ripetizione verifica e riusa il documento esistente, anche per sequenze superiori alla precisione JavaScript. Appwrite archivia il giornale. Ricostruisci lo snapshot con `node scripts/replay-mirror.mjs --appwrite <snapshot.json>` in un ambiente di ripristino, usando una chiave Appwrite con sola lettura documenti e la chiave AES. In alternativa passa il percorso di un export JSONL con un documento Appwrite cifrato per riga. Prima dell’export arresta il Cron e verifica che la coda sia vuota o registra esplicitamente il ritardo. Il comando autentica i documenti, ricostruisce le versioni per sequenza, applica i tombstone e valida i riferimenti tra aziende, contatti e consensi. Lo snapshot contiene informazioni in chiaro e viene scritto in modo esclusivo con permessi `0600`. Mantienilo fuori dal repository, leggilo nel sistema di ripristino autorizzato e rimuovilo al termine.

La destinazione è la collezione privata `studio55-mirror/journal`. Cloudflare autentica la lettura e l’ack dell’outbox con il secret `STUDIO_REPLICATION_TOKEN` limitato dalla migrazione `studio_replication_scoped_access`. Per l’invio al journal usa `APPWRITE_INGEST_URL=https://studio55.fra.appwrite.run/_internal/journal` e il secret condiviso `APPWRITE_INGEST_TOKEN`. La funzione Appwrite accede alla collezione con le sole autorizzazioni documenti. Memorizza `REPLICATION_AES_KEY` sul Worker principale e la chiave di recupero `studio55_replication_aes_key` nel Vault Supabase con accesso amministrativo. Il Cron del Worker principale usa `*/5 * * * *`.

Il dominio Appwrite esegue lo stesso codice dell’applicazione tramite `appwrite.mjs`, con Supabase come fonte durante l’esercizio normale. Il sottodominio Appwrite è fornito dal piano Free. La sessione del browser e la copia offline sono locali a ciascun indirizzo, quindi accedi di nuovo quando usi l’altro dominio. La dashboard può continuare a operare tramite Appwrite durante un’interruzione dell’hosting Cloudflare. Workers AI è disponibile sul dominio primario. In Appwrite usa il modello manuale o Ollama secondo la configurazione.

Per rilasciare Appwrite usa il connettore con un archivio gzip contenente `appwrite.mjs`, `src/` e un `package.json` ESM, oppure `node scripts/deploy-appwrite.mjs` con una chiave deploy Appwrite disponibile in un ambiente autorizzato. Mantieni la stessa revisione sui due host. Verifica la funzione con GET `/health`, autenticazione Supabase, pagine pubbliche e accesso senza token al journal rifiutato.

Il failover in caso di indisponibilità di Supabase richiede un ripristino controllato con un solo primario in scrittura, verifica del ritardo, assegnazione degli utenti sul primario nuovo, prova di restore e piano di rientro. Il journal replica il dataset marketing. File Storage, sessioni Auth e segreti OAuth richiedono procedure dedicate.

## Importazione Studio Marketing 2027

Il workspace Spiaggia 55 Bellaria usa la base originale dal commit Sites `e74ab85bfdce0e3953770e3b9649957591c623ae`. Per ripetere l’importazione, estrai il kit `Campagne_Spiaggia55_2027.zip` in un ambiente privato e aggiungi `docs/AGENT_HANDOFF.md` del sorgente alla radice dell’estrazione. Esegui `node scripts/import-studio55.mjs <cartella-kit>` e applica il SQL risultante solo al progetto autorizzato. Gli ID sono deterministici per workspace. Una ripetizione preserva le righe già presenti e le modifiche apportate nella nuova app.

La base contiene 30 bozze con date editoriali e note, 32 attività, 372 prezzi complessivi, 12 tariffe giornaliere estese, 4 contenuti e 1 prompt. Le date editoriali sono distinte dalle finestre di pubblicazione. Le tariffe provengono dal PDF delle tariffe massime. Il PDF, il calendario e le grafiche restano raggiungibili dai collegamenti in Contenuti.

La PWA originale salva le modifiche del proprietario in IndexedDB. Per migrare anche quelle modifiche, usa il backup JSON esportato dalla sezione Archivio sul dispositivo originale e confronta i record con l’importazione già eseguita prima di aggiornare Supabase.


## Studio operativo

Aprendo Spiaggia 55 Bellaria si entra nello Studio operativo. **Oggi** mostra attività aperte e suggerimenti dal workspace. **Calendario** filtra le campagne per mese e canale, mostra il testo e apre la scheda della singola campagna. **Preventivo** calcola dalle voci del catalogo 2027 applicando le regole del motore originale. In caso di soggiorno a cavallo fra le stagioni richiede un preventivo manuale. **Grafiche** esporta PNG in quattro formati con titolo, palette e foto facoltativa elaborata nel browser. **Archivio** esporta campagne, attività e tariffe in JSON e collega il kit originale.

Studio e amministrazione usano gli stessi record Supabase. Il calcolo e la grafica avvengono nel browser dopo il caricamento dei record. Per aprire il workspace e salvare senza rete, prepara prima la copia cifrata sul dispositivo. La PWA originale conserva il proprio archivio separato e il suo formato di backup.


### Layout condiviso e proposta AI

La pagina `/studio` apre lo Studio Marketing con accesso Supabase. Se l’utente ha un solo workspace, lo apre direttamente. Con più aziende mostra prima la scelta. Tutti i workspace usano il layout originale con navigazione laterale, menu per telefono e vista Oggi. Nome, settore e dati appartengono all’azienda corrente. Il calcolatore stagionale con le date 2027 è specifico di Spiaggia 55. Le altre aziende aprono il loro catalogo da Listino e offerte.

**Proposte AI** costruisce un brief a partire da azienda, settore, pubblico, obiettivo, canale e dettagli verificati inseriti dall’utente. Il gateway interno genera soltanto su richiesta e applica le quote già esistenti. Il pulsante **Apri ChatGPT** apre ChatGPT in una scheda separata senza trasmettere il brief nell’URL o raccogliere credenziali. L’utente copia il brief, usa il suo account e riporta il risultato modificabile. Il salvataggio crea una bozza nel workspace attivo e mantiene il flusso di approvazione.


## Offline e sincronizzazione

Per lo sviluppo locale, segui la procedura di clone del ramo `lavoro-offline` nel README. Per usare i dati dell’app senza rete, prepara la copia cifrata nel browser o nella PWA di ciascun dispositivo. Quando cambi dominio, sincronizza la coda dall’indirizzo su cui è stata creata e prepara la copia sul nuovo indirizzo.

Apri un’azienda online e seleziona **Lavoro offline → Abilita offline**. Imposta una passphrase di almeno 12 caratteri. Scarica ciascuna azienda che vuoi rendere disponibile sul dispositivo. Quando sei senza rete, apri la PWA o `/studio` e scegli **Apri offline** se richiesto. L’archivio IndexedDB è cifrato con AES-GCM e una chiave derivata localmente dalla passphrase con PBKDF2. La copia si sblocca per indirizzo e passphrase. I dati dei clienti, i consensi e le impostazioni di accesso non entrano nella copia offline.

Creazione e modifica di campagne in bozza, attività, listino, contenuti e prompt vengono registrate localmente. Al rientro online, con lo Studio aperto, la coda usa la sessione rinnovata per inviare modifiche idempotenti. Supabase verifica nuovamente il ruolo e confronta i soli campi cambiati. Se un campo è stato modificato altrove, conserva la coda e mostra il conflitto. Da **Lavoro offline** puoi esportarla e ricaricare la versione online dopo aver deciso quali modifiche ripetere. Pubblicazione, eliminazioni, ruoli e CRM si gestiscono con connessione attiva.

Il service worker memorizza esclusivamente il guscio pubblico dell’app e la configurazione pubblicabile. I dati privati restano nella copia cifrata. La coda parte con l’app aperta. Se la sessione cloud è scaduta, accedi online e riapri la copia con la passphrase dal pannello Lavoro offline. Per un dispositivo condiviso blocca la copia uscendo dallo Studio o rimuovila esplicitamente dal pannello.

## Modelli e condivisione

**Proposte AI** consente di scegliere per account i provider online già abilitati, continuare la conversazione o usare Ollama sul dispositivo. Per Ollama seleziona un modello già installato e configura `OLLAMA_ORIGINS=https://studio55.quadrellif90.workers.dev` prima di avviare il server. Il browser chiama solo il servizio loopback del dispositivo e può richiedere il permesso di accesso alla rete locale. La generazione locale non usa il gateway Cloudflare. Il flusso **Apri ChatGPT** usa l’account personale in una scheda separata. Il gateway ha anche un adattatore OpenAI API opzionale, disattivato per impostazione predefinita. Serve un accesso API separato e l’autorizzazione ai relativi costi prima di impostare `OPENAI_API_ENABLED=true` e il secret `OPENAI_API_KEY`.

Per una campagna pubblicata puoi aprire WhatsApp, Facebook, LinkedIn, Bluesky o il foglio di condivisione del dispositivo. Per le grafiche, i dispositivi compatibili possono condividere il file PNG dal foglio nativo. Il profilo e la conferma di pubblicazione appartengono all’app social scelta dall’utente.


## Pannello Integrazioni

In **Amministrazione → Integrazioni**, titolare e amministratori scelgono per azienda i servizi AI online disponibili, il modello predefinito e il nome di un modello Ollama. Workers AI è disponibile sulla distribuzione corrente. I provider OpenRouter, Groq, Gemini, OpenAI del servizio ed endpoint compatibili risultano disponibili quando il Worker dispone delle rispettive credenziali e abilitazioni. Il gateway verifica i permessi e le impostazioni del workspace prima di riservare la quota.

Abilitando **Consenti chiavi API OpenAI personali**, un membro autorizzato può selezionare **OpenAI · chiave personale** in Proposte AI. La chiave viene tenuta in memoria durante la sessione e inviata con HTTPS al gateway, che la inoltra soltanto all’endpoint OpenAI. Il gateway richiede conferma esplicita per ogni generazione che può comportare addebiti OpenAI. L’opzione è disattivata per impostazione predefinita. Il normale account ChatGPT resta utilizzabile tramite **Apri ChatGPT** e il brief copiabile.

I profili social dell’azienda sono collegamenti configurabili a Instagram, Facebook, LinkedIn, Bluesky e WhatsApp Business. Si possono aprire dalla scheda di una campagna pubblicata. Per rimuoverli svuota il campo o usa **Rimuovi**, quindi salva. La condivisione si conclude nel profilo scelto sul social. L’autorizzazione OAuth e la pubblicazione via API dei social richiedono applicazioni e autorizzazioni dei singoli provider.

### Pubblicazione diretta da un profilo LinkedIn

Registra l’app esistente dello Studio nel portale LinkedIn Developers oppure crea un’app dello Studio se manca. Abilita **Sign In with LinkedIn using OpenID Connect** e **Share on LinkedIn**. Registra `https://studio55.quadrellif90.workers.dev/oauth/linkedin` tra i redirect consentiti. Configura `LINKEDIN_CLIENT_ID`, `LINKEDIN_REDIRECT_URI`, il secret `LINKEDIN_CLIENT_SECRET` e il secret `LINKEDIN_TOKEN_KEY` con 32 byte casuali codificati Base64 sul Worker esistente.

In **Amministrazione → Integrazioni → Pubblicazione da LinkedIn**, titolari e amministratori possono autorizzare il proprio profilo personale per l’azienda aperta. Il collegamento scade con il token. Per rimuoverlo dallo Studio usa **Scollega profilo LinkedIn**. LinkedIn gestisce la revoca dell’app presso il provider. Lo Studio conserva il token cifrato per utente e azienda. Le policy SQL sono esercitate da `tests/linkedin.sql` con rollback.

Dalla scheda di una campagna pubblica e attiva, **Pubblica dal profilo LinkedIn** mostra il testo, il link pubblico e il profilo che firma il post. La conferma invia un post pubblico di testo. Lo Studio registra un tentativo per campagna e profilo dello Studio. In caso di esito incerto cerca il post sul profilo prima di qualsiasi condivisione manuale. Facebook, Instagram, Bluesky e WhatsApp continuano a usare i loro flussi di condivisione. Per collaudare un post vero usa una campagna e un profilo di test autorizzati. [Documentazione LinkedIn](https://learn.microsoft.com/en-us/linkedin/consumer/integrations/self-serve/share-on-linkedin)

### Pubblicazione diretta da Facebook e Instagram

In **Campagne**, seleziona **Prepara grafica** mentre la campagna è in bozza per aprire il Laboratorio con il titolo già impostato. Scegli un formato Post verticale o Post quadrato e aggiungi una foto se desideri. Usa **Salva grafica nella campagna** per conservare la creatività. Dopo l’approvazione, **Pubblica** mostra l’anteprima con immagine, testo, download JPG e copia del testo. Se manca una grafica, lo Studio compone una proposta dal titolo e dal nome aziendale. **Conferma pubblicazione** salva l’immagine e rende pubblica la campagna nelle date configurate.

La migrazione `campaign_creatives` conserva il JPEG separato dalle letture di catalogo e campagne. Il limite è 350.000 caratteri in Base64 per campagna. Le grafiche delle bozze seguono i permessi del workspace. Il media pubblico è disponibile durante la finestra della campagna ed è utilizzato anche dal dominio Appwrite. Le grafiche salvate sono nel database primario e nel dump PostgreSQL. Il journal Appwrite corrente non replica il JPEG separato. `tests/campaign-creatives.sql` esercita isolamento, pubblicazione e archiviazione con rollback.

In Meta for Developers usa l’app aziendale dello Studio. Configura Facebook Login con redirect esatto `https://studio55.quadrellif90.workers.dev/oauth/meta`. Per Facebook Login for Business, usa una configurazione che rilascia un token utente. Richiedi `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `instagram_basic` e `instagram_content_publish`. Per utenti e aziende esterni al team dell’app, completa la revisione dei permessi e gli adempimenti disponibili nel pannello Meta, inclusi informativa e istruzioni di cancellazione. [Facebook Login for Business](https://developers.facebook.com/docs/facebook-login/facebook-login-for-business/)

Sul Worker principale `studio55` sono già impostati `META_REDIRECT_URI` e il secret `META_TOKEN_KEY` con 32 byte casuali codificati Base64. Aggiungi `META_APP_ID` e inserisci `META_APP_SECRET` come secret in **Workers & Pages → studio55 → Settings → Variables and Secrets**. Per Facebook Login for Business, aggiungi anche `META_CONFIG_ID` della configurazione che rilascia un token utente. Registra il callback esatto anche nel pannello Meta. Mantieni la redazione delle query nei log del Worker perché i callback OAuth contengono codici temporanei.

Titolari e amministratori possono scegliere in **Amministrazione → Integrazioni → Collega pagina Facebook** una pagina su cui possiedono il permesso di pubblicare. Lo Studio mostra anche l’account Instagram professionale già collegato alla pagina. Ogni collegamento è personale e vale per l’azienda aperta. **Scollega pagina Facebook** rimuove l’autorizzazione salvata nello Studio. Il proprietario dell’account può anche rimuovere l’integrazione nelle impostazioni di Meta.

In una campagna pubblicata e attiva, **Pubblica sulla pagina Facebook** invia testo e grafica come post fotografico quando la campagna ha un JPEG salvato. **Pubblica sul profilo Instagram** usa lo stesso JPEG con didascalia. Per campagne pubblicate prima dell’introduzione delle grafiche, Instagram consente di indicare un JPEG pubblico e Facebook conserva il post di testo. Lo Studio invia l’URL a Meta, che recupera il JPEG dalla destinazione indicata. Ogni rete ha una ricevuta indipendente. Se la risposta è incerta, verifica il profilo prima di pubblicare di nuovo manualmente. Il collaudo con Meta reale richiede un’app attivata, una pagina e un profilo professionale autorizzati. [Pubblicazione Facebook](https://developers.facebook.com/docs/pages-api/posts/) · [Pubblicazione Instagram](https://developers.facebook.com/docs/instagram-platform/instagram-api-with-facebook-login/content-publishing/)

## Laboratorio campagne Appwrite

Apri `https://studio55.fra.appwrite.run/laboratorio/` e accedi o crea un account nativo. Crea un’azienda, aggiungi il listino e prepara un’offerta con prezzo, pubblico, periodo e condizioni. Conferma la comparabilità prima di mostrare uno sconto. Il prezzo minimo e il margine minimo bloccano offerte sotto soglia. Confronta le tre proposte, aggiungi una foto, salva o scarica il kit HTML con i JPG incorporati.

**Pubblica pagina** rende accessibili campagna e JPEG tramite l’indirizzo Studio55. Il modulo facoltativo aggiunge richieste nell’area **Richieste**, visibile a titolare e amministratori. Da qui puoi aggiornare lo stato o eliminare i dati di contatto. Il recupero password usa l’email di Appwrite dal modulo di accesso. **Archivia** toglie la pagina dalla pubblicazione. Nel laboratorio la generazione di base funziona sul browser. Per Ollama consenti l’origine `https://studio55.fra.appwrite.run` con `OLLAMA_ORIGINS`. Per LM Studio avvia il server locale sulla porta 1234 e configura CORS per lo stesso indirizzo. I modelli opzionali usano la macchina dell’utente.

Per preparare il lavoro offline, attiva con una passphrase la copia cifrata dalle impostazioni. Conserva una sola azienda alla volta in locale. Le bozze in coda sono sincronizzate con lo stesso account al ritorno online. La pubblicazione e le richieste richiedono rete. Il kit esportato resta utilizzabile come file HTML.

Il progetto Free usa il database esistente con le tabelle `studio-workspaces`, `studio-campaigns`, `studio-requests`. Ciascuna tabella è riservata alla funzione. Per migrare il catalogo e le campagne precedenti, esporta JSON dallo Studio originale, apri l’azienda nativa e seleziona **Impostazioni → Archivio e importazione**. Controlla le bozze importate e completa gli importi mancanti. Il passaggio degli account precedenti avviene con nuova autenticazione Appwrite.
