# Memoria operativa di Studio55

## 10 dicembre 2026 · Assistente AI e passaggio al PC

Implementati piani marketing, memoria per azienda, revisioni e passaggio di testo e foto al laboratorio. La funzione Appwrite usa la tabella privata `studio-ai-tasks` nel database `studio55-mirror`. La tabella ha indice su `studio` e nessun permesso pubblico. I test coprono convalida, cronologia, autorizzazione e reinvio dello stesso task.

L’Appwrite pubblico ha attivato il commit `4d43f68`. Chromium ha verificato su un’azienda di prova l’avvio su mobile, la creazione di un piano, la lettura delle decisioni dopo il reload, la ricezione di un’immagine di prova e il passaggio al laboratorio. La suite Node comprende 32 test superati. Il lavoro ordinario si riprende da `lavoro-offline`.

Le foto usano Stable Diffusion WebUI sul PC. Il modello si installa separatamente. La risposta del motore fotografico è stata simulata nei test browser. L’account Desktop Commander `DESKTOP-STOSU0D` risultava offline e il clone sul PC resta aperto. La guida di configurazione è nel README.

Per il prossimo incarico aggiorna questo registro indicando risultati, verifica effettiva, dipendenze aperte e revisioni interessate.

## 10 dicembre 2026 · Foto direttamente nell’Assistente

Aggiunti il comando per generare solo la foto e il flusso piano più foto. Il provider online è AI Horde gratuito, con selezione modello, coda nello Studio e demo anonima esplicita. Le alternative locali sono Stable Diffusion e LocalAI. Il browser invia al provider il solo prompt fotografico. I test coprono consenso, protocollo, ricezione dell’immagine e passaggio nel laboratorio.

La produzione Appwrite esegue `c815ab2`. Chromium ha verificato entrambi i comandi e il trasferimento della foto al laboratorio con una risposta campione. Una richiesta reale è stata accettata da AI Horde e la sua posizione in coda è apparsa nella dashboard Appwrite. Alla chiusura del collaudo la richiesta anonima era ancora in attesa. La suite Node comprende 33 test superati.

## 11 dicembre 2026 · Foto reale per Spiaggia 55 e installazione Windows

Generazione reale inviata da **Genera solo l’immagine** nell’Assistente Appwrite con AI Horde gratuito. La richiesta è terminata e la foto è stata scaricata dal pulsante di Studio55. Il JPG quadrato da 512 px mostra due sdraio in un paesaggio balneare generato. È un concept per Spiaggia 55, senza caricamento di foto della struttura o pubblicazione di una campagna. Le aziende e gli account temporanei del collaudo sono stati rimossi.

Per Windows x64, `scripts/install-studio55-ai-windows.ps1` verifica gli SHA256 dei pacchetti ufficiali di OpenDesign, Ollama e Stable Diffusion CPU e prepara l’avvio su loopback. La sintassi PowerShell è stata controllata. Il PC collegato risulta ancora offline. Per il desktop locale il preset Stable Diffusion usa 512 px e 12 passaggi con una finestra di attesa più ampia.

## 11 dicembre 2026 · Installazione e collaudo sul PC Windows

Allineato il checkout Windows al codice Appwrite `ff9df61` sul ramo `lavoro-offline`. Installati OpenDesign 0.27.4, Ollama 0.40.21 e Stable Diffusion CPU con il modello verificato. L’app locale ha generato con Chrome e scaricato un JPG da 512 × 512. Il test ha usato un workspace sintetico per l’accesso e il vero motore locale su loopback per la foto. Il checkout locale è privo di configurazione Appwrite, per l’accesso ai dati reali serve ancora `.env.local`. Nessun piano a pagamento attivato.

## 11 dicembre 2026 · Collegamento Appwrite sul PC Windows

Aggiunto al server locale il collegamento autenticato al sito Appwrite esistente. `STUDIO55_APPWRITE_PROXY=true` usa il cookie Studio55 e richiede il normale accesso. Non serve una nuova chiave nell’ambiente Windows. La modalità a chiave rimane disponibile per un progetto di sviluppo dedicato.

Sul PC Windows il server locale è avviato con il collegamento attivo. Chrome ha verificato l’accesso a Appwrite con un account di prova, il cookie sicuro, la sessione dopo il ricaricamento, l’isolamento dei workspace e la pagina pubblica di Spiaggia 55. L’accesso del titolare usa le sue credenziali esistenti. I dati sintetici del collaudo sono stati rimossi.

## 11 dicembre 2026 · Onboarding Appwrite

Chiusa la checklist del progetto Studio55 sulla Console Appwrite. L’API riporta 14 eventi completati, 62 saltati e zero in attesa. I 22 gruppi possibili della Console hanno almeno uno stato risolto, quindi il calcolo della Console restituisce il 100% anche con le sezioni condizionali. Sono stati usati gli stati di onboarding ufficiali per le funzionalità facoltative non usate dal progetto. Dashboard e pagina pubblica di Spiaggia 55 hanno continuato a rispondere con HTTP 200.

## 11 dicembre 2026 · Storage, Messaging e Videos attivati su Appwrite

Creato il bucket privato `studio55-media`. Tre file di concept per Spiaggia 55 sono accessibili al suo team: la foto JPG, un clip MP4 di quattro secondi e un file WebVTT italiano. La lettura anonima della foto è stata rifiutata. Il video `spiaggia55-concept-estate` ha profilo H.264 quadrato, rendizione HLS 512 × 512 pronta, sottotitoli italiani pronti e timeline disponibile. Il manifest HLS è stato verificato.

Messaging ha il topic privato `studio55-avvisi` e il provider nativo `studio55-appwrite-push` attivo. I destinatari iscritti sono zero e non è stato inviato alcun messaggio. Il progetto resta Free. La creazione di un monitor HTTP è stata rifiutata da Appwrite perché i controlli sintetici richiedono un piano superiore. Il sito continua a usare lo stesso deployment.

## 11 dicembre 2026 · Analytics e servizi Appwrite rimanenti

Attivata la proprietà web `studio55-web-analytics` per `https://studio55.fra.appwrite.run`, con identificazione utenti disattivata. Le metriche Appwrite riportano una occorrenza dell’evento sintetico `studio55_setup_check` e zero utenti identificati. La PWA non incorpora il tracciamento delle visite. La dashboard pubblica risponde con HTTP 200 e l’organizzazione è sul piano Free.

La funzione `studio55` serve la PWA esistente. Appwrite Sites ha zero istanze. Il progetto usa la piattaforma Web/PWA e un solo database TablesDB. I controlli sintetici di Appwrite Monitors richiedono un piano superiore. Nessun nuovo collegamento Reviews o commento automatico è stato attivato su GitHub, che conserva i sorgenti. Il 100% dell’onboarding indica che tutte le voci della checklist sono state risolte, comprese quelle facoltative segnate come saltate.


## 12 dicembre 2026 · Revisione dello Studio per telefono e collegamenti AI

Ridisegnati accesso, dashboard, navigazione mobile, Assistente, pagine pubbliche e impostazioni. Il pannello salva le preferenze personali, la chiave OpenRouter ottenuta da OAuth PKCE o inserita manualmente e il token AI Horde. Il server applica una lista di modelli OpenRouter gratuiti, inoltra le immagini con il token salvato e non restituisce credenziali al browser. Aggiunta ricerca dei modelli Ollama e LM Studio sul dispositivo corrente.

Tabella privata `studio-ai-connections` nel database Appwrite esistente e segreto della funzione `STUDIO55_AI_VAULT_KEY` impostato. Il piano Free ha rifiutato la cifratura nativa delle colonne. Studio55 cifra il payload con AES-256-GCM prima della scrittura. I test Node verificano isolamento dei profili, cifratura, scambio PKCE e rifiuto dei modelli a pagamento. Il test Chromium riproduce le interazioni su viewport mobile e desktop con risposte provider simulate.


Il collaudo HTTPS Appwrite ha verificato l’accesso negato senza sessione, il catalogo reale OpenRouter con 11 opzioni gratuite nell’istante del test, la persistenza delle preferenze e del token sintetico, l’isolamento tra due account e il payload cifrato senza permessi pubblici. I due account e le righe QA sono stati eliminati. Il consenso su un account OpenRouter reale e la generazione con quella chiave richiedono il primo accesso del titolare. Il PC Windows era offline al controllo.


## 12 dicembre 2026 · Kilo OAuth e prova VoltAgent

Aggiunto Kilo Free riusando account, tabella e cifratura delle impostazioni AI esistenti. Il client pubblico Appwrite abilita OAuth PKCE, revoca e rinnovo serializzato. Assistente e Proposte usano solo i modelli gratuiti dopo una conferma per il singolo brief. Il test Node copre emittente, credenziali cifrate, revoca, rifiuto dei modelli a pagamento e concorrenti durante il rinnovo. Il test browser usa callback simulati per Kilo e OpenRouter.

Il pilot locale VoltAgent ha rilevato una discrepanza verificabile tra il prompt e la validazione del numero di azioni. Nessuna dipendenza VoltAgent è stata aggiunta a Studio55. La roadmap registra i collegamenti OAuth supportati e i prerequisiti per Gemini. L’autorizzazione effettiva del profilo Kilo o OpenRouter resta un’azione dell’utente.


## 12 dicembre 2026 · Dal brief alla campagna e continuità del lavoro

Il percorso Oggi → Nuova campagna riusa listino e calcoli verificabili. L’anteprima offre post, storia, testo WhatsApp, kit e link pubblico. Le richieste hanno uno stato Risposto e conteggi per campagna sul gruppo caricato. L’identità aziendale salva tono, pubblico, colori, decisioni approvate, logo e foto. L’Assistente offre scelte rapide e diagnostica il modello con un prompt sintetico. Nuovi piani generati richiedono tre azioni complete, con compatibilità per i piani storici.

La coda AI Horde è riprendibile dopo la chiusura, con riferimento per account e azienda e copia JPEG compressa quando disponibile. Le generazioni effettive e la loro quota dipendono dal provider. Le bozze offline restano cifrate. La sincronizzazione consente di conservare entrambe le versioni con una nuova bozza e protegge le modifiche concorrenti con il controllo di versione nella transazione.

Il runner opzionale VoltAgent in `scripts/evaluate-plans.mjs` valuta tre piani sintetici senza API, account o rete. Mantieni i pacchetti di valutazione fuori dalla funzione Appwrite.

Appwrite ha attivato il codice `a1f8620` sul piano Free. Il collaudo HTTPS ha verificato identità aziendale, transazione/versione, date, transizione bozza/pubblicata/archiviata, richiesta sintetica e stato Risposto, persistenza del riferimento foto e pagina pubblica reale di Spiaggia 55. Account, azienda, campagna e richiesta di prova sono stati rimossi. I 35 test Node, i test browser e la valutazione VoltAgent su tre casi sono passati. La prova cronometrata con un’offerta reale resta da fare. Il PC Windows risultava offline.

## 12 dicembre 2026 · Anteprima pubblica e ricerca campagne

La conferma di pubblicazione mostra il payload effettivo, inclusi grafica, prezzo, periodo e modulo. Il dialogo supporta tastiera e annullamento senza modifiche. Campagne offre ricerca per titolo, filtri per stato, duplicazione in bozza e rilettura delle campagne salvate. La ricerca online consulta fino a 500 risultati di origine paginati. La duplicazione conserva testo e grafica, riapre una nuova bozza e lascia vuote le date. Il test browser verifica annullamento, payload pubblicato, filtro e duplicazione.

## 12 dicembre 2026 · Provenienza, promemoria e risultati delle campagne

I link di condivisione passano al modulo un canale da una lista chiusa. Le richieste nate da un link riportano il canale. I link generici conservano la provenienza diretta. La dashboard filtra per campagna, stato, canale e scadenza, mostra richieste e conferme ed esporta un CSV aggregato senza dati di contatto. Titolari e amministratori possono salvare una nota interna, una data per ricontattare e lo stato usando la versione Appwrite. I dati dei clienti rimangono nel CRM.

Rilascio applicativo `927e995` attivo su Appwrite Free. Il collaudo HTTPS ha verificato la provenienza WhatsApp, le note visibili solo nel CRM, il promemoria e il rifiuto di una versione obsoleta. Rimossi i dati sintetici. Passano 36 test Node e il collaudo browser da telefono, con copia del link e CSV. Il PC Windows risultava offline.

## 12 dicembre 2026 · Studio multi-azienda, modelli e revisioni

Portafoglio autorizzato per azienda, ruoli Approvatore e Operatore, gestione membri, configurazione dei settori e delle etichette CRM, modelli portabili senza contenuto privato, regole AI con limite di risposta online, approvazione vincolata al contenuto e analisi di due varianti condivise. Le note e i responsabili restano nel CRM. L’attivazione del blocco pubblicazione è per azienda e l’impostazione predefinita conserva il flusso precedente. Il riepilogo delle aziende consulta fino a 50 righe recenti per elenco.

