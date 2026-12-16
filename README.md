<div align="center">

<img src="docs/logo.png" width="110" alt="Lucca Planner logo">

# Lucca Planner

**Your Lucca Comics & Games, one queue at a time.**
An Android app that turns your Eventbrite ticket PDFs into a clear plan
for signings, panels and workshops, with offline reminders before every queue.

**English** · [Italiano](README.it.md)

[**⬇ Download for Android**](../../releases/latest) · [How to install](#download--install)

![Version](https://img.shields.io/badge/version-1.0.0-FF5A36)
![Capacitor](https://img.shields.io/badge/Capacitor-8-119EFF?logo=capacitor&logoColor=white)
![Platform](https://img.shields.io/badge/platform-Android%207.0%2B-3DDC84?logo=android&logoColor=white)
![Offline](https://img.shields.io/badge/works-offline-444)
![Account](https://img.shields.io/badge/account-not%20needed-444)

<img src="docs/screenshots/now.jpg" width="300" alt="The Now screen with the next signing">

</div>

---

## What it is

At Lucca Comics & Games every signing session (*firmacopie*), meeting or panel
comes with its own Eventbrite ticket, its own venue and, above all, its own
**queue**: it opens some minutes before the start and closes before the end.
Miss the closing time and you don't get in.

Lucca Planner reads your ticket PDFs and does the planning for you. It pulls
out the author, venue, date, start and end times, the queue opening and
closing times, the QR code and a checklist of what to bring. Then it shows you
what's next, warns you when two events overlap and sends a notification before
every queue opens and closes, even without a network connection.

Everything stays on your phone. There is no account, no server and no
tracking.

> The interface is in Italian. The ticket reader is tuned for the Italian
> Eventbrite tickets used by Lucca Comics & Games, but you can add any event
> by hand.

## Highlights

| | |
|---|---|
| 📄 **Import ticket PDFs** | Pick one or many PDFs at once. The app reads the title (*"Firmacopie Author @ Venue - LC&G2026"*), the event type, date, times, address, order number, ticket holder and ticket code. Duplicates are skipped. |
| ⏱️ **Queue times** | Rules written in words on the ticket, like *"from THIRTY minutes before the start"* and *"closed FIFTEEN minutes before the end"*, become real queue opening and closing times. |
| ◉ **Now screen** | The next or current event in big type, with a live status (*queue opens in 25 min*, *queue open · closes in 55 min*), its times, the QR button and its checklist. The next five events follow below. |
| ⛔ **Overlap warnings** | Events that overlap on the same day are marked in red. Events less than 20 minutes apart are marked in yellow, so you know when you'll have to run. |
| 🔔 **Offline reminders** | Local notifications before the queue opens (45 min by default), when it opens and before it closes (20 min). All three are adjustable, they survive a reboot and tapping one opens that event. |
| 🎟️ **Full-screen QR** | The QR code found in the PDF is redrawn sharp on a white page with the holder's name and ticket code, ready for the scanner at the entrance. If no QR can be read, the original PDF opens instead. |
| ✅ **Checklist** | Built from the ticket's conditions: the day wristband, an ID in the holder's name, buying a new book at the publisher's stand, the maximum number of volumes to bring. Editable, with tick boxes. |
| 📅 **Programme** | All events grouped by day, with type labels (signing, meeting, panel, workshop, show), status, conflicts and a *to check* label when a PDF couldn't be fully read. |
| ✍️ **Manual events** | Add or edit any event by hand: type, author, venue, date, times, queue, address, holder, checklist and notes. You can also attach a PDF later. |
| 📴 **Private and offline** | Events and PDFs are stored in the app (IndexedDB). The original PDF is always one tap away. |

## Screenshots

<table>
  <tr>
    <td width="33%"><img src="docs/screenshots/schedule.jpg" alt="Programme grouped by day"></td>
    <td width="33%"><img src="docs/screenshots/conflict.jpg" alt="Overlap warnings in the programme"></td>
    <td width="33%"><img src="docs/screenshots/detail.jpg" alt="Event details"></td>
  </tr>
  <tr>
    <td align="center"><b>Programme</b>: events by day, with queue times</td>
    <td align="center"><b>Overlaps</b>: red for clashes, yellow for tight gaps</td>
    <td align="center"><b>Details</b>: queue rules, ticket data, actions</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/qr.jpg" alt="Full-screen QR code"></td>
    <td><img src="docs/screenshots/settings.jpg" alt="Notification settings"></td>
    <td><img src="docs/screenshots/add.jpg" alt="Add menu: import PDFs or add by hand"></td>
  </tr>
  <tr>
    <td align="center"><b>QR</b>: full screen, ready for the entrance</td>
    <td align="center"><b>Settings</b>: when to be notified</td>
    <td align="center"><b>Add</b>: import PDFs or add by hand</td>
  </tr>
</table>

<sub>Screenshots use invented sample events and names.</sub>

## Download & install

Get the latest version from the **[Releases](../../releases/latest)** page.

### Android 7.0+

1. Download **`LuccaPlanner-<version>.apk`** on the phone (or copy it there).
2. Open it. The first time, Android asks to **allow installs from this
   source** (your browser or file manager): turn it on and go back.
3. Tap **Install**. Ignore the Play Protect warning, if any: the app is not
   on the Play Store, so Google doesn't know it.

To update, install the new APK over the old one: your events are kept.

### First use

1. Download your tickets from Eventbrite as PDFs (from the confirmation email
   or the Eventbrite app).
2. In Lucca Planner tap **+ → Importa biglietti PDF** and select them, even
   all at once.
3. Allow **notifications** when asked. On Android 12 and later the app may
   also open the *Alarms & reminders* setting: turn it on, so reminders arrive
   on time.
4. Check events marked **Da controllare** (*to check*) and fix them with ✎.
5. In **Impostazioni** (Settings) choose how many minutes before the queue
   opens and closes you want to be notified, then tap **Prova notifica** to
   test.

At the entrance, open the event and tap **Mostra QR**, with the screen
brightness at maximum.

## How it's built

```
www/                    the whole app (vanilla JS ES modules, no framework)
├── index.html, css/    layout and dark theme
├── js/app.js           views (Now, Programme, Settings), details, editing, QR, import
├── js/parser.js        ticket parser: pure function from PDF text to event fields
├── js/pdftools.js      PDF text extraction, QR search, page rendering (pdf.js + jsQR)
├── js/notify.js        local notifications (Capacitor LocalNotifications)
├── js/db.js            local storage on IndexedDB (events, PDFs, settings)
└── lib/                pdf.js, jsQR, qrcode-generator (bundled, offline)
android/                Capacitor 8 project (package com.nobuscimmia.luccaplanner)
assets/                 sources for the app icon and splash screen
```

## Development

Requirements: Node.js, and Android Studio or the Android SDK with JDK 21.

```powershell
npm install
npx cap sync android          # copy www/ into the Android project
cd android
.\gradlew assembleDebug       # → android/app/build/outputs/apk/debug/app-debug.apk
```

To try the interface on a PC, serve `www/` with any static web server (for
example `npx http-server www`) and open it in Chrome with a phone-sized
window. Everything works except notifications, which need the Android app.

## Credits

- [Capacitor](https://capacitorjs.com/) (MIT) for the Android shell and local notifications
- [pdf.js](https://mozilla.github.io/pdf.js/) (Apache-2.0) to read the ticket PDFs
- [jsQR](https://github.com/cozmo/jsQR) (Apache-2.0) to find the QR code
- [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT) to redraw it

Lucca Planner is an independent personal project. It is not affiliated with
Lucca Comics & Games or Eventbrite.

---

<div align="center">
<sub>© 2026 Nobuscimmia. All rights reserved.</sub>
</div>
