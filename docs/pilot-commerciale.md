# Studio55 per le prime aziende

Studio55 0.4 offre un avvio assistito per aziende che vogliono trasformare listini e offerte in campagne, condividere una pagina pubblica e gestire le richieste in un unico spazio. L’hosting usa il Worker Cloudflare `studio55-cloud` con database Cloudflare D1 `studio55` (piani gratuiti); il progetto Appwrite resta l’archivio in sola lettura con i dati esportati. Il pilot prevede un accordo e fatturazione gestiti separatamente dall’app. La disponibilità dei modelli online dipende dalle quote e dai tempi dei rispettivi provider gratuiti. La Bozza guidata e l’impaginazione nel browser sono disponibili anche senza collegare un provider.

## Attivazione

1. Fai creare l’account al titolare sul [Laboratorio](https://studio55-cloud.quadrellif90.workers.dev/laboratorio/). Crea l’azienda insieme al titolare, poi immetti il settore, il marchio, un’offerta di listino e i contatti pubblici.
2. Nelle impostazioni, configura l’informativa del modulo con il titolare. Concorda chi gestisce le richieste, quando rimuoverle e come consegnare gli estratti richiesti dagli interessati. In CRM, titolare e amministratore possono scaricare la singola richiesta in JSON e rimuoverla. L’estratto contiene i dati inseriti, la campagna, il canale, la data e l’informativa registrata, ove presente. È un file con dati personali e va trasferito con cura dopo aver verificato il destinatario.
3. Invita i collaboratori da **Membri e inviti**, assegna il ruolo e, quando serve, una sede. Prima della consegna fai accedere un collaboratore e verifica insieme i profili effettivamente visibili.
4. Prepara la prima campagna con la Bozza guidata e genera il kit Post e Storia. Pubblica solo dopo l’approvazione del titolare. Da telefono invia una richiesta dimostrativa, ritrovala nel CRM ed eliminala. Le creatività si condividono scaricando il kit e pubblicandolo dal proprio profilo social.
5. Se l’azienda usa il lavoro offline, attiva la copia cifrata sul dispositivo, prova una bozza senza rete e verifica l’invio al rientro online. Predisponi anche la copia portabile delle campagne e spiega dove custodirla.

## Capacità e assistenza

Avvia poche aziende in modo scaglionato. Controlla l’utilizzo realmente osservato sul Worker Cloudflare e su D1 dopo ciascun avvio, comprese richieste, esecuzioni e operazioni. Ferma nuovi avvii quando il margine residuo scende sotto l’uso osservato di un’azienda comparabile. Mantieni una modalità guidata per chi esaurisce la quota AI. Registra gli esiti e la revisione nel [registro delle attività](task-log.md). Per guasti e ripristino usa la [guida operativa](operations.md).