Appwrite Free esegue `41b1182`. Verificati in HTTPS due aziende e tre utenti di prova, con lo stesso account Approvatore in un’azienda e Operatore nell’altra. Il collaudo ha confermato isolamento, modifica e revoca del ruolo, impostazioni aziendali, provenienza dal listino, blocco del provider AI, approvazione esatta, rifiuto della pubblicazione dopo una modifica, richieste attribuite alla variante e assegnazione nel CRM. Le aziende, gli utenti e le righe sintetiche sono stati rimossi. Passano 37 test Node e il collaudo mobile. Il PC Windows era offline. La prova in uso con aziende e collaboratori reali resta distinta dal collaudo sintetico.

## 12 dicembre 2026 · Chiusura del flusso di lancio

Invio in approvazione atomico dall’anteprima, con nota, versione e cronologia. Le checklist di settore e campagna sono applicate prima della revisione e della pubblicazione, con controlli server e supporto per un secondo approvatore. Approvazioni paginabili e filtrabili, scorciatoie da Oggi per le priorità e azioni dal pannello revisioni. Le bozze possono restare incomplete e un problema della copia offline viene segnalato separatamente da un salvataggio riuscito online.

Il codice `49964ea` è online su Appwrite Free. Verificati in HTTPS due aziende e tre account sintetici, blocco con checklist incompleta, invio atomico, rifiuto dell’autoapprovazione, filtro delle revisioni, firma della versione e passaggio fino a una richiesta attribuita. Le risorse QA sono state rimosse. Passano 37 test Node e il collaudo browser, inclusa la transizione mobile dall’approvazione alla pubblicazione. Il PC Windows era offline.


## 12 dicembre 2026 · Backup portabile dal Laboratorio

Aggiunti export cifrato, verifica locale e anteprima di origine e destinazione. Il ripristino aggiunge listino, campagne in bozza con grafiche e voci editoriali. L’ID stabile consente di ripetere una copia interrotta. Il controllo versione di Appwrite protegge listino e archivio da salvataggi concorrenti. Il recupero dei JSON precedenti resta accessibile.

La revisione `7c1e5e1` è online su Appwrite Free, deployment `6b1d6fc8b329b84800da`. Passano 38 test Node e il collaudo Chromium. In HTTPS, un browser a 390 px ha scaricato e ripristinato il file tra due aziende sintetiche. Verificati prezzo, attività completata, testo, JPEG, assenza di duplicati, bozza privata e pagina pubblica di Spiaggia 55 raggiungibile. Le risorse QA sono state rimosse. Il PC Windows risultava offline.

Restano da verificare il ripristino amministrativo completo e la procedura con un backup reale del titolare.


## 12 dicembre 2026 · Recupero selettivo delle impostazioni

Esteso il backup cifrato a logo, foto autorizzata, tono, settore, campi delle offerte, etichette delle richieste, regole di lancio e AI, modelli di campagna. L’anteprima permette di recuperare le impostazioni separatamente dai contenuti. Il server applica le sezioni selezionate con una transazione e mantiene le impostazioni già configurate. I file precedenti restano leggibili. Richieste, membri, memoria AI e credenziali restano nel perimetro del ripristino amministrativo.


La revisione `bc49ca1` è online su Appwrite Free, deployment `6b1d7ca6ea75c650d225`. Passano 39 test Node e la suite Chromium. In HTTPS a 390 px, esportazione e ripristino tra aziende sintetiche hanno conservato JPEG, tono, regole AI, modelli e contenuti. Verificati recupero delle sole impostazioni, protezione da sovrascrittura e ripetizione del ripristino senza duplicati. La pagina pubblica reale di Spiaggia 55 risponde con HTTP 200. I dati QA sono stati rimossi. Il PC Windows era offline. Restano il collaudo con un file reale del titolare e il ripristino amministrativo.


## 13 dicembre 2026 · Dal listino alla campagna con l’Assistente

L’avvio dal listino prepara il brief con obiettivo, canale e strategia. Il confronto richiede prezzo inferiore e comparabilità dichiarata. L’Assistente conserva i dati strutturati e passa testo, immagine e fonte al Laboratorio. La pubblicazione conserva i controlli esistenti. Il collaudo con l’offerta commerciale effettiva del titolare resta distinto dalle prove sintetiche.


La funzione Appwrite Free esegue `5a2a38f` (deployment `6b1e44965c8efa648db8`). Passano 40 test Node e la suite Chromium, che verifica anche il blocco se il prezzo di listino cambia prima del passaggio al Laboratorio. In HTTPS, due aziende sintetiche con settori turismo e commercio hanno creato il piano, salvato la bozza, scaricato il kit e pubblicato. La richiesta turistica è stata attribuita al link WhatsApp e portata a Confermata. La pagina pubblica reale di Spiaggia 55 è raggiungibile. Il PC Windows era offline.

Il collaudo HTTPS è stato ripetuto con il motore reale Stable Diffusion CPU nel workspace Cloud. L’Assistente ha avviato la richiesta e scaricato un JPEG 512 × 512. Il Laboratorio ha creato e scaricato il kit 1080 × 1350 con la foto, quindi ha verificato la pubblicazione, l’attribuzione e la conferma di una richiesta sintetica. Il motore ha risposto in 424 secondi. Il primo tentativo si è interrotto per il timeout del client di prova e il secondo ha usato il client HTTP locale con timeout più ampio. Account e dati QA rimossi. I file dimostrativi sono fuori da Git. Da ripetere sul PC personale e con un’offerta autorizzata del titolare.


## 13 dicembre 2026 · Output e pagine per settore

Un profilo per azienda personalizza campi, obiettivi predefiniti, guida fotografica, azioni, metriche, creatività e modulo pubblico. I fatti inseriti nell’Assistente passano al Laboratorio. Colori e logo aziendali hanno la precedenza. Il profilo viene salvato dal server nelle nuove campagne. Le pagine precedenti conservano la presentazione generica.


La funzione Appwrite Free esegue `7dd4534` (deployment `6b1e516366fac9897028`). Passano 41 test Node e la suite Chromium. In HTTPS a 390 px, tre aziende sintetiche hanno ottenuto piano, direzione fotografica, JPEG verticale e pagina pubblica diversi per stabilimento balneare, ristorante e negozio. Il collaudo ha verificato che il campo di settore passa al Laboratorio e che la richiesta tavolo dal link WhatsApp entra nel CRM. I JPG dimostrativi mostrano le composizioni con tipografia di settore. La generazione delle foto con un modello reale è coperta dal collaudo precedente. I dati QA sono stati rimossi e la pagina pubblica di Spiaggia 55 risponde con HTTP 200. Il PC Windows era offline.


## 13 dicembre 2026 · Motore grafico per campagne

Il Laboratorio compone copertina, pagina editoriale e vetrina per quattro formati. Il ritaglio mantiene il punto focale impostato. Il JPEG pubblico e la sorgente compressa sono salvati separatamente. La grafica può essere riaperta con le impostazioni di composizione. Il kit mostra il prezzo solo nella variante dedicata, con risparmio calcolato dall’offerta quando il confronto è valido.


La funzione Appwrite Free esegue `b1723f5` (deployment `6b1e5a5624f293f4073a`). Passano 42 test Node e la suite Chromium. In HTTPS a 390 px, tre aziende sintetiche hanno esportato copertina, pagina editoriale e vetrina con fotografie dimostrative generate per il collaudo. Verificati JPG verticali 1080 × 1350, storia 1080 × 1920, riapertura con foto e punto focale, passaggio al formato orizzontale e corrispondenza byte per byte tra JPEG salvato e pubblico. Durante il collaudo è stato corretto l’elenco campagne che poteva mostrare temporaneamente i record dell’azienda precedente. Risorse QA rimosse e pagina pubblica di Spiaggia 55 raggiungibile. Il PC era offline.


## 13 dicembre 2026 · Fonti web e social

Anteprima HTTPS pubblica per fonte, estrazione di titolo, descrizione, titoli di sezione, colore tema e collegamenti. Le impostazioni salvano le fonti scelte, gli spunti, la direzione fotografica e lo stile per azienda. Assistente e nuove grafiche usano gli spunti salvati. Il controllo dei collegamenti Spiaggia 55 ha verificato Linktree, schede pubbliche social e la destinazione Spiagge.it. Google ha limitato la lettura automatica di mappa e recensioni.


La funzione Appwrite Free esegue `dad009d` (deployment `6b1e644cb3ab89c7d8a2`). In produzione, la funzione ha letto sei collegamenti del Linktree e aperto la destinazione Spiagge.it. Verificati suggerimenti dalle fonti, isolamento tra aziende, rifiuto degli indirizzi interni e protezione da scritture con versione obsoleta. Rimossi i dati sintetici. Nel workspace reale Spiaggia 55 Bellaria sono state salvate sette fonti, spunti, copertina fotografica, blu petrolio e accento arancione. La scrittura ha preservato tutti gli altri dati aziendali. La pagina pubblica reale risponde con HTTP 200. Passano 43 test Node e la suite Chromium. Il PC Windows era offline.


## 13 dicembre 2026 · Analisi di più fonti e backup dell’ispirazione

Le fonti selezionate si analizzano insieme con un riepilogo, un risultato apribile per pagina e le fonti da consultare manualmente. L’operazione è interrompibile e richiede conferma per salvare gli spunti. I backup cifrati ora includono fonti e ispirazione, ripristinabili separatamente per azienda senza sovrascrivere una configurazione esistente.


La funzione Appwrite Free esegue `a44bdba` (deployment `6b1e6c422e3a3ff179a5`). Passano 44 test Node e la suite Chromium, incluso un risultato leggibile e uno da consultare manualmente nella stessa analisi. Il collaudo HTTPS ha analizzato Linktree e Spiagge.it in parallelo e ripristinato il file cifrato in una seconda azienda, confermando ripetizione idempotente e rifiuto della sovrascrittura. Rimossi i dati sintetici. Verificati la pagina pubblica di Spiaggia 55, entrambi i redirect Cloudflare verso Appwrite e il recupero sul dominio precedente. Il PC Windows era offline. Rimane distinto il ripristino amministrativo di CRM, membri, memoria AI e credenziali.

## 13 dicembre 2026 · Collaudo complessivo

La produzione Appwrite Free esegue `a44bdba`. Passano il controllo sintattico, 44 test Node, la suite browser nativa, la suite browser dello stack precedente e 7 file SQL su PostgreSQL 17 isolato. Il ripristino PostgreSQL da dump cifrato verifica gli stessi conteggi prima e dopo. Il controllo opzionale VoltAgent passa su tre casi sintetici. Il Service Worker della PWA ricarica l’interfaccia senza rete.

In HTTPS, con account e aziende sintetici, sono passati accesso, isolamento, ruoli, approvazione da una seconda persona, pubblicazione, attribuzione della richiesta, CRM e archiviazione. MCP è stato provato con token Appwrite effettivi e con un ruolo privo di accesso all’azienda. Con un browser mobile a connessione interrotta è stata verificata la coda cifrata e la sincronizzazione con conservazione di entrambe le versioni dopo una modifica concorrente. Ripristinate inoltre fonti e ispirazione da un file cifrato in una seconda azienda, senza sovrascrivere una configurazione esistente.

Controllati pagina pubblica reale di Spiaggia 55, i due redirect Cloudflare, entrambe le rotte di recupero e i cataloghi pubblici OpenRouter, Kilo e AI Horde. OAuth e il callback Meta sono simulati nelle suite. GitHub conserva i sorgenti e non aveva esecuzioni Actions sul commit testato. Il connettore Supabase non era disponibile per verificare il progetto legacy in produzione. Il PC Windows era offline. Restano da provare account personali dei provider, uso sul PC personale e ripristino amministrativo nativo di CRM, membri, memoria AI e credenziali.

Stable Diffusion sulla CPU del workspace ha generato dall’Assistente un JPEG 512 × 512 in 463 secondi. Il Laboratorio ha prodotto il kit, pubblicato la pagina sintetica e confermato una richiesta attribuita al link WhatsApp. Il percorso è passato anche per l’azienda commerciale di prova. Rimossi tutti gli account e i dati sintetici del collaudo HTTPS. Nessuna modifica applicativa richiesta.


## 13 dicembre 2026 · Correzione del ritaglio e della gerarchia grafica

Il confronto degli export del collaudo ha mostrato una foto tagliata e una ripetizione del risparmio. In vetrina e pagina editoriale l’inquadratura automatica contiene la foto se il taglio sarebbe troppo ampio. Sono disponibili foto intera e riempimento del riquadro. Il titolo breve della grafica si salva separatamente dal titolo della campagna. Le bozze con sorgente possono essere ricomposte. Il Laboratorio appende alla copia dell’Assistente una sola riga con il confronto verificato.


