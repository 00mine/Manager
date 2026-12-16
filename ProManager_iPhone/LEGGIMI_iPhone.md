# ProManager per iPhone

App web installabile: i dati restano SOLO nella memoria del tuo iPhone (nessun server tuo, nessun account in ProManager).

## Cosa serve
Un indirizzo **https** da cui aprire l'app (iOS non installa le web app da file locali). Basta un hosting statico gratuito:
contiene solo il codice dell'app, **mai i tuoi dati**. Opzioni:
- **GitHub Pages** (si può fare da Safari su iPhone: crei un repository, "Add file → Upload files", carichi il contenuto di questa cartella, poi Settings → Pages → "Deploy from a branch").
- **Netlify Drop** o **Cloudflare Pages** (da computer, trascinando la cartella).
Versione più semplice da caricare: **un solo file**, `ProManager-iPhone-singolo.html`, rinominato `index.html`
(senza uso offline automatico). Con la cartella completa l'app funziona anche offline.

## Installazione sull'iPhone
1. Apri l'indirizzo https in **Safari**.
2. Condividi → **Aggiungi alla schermata Home**.
3. Apri l'app dall'icona (non da Safari): solo così iOS conserva i dati in modo affidabile.

## Cosa fa e cosa NON fa (senza server)
- Titoli, aziende, attività, scadenze, documenti, manuale (75 schede), modelli, ricerca: tutto offline.
- **Novità**: si aggiornano quando apri l'app (se passate 6 ore) o con «Controlla ora». Alcuni siti bloccano la lettura da un'app senza server: in quel caso l'app lo scrive e lascia il link. Nessuna notizia è inventata.
- **Notifiche**: iOS non permette notifiche push con l'app chiusa senza un server. Soluzioni disponibili: (1) «Esporta nel Calendario» in Impostazioni, che crea promemoria (7 giorni prima, giorno prima, giorno stesso) gestiti dall'app Calendario; (2) avviso all'apertura dell'app per le scadenze entro 7 giorni.
- **Backup**: Impostazioni → Esporta backup → salva nell'app File/iCloud Drive. Se cancelli l'app o i dati del sito, senza backup i dati si perdono.
- Nessuna password interna: la protezione è il blocco dell'iPhone.

## Da non fare
Non usare la navigazione privata e non cancellare i «dati dei siti web» di Safari per questo indirizzo.

## Aggiornare l'app
Ricarica i file sull'hosting: all'apertura successiva l'app si aggiorna (i dati non vengono toccati).
