<div align="center">

<img src="docs/logo.png" width="110" alt="Logo di Lucca Planner">

# Lucca Planner

**Il tuo Lucca Comics & Games, una fila alla volta.**
Un'app Android che trasforma i PDF dei biglietti Eventbrite in un programma
chiaro di firmacopie, panel e workshop, con avvisi offline prima di ogni fila.

[English](README.md) · **Italiano**

[**⬇ Scarica per Android**](../../releases/latest) · [Come si installa](#scaricare-e-installare)

![Versione](https://img.shields.io/badge/versione-1.0.0-FF5A36)
![Capacitor](https://img.shields.io/badge/Capacitor-8-119EFF?logo=capacitor&logoColor=white)
![Piattaforma](https://img.shields.io/badge/piattaforma-Android%207.0%2B-3DDC84?logo=android&logoColor=white)
![Offline](https://img.shields.io/badge/funziona-offline-444)
![Account](https://img.shields.io/badge/account-non%20serve-444)

<img src="docs/screenshots/now.jpg" width="300" alt="La schermata Adesso con il prossimo firmacopie">

</div>

---

## Cos'è

A Lucca Comics & Games ogni firmacopie, incontro o panel ha il suo biglietto
Eventbrite, il suo luogo e soprattutto la sua **fila**: apre qualche minuto
prima dell'inizio e chiude prima della fine. Se arrivi dopo la chiusura, non
entri.

Lucca Planner legge i PDF dei biglietti e fa il programma al posto tuo. Ne
ricava autore, luogo, data, orari di inizio e fine, apertura e chiusura della
fila, il codice QR e la lista delle cose da portare. Poi ti mostra cosa viene
dopo, ti avvisa se due eventi si sovrappongono e ti manda una notifica prima
che ogni fila apra e chiuda, anche senza rete.

Tutto resta sul telefono. Niente account, niente server, nessun tracciamento.

## Cosa sa fare

| | |
|---|---|
| 📄 **Importa i PDF dei biglietti** | Ne scegli uno o tanti insieme. L'app legge il titolo (*«Firmacopie Autore @ Luogo - LC&G2026»*), il tipo di evento, data, orari, indirizzo, numero d'ordine, intestatario e codice del biglietto. I doppioni vengono saltati. |
| ⏱️ **Orari della fila** | Le regole scritte a parole nel biglietto, come *«a partire da TRENTA MINUTI prima dell'inizio»* e *«chiusa QUINDICI minuti prima del termine»*, diventano orari veri di apertura e chiusura della fila. |
| ◉ **Schermata Adesso** | L'evento in corso o il prossimo, in grande, con lo stato aggiornato (*Fila apre tra 25 min*, *Fila aperta · chiude tra 55 min*), gli orari, il pulsante del QR e la sua checklist. Sotto, i cinque eventi successivi. |
| ⛔ **Sovrapposizioni** | Gli eventi che si accavallano nello stesso giorno sono segnati in rosso. Quelli a meno di 20 minuti l'uno dall'altro in giallo, così sai quando dovrai correre. |
| 🔔 **Avvisi offline** | Notifiche locali prima che apra la fila (45 min di base), quando apre e prima che chiuda (20 min). Si regolano tutte e tre, restano anche dopo il riavvio del telefono e toccandole si apre l'evento. |
| 🎟️ **QR a schermo intero** | Il QR trovato nel PDF viene ridisegnato nitido su fondo bianco, con il nome dell'intestatario e il codice del biglietto, pronto per il lettore all'ingresso. Se il QR non si legge, si apre il PDF originale. |
| ✅ **Checklist** | Nasce dalle condizioni del biglietto: braccialetto del giorno, documento intestato a chi ha il biglietto, acquisto di una novità allo stand dell'editore, numero massimo di volumi da portare. Si può modificare e spuntare. |
| 📅 **Programma** | Tutti gli eventi divisi per giorno, con il tipo (firmacopie, incontro, panel, workshop, show), lo stato, i conflitti e l'etichetta *Da controllare* quando un PDF non è stato letto del tutto. |
| ✍️ **Eventi a mano** | Puoi aggiungere o modificare qualsiasi evento: tipo, autore, luogo, data, orari, fila, indirizzo, intestatario, checklist e note. Il PDF si può allegare anche dopo. |
| 📴 **Privato e offline** | Eventi e PDF sono salvati nell'app (IndexedDB). Il PDF originale è sempre a un tocco. |

## Schermate

<table>
  <tr>
    <td width="33%"><img src="docs/screenshots/schedule.jpg" alt="Programma diviso per giorno"></td>
    <td width="33%"><img src="docs/screenshots/conflict.jpg" alt="Avvisi di sovrapposizione nel programma"></td>
    <td width="33%"><img src="docs/screenshots/detail.jpg" alt="Dettagli dell'evento"></td>
  </tr>
  <tr>
    <td align="center"><b>Programma</b>: eventi per giorno, con gli orari della fila</td>
    <td align="center"><b>Sovrapposizioni</b>: rosso se si accavallano, giallo se sono troppo vicini</td>
    <td align="center"><b>Dettagli</b>: regole della fila, dati del biglietto, azioni</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/qr.jpg" alt="QR a schermo intero"></td>
    <td><img src="docs/screenshots/settings.jpg" alt="Impostazioni delle notifiche"></td>
    <td><img src="docs/screenshots/add.jpg" alt="Menu Aggiungi: importa PDF o aggiungi a mano"></td>
  </tr>
  <tr>
    <td align="center"><b>QR</b>: a schermo intero, pronto per l'ingresso</td>
    <td align="center"><b>Impostazioni</b>: quando ricevere gli avvisi</td>
    <td align="center"><b>Aggiungi</b>: importa i PDF o inserisci a mano</td>
  </tr>
</table>

<sub>Nelle schermate eventi e nomi sono inventati.</sub>

## Scaricare e installare

Scarica l'ultima versione dalla pagina **[Releases](../../releases/latest)**.

### Android 7.0 o successivo

1. Scarica **`LuccaPlanner-<versione>.apk`** sul telefono (o copiacelo).
2. Aprilo. La prima volta Android chiede di **consentire l'installazione da
   questa fonte** (il browser o il gestore file): attivala e torna indietro.
3. Tocca **Installa**. Se compare l'avviso di Play Protect, ignoralo: l'app
   non è sul Play Store e Google non la conosce.

Per aggiornare, installa il nuovo APK sopra il vecchio: gli eventi restano.

### Primo avvio

1. Scarica i biglietti da Eventbrite in PDF (dall'email di conferma o
   dall'app Eventbrite).
2. In Lucca Planner tocca **+ → Importa biglietti PDF** e selezionali, anche
   tutti insieme.
3. Consenti le **notifiche** quando te lo chiede. Da Android 12 in poi l'app
   può aprire anche l'impostazione *Sveglie e promemoria*: attivala, così gli
   avvisi arrivano puntuali.
4. Controlla gli eventi con l'etichetta **Da controllare** e correggili con ✎.
5. In **Impostazioni** scegli quanti minuti prima dell'apertura e della
   chiusura della fila vuoi l'avviso, poi tocca **Prova notifica**.

All'ingresso apri l'evento e tocca **Mostra QR**, con la luminosità al
massimo.

## Com'è fatta

```
www/                    tutta l'app (moduli JS ES, nessun framework)
├── index.html, css/    struttura e tema scuro
├── js/app.js           schermate (Adesso, Programma, Impostazioni), dettagli, modifica, QR, import
├── js/parser.js        lettura del biglietto: dal testo del PDF ai campi dell'evento (funzione pura)
├── js/pdftools.js      testo del PDF, ricerca del QR, disegno delle pagine (pdf.js + jsQR)
├── js/notify.js        notifiche locali (Capacitor LocalNotifications)
├── js/db.js            archivio locale su IndexedDB (eventi, PDF, impostazioni)
└── lib/                pdf.js, jsQR, qrcode-generator (inclusi, offline)
android/                progetto Capacitor 8 (pacchetto com.nobuscimmia.luccaplanner)
assets/                 originali dell'icona e della schermata di avvio
```

## Sviluppo

Serve Node.js, e Android Studio oppure l'Android SDK con JDK 21.

```powershell
npm install
npx cap sync android          # copia www/ nel progetto Android
cd android
.\gradlew assembleDebug       # → android/app/build/outputs/apk/debug/app-debug.apk
```

Per provare l'interfaccia sul PC basta servire `www/` con un qualsiasi server
web statico (per esempio `npx http-server www`) e aprirla in Chrome con una
finestra stretta come un telefono. Funziona tutto tranne le notifiche, che
richiedono l'app Android.

## Crediti

- [Capacitor](https://capacitorjs.com/) (MIT) per l'app Android e le notifiche locali
- [pdf.js](https://mozilla.github.io/pdf.js/) (Apache-2.0) per leggere i PDF dei biglietti
- [jsQR](https://github.com/cozmo/jsQR) (Apache-2.0) per trovare il QR
- [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT) per ridisegnarlo

Lucca Planner è un progetto personale indipendente, non collegato a Lucca
Comics & Games né a Eventbrite.

---

<div align="center">
<sub>© 2026 Nobuscimmia. Tutti i diritti riservati.</sub>
</div>