La funzione Appwrite Free esegue `3fb5425` (deployment `6b1e79c31ce249324b18`). Il confronto a parità di fotografia mostra copertina balneare, soggetto leggibile, titolo breve e una sola riga di prezzo. Passano 45 test Node e la suite Chromium. In HTTPS, tre aziende sintetiche hanno salvato e riaperto le grafiche con il titolo breve, il ritaglio o la foto intera. Verificati export verticale e storia, corrispondenza tra JPG salvato e pubblicato e pagina pubblica reale raggiungibile. Rimossi i dati sintetici. Il PC Windows era offline.


## 13 dicembre 2026 · Profili di campagna per marchio e sede

Aggiunti profili riutilizzabili con identità ereditata o personalizzata, composizione, fonti, foto, invito all’azione e listino condiviso o dedicato. Il profilo resta associato alla campagna ed è riportato nelle richieste. Assistente e coda foto sono separati per profilo. Il backup include profili, listini e riferimenti delle bozze. Le autorizzazioni sono per azienda, mentre l’assegnazione puntuale dei collaboratori ai profili resta un’attività futura.

Su Appwrite Free è attivo `a68b600`, deployment `6b1e7fc733052fcb1a9d`. Passano 46 test Node e la suite Chromium. In HTTPS sono stati collaudati due utenti e due aziende sintetiche, due sedi con prezzi diversi per la stessa offerta, isolamento tra aziende, riapertura delle bozze, associazione dei piani AI, pubblicazione con marchio e invito all’azione del profilo, attribuzione della richiesta e ripristino dei due listini. La pagina pubblica reale di Spiaggia 55 risponde. Gli account, i team e le righe sintetiche sono stati rimossi al termine.

## 13 dicembre 2026 · Pagine pubbliche e accessi per sede

Su Appwrite Free è attivo `6fad606`, deployment `6b1e8ba0cf8df5816a07`. Il titolare può assegnare i profili direttamente all’invito o modificare la membership. Il server limita riepiloghi, campagne, listini, revisioni, richieste e Assistente. L’accesso per sede richiede la connessione. Ogni profilo può avere una vetrina pubblica con campagne attive e attribuzione del canale. L’indice resta disattivato finché un responsabile lo abilita.

Passano 48 test Node e la suite Chromium. In HTTPS sono passati due account e due sedi sintetiche, limitazione delle campagne aperte via link diretto, modifica della membership, isolamento delle richieste al cambio di sede, attivazione e disattivazione della vetrina e pagina pubblica reale di Spiaggia 55. Rimossi account, team e righe sintetiche. Il collaudo reale ha usato una membership sintetica aggiunta senza email. L’invio di una mail di invito è rimasto fuori dal collaudo.

## 13 dicembre 2026 · Pilot mobile balneare e ristorazione

Il rilascio Appwrite Free `6fad606` è stato verificato in produzione con Chromium in emulazione iPhone 13. Registrazione, creazione azienda e inserimento di listino sono avvenuti dalla UI. Entrambi i casi sono arrivati a bozza guidata, esportazione JPG, riapertura, pubblicazione e invio di una richiesta dal modulo pubblico. Verificati prezzo e risparmio per il balneare, dettagli del menu e richiesta tavolo per la ristorazione, attribuzione WhatsApp e corrispondenza tra grafica salvata e pubblica. Il post è 1080 × 1350, la storia 1080 × 1920. Usate foto dimostrative già pronte. Rimossi account e dati sintetici. Verificata anche la pagina pubblica di Spiaggia 55, senza modifiche alla campagna reale o al workspace.

La sequenza automatizzata ha impiegato circa 12 secondi per il balneare e 10 per la ristorazione con testi e foto già pronti. Il tempo di lavoro del titolare va misurato nel pilot reale. La composizione editoriale conserva l’intera foto verticale, ma lascia ampie bande ai lati dentro la cornice orizzontale. È il punto emerso dal confronto grafico. Restano da provare un titolare da iPhone reale, una seconda azienda reale, l’invito via email e i provider con account personali. Il PC Windows risultava offline. Nessun cambio applicativo o nuovo costo obbligatorio per il pilot.

## 13 dicembre 2026 · Foto verticali nella composizione editoriale

Il rendering editoriale usa la proporzione della foto verticale nei formati post, quadrato e storia con inquadratura automatica o foto intera. Il riempimento esplicito mantiene il ritaglio. Pubblicato su Appwrite Free il commit `7965b29` con deployment `6b1eb8a924f82bda24d3`. Passano 49 test Node e la suite Chromium. In HTTPS, Chromium con viewport iPhone ha scaricato post e storia, riaperto la grafica salvata, verificato la corrispondenza tra JPEG salvato e pubblico e inviato una richiesta al CRM. La pagina reale di Spiaggia 55 è raggiungibile. Rimossi account e dati di prova. Restano il pilot con il titolare e una seconda azienda reali.

## 13 dicembre 2026 · Piani guidati per canale e obiettivo

La bozza guidata usa indicazioni di lancio e fotografia per sei canali, apre con i dettagli confermati quando la strategia mette in primo piano il valore e adatta il seguito a prenotazioni, vendite o ritorno dei clienti. Pubblicato su Appwrite Free il commit `b4f6c25`, deployment `6b1ed0eb5f38265b0f3a`. Passano 50 test Node e la suite Chromium. In HTTPS sono passati due casi sintetici su mobile con salvataggio, pubblicazione e richieste CRM. Per il balneare su Instagram, verificati storia e confronto di listino singolo. Per la ristorazione su WhatsApp, verificati invito al tavolo, messaggio breve e azione successiva. Rimossi dati e account di prova. La prova in produzione ha usato la Bozza guidata. Restano da provare gli account reali dei provider e dei titolari.

## 13 dicembre 2026 · Dashboard operativa blu

Applicata la direzione 2 rielaborata alla dashboard interna. In Oggi, Nuova campagna, Assistente e Listino precedono la bozza con anteprima e il collegamento al CRM delle richieste da assegnare. I riepiloghi e le bozze seguono i permessi e il profilo attivo. Offline appaiono soltanto bozze già copiate sul dispositivo. I passaggi di pannello ricominciano dall’inizio della vista.

Su Appwrite Free è attivo `d521c53` (deployment `6b1ee499f385dfedda4c`). Passano 50 test Node e la suite Chromium. In produzione, su viewport iPhone, verificati la bozza riaperta con anteprima, il rientro a Oggi dall’inizio della pagina, la pubblicazione, il conteggio e l’apertura della richiesta nel CRM filtrato. Rimossi account e record sintetici. Il successivo collaudo con il titolare resta da eseguire su iPhone reale.

## 13 dicembre 2026 · Brief rapido dell’Assistente

Offerta, obiettivo e canale sono i campi principali. Motore attivo, dettagli di settore e istruzioni si aprono quando servono. L’obiettivo selezionato passa alla bozza anche senza listino. L’obiettivo libero dei piani precedenti resta accessibile. Pubblicato su Appwrite Free `3adcb7b`, deployment `6b1ef7fd51a6be022008`. In HTTPS sono passati il percorso balneare da listino con richiesta CRM e un piano senza listino con obiettivo Vendite, salvato e trasferito al Laboratorio. Rimossi account e dati sintetici. La prova in produzione ha usato la Bozza guidata in Chromium su viewport iPhone.

## 13 dicembre 2026 · Laboratorio campagne mobile

La grafica precede i campi su mobile. Post e Storia cambiano l’anteprima mentre Formato da salvare determina il JPEG della campagna. Pagina pubblica apre il dialogo con lo snapshot della bozza. Offline il dialogo è in sola lettura. Su Appwrite Free è attivo `1b1e143` (deployment `6b1f18d3c4a8374000ac`). Passano 50 test Node e la suite Chromium. In HTTPS, su viewport iPhone, verificati anteprima Storia, pubblicazione del Post identico al JPEG del dialogo e arrivo della richiesta nel CRM. Rimossi account e record sintetici. Resta la prova con il titolare su iPhone reale.

## 13 dicembre 2026 · Locandine Manifesto

Manifesto separa immagine e testo, usa i colori del marchio e mette in evidenza il risparmio soltanto quando il confronto di listino lo consente. La cornice segue il formato e la proporzione della foto. Nella storia i bordi superiori e inferiori riservano spazio ai controlli del social. Su Appwrite Free è attivo `984b5f8` (deployment `6b1f1e8fccc83fbd4d28`). Passano 51 test Node. In produzione, con viewport iPhone, verificati salvataggio, riapertura, download e pubblicazione per balneare e ristorazione, oltre alle richieste CRM. Rimossi i dati sintetici. Gli esempi usano le foto dimostrative già pronte.


## 14 dicembre 2026 · Sicurezza, coda offline e pubblicazione

Le regole Appwrite `studio55-auth-rate` e `studio55-booking-rate` usano le due regole del piano Free sul solo traffico pubblico interessato. I limiti locali aggiungono protezione per indirizzo e campagna. Il modulo accetta il consenso booleano e deduplica soltanto gli invii equivalenti nella stessa giornata. Le varianti mantengono la grafica pubblicata. L’archivio di rilascio include il commit e lo script gestisce verifica HTTPS e ripristino del deployment precedente.

Aggiunto il comando di export amministrativo Appwrite con archivio autenticato e verifica locale, coperto da dati sintetici. Per il recupero live servono una destinazione protetta e una prova di ricostruzione di account e dati.

Rilascio attivo `bb68298` (Appwrite `6b1fa4e5b281b9ae3fd1`). Passati 53 test Node, audit npm e suite Chromium, incluso il caso in cui una bozza offline rifiutata lascia sincronizzare la successiva. In HTTPS verificati revisione, service worker, dashboard, pagina Spiaggia 55 e API senza sessione. GitHub e ramo offline aggiornati. I log della funzione restano disattivati in attesa di verificare la redazione dei metadati di esecuzione.

## 14 dicembre 2026 · Paginazione delle viste per sede

I filtri Appwrite di Campagne, Richieste, Approvatore e Memoria AI contano i risultati effettivamente visibili. Il cursore conserva le righe utili rimaste in un lotto. I messaggi distinguono una vista vuota da una ricerca che può continuare. L’indice pubblico di sede conserva la navigazione numerica ed estende la finestra a 100 righe. Le verifiche sintetiche coprono una sede preceduta da record di un’altra sede, ripresa a metà lotto, richieste CRM, memoria AI e esclusione di bozze dalla vetrina.

Pubblicato `f114a87` su Appwrite Free, deployment `6b1fa81fad22823dab2c`. Passati 54 test Node, audit npm e suite Chromium. In HTTPS, una sede sintetica ha mostrato la propria campagna oltre 51 record più recenti di un altro profilo, mantenendo l’attribuzione del link. Rimossi i dati di prova e confermate zero righe residue. Verificati anche dashboard, service worker, accesso senza sessione e pagina reale Spiaggia 55. La paginazione resta limitata per chiamata fino alla migrazione degli indici.

## 14 dicembre 2026 · Verifica periodica delle copie offline

Aggiunta una durata di sette giorni alla copia nativa cifrata. La verifica Appwrite ricalcola il permesso di consultare e modificare l’azienda. Le copie precedenti senza data si riattivano online con la passphrase esistente. Dopo una revoca o una restrizione di profilo vengono rimossi i dati di consultazione mentre la coda resta cifrata. Il controllo si applica al Laboratorio Appwrite. Una copia già esportata e un dispositivo scollegato seguono la propria durata e la protezione del dispositivo.

Pubblicato `bdc11a7` su Appwrite Free, deployment `6b1faa36a9bb773e2995`. Passati 55 test Node, audit npm e suite Chromium. I test coprono riconnessione, recupero di una bozza in coda dopo la scadenza, associazione dell’invio all’account e rimozione dello snapshot dopo una restrizione del ruolo. In HTTPS verificati dashboard, pagina Spiaggia 55 e API senza sessione. In Chromium, il service worker della PWA pubblicata ha caricato lo Studio offline e ha applicato la scadenza su un account sintetico con API simulate.


## 14 dicembre 2026 · Procedura di ripristino Appwrite

Aggiunto il comando amministrativo `restore-appwrite.mjs`. Il collaudo locale con API simulate verifica la CLI, il recupero da archivio cifrato, la ripresa dopo errore nel mezzo, la ricostruzione delle membership e di un permalink, il blocco degli account e il rifiuto di una divergenza. Il comando non distribuisce codice alla funzione Appwrite di produzione.

