# Da Appwrite a Cloudflare e Supabase: analisi e piano

Verifica del 25 dicembre 2026. Questo documento contiene solo l’analisi e il piano: nessun servizio è stato modificato e nessun piano a pagamento è stato attivato.

## 1. Perché Studio55 non risponde più

- `https://studio55.fra.appwrite.run/health` e `/laboratorio/` rispondono **HTTP 402** con
  `{"type":"router_limit_exceeded","message":"This project has reached its resource limit."}`.
  L’intestazione `x-appwrite-traffic-type: function` conferma che il blocco è sul traffico della funzione.
- Organizzazione `Personal Projects` (`6b17d28f001defd75763`), piano **Free** (`tier-0`), ciclo di
  fatturazione 8 dicembre 2026 → 7 gennaio 2027.
- La console Appwrite risponde ancora: progetto `studio55` (Francoforte) attivo, funzione `studio55`
  (runtime node-22) con deployment `6b1ffbc827e2356a960c` (versione 0.5.0, commit `6e59eb7`), database
  `studio55-mirror`, 1 team, 1 utente.
- Consumi del ciclo secondo l’API della console:

| Voce | Usato | Limite Free |
| --- | --- | --- |
| Banda | 209,9 MB | 5 GB |
| Storage | 20,9 MB | 2 GB |
| Esecuzioni della funzione | 3.833 | 750.000 |
| GB-ora di calcolo | circa 0,1 | 100 |
| Letture database | 6.020 | 500.000 |
| Scritture database | 1.373 | 250.000 |
| Database | 1 | 1 |
| Bucket | 1 | 1 |
| Funzioni | 1 | 2 |
| Proprietà Analytics | 1 | 1 |
| Regole firewall | 2 | 2 |

Nessuna voce risulta sopra il limite e il traffico registrato si ferma il 18-19 dicembre, poi zeri.
Per la documentazione Appwrite, quando un’organizzazione Free supera un limite l’accesso API viene
negato fino al rinnovo del ciclo (o all’upgrade): è il congelamento che produce `router_limit_exceeded`.
I numeri però non spiegano il superamento: è lo stesso difetto di conteggio segnalato ad Appwrite
(issue `appwrite/appwrite#13488`, chiusa rimandando al supporto).

Esito pratico: il dominio della funzione resta congelato fino al **7 gennaio 2027** (rinnovo del ciclo)
o a un passaggio al piano a pagamento, escluso dal vincolo EUR 0. La console resta in sola lettura:
i dati sono intatti e leggibili anche adesso.

## 2. Cosa custodisce oggi Appwrite (verificato)

| Risorsa | Contenuto |
| --- | --- |
| `studio-workspaces` | 2 righe: l’azienda Spiaggia 55 Bellaria (`422b1df6-30bf-4039-a868-484a699646fe`) e l’alias `legacy-spiaggia-55-bellaria` |
| `studio-campaigns` | 30 campagne |
| `studio-requests` | 0 richieste |
| `studio-ai-tasks` | 0 piani |
| `studio-ai-connections` | 0 collegamenti AI |
| `journal` | 452 righe cifrate del giornale della vecchia replica (non usato dall’app nativa) |
| Team | 1: Spiaggia 55 Bellaria, 1 membership titolare |
| Utenti | 1 (il titolare) |
| Bucket | `studio55-media` (3 file di concept, non usati dall’app) |
| Analytics | 1 proprietà `studio55-web-analytics` |

Il database pesa circa 3,4 MB. Le immagini delle campagne stanno nelle righe (JPEG in base64, fino a
350.000 caratteri). Lo spazio non è il problema: il punto è l’hosting e il modello di consumo.

## 3. Com’è fatta l’app

- **Un solo server**: `appwrite.mjs` + `src/studio-native.mjs` (1.014 righe) è un handler Web standard
  `Request → Response`, con la stessa forma di un Worker. Serve `/laboratorio/` (HTML, CSS, JS, manifest,
  service worker), le API `/laboratorio/api/*`, le pagine pubbliche `/laboratorio/campagna/...`,
  `/laboratorio/p/...`, `/laboratorio/sede/...`, `/mcp`, `/health` e `/_internal/readiness`.
  Tutto passa da una sola funzione Appwrite.