Il ripristino sintetico è stato ripetuto su Appwrite Cloud in un progetto temporaneo dell’organizzazione Free, tramite il connettore Appwrite. Verificati rilettura di account bloccati, membership e ruoli, alias, campagne, assegnazioni CRM e attività AI. L’archivio cifrato conserva gli elementi esclusi dalle scritture. La ripetizione ha prodotto zero scritture. Rimosso il progetto temporaneo e confermato che `studio55` è l’unico progetto nell’organizzazione Free. La verifica end-to-end della CLI è stata eseguita sul server HTTP di test. Passano 57 test Node, `npm run check` e audit npm. In produzione resta attivo `bdc11a7`.

## 14 dicembre 2026 · Informativa dei moduli pubblici

Aggiunta configurazione per azienda riservata a titolari e amministratori. Il modulo ottiene la versione dal server. Se cambia prima dell’invio, la richiesta è rifiutata con un invito a ricaricare. Il CRM conserva e mostra il testo accettato, il link, la versione e la data. I record storici conservano i dati di consenso già disponibili. L’export amministrativo include la configurazione e la prova perché risiedono nei record di azienda e CRM.

Rilascio `d7b661c` attivo su Appwrite Free, deployment `6b1fcd570d627eef801a`. Passati 57 test Node, audit npm e suite Chromium. In HTTPS un modulo di prova con versione precedente ha restituito `409` senza creare richieste. Con la versione aggiornata ha restituito `201` e nel CRM è stato verificato testo, link, versione e canale. Rimossi tutti i dati sintetici e verificati zero richieste residue e `404` sul permalink di prova. Il PC personale era offline al controllo del connettore. La copia effettiva fuori da Appwrite e le politiche di conservazione per azienda restano aperte.


## 14 dicembre 2026 · Diagnostica e controllo dipendenze

Il controllo privato verifica la raggiungibilità di Auth e la lettura TablesDB senza stampare righe. Le risposte 5xx e 429 espongono un riferimento e compilano una cronologia temporanea con categorie fisse. I test coprono assenza di token, guasto del database, protezione del payload e comportamento del controllo salute pubblico.

Rilascio `d2fa763` attivo su Appwrite Free, deployment `6b1fda8730f7479600b5`. Passano 58 test Node, audit npm e suite Chromium. In HTTPS verificati dashboard, pagina Spiaggia 55, rifiuto della sessione assente e controllo privato senza token (`404`). Con il token, il comando ha confermato la revisione e lo stato `reachable` di Auth e TablesDB. Il segreto è configurato nella funzione esistente. La cronologia resta in memoria per istanza e i log nativi Appwrite restano disattivati.

## 14 dicembre 2026 · Ricollaudo operativo dal workspace Codex

Su `5c57bc9` passano controllo sintattico, 58 test Node, audit npm, Chromium nativo e browser storico con servizi simulati. Il ripristino PostgreSQL ora esegue tutte e sette le suite SQL con `pgcrypto` nello schema Supabase `extensions`. Il dump sintetico cifrato, ripristinato in un secondo database isolato, conserva i conteggi `[3, 1, 2, 2, 1, 13]`.

Su Appwrite `d2fa763`, Chromium in viewport mobile ha verificato registrazione, azienda e listino sintetici, piano, download della grafica, pubblicazione e ricezione della richiesta con versione dell’informativa. Rimossi account, azienda, campagna, due piani e richiesta sintetici, con conteggio residuo a zero per le righe operative. Verificate le pagine HTTPS, entrambi i redirect, il rifiuto della sessione assente e la PWA offline sulla build pubblicata con dati simulati.

Stable Diffusion CPU del workspace ha risposto `200` al browser e Studio55 ha scaricato un JPG reale 256 × 256 con due passaggi, usando un preset ridotto soltanto nel collaudo. Il client di prova ha raggiunto il suo timeout con il preset ordinario di 512 × 512 e dodici passaggi. Lo script Windows supera il parser PowerShell. Desktop Commander segnala ancora il PC personale offline e i test di questa sessione non sono stati eseguiti sul Windows del titolare. Nessun aggiornamento della funzione Appwrite.

## 14 dicembre 2026 · Collaudo sul PC Windows del titolare

Desktop Commander ha raggiunto il PC. Verificati i collegamenti Desktop Commander Remote, Studio55 e Repository locale già presenti sul Desktop. Checkout `lavoro-offline` aggiornato in fast-forward. Con Node 26.13.1 passano il controllo sintattico, 58 test Node, entrambe le suite Chrome con dati sintetici e `npm audit` con zero vulnerabilità segnalate. Il test di cambio azienda ora verifica il titolo principale, distinto dalle schede del portafoglio. I primi errori di memoria in Chrome e nei test del backup cifrato sono scomparsi eseguendo motore immagini e suite in sequenza.

Stable Diffusion CPU ha generato dall’Assistente una foto JPEG da 512 × 512 in dodici passaggi e 331 secondi. Il browser ha decodificato la foto e l’ha salvata dal pulsante di download nella cartella di collaudo sul Desktop. Il client testuale di Studio55 ha ricevuto una risposta da Ollama locale con `qwen2.5:0.5b`. Verificata la presenza di OpenDesign 0.27.4.0. Studio55 in locale risponde `200` e l’API senza sessione `401`. La vetrina Appwrite di Spiaggia 55 risponde `200`. In produzione resta attivo `d2fa763`. Restano il collaudo su iPhone con l’account del titolare e la prova operativa di recupero con dati reali.

## 14 dicembre 2026 · Release ufficiale Studio55 0.4.0

Tag GitHub `v0.4.0` e produzione Appwrite `6b1fed6cd58da99761d8` puntano a `1efa15d`. Aggiunte la procedura di avvio assistito e l’esportazione individuale JSON della richiesta CRM per titolari e amministratori. Passano 58 test Node, controllo sintattico, audit npm con zero vulnerabilità segnalate e due suite Chromium. In HTTPS, con viewport iPhone, verificati registrazione, listino, piano, download della grafica, pubblicazione, richiesta con prova del consenso ed estratto CRM limitato all’azienda. Rimossi azienda, account, campagna, piani e richiesta sintetici.

Copiato sul Windows del titolare un archivio Appwrite cifrato con 30 campagne, due righe workspace, un Team e un account. Il PC ha verificato il file. Il ripristino dei dati reali è passato su un server HTTP locale isolato con account bloccati, replica del contenuto e zero scritture alla ripetizione. Appwrite resta Free.

Eliminato il Worker `marketing-ai-platform`. Disattivati sottodominio e anteprime del Worker `studio55`, conservato per il segreto di recupero del journal. Entrambi gli indirizzi rispondono `404`. Il connettore Supabase vede soltanto un progetto estraneo, quindi non è stato possibile verificare un dump del progetto legacy o cancellarlo. Mantieni il Worker inattivo finché la chiave o un export legacy verificato non sono stati custoditi separatamente.

## 14 dicembre 2026 · Recupero del journal e collaudo self-service

L’archivio Appwrite operativo è stato riaperto e autenticato sul PC Windows. Esportati da Appwrite e verificati su Windows 452 eventi cifrati del journal legacy. Il replay con la chiave recuperata ha raggiunto la sequenza `518` e ricostruito un’azienda, 384 voci di listino, 30 campagne, 32 attività, 4 contenuti e 1 prompt. Il journal e la chiave protetta da DPAPI sono custoditi separatamente sul PC. Eliminato il Worker `studio55` dopo la verifica. L’inventario Cloudflare non contiene più i due Worker Studio55. Il connettore Supabase nega accesso a `aaqawcgyallmpecwavpw`. Restano il dump completo e la cancellazione del progetto Supabase dall’organizzazione corretta.

Rilasciata `v0.4.1` su GitHub e su Appwrite Free, deployment `6b1ff295861865f9b293`. Corretta la modalità del modulo dopo la disconnessione di un nuovo account. Passano 58 test Node, audit npm e suite Chromium nativa. In HTTPS, due nuove utenze sintetiche hanno creato autonomamente aziende separate. Entrambe hanno visto soltanto la propria azienda. Le API della campagna e dell’estratto CRM hanno respinto l’altra utenza. La prova ha completato listino, piano, download, pubblicazione, richiesta con prova di consenso, uscita e nuovo accesso. I due account e le relative righe sintetiche sono stati rimossi. Rimangono pagamento self-service, capacità del piano Free sotto carico e uso del titolare su iPhone reale.

## 14 dicembre 2026 · Studio55 0.5.0 e importazione listino

Pubblicati tag `v0.5.0` e deployment Appwrite Free `6b1ffbc827e2356a960c` sul commit `6e59eb7`. Listino e offerte legge CSV, XLSX, PDF con testo, testo incollato e pagine HTTPS. La lettura PDF e XLSX avviene nel browser. L’anteprima mostra il testo sorgente, valida prezzo e date e applica una sola scrittura versionata per le voci selezionate. Il motore AI configurato è facoltativo e le sue proposte di prezzo richiedono riscontro nella fonte. I listini e i backup conservano condizioni e validità.

Passano 59 test Node, controllo sintattico, audit npm senza vulnerabilità segnalate e Chromium nativo. Una prova HTTPS con dati sintetici ha letto una pagina pubblica da Appwrite, importato una riga PDF e una XLSX, lasciato fuori una riga deselezionata e popolato l’Assistente con le condizioni importate. Verificata anche la chiamata reale dal browser a Ollama con `qwen2.5:0.5b` sul PC Windows, usando un’azienda simulata. I dati sintetici Appwrite sono stati rimossi. Per scansioni e fonti con accesso va usata una copia leggibile.

## 25 dicembre 2026 · Appwrite congelato e piano di migrazione

Verificato che `studio55.fra.appwrite.run` risponde HTTP 402 `router_limit_exceeded` su `/health` e `/laboratorio/`. L’organizzazione è sul piano Free, ciclo 8 dicembre → 7 gennaio; i consumi riportati dalla console sono tutti sotto i limiti (banda 209,9 MB su 5 GB, storage 20,9 MB su 2 GB, 3.833 esecuzioni su 750.000) e il traffico si ferma il 18-19 dicembre. La console resta leggibile: progetto attivo, funzione `studio55` col deployment `6b1ffbc8…` (0.5.0), 2 righe di azienda (una alias), 30 campagne, 452 righe di giornale, 1 team, 1 account.

Analizzata la repo e scritto il piano in [migrazione-servizi.md](migrazione-servizi.md): proposta Cloudflare Workers (asset statici e API) con un nuovo progetto Supabase Free (Auth e Postgres), dieci milestone nel roadmap del progetto. Nessuna modifica ai servizi, nessun piano a pagamento, nessun commit di codice. Restano l’export dei dati appena possibile e la prima milestone.


## 25 dicembre 2026 · Archivio cifrato dei dati Appwrite

Letto dalla console Appwrite con la sessione del titolare e il solo header amministrativo in lettura (nessuna chiave necessaria per la lettura, nessuna scrittura sui dati): 2 righe di azienda (Spiaggia 55 Bellaria e alias), 30 campagne, 0 richieste, 0 piani AI, 0 connessioni AI, 1 account e 1 team con la sua membership. Il giornale ha 452 righe, escluso dal formato di backup. Due letture consecutive coincidono (522.855 caratteri). La console conferma la causa del congelamento: crediti di revisione codice esauriti sul piano Free.

Prodotto l’archivio `studio55-backup-2026-12-25.studio55-backup` nel formato `.studio55-backup` (etichetta `STUDIO55-APPWRITE-BACKUP-1`, scrypt N=131072 r=8 p=1, AES-256-GCM con AAD; 527.272 byte, sha256 `cad07841d4bd707abf85970b44deb52d618c7480709226fbb5cd90b5ee6e9f92`). Riaperto con la stessa logica di `scripts/backup-appwrite.mjs verify`: decifra, i conteggi tornano e il testo coincide con l’originale. Passphrase custodita separata e fuori da Git; l’archivio è stato scaricato sul dispositivo dal browser della chat.

Restano: copiare archivio e passphrase in una destinazione protetta separata (per esempio `%LOCALAPPDATA%\Studio55\Backup` sul PC) e, se serve, rilanciare il comando di verifica sul PC.

Su richiesta del titolare, dopo l’esportazione, la console ha creato una chiave effimera di sola lettura (`rows.read`, `teams.read`, `users.read`), id `6b2e7816cd6337b22c34`, scadenza a un’ora (25 dicembre, 15:05 UTC). Non serve all’archivio, non è stata usata e scade da sola; il segreto non è stato mostrato e non è in Git.


## 25 dicembre 2026 · Worker Cloudflare e backend Supabase: codice pronto

Aggiunti `cloudflare.mjs` (Worker con asset statici e `/laboratorio/api`), `src/supabase-backend.mjs` (client compatibile con i percorsi Appwrite su PostgREST e Supabase Auth), `src/native-error.mjs`, `src/studio-csp.mjs`, lo schema `supabase/cloud/001_studio55_cloud.sql` (righe, team, membership, sessioni, transazioni con confronto versione, RLS senza policy), `scripts/import-studio-cloud.mjs` (import ripetibile dall’archivio `.studio55-backup`), `scripts/build-cloud-assets.mjs`, `.github/workflows/studio55-cloud.yml` e il test `tests/supabase-backend.test.mjs`. `studio-native.mjs` sceglie il backend quando sono presenti `SUPABASE_URL` e `SUPABASE_SERVICE_KEY`; HTML e CSS si possono iniettare nel Worker.

Non ancora verificato con esecuzione: qui non c’è Node e GitHub Actions è fermo («recent account payments have failed or your spending limit needs to be increased»). Restano: creare il nuovo progetto Supabase (il piano Free ammette due progetti attivi e l’organizzazione ne ha già due, pedale e fuel-coach: va messo in pausa uno dei due, scelta rimandata dal titolare il 25 dicembre), applicare lo schema, importare l’archivio con la password del titolare, impostare `SUPABASE_URL` e il segreto `SUPABASE_SERVICE_KEY` sul Worker, creare il token Cloudflare e rilasciare; poi collaudare accesso, Oggi, Campagne, Listino, salvataggio, pubblicazione e pagine pubbliche.


## 25 dicembre 2026 · Studio55 online su Cloudflare e Supabase

Risolto senza mettere in pausa altri progetti: il nuovo servizio usa il progetto Supabase già attivo dell’organizzazione (quello di fuel-coach) con tabelle `studio_*` separate accanto a quelle di fuel-coach. Create le tabelle e le funzioni di `supabase/cloud/001_studio55_cloud.sql` (RLS attiva senza policy), creato l’account del titolare in Supabase Auth e importati i dati dall’archivio Appwrite: 2 righe di azienda, 30 campagne, 1 team, 1 membership.

Il Worker `studio55-cloud` è online su `https://studio55-cloud.quadrellif90.workers.dev/laboratorio/`, versione 0.6.0, revisione `826fb77`. Il rilascio è stato caricato dalla console Cloudflare via API perché GitHub Actions è fermo (pagamenti non riusciti o limite di spesa). Correzioni fatte durante il rilascio: chiave di throttle creata in modo pigro (randomBytes non consentito nello scope globale dei Worker), redirect `manual` nelle chiamate Supabase e provider AI, `expires_at` nella riga di sessione.

Verifiche HTTPS sul Worker: `/health` con revisione; accesso del titolare con Supabase Auth e cookie `__Host-studio55`; `/api/me`; elenco aziende; azienda Spiaggia 55 Bellaria con listino di 384 voci e archivio; panoramica Oggi; elenco campagne paginato; pagina pubblica dell’alias `/laboratorio/p/spiaggia-55-bellaria` con HTTP 200; dashboard Oggi e sezione Campagne controllate nel browser. Su un’azienda sintetica: creazione azienda, profilo con pagina pubblica, salvataggio bozza, pubblicazione, pagina pubblica della campagna e della sede con il titolo attivo; dati sintetici rimossi. La chiave di servizio resta nel Worker e fuori da Git.

Restano: la fatturazione GitHub perché Actions esegua verifica e rilascio con i segreti del repository; la password temporanea del titolare da cambiare dalla console Supabase. Appwrite resta l’archivio di lettura.


## 25 dicembre 2026 · Dati spostati da Supabase a Cloudflare D1

Su richiesta del titolare Studio55 non usa più il progetto Supabase di fuel-coach. Creato il database Cloudflare D1 `studio55` (piano gratuito, EEUR, id `f50bc827-47e3-4f37-a2de-09382c2f8835`) con le tabelle `studio_rows`, `studio_teams`, `studio_memberships`, `studio_sessions`, `studio_users`, `studio_tx`, `studio_tx_rows`. Aggiunto `src/d1-backend.mjs`: client compatibile con i percorsi Appwrite su SQLite, password PBKDF2-SHA-256 (100.000 iterazioni, Web Crypto), sessioni con solo hash in tabella. `studio-native.mjs` sceglie D1 quando il binding `DB` è presente.

Copiati i dati: 2 righe di azienda, 30 campagne, team, membership e account del titolare. Worker `studio55-cloud` ricaricato al commit `b29ea06` con il binding D1 e senza i segreti Supabase. Verifiche HTTPS: `/health` con revisione; accesso con la password del titolare; elenco aziende; Spiaggia 55 Bellaria con listino di 384 voci e archivio; panoramica Oggi; elenco campagne paginato; pagina pubblica dell’alias. Su un’azienda sintetica: creazione, profilo con pagina pubblica, bozza, pubblicazione e pagine pubbliche di campagna e sede; dati sintetici rimossi. Rimossi anche tabelle e funzioni `studio_*` da Supabase e l’utente Auth creato lì: il progetto di fuel-coach ha di nuovo solo `fuel_state` e `fuel_state_history`.

Restano: ripristinare GitHub Actions (pagamenti) per il rilascio dai segreti, cambiare la password temporanea del titolare e aggiornare README e link pubblici con la prossima milestone.


## 25 dicembre 2026 · Membri, ruoli e inviti su D1

Portata sul nuovo backend la schermata Membri. L’invito crea l’account in attesa in `studio_users` (password vuota) e la membership non confermata; il collegamento contiene team, membership, utente e segreto. La persona lo apre, crea l’accesso con la stessa email (l’account in attesa viene attivato mantenendo l’ID) e accetta: la membership diventa confermata con il ruolo scelto. Il titolare cambia ruolo e ambito per sede o revoca l’accesso; i controlli restano lato server (ruoli, `profile-scoped`, campagne, listino, richieste e memoria AI dipendono dai ruoli della membership).

Recupero password senza Supabase: token monouso in `studio_recoveries` (un’ora), email con collegamento `?userId=&secret=`, nuova password dal modulo esistente. Invio email con Resend: chiave di invio salvata come segreto del Worker `RESEND_API_KEY`, mittente `STUDIO55_EMAIL_FROM` (`onboarding@resend.dev`). Senza dominio verificato Resend consegna solo all’indirizzo del titolare: l’email di recupero è arrivata; per gli altri indirizzi il Worker restituisce il collegamento, mostrato in Membri con «Copia link».

Verifiche HTTPS sul Worker (revisione 3345932): elenco membri; invito di un editor; registrazione del collaboratore con la stessa email; accettazione; accesso con ruolo editor; passaggio a lettore; ambito per sede su un’azienda sintetica con profilo (vista limitata, ruolo editor, solo la sede); revoca e perdita di accesso; recupero password con token (nuova password accettata, vecchia rifiutata, token non riutilizzabile); email di recupero consegnata. Dati sintetici e account di prova rimossi.

Restano: un dominio mittente verificato per inviare inviti a indirizzi diversi da quello del titolare; il collaudo con un collaboratore reale; GitHub Actions ancora fermo per pagamenti.


## 25 dicembre 2026 · CRM delle richieste su D1

Verificato sul Worker Cloudflare (database D1 `studio55`) l’intero CRM delle richieste già presente nel codice nativo, con una piccola correzione al client: l’export CSV aggregato è ora mostrato e consentito solo a titolare e amministratore, come l’estratto JSON e l’eliminazione; i conteggi per canale e variante restano visibili ai ruoli operativi sui dati consentiti. Il backend D1 copre già tutte le rotte usate. Su un’azienda sintetica con due profili (Sala, Spiaggia) e due campagne pubblicate con modulo e confronto: la pagina pubblica mostra informativa, link e versione; la POST salva in `studio-requests` consenso, prova dell’informativa (versione, testo, link, etichetta, data), canale e variante, con ripetizione idempotente; consenso mancante 400 e versione informativa superata 409. Il CRM elenca le richieste (51 righe: pagine 50+1 con cursore, ordine decrescente, nessun duplicato), applica filtri per campagna, stato, canale, scadenza e senza responsabile, salva stato, promemoria, nota interna, responsabile (con controllo ruolo e sede) e motivo di chiusura, rifiuta versioni concorrenti con 409 e valori non validi con 400. Da browser: vista «Da ricontattare oggi» (2 di 4, poi 1 di 51 dopo aggiornamento e caricamento pagina), conteggi per canale e variante coerenti, CSV aggregato `Canale;Richieste;Confermate` senza contatti per il titolare, estratto JSON singolo senza campi interni e con prova del consenso. Un operatore limitato al profilo Sala vede solo le 2 poi 50 richieste di Sala, aggiorna e non esporta né elimina (403); eliminazione titolare 200 e seconda 404. Conteggio delle richieste da assegnare nella panoramica filtrato per profilo (48 Sala, 1 Spiaggia). Rimossi da D1 azienda, campagne, 51 richieste, membership, account e sessioni di prova: restano 32 righe (due workspace e 30 campagne), 1 team, 1 membership, 1 utente. Dopo la correzione del client il Worker è stato ricaricato al commit 259deb6 (segreti e binding D1 conservati) e il controllo è stato ripetuto: accesso, Richieste, filtri, conteggi, export CSV visibile al titolare e nascosto all’operatore, vista «Da ricontattare oggi».

Restano: il collaudo con il titolare su un telefono reale e con richieste effettive; GitHub Actions ancora fermo per pagamenti.



## 25 dicembre 2026 · Assistente e impostazioni AI su D1

Portati sul nuovo backend la memoria dei piani, le preferenze e i collegamenti AI cifrati e la coda foto. Correzioni per il Worker: `native-kilo.mjs` serve il documento client OAuth sull’indirizzo corrente (`client_id` e `redirect_uri` della richiesta), conserva il client usato nelle credenziali per il rinnovo del token rotante e non usa più l’origine Appwrite; `image-providers.mjs` usa redirect manuale anche dal Worker. Generato e impostato il segreto `STUDIO55_AI_VAULT_KEY` sul Worker (32 byte base64url, custodia fuori da Git in `/scratchpad/studio55-cloud-config.txt`); `aiProfiles` cifra con AES-256-GCM preferenze, collegamenti e coda foto in `studio_rows` (`studio-ai-connections`), con righe distinte per account e slot. Aggiornati i test Node per l’origine Worker e per il client conservato.

Verifiche HTTPS sul Worker (revisione 975824c, D1 `studio55`): `/api/ai` disponibile con preferenze predefinite e `kiloOAuth` sull’indirizzo del Worker; documento `/laboratorio/oauth/kilo-client.json` con il client corrente; cataloghi `/api/ai/modelli` (15 voci, tutte gratuite) e `/api/ai/modelli-kilo` (10 voci, tutte gratuite); preferenze con modello a pagamento normalizzate sul router gratuito; token AI Horde salvato, letto e rimosso da API e da Impostazioni, con riga D1 cifrata `1.nonce.ciphertext.tag` senza token in chiaro e lettura stabile dopo un nuovo rilascio; chiave OpenRouter malformata 400 e chiave sintetica rifiutata da OpenRouter 422; OAuth OpenRouter e Kilo con codici sintetici: 400 su parametri errati e 422 sul rifiuto del provider; riscrittura remota con modello a pagamento 400, senza collegamento 422, con chiave sintetica 422 da OpenRouter; Kilo senza conferma del brief 400, con modello a pagamento 400, senza collegamento 422; «Prova motore testo» in Impostazioni: remoto senza collegamento 422 dal Worker, Bozza guidata locale. Su un’azienda sintetica con due profili: piano salvato, ripetizione idempotente 200, conflitto 409, filtro per profilo, visibilità condivisa nell’azienda e assenza nell’altra; lettore legge ma non scrive (403) né elimina (403), editor salva (201) e non elimina (405), titolare elimina (200); la memoria è visibile anche da «Memoria dell’azienda». Coda foto: slot distinti per base, Sala e Spiaggia, quota invisibile tra account diversi, lettore 403, validazioni 400, senza token Horde 422, richiesta Horde con token sintetico 502 dal Worker, immagine in coda mostrata nell’Assistente. Rimossi da D1 azienda, profili, membership, account, sessioni, righe AI e coda di prova: restano 32 righe (due workspace e 30 campagne), 1 team, 1 membership, 1 utente.

Restano: provare il collegamento con account reali OpenRouter e Kilo e una generazione AI Horde reale; rieseguire `npm test` dal PC (qui non c’è Node e GitHub Actions è fermo per pagamenti).


## 25 dicembre 2026 · Fonti pubbliche e importazione listino su D1

Riportata sul runtime Cloudflare la lettura delle fonti pubbliche. `src/public-source-reader.mjs` non usa più `node:dns`, `node:https` e `node:net`: risolve ogni nome con DNS over HTTPS (Cloudflare DoH JSON), accetta solo IPv4 pubblici (fuori da loopback, reti private, link-local, CGNAT, documentazione e multicast), esegue la richiesta con `fetch` e redirect manuale, ricontrolla DNS e URL pubblico a ogni salto fino a quattro, limita l’HTML a 1 MB e verifica tipo e stato della risposta. Gli errori di risoluzione o rete restano distinti da quelli di indirizzo non pubblico. I lettori PDF e XLSX vengono incorporati nel Worker da `scripts/build-cloud-assets.mjs` in `cloud-assets/catalog-reader-assets.generated.mjs` e serviti tramite `setCatalogReaderAssets` in `src/catalog-readers.mjs`; `cloudflare.mjs` li carica all’avvio. Aggiornati i test Node con DoH e redirect simulati e con l’iniezione dei lettori.