- **Adattatore Appwrite** (dentro `studio-native.mjs`): un `fetch` verso
  `/tablesdb/studio55-mirror/tables/<tabella>/rows`, `/account`, `/teams`, con la chiave runtime
  (amministrazione) oppure la sessione utente o il JWT. Nessun SDK.
- **Dati**: righe con `payload` JSON in `studio-workspaces`, `studio-campaigns`, `studio-requests`,
  `studio-ai-tasks`, `studio-ai-connections`, più la colonna `studio` (id azienda). Gli aggiornamenti
  concorrenti usano una transazione Appwrite con confronto di versione (`updateVersioned`); gli elenchi
  usano il cursore.
- **Accesso**: cookie `__Host-studio55` con il segreto della sessione Appwrite; ruoli nelle membership
  del Team (titolare, amministratore, editor, lettore, approvatore, operatore, con ambito per sede);
  inviti e recupero password con le email di Appwrite.
- **Client**: `src/studio-native-browser.mjs` (1.989 righe) più i moduli serializzati (motore offerte,
  grafica, profili, backup, offline, cataloghi, AI). Parla solo con `/laboratorio/api/*` relativi.
- **API Node usate** (poche): `node:crypto` in 4 file (AES-256-GCM delle connessioni AI e hash),
  `node:fs/promises readFile` in 2 file (HTML/CSS e lettori catalogo), `node:dns` e `node:https` in
  `src/public-source-reader.mjs` per leggere le fonti con l’indirizzo IP bloccato.
- **Script**: `deploy-appwrite.mjs` (pacchetto, caricamento, attesa del build, verifica di `/health` e
  ripristino del deployment precedente), `backup-appwrite.mjs` e `restore-appwrite.mjs` (REST Appwrite,
  AES-GCM con scrypt), `dev-appwrite.mjs` (inoltro locale), `check-studio55.mjs` (controllo di salute).
- **Test**: 59 test Node, suite Chromium (`native-ui.mjs`, `e2e.mjs`), suite SQL PostgreSQL della
  versione precedente.
- **Eredità**: `src/worker.mjs` e i moduli collegati (Cloudflare Worker con Supabase), `supabase/migrations`
  (16 migrazioni), `wrangler.toml`. Non sono usati dalla versione nativa; una parte dei test copre ancora
  quel percorso.

## 4. Perché cambiare servizi e verso quale

Il difetto strutturale: ogni pagina, foglio di stile, script, JPEG e chiamata API è una **esecuzione di
funzione** e pesa su banda ed esecuzioni. Il piano Free congela l’accesso API appena un contatore lo
supera, anche per un errore di conteggio. Serve un hosting che serva i file statici senza eseguire codice
e un fornitore con più margine.

**Proposta: Cloudflare Workers (hosting e API) e un nuovo progetto Supabase Free (Auth e Postgres).**

- Cloudflare Workers: gli asset statici (HTML, CSS, JS, icone, manifest, service worker) sono serviti
  senza invocare il Worker e senza consumare la quota; le richieste al Worker hanno 100.000 al giorno
  gratuite e il tempo di attesa di rete non conta come CPU. Il repository ha già `wrangler.toml` e la
  forma del server attuale è la stessa.
- Supabase: Auth per accesso, inviti, recupero password e sessioni; Postgres (500 MB per progetto) per i
  dati; API REST. L’account Supabase collegato ha già 1 progetto (`fuel`, tabella `fuel_state`):
  resta 1 posto dei 2 progetti Free.
- Costo: EUR 0, senza carta. Indirizzi: hosting su `*.workers.dev`, dati e accessi su `*.supabase.co`.

Alternative valutate:

1. **Solo Cloudflare (Workers + D1 + accesso scritto da noi)**: un solo fornitore, ma l’hash delle
   password va nel limite di 10 ms di CPU del piano Free e non c’è invio email senza un dominio verificato.
2. **Solo Supabase (Edge Functions)**: di nuovo una funzione per ogni file e 5 GB di egress.
3. **Restare su Appwrite**: si sblocca il 7 gennaio, ma il modello di consumo e il congelamento restano;
   il piano a pagamento è escluso.

Rischi noti e contromisure:

- **CPU 10 ms del Worker Free**: nel Worker restano orchestrazione e JSON piccoli; i lavori pesanti restano
  nel browser (grafica, PDF/XLSX, backup cifrato) o in Postgres. Un payload che cresce va spezzato in righe.
- **Pausa dei progetti Supabase Free** dopo 7 giorni di poca attività: una sveglia giornaliera (cron del
  Worker o GitHub Action) tocca il database; i dati non si perdono e il progetto si riattiva dalla console.
- **Limite di 2 progetti Free per account Supabase**: oggi 1 occupato; il nuovo progetto usa l’ultimo posto.
- **Posta di Supabase**: sul piano Free l’invio è limitato; per più inviti o recuperi si configura un SMTP
  (per esempio Resend) quando servirà.
- **Lettura delle fonti web**: `node:dns` e `node:https` con IP bloccato non esistono su Workers; serve una
  variante equivalente che risolva il DNS e controlli ogni salto (milestone dedicata).
- **Segreti**: chiave service di Supabase, chiave della cassaforte AI, eventuale posta e token Cloudflare
  solo come segreti del Worker e di GitHub Actions, mai nel browser né in Git.
- **Link già condivisi**: puntano a `studio55.fra.appwrite.run`. Col progetto congelato non rispondono;
  dal 7 gennaio tornano. La migrazione aggiorna i link pubblici e i reindirizzi.

Cosa non cambia: il modello dei dati a righe JSON, i moduli (motore offerte, grafica, profili, planner,
backup portabile, offline), le interfacce e le regole di permesso.

## 5. Milestone

Le stesse voci sono nel roadmap del progetto, in quest’ordine:

1. **Metti al sicuro i dati di Appwrite** — lettura dalla console (attiva anche col progetto congelato) di
   tabelle, account e membership; archivio cifrato nel formato `.studio55-backup`, conteggi verificati e
   custodia fuori dal repository pubblico.
2. **Riporta online Studio55 su Cloudflare e Supabase** (prima versione utilizzabile) — Worker con asset
   statici e API, progetto Supabase con Auth e tabelle; importazione di Spiaggia 55 Bellaria (identità,
   profili, 384 voci di listino, 30 campagne); accesso del titolare, Oggi, Campagne, Listino, Laboratorio,
   salvataggio, pubblicazione, pagina pubblica della campagna e della sede; rilascio da GitHub Actions.
3. **Team, ruoli e inviti** — gestione membri, inviti via email, accettazione, ambito per sede, ruoli
   approvatore e operatore sul nuovo servizio.
4. **CRM completo delle richieste** — filtri, note interne, promemoria, responsabile, motivo di chiusura,
   export CSV e della singola richiesta, eliminazione, conteggi per canale e variante.
5. **Assistente e impostazioni AI** — collegamenti cifrati (OpenRouter, Kilo con OAuth, AI Horde), memoria
   dei piani, riscrittura e coda immagini.
6. **Fonti web e importazione listino** — lettura delle fonti compatibile con Workers e importazione
   listino, con la lettura PDF/XLSX che resta nel browser.
7. **Copia offline cifrata e sincronizzazione** — guscio in cache sul nuovo indirizzo, copia IndexedDB,
   scadenza a sette giorni, coda e conflitti.
8. **Backup portabile, ripristino e copia periodica** — backup cifrato dal Laboratorio, ripristino delle
   sezioni, strumenti amministrativi per Supabase e copia periodica cifrata fuori sede con prova di
   ripristino.
9. **MCP e diagnostica** — server MCP autenticato sul nuovo servizio, controllo di salute di Auth e
   database, riferimenti di incidente.
10. **Link pubblici e documentazione al nuovo indirizzo** — indirizzo canonico, reindirizzi delle vecchie
    rotte, aggiornamento di README, AGENTS, guida operativa e roadmap, Appwrite resta come archivio.

## 6. Note operative

- Non attivare piani a pagamento.
- L’export si può fare subito con la connessione console Appwrite, che risponde anche col progetto congelato.
- Il 7 gennaio 2027 il progetto Appwrite si sblocca da solo con il nuovo ciclo: utile come ponte, non come
  soluzione.
- Per il rilascio servono un token Cloudflare con permesso Workers e i segreti di Supabase in GitHub
  Actions; si creano dal browser del telefono.