Verifiche HTTPS sul Worker (revisione 0b06d02, D1 `studio55`): `/health` aggiornato; `/laboratorio/lettori/pdf.mjs`, `pdf.worker.mjs` e `xlsx.mjs` serviti con HTTP 200 e dimensioni attese; importazione nel browser di un PDF e di un XLSX sintetici con estrazione del testo e delle righe; fonte pubblica Wikipedia analizzata dal Worker (titolo, titoli e suggerimenti), `wikipedia.com` seguito fino a `www.wikipedia.org`, `localtest.me` rifiutato perché risolve a 127.0.0.1, URL HTTP rifiutato; `listino/leggi-fonte` su Wikipedia Italia ha restituito il testo (36.000 caratteri) e ha rifiutato `localtest.me`. In Impostazioni, analisi in blocco di due fonti (Wikipedia e Locale QA): «Fonti lette: 1. Da consultare manualmente: 1.» con errore per pagina. Su un’azienda sintetica: incolla CSV con due righe, selezione della sola prima e salvataggio; XLSX e PDF caricati dal browser, anteprima con prezzi e condizioni, salvataggio nel listino; dati verificati in D1. Rimosse da D1 l’azienda, il listino, le fonti, il team e la membership di prova: restano 32 righe (due workspace e 30 campagne), 1 team, 1 membership, 1 utente.

Restano: rieseguire `npm test` dal PC (qui non c’è Node e GitHub Actions è fermo per pagamenti); le fonti con accesso o scansioni PDF richiedono una copia leggibile, come prima.

## 25 dicembre 2026 · Copia offline cifrata su Cloudflare D1

Verificata sul Worker Cloudflare (revisione 0b06d02, D1 `studio55`) la copia offline cifrata nativa già presente nel codice: service worker `/laboratorio/sw.js` con scope `/laboratorio/`, guscio in cache `studio55-native-<revisione>` (rete prima, cache poi, pulizia delle cache precedenti); IndexedDB `studio55-native-offline` (archivio `vaults`) cifrato con PBKDF2-SHA-256 600.000 iterazioni e AES-256-GCM per email; attivazione da Impostazioni con passphrase di almeno 12 caratteri; scadenza a sette giorni dalla verifica online; coda delle bozze sincronizzata al ritorno online tramite le API del Worker con sessione autorizzata e conservazione delle versioni in conflitto. Corretta la gestione degli errori di sincronizzazione nel client con accesso sicuro a stato e messaggio, così una risposta mancante o rifiutata mostra un avviso invece di un errore non gestito (revisione be9b07d).

Verifiche live con un’azienda sintetica e una bozza: `/laboratorio/sw.js` risponde 200 e cita i quattro file del guscio; inserimento e lettura dei quattro file nella cache; manifest con scope `/laboratorio/`; record IndexedDB cifrato (chiave hash dell’email, campi iv/salt/ciphertext/version, nessun testo in chiaro) e sblocco con passphrase; attivazione da **Impostazioni → Uso offline**; modifica offline in coda lasciando invariato il server; ritorno online e sincronizzazione via API del Worker; conflitto rilevato e confronto delle due versioni con salvataggio della copia locale come nuova bozza; passphrase errata rifiutata; scadenza a sette giorni con avviso e reset dell’accesso offline dopo la scadenza della sessione. Rimosse da D1 l’azienda, la bozza, la copia, la membership e il team di prova (restano 32 righe, 1 team, 1 membership, 1 utente) e cancellato dal browser l’archivio di prova.

Restano: la registrazione del service worker su un browser reale — in questo browser in-app l’API `serviceWorker` non è disponibile, quindi sono stati verificati lo script e la cache tramite Cache API — e il collaudo su iPhone; `npm test` dal PC perché qui non c’è Node e GitHub Actions è fermo per pagamenti. La sincronizzazione della coda richiede una sessione autorizzata: dopo un 401 la copia torna alla schermata di accesso e le modifiche restano in coda.

## 25 dicembre 2026 · Allineamento di GitHub Actions, servizi e documentazione

Analisi dei servizi richiesta dopo le email GitHub. Causa delle email: il workflow `Studio55 Cloud` falliva a ogni push (21 run consecutive dal 25 dicembre). Sul runner falliva un test di `tests/appwrite.test.mjs` perché si aspettava `redirect: 'error'` mentre le richieste AI usano `redirect: 'manual'` dal commit `5fa4e90`; in più il job `deploy` non aveva segreti nel repository e il controllo `/health` puntava a `https://studio55-cloud.workers.dev` invece di `https://studio55-cloud.quadrellif90.workers.dev`. Corrette le aspettative del test, aggiornate le action a `checkout@v5` e `setup-node@v5`, aggiunta la guardia con avviso se i segreti mancano, corretta l’URL di `/health` e reso facoltativo il deploy solo in assenza di segreti. Aggiunti i segreti `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID`; il token Cloudflare «Studio55 GitHub Actions» (id `511d016b058e9f153c38330bacf3be6f`, prefisso `cfut`, suffisso `359f`) ha i soli permessi Workers Scripts Write e Account Settings Read e il valore è custodito solo nel segreto GitHub e in `/scratchpad/studio55-cloud-config.txt`.

Il primo deploy da workflow ha rivelato due problemi del bundle esbuild: la risoluzione degli import dinamici `/laboratorio/lettori/pdf.mjs` e `xlsx.mjs` in `src/catalog-import-browser.mjs` e le chiamate `__name` iniettate da esbuild nel client generato da `src/studio-native.mjs` (ReferenceError `__name` nel browser). Risolti con un helper per i lettori e uno shim `__name` nell’IIFE di `studio.js`; in `wrangler.toml` rimosso il campo non supportato `preview_urls` e aggiunto `keep_vars = true`. Run 25 sul commit `bca5cd0`: prova e deploy riusciti, `/health` riporta `version 0.6.0` e revisione `bca5cd002032d1e6087e1d929f9d31a732782213`; binding `DB`, `RESEND_API_KEY`, `STUDIO55_AI_VAULT_KEY`, `STUDIO55_EMAIL_FROM` e `APP_REVISION` presenti. Verifiche live dopo il rilascio automatico: app di accesso senza errori JavaScript, accesso del titolare con workspace Spiaggia 55 Bellaria caricato, lettori PDF e XLSX importati dal browser, pagina pubblica dell’alias HTTP 200, D1 con 32 righe, 1 team, 1 membership, 1 utente e nessun riferimento ai vecchi domini nei payload; Appwrite `studio55.fra.appwrite.run/health` risponde HTTP 402 (archivio congelato) e i due vecchi Worker Cloudflare 404, come atteso.

Allineati README, AGENTS e `docs/operations.md` al servizio corrente (Worker `studio55-cloud`, D1 `studio55`, rilascio Actions, Appwrite archivio) e versione del pacchetto portata a `0.6.0`. Anche il push documentale successivo (commit `5182a01`) ha completato verifica e deploy automatici con `/health` sulla nuova revisione. Restano: la registrazione del service worker su iPhone/Safari reali, il passaggio dei vecchi indirizzi pubblici al nuovo dominio e la verifica con il titolare su dispositivo reale.

## 25 dicembre 2026 · Backup portabile, strumenti Supabase e copia periodica D1

Verificato live sul Worker Cloudflare con D1 il backup portabile cifrato del Laboratorio (formato `studio55-workspace-backup-v1`, PBKDF2-SHA-256 600.000 iterazioni, AES-256-GCM) con due aziende sintetiche: export dall’interfaccia con due voci di listino, una campagna con JPEG, voci editoriali, identità visiva, regole, fonti e profilo; anteprima con origine, destinazione, conteggi e opzioni; ripristino nella destinazione con 1 nuova bozza, 2 voci di listino, 2 voci editoriali e impostazioni verificate; seconda esecuzione idempotente con 0 nuove bozze, 1 campagna già presente, 0 voci aggiunte e note «stessa configurazione»; campagna ripristinata come bozza con ID deterministico `copy-…`, senza date né approvazioni. Dati sintetici rimossi da D1 (restano 32 righe, 1 team, 1 membership, 1 utente).

Aggiunti gli strumenti amministrativi Supabase `scripts/backup-supabase.mjs` e `scripts/restore-supabase.mjs` (formato cifrato `STUDIO55-SUPABASE-BACKUP-1`, AES-256-GCM con scrypt, export stabile di `studio_rows`, `studio_teams`, `studio_memberships` e account Auth; ripristino `plan`/`restore` in progetto isolato con conferma dell’ID, mappatura account per email senza password, inviti e `studio-ai-connections` saltati, controllo di sottinsieme, ripresa dopo interruzione e verifica in lettura). Test automatico con progetto Supabase simulato su HTTP locale: export, verifica, piano, ripristino ripetuto senza duplicati, rifiuto di sorgente, progetti noti e dati divergenti. Resta la prova su un progetto Supabase reale isolato quando disponibile.

Aggiunta la copia cifrata periodica del database Cloudflare D1 tramite `scripts/backup-d1.mjs` e `.github/workflows/studio55-backup.yml` (domenica 03:30 UTC e manuale). Il workflow usa i segreti `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_D1_TOKEN` e `STUDIO55_D1_BACKUP_PASSPHRASE`; esporta il database con l’API Cloudflare, cifra il dump SQL, lo ripristina in SQLite isolato con controllo di integrità e conteggi e carica l’artifact GitHub con conservazione di 90 giorni. Run 1 riuscita il 25 dicembre 2026: 8 tabelle, 32 righe, 1 team, 1 membership, 1 utente, integrità `ok`, artifact `studio55-d1-backup-1` caricato (535.519 byte). Aggiunto `tests/d1-backup.test.mjs` per cifratura, verifica del ripristino, API di export a polling e conteggi; `npm test` passa con 68 test.

Restano: la prova dello strumento Supabase su un progetto Supabase reale isolato e il download periodico degli artifact dal PC o verso un archivio separato; la copia periodica rigira ogni domenica e conserva gli ultimi 90 giorni.

## 25 dicembre 2026 · MCP e diagnostica sul Worker Cloudflare

Portato il server MCP sul Worker Cloudflare: `cloudflare.mjs` serve `POST /mcp` con `nativeMcp`, che accetta il token di sessione del nuovo servizio (64 caratteri esadecimali, lo stesso segreto del cookie `__Host-studio55`) nell’header `Authorization: Bearer`; la versione storica Appwrite conserva il JWT. `list_workspaces` e `list_campaigns` passano dalle API native con il token come sessione D1, quindi applicano le membership confermate, il ruolo e l’ambito per sede; i contatti restano fuori dalle risposte. `/_internal/readiness` sul Worker verifica Auth e database con due query D1 riservate (`studio_users` e `studio_rows` per `studio-workspaces`) con timeout di 3,5 secondi, senza restituire righe; senza `STUDIO55_MONITOR_TOKEN` o con header errato risponde `404` prima di interrogare il database. `studio-diagnostics.mjs` conserva la cronologia in memoria degli ultimi 32 errori con riferimento casuale, categoria della rotta, stato, revisione, durata, dipendenza e stato a monte, senza percorsi, credenziali o dati dei clienti; `d1-backend.mjs` classifica ora la dipendenza `auth` per le rotte account/team e `tables` per le righe. `scripts/check-studio55.mjs` usa per impostazione predefinita il Worker Cloudflare e accetta `STUDIO55_ORIGIN`. Aggiunto il segreto del Worker `STUDIO55_MONITOR_TOKEN` (43 caratteri, custodito in `/scratchpad/studio55-cloud-config.txt`).

Test: aggiunto `tests/cloud-mcp.test.mjs` con un adattatore D1 su `node:sqlite` e lo schema `cloudflare/d1-schema.sql`: accesso con password, token di sessione, `initialize`/`ping`/`tools/list`, `list_workspaces`, `list_campaigns`, isolamento tra account, rifiuto di token assenti o errati, assenza di contatti nelle risposte; readiness D1 con token mancante/errato, Auth e database raggiungibili, guasto D1 con risposta 503, categoria `auth` per un guasto dell’account, incidente con riferimento casuale e assenza di percorsi o dati privati dal JSON. La verifica automatica passa.

Verifiche live sul Worker (revisione `1aa48c0`): `/health` con versione `0.6.0` e revisione; binding `DB`, `RESEND_API_KEY`, `STUDIO55_AI_VAULT_KEY`, `STUDIO55_EMAIL_FROM`, `STUDIO55_MONITOR_TOKEN` presenti dopo il rilascio; `/_internal/readiness` con `STUDIO55_MONITOR_TOKEN` risponde `200` con `status: ready`, `auth: reachable`, `tables: reachable`, `recent: []`; senza token `404`. `POST /mcp` senza token `401`; con una sessione temporanea dell’account titolare (64 esadecimali): `tools/list` restituisce `list_workspaces` e `list_campaigns`; `list_workspaces` restituisce la sola azienda Spiaggia 55 Bellaria; `list_campaigns` restituisce le prime 10 campagne senza contatti; un token inesistente `401`. La sessione di prova è stata rimossa da D1 (13 sessioni prima e dopo) e il token di monitoraggio è custodito fuori da Git. Restano la raccolta persistente degli errori e le notifiche automatiche, fuori dal perimetro di questo lavoro.

## 25 dicembre 2026 · Link pubblici al nuovo indirizzo

L’indirizzo del Worker Cloudflare `studio55-cloud`, `https://studio55-cloud.quadrellif90.workers.dev`, è ora quello canonico. Aggiunto `src/canonical.mjs` con l’origine canonica; `src/studio-handoff.mjs` (usato da `cloudflare.mjs` e da `src/redirect-worker.mjs`) reindirizza con 302 `/`, `/studio`, `/studio/`, `/laboratorio` senza barra finale, `/p/:azienda` (anche con barra finale), `/media/campagne/:id.jpg` e `/media/campaigns/:id.jpg` verso l’equivalente `/laboratorio/...` senza inoltrare la query. Le pagine pubbliche di campagna, alias e indice di sede ricevono `rel="canonical"` con l’indirizzo canonico, l’app include il canonical in `src/studio-native.html`, il link pubblico copiato in sviluppo usa il nuovo indirizzo al posto di Appwrite, il documento client Kilo dichiara la sola origine canonica e lo script Windows per Stable Diffusion/Ollama usa la nuova origine CORS. README, AGENTS, `docs/operations.md` e `docs/pilot-commerciale.md` descrivono il servizio Cloudflare, le vecchie rotte reindirizzate e il progetto Appwrite come archivio in sola lettura con i dati esportati.

Aggiunto `tests/canonical.test.mjs` (redirect delle vecchie rotte senza query sensibili, canonical su app, campagna, alias e sede, client Kilo canonico) e incluso in `npm test`; `src/canonical.mjs` aggiunto a `npm run check`. Verifica automatica e deploy GitHub Actions riusciti sul commit `7808216` (run `Studio55 Cloud` 34).

Verifiche live sul Worker (revisione `78082166c11acade259e95b852146e1580063f52`): `/health` `ok`, versione `0.6.0`; app `/laboratorio/`, alias `/laboratorio/p/spiaggia-55-bellaria` e campagna pubblicata con `rel="canonical"` verso l’indirizzo canonico e nessun riferimento a `studio55.fra.appwrite.run` nell’alias; `/laboratorio/oauth/kilo-client.json` con `client_id` e redirect canonici; `/_internal/readiness` `ready` con Auth e database raggiungibili e nessun errore recente. Le vecchie rotte `/`, `/studio`, `/studio/`, `/laboratorio`, `/p/spiaggia-55-bellaria`, `/media/campagne/<id>.jpg` e `/media/campaigns/<id>.jpg` seguite con redirect arrivano agli URL `/laboratorio/...` attesi; i due percorsi immagine arrivano al nuovo percorso immagine della campagna (per la campagna pubblicata attuale il JPEG non è salvato, quindi la risposta finale è 404 come già sul nuovo servizio).

Restano: la verifica su iPhone/Safari reali del service worker e della copia offline; i domini dei due Worker precedenti sono eliminati e rispondono 404, quindi un eventuale inoltro DNS di quei domini verso l’indirizzo canonico richiede una configurazione separata. Il progetto Appwrite resta l’archivio in sola lettura con i dati esportati.


## 25 dicembre 2026 · Avvisi email per le nuove richieste

Implementato l’avviso email per le nuove richieste pubbliche. In `src/studio-native.mjs` l’impostazione per azienda è salvata nel payload del workspace (`requestAlert: {enabled, email}`), visibile solo a titolare e amministratore; `PUT /laboratorio/api/aziende/:id/avvisi-richieste` verifica ruolo e versione e accetta solo l’indirizzo dell’account, mentre `POST .../avvisi-richieste/prova` invia un messaggio di prova via Resend. `src/d1-backend.mjs` esporta `sendEmail`; alla creazione di una nuova richiesta `studio-requests` il modulo pubblico invia un solo avviso con campagna, canale, data e collegamento `/laboratorio/?pannello=richieste`, senza messaggio né dati di contatto; duplicati della stessa richiesta non inviano un secondo avviso e gli errori di invio vengono ignorati dopo il salvataggio. Il client `src/studio-native-browser.mjs` aggiunge in Impostazioni → Richieste il modulo con nota Resend, scelta dell’indirizzo dell’account e «Invia prova», e apre il pannello Richieste dal collegamento diretto ripulendo l’URL; `src/studio-native.html` contiene la sezione.

Test: aggiunto `tests/request-alert.test.mjs` e incluso in `npm test`; la suite verifica ruoli, validazione dell’indirizzo, persistenza, contenuto e privacy dell’email, un solo invio per richiesta, fallimento Resend senza bloccare il salvataggio, avviso disattivato e prova di invio o configurazione mancante. Passano 73 test; corretti il contesto email del test e la chiamata `window.history` del collegamento diretto.

Verifiche live sul Worker (revisioni `36bd9d1` e `ce7b84b`): `/health` `ok`, Impostazioni → Richieste visibile al titolare con nota Resend e indirizzo dell’account, salvataggio dell’avviso attivo e ripristino a disattivato su Spiaggia 55 Bellaria, «Invia prova» con risposta di invio accettata da Resend, collegamento `/laboratorio/?pannello=richieste` che apre il pannello Richieste e ripulisce l’URL. Non è stato inviato un avviso reale da una richiesta pubblica perché l’unica campagna pubblicata attiva di Spiaggia 55 Bellaria non ha il modulo richieste attivo; il percorso è coperto dal test automatico. Restano la verifica con un dominio Resend verificato per indirizzi diversi da quello del titolare e la prova live con una campagna che raccoglie richieste.


## 25 dicembre 2026 · Anteprime social delle campagne

Aggiunti i metadati Open Graph e Twitter Card alle pagine pubbliche in `src/studio-native.mjs` (`socialExcerpt`, `socialMeta`): titolo, descrizione breve (al massimo 160 caratteri con ellissi), URL canonico e immagine assoluta sull’indirizzo canonico per la campagna solo quando `item.image` è presente; gli indici di sede e alias espongono titolo, descrizione e URL canonico senza immagine. Tutti i valori passano da `escape`; le descrizioni derivano solo da titolo, testo pubblico e nome dell’azienda o profilo, senza note interne, campi di lavoro o dati di contatto.

Aggiornato `tests/canonical.test.mjs`: verifica tag Open Graph e Twitter su campagna con immagine, campagna senza immagine con descrizione troncata, alias e indice di sede senza immagine, escaping di virgolette, `&` e `<`, e assenza di campi interni. 73 test superati; verifica e deploy GitHub Actions riusciti sul commit `0aa3179`.

Verifiche live sul Worker (revisione `0aa3179`): pagina pubblica della campagna di Spiaggia 55 Bellaria e indice alias con `og:title`, `og:description` di 160 caratteri con ellissi, `og:url` uguale al canonical, `twitter:card` `summary`; nessuna immagine perché la campagna pubblicata attuale non ha un JPEG salvato. Restano la prova con una campagna che ha un JPEG salvato e un indice di sede attivo (coperti dai test automatici) e la verifica con i crawler esterni di WhatsApp o social, che dipendono dalla cache dei rispettivi servizi.


## 25 dicembre 2026 · Sessioni attive e ultimo utilizzo

Aggiunta la gestione delle sessioni attive in Impostazioni → Sicurezza. In `cloudflare/d1-schema.sql` `studio_sessions` include `last_used_at`; `src/d1-backend.mjs` aggiorna `last_used_at` a ogni richiesta autenticata, imposta data di creazione e ultimo utilizzo al login e offre `GET /account/sessions` e `DELETE /account/sessions/others` con filtro sull’account corrente e senza token né hash nella risposta. `src/studio-native.mjs` espone `GET` e `DELETE /laboratorio/api/me/sessioni` richiedendo una sessione valida; `src/studio-native.html` e `src/studio-native-browser.mjs` aggiungono la sezione Sicurezza con elenco di data di creazione, ultimo utilizzo, indicazione della sessione corrente e il comando «Esci dagli altri dispositivi». L’elenco viene azzerato al cambio pannello e all’uscita per non mostrare dati di altri account.

Migrazione applicata sul database D1 `studio55` il 25 dicembre 2026: `ALTER TABLE studio_sessions ADD COLUMN last_used_at TEXT` e riempimento delle 13 righe esistenti da `created_at`. Aggiunto `tests/sessions.test.mjs` e incluso in `npm test`: verifica metadati senza token, tracciamento dell’ultimo utilizzo, esclusione delle sessioni scadute, `401` senza sessione, revoca delle altre sessioni con la corrente ancora valida e l’altro account intatto. Passano 74 test; verifica e deploy GitHub Actions riusciti sul commit `0097ede`.

Verifiche live sul Worker (revisione `0097ede`): /laboratorio/api/me/sessioni con cookie restituisce 13 sessioni attive con la sola corrente marcata e l’ultimo utilizzo della corrente aggiornato; senza credenziali risponde `401`; in Impostazioni → Sicurezza l’elenco mostra «Sessione attuale» e «Altro accesso» con date di creazione e ultimo utilizzo; «Esci dagli altri dispositivi» risponde con esito positivo, lascia 1 sessione attiva (la corrente), la sessione del browser continua a funzionare e le altre 12 righe vengono rimosse. Resta la prova manuale da un secondo dispositivo con browser distinto.


## 25 dicembre 2026 · Avviso di nuova versione

Implementato l’avviso di nuova versione. `src/studio-native.mjs` inietta la revisione servita in `studio.js` (`loadedRevision`), lo script del service worker conserva `revision`, la cache `studio55-native-<revisione>` e i file del guscio, non elimina più le cache vecchie in attivazione e invia ai client `{type:'studio55-update-ready', revision, cache, previous}` quando esiste una cache precedente. `src/studio-native.html` e `src/studio-native.css` aggiungono il banner non bloccante con «Nuova versione disponibile» e «Aggiorna»; `src/studio-native-browser.mjs` controlla gli aggiornamenti all’avvio, al ritorno online, quando la vista torna attiva e ogni 5 minuti, mostra l’avviso solo se la revisione differisce, al tocco elimina le cache `studio55-native-*` diverse da quella nuova e ricarica senza toccare IndexedDB, senza mai ricaricare da solo. Se l’API service worker non è disponibile (browser in-app) confronta `/health` con la revisione caricata; se il controllo fallisce offline resta in attesa e riprova al ritorno online.

Test: aggiunto `tests/update.test.mjs` e incluso in `npm test`; verifica banner e revisione nel guscio e in `studio.js`, cache e messaggio `studio55-update-ready` del service worker quando esiste una cache precedente, nessun messaggio al primo install. Passano 76 test; corretta la comparazione tra contesti VM nel test.

Verifiche live sul Worker (revisione `de96739`): `studio.js` contiene `loadedRevision="de967390549113380c1f44f6197e6fcf7bf5d668"`, banner presente e nascosto all’avvio, simulazione di controllo offline poi online con `/health` a revisione diversa mostra «Nuova versione disponibile» con pulsante «Aggiorna» senza ricaricare e conservando il testo in modifica, il tocco svuota le cache di prova `studio55-native-*` e ricarica lasciando intatto un record IndexedDB di prova; banner nascosto dopo il ritorno alla revisione corrente. Restano la prova reale dell’aggiornamento in un browser con service worker e su iPhone/Safari.


## 25 dicembre 2026 · Registro degli errori di servizio

Implementato il registro persistente degli errori di servizio. `src/studio-diagnostics.mjs` aggiunge `studio-diagnostics` in `studio_rows` con `reference`, `when`, `category`, `status`, `revision`, `elapsedMs`, `dependency` e `upstreamStatus` (senza percorsi, query, credenziali o dati dei clienti), retention di 30 giorni e massimo 200 voci, oltre a `pruneDiagnostics`, `listDiagnostics`, `clearDiagnostics` e `settle()` su `observeStudio`. `cloudflare.mjs` passa il binding D1 a `observeStudio`, attende il salvataggio prima di rispondere e applica `done` anche alle risposte di `nativeStudio`, così gli errori di servizio vengono registrati con l’intestazione `x-studio55-incident`. `src/studio-native.mjs` espone `GET` e `DELETE /laboratorio/api/aziende/:id/diagnostica` riservati a titolare e amministratore, con stato del servizio, elenco e svuotamento. `src/studio-native.html`, `src/studio-native.css` e `src/studio-native-browser.mjs` aggiungono Impostazioni → Diagnostica con stato del servizio, Aggiorna, filtri per categoria, stato e periodo, elenco a schede espandibili, dettaglio con dipendenza e stato a monte, stato vuoto «Nessun errore registrato» e Svuota registro con conferma; il registro viene azzerato all’uscita.

Test: aggiunto `tests/diagnostics-log.test.mjs` e incluso in `npm test`: salvataggio solo per 500/429 con payload sanitizzato e retention 200 voci/30 giorni, accesso a titolare e amministratore con `403` per editor e `401` senza sessione, elenco senza percorsi o dati dei clienti e svuotamento. Passano 79 test.

Verifiche live sul Worker (revisione `16a752c`): un 429 reale sull’accesso con email sintetica ha creato una riga `studio-diagnostics` con categoria `auth`, stato `429`, revisione e durata; `GET /laboratorio/api/aziende/.../diagnostica` e Impostazioni → Diagnostica hanno mostrato la voce senza email né percorso; filtri e dettaglio espandibile presenti; «Svuota registro» dopo conferma ha rimosso la riga e lasciato l’elenco con «Nessun errore registrato». Restano le notifiche automatiche degli errori.



## 26 dicembre 2026 · Rubrica contatti, consensi e iscrizione newsletter

Implementata la rubrica contatti per azienda. `src/studio-native.mjs` salva i contatti in righe D1 `studio-contacts` con ID deterministico hash di azienda ed email normalizzata, unisce senza duplicati i contatti proposti da `studio-requests` (stato `in attesa`, origine `richiesta`) e lascia una riga di soppressione quando si elimina un contatto derivato. Le rotte `GET /laboratorio/api/aziende/:id/contatti`, `GET`/`DELETE /contatti/:id`, `POST /contatti/anteprima` e `POST /contatti/importa` sono riservate a titolare e amministratore; il CSV viene analizzato con intestazioni nome/email/consenso, segnala righe non valide, già presenti o duplicate e salva solo le righe corrette. La pagina pubblica `GET /laboratorio/iscrizione/:azienda` (anche con alias legacy) invia via Resend un’email di conferma con doppio consenso e link di disiscrizione; `GET /iscrizione/:azienda/conferma` porta il contatto a `concesso` e `GET /iscrizione/:azienda/disiscrizione` lo porta subito a `revocato` nella lista di soppressione. I token non compaiono nell’elenco e gli URL pubblici non espongono l’email. `src/studio-diagnostics.mjs` classifica le rotte `/laboratorio/iscrizione/` come `public-request` senza salvare percorsi o dati di contatto. `src/studio-native.html`, `src/studio-native.css` e `src/studio-native-browser.mjs` aggiungono Impostazioni → Contatti visibile online a titolare e amministratore: ricerca, **Importa CSV** con anteprima e correzione delle righe, elenco a schede con consenso/origine/data, dettaglio con **Esporta**/**Elimina**, link alla pagina di iscrizione e stato vuoto «Nessun contatto». La rubrica viene azzerata al cambio azienda e all’uscita e non entra nella copia offline cifrata.

Test: aggiunto `tests/contacts.test.mjs` e incluso in `npm test` (84 test superati): unione delle richieste senza duplicati e permessi, anteprima CSV con righe non valide/già presenti/duplicate, import corretto senza duplicati e validazioni, export JSON e eliminazione con soppressione, pagina pubblica e alias, doppio consenso, link di disiscrizione in ogni email, stato `revocato` immediato, nuovo consenso dopo la disiscrizione, assenza di contatti nella diagnostica e nello snapshot offline. Verifica e deploy GitHub Actions riusciti sul commit `6a6deca`.

Verifiche live sul Worker (revisione `6a6deca`): elenco contatti vuoto con `publicUrl` canonico; anteprima CSV con riga valida e riga non valida; import di un contatto sintetico; scheda in Impostazioni → Contatti con Consenso, Origine, Data e dettaglio con Esporta/Elimina; apertura del pannello Importa CSV; pagina pubblica di iscrizione compilata e messaggio di conferma; riga D1 `studio-contacts` con stato `in attesa` e origine `campagna`; conferma con pagina «Iscrizione confermata»; disiscrizione con pagina «Disiscrizione completata» e stato D1 `revocato` immediato; rimozione dei contatti sintetici e stato vuoto «Nessun contatto». Restano la prova con un dominio Resend verificato per indirizzi diversi da quello del titolare (l’invio live usa `onboarding@resend.dev`), il collaudo del caricamento file CSV dal browser in-app e l’invio delle newsletter.



## 26 dicembre 2026 · Invio newsletter ai contatti consenzienti

Implementato il composer newsletter in **Impostazioni → Newsletter** per titolare e amministratore. `src/studio-native.mjs` espone `GET /laboratorio/api/aziende/:id/newsletter` (conteggi dei segmenti con consenso attivo, registro invii, mittente e avviso dominio), `POST .../newsletter/prova` (prova all’indirizzo dell’account) e `POST .../newsletter/invia` (invio ai soli contatti `concesso`, saltando revocati, in attesa ed eliminati). Ogni email include il link di disiscrizione `/laboratorio/iscrizione/:azienda/disiscrizione?c=…&t=…`; se manca il token viene generato e salvato nel contatto. Gli invii sono salvati in righe D1 `studio-newsletters` con data, oggetto, segmento, destinatari, consegnati ed errori (senza email né token) e hanno un ID idempotente calcolato da azienda, segmento, oggetto e testo, così la stessa richiesta non duplica l’invio. `src/d1-backend.mjs` conserva il dettaglio degli errori Resend per riconoscere il dominio non verificato; `src/studio-native.html`, `src/studio-native.css` e `src/studio-native-browser.mjs` aggiungono il composer con selettore segmenti, anteprima aggiornata, avviso dominio, pulsanti Invia prova e Invia e l’elenco degli invii con data, destinatari, consegnati ed errori. I dati newsletter vengono azzerati al cambio azienda e all’uscita e non entrano nella copia offline.

Test: aggiunto `tests/newsletter.test.mjs` e incluso in `npm test` (88 test superati): permessi e conteggi dei segmenti, avviso dominio, validazione e contenuto della prova, invio ai soli consensi attivi con link di disiscrizione personalizzati e token generato, registrazione conteggi, ripetizione senza duplicato, registrazione errori e dominio non verificato, disiscrizione immediata. Verifica e deploy GitHub Actions riusciti sul commit `e7db31c`.

Verifiche live sul Worker (revisione `e7db31c`): composer in Impostazioni → Newsletter con selettore segmento e conteggio 2 destinatari attivi, anteprima aggiornata, avviso dominio non verificato; Invia prova accettata da Resend all’indirizzo del titolare; invio reale con 2 destinatari, 1 consegnato e 1 errore dovuto al mittente non verificato; registro invii con data, destinatari, consegnati ed errori; secondo clic senza duplicare l’invio; contatti sintetici e riga `studio-newsletters` rimossi da D1. Restano la prova con un dominio Resend verificato per invii a più destinatari reali e la gestione di liste numerose rispetto ai limiti del provider.

## 26 dicembre 2026 · Misura visite e conversioni delle campagne

Implementate le statistiche prime-partito delle campagne. `src/studio-analytics.mjs` salva in righe D1 `studio-analytics` contatori aggregati per azienda, campagna, profilo, canale e variante (visualizzazioni, clic, invii) senza cookie né dati personali, con incremento atomico, lettura per campagna o per azienda e azzeramento per campagna. `src/studio-native.mjs` registra le visualizzazioni delle pagine pubbliche di campagna e profilo, gli invii effettivi del modulo (senza contare i duplicati) e i clic tramite `POST /laboratorio/eventi`; espone `GET /laboratorio/api/aziende/:id/statistiche`, `GET .../statistiche/:campagnaId` e `DELETE .../statistiche/:campagnaId` (riservato a titolare e amministratore, senza toccare `studio-requests`), filtra sempre per profili ammessi dal ruolo e aggiunge i totali alle campagne pubblicate o archiviate nell’elenco. Le pagine pubbliche includono gli attributi `data-analytics-*` e lo script `studio.js` traccia i clic sui link senza cookie. `src/studio-native-browser.mjs`, `src/studio-native.html` e `src/studio-native.css` mostrano visualizzazioni, clic, invii, tasso di conversione e confronto tra canali e varianti nella scheda della campagna (con azzeramento per titolare e amministratore), nell’elenco campagne e nel riepilogo di Oggi.

Test: aggiunto `tests/analytics.test.mjs` e incluso in `npm test` (91 test superati): registrazione anonima di visualizzazioni, clic e invii per campagna/canale/variante con deduplica invii, pagina profilo, endpoint eventi, statistiche aggregate e per campagna, conversione, permessi e ambito per sede, elenco campagne con totali, azzeramento della singola campagna con richieste CRM intatte. Verifica e deploy GitHub Actions riusciti sui commit `4c90286` e `bc252d7`.

Verifiche live sul Worker (revisione `4c90286`; correzione intestazione Oggi in `bc252d7`): pagina della campagna pubblicata e pagina profilo sintetica con cookie assente, riga D1 `studio-analytics` con visualizzazioni e clic, clic tracciato dall’alias e dalla pagina profilo, invio del modulo sintetico con variante Risparmio e conversione 100% nel dettaglio campagna, statistiche visibili in Oggi e nella scheda campagna, azzeramento via API con richieste CRM intatte e rimozione dei dati sintetici da D1. Restano la prova del tracciamento clic su iPhone/Safari reali e una protezione anti-spam dedicata per l’endpoint pubblico degli eventi.

## 27 dicembre 2026 · Esporta Reel e Storie animate dalla campagna

Implementate l’anteprima e l’esportazione di Reel e Storia animata dal Laboratorio. `src/campaign-graphics.mjs` aggiunge `motion` (normalizza template `reel` o `story` e durata tra 5 e 15 secondi) e `motionFrame`, che compone verticale 720 × 1280 animando con movimento leggero titolo, foto, prezzo e invito all’azione nei colori del marchio e nei colori del profilo. `src/studio-native-browser.mjs` aggiunge il pannello **Reel e Storia animata** con scelta template, durata, anteprima nel browser con riproduzione, esportazione locale con `canvas.captureStream` e `MediaRecorder` (MP4 dove supportato, altrimenti WebM) con acquisizione chiusa entro il limite di 15 secondi, e **Condividi video** con `navigator.share({files})` e ripiego sul download; il ciclo di fotogrammi usa anche un timer di riserva quando `requestAnimationFrame` è sospeso. La campagna salva `motion` (`template`, `duration`) nel payload; il server lo valida e lo normalizza in `campaignInput`, il JPEG resta invariato. `src/studio-native.html` e `src/studio-native.css` aggiungono il pannello e l’area del canvas; `src/workspace-backup.mjs` e il ripristino/importazione del browser conservano `motion` nel backup cifrato.

Test: aggiunto `tests/motion.test.mjs` e incluso in `npm test` (95 test superati): normalizzazione dei template e della durata massima di 15 secondi, disegno dei fotogrammi Reel e Storia con titolo, foto, prezzo, invito all’azione e colori del marchio anche senza foto, salvataggio e riapertura della bozza con `motion` normalizzato e JPEG invariato, validazione dell’animazione, presenza dei controlli e di `MediaRecorder`/`captureStream`/`navigator.share` nel Laboratorio servito, conservazione in backup e rifiuto di durate non valide. Verifica e deploy GitHub Actions riusciti sul commit `0bc68ab`.

Verifiche live sul Worker (revisione `0bc68ab`, browser WebKit del dispositivo): bozza reale riaperta nel Laboratorio con foto sintetica, normalizzazione della durata 99 in 15, anteprima Reel e Storia animata con canvas diverso tra i template e riproduzione animata, salvataggio bozza con `motion` `reel`/8 e riapertura, cambio a `story`/9 e secondo salvataggio con JPEG identico byte per byte (251.336 caratteri Base64) e stessa composizione; riapertura con template Storia e durata 9 ripristinati; esportazione MP4 `video/mp4` 720 × 1280 con intestazione `ftypiso5` e durata inferiore a 6 secondi per una richiesta di 5, file `studio55-storia-animata.mp4` di 184.324 byte; condivisione del file MP4 tramite `navigator.share` con `canShare` sui file disponibile; bozza reale ripristinata allo stato iniziale e modifiche di prova rimosse. Restano la prova del foglio di condivisione nativo su iPhone reale e l’esportazione WebM nei browser senza MP4.
