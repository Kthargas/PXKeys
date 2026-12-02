<p align="center"><img src="docs/banner.png" alt="PXKeys – Steuerzentrale für die Glorious GMMK2"></p>

# PXKeys

Steuerzentrale für die **Glorious GMMK2 96 % ISO** (QMK + VIA).

## Funktionen
- **Start:** Live-Vorschau der Beleuchtung auf der Tastatur, aktives Profil, Effekt/Helligkeit/Tempo auf einen Blick
- **Profile:** Licht (und optional eine eigene Tastenbelegung) pro Programm, z. B. WoW. Wechselt automatisch, sobald das Programm im Vordergrund ist; Programme lassen sich aus der Liste laufender Programme, über „Zuletzt benutzt“ oder per Namen zuordnen
- **Tasten:** Belegen, per Drag & Drop tauschen, 3 Layer, Medien-/Maus-/Layer-Tasten
- **Beleuchtung:** 57 Effekte, Farbe, Helligkeit, Tempo; Änderungen gehören zum aktiven Profil. Die 12 Effekte „Basis + …“ (Firmware v5: Tastendruck, Welle, Nachleuchten, Splash, Breit, Kreuz, Raute, Heatmap, Regenbogen-Splash, Funken, Scanner, Atmen) kombinieren ein frei wählbares Basislicht (an/aus, eigene Farbe) mit der Reaktion auf Tastendrücke
- **Tastentest** direkt aus der Hardware, **Sicherung**, **Firmware-Update per Klick**
- **Integrationen:** Mikrofon-Stummschaltung (Taste leuchtet rot), Lautstärke-Balken auf der Zahlenreihe, CPU/RAM/GPU-Balken auf den F-Tasten, Licht aus bei Sperre/Leerlauf; Caps Lock (weiß) und Num Lock aus (orange) direkt in der Firmware. Einzeltasten-Anzeigen brauchen Firmware v3
- **Makros:** Texte, Tastenfolgen, Kombinationen und Pausen auf eine Taste legen (16 Plätze, 225 Bytes ab Firmware v7), Export/Import als Datei, Schritte per Ziehen umsortieren, mit Aufnahme echter Tastendrücke; deutsches Layout wird berücksichtigt. Schleifen: Schritt „Wiederholung“ (die nächsten k Schritte n-mal) und Ablauf je Makro: einmal, solange die Taste gehalten wird, oder umschalten (Endlosschleife) mit einstellbarer Pause (Firmware v6)
- **Farben:** Jede Taste in einer eigenen Farbe (8-Farben-Palette pro Profil, malen per Klick/Ziehen, Schnellwerkzeuge); die Effekte „Eigene Farben“ und „+ Tastendruck“ laufen komplett auf der Tastatur (Firmware v7)
- **Aktionen:** Tasten „PX1 … PX16“, die PXKeys steuern (Profil wechseln, Licht an/aus, Helligkeit, Effekt, Automatik). Frei auf beliebige Tasten legbar, Zuordnung der Aktion in der App (die App muss laufen, Infobereich genügt)
- **Rückgängig/Wiederholen** für Tastenänderungen (Strg+Z / Strg+Y), **Tray-Schnellmenü** (Profil, Automatik, Helligkeit, Licht aus), **Einführung** beim ersten Start, **Diagnose-Export** und **Lizenzen** in den Einstellungen, **automatische Updates** über GitHub Releases (siehe `docs/RELEASE.md`)
- **Fn-Vorschau:** Wird Fn (oder eine „Layer halten“-Taste) gedrückt, zeigt die Vorschau in der App sofort diesen Layer
- **Hintergrundbetrieb** (Tray), Autostart, **Schnellsuche** mit Strg+K

## Windows-Programm bauen
`npm run dist` erzeugt in `dist/` einen Installer (`PXKeys-Setup-<Version>.exe`) und eine portable Version.
Firmware (`resources/firmware`) und Flash-Werkzeug (`resources/tools`) sind enthalten.
Neue Firmware: `firmware/keymaps/studio` ändern, `VIA_FIRMWARE_VERSION` erhöhen, mit QMK kompilieren, `.bin` nach `resources/firmware/` kopieren, `manifest.json` anpassen.
Logo: Quelldateien und Stylesheet liegen in `branding/`. `python tools/make_icons.py` erzeugt daraus alle Icons (App, Fenster, Tray hell/dunkel mit transparentem Hintergrund).

## Entwicklung
```powershell
npm install
node node_modules/electron/install.js   # falls npm das Electron-Binary blockiert hat
npm start        # App starten
npm test         # Tests
```

## 2. Firmware auf QMK umstellen (nötig für die echte Steuerung)

> ⚠️ Flashen verändert die Tastatur-Firmware. Der Weg ist bei der GMMK2 gut erprobt, aber **ich konnte die Firmware hier weder kompilieren noch flashen** – das machst du selbst. Der Bootloader (WB32-DFU) ist unveränderlich, die Tastatur lässt sich also jederzeit wieder neu flashen.
> Lade dir **vorher die Original-Firmware** von Glorious herunter (Support-Seite zur GMMK2), falls du zurück willst.

1. **QMK MSYS** installieren: <https://msys.qmk.fm>, dann im QMK-MSYS-Terminal `qmk setup`.
2. Ordner `firmware/keymaps/studio` hierher kopieren:
   `qmk_firmware/keyboards/gmmk/gmmk2/p96/iso/keymaps/studio`
3. Bauen: `qmk compile -kb gmmk/gmmk2/p96/iso -km studio`
4. Tastatur in den **Bootloader** bringen: USB abziehen, **Esc gedrückt halten**, USB einstecken (alternativ Reset-Pin unter der Leertaste).
5. Flashen: `qmk flash -kb gmmk/gmmk2/p96/iso -km studio`
6. USB neu einstecken, `npm start` – oben links erscheint „Verbunden“.

Die Vorlage entspricht der Standard-QMK-Belegung (Fn = rechts neben Alt Gr; Fn+Esc = Bootloader) plus `VIA_ENABLE = yes` und 3 Layern.

## Dateien
| Pfad | Inhalt |
|---|---|
| `main.js` | Electron-Hauptprozess, gibt WebHID für die Tastatur frei |
| `src/via.js` | VIA-Protokoll (Keymap, RGB, Matrix, Bootloader) |
| `src/app.js`, `index.html`, `styles.css` | Oberfläche |
| `src/simulator.js` | simulierte Tastatur (Demo + Tests) |
| `src/config.js` | Layer-Anzahl, RGB-Effektliste (muss zur Firmware passen) |
| `firmware/keymaps/studio` | QMK-Keymap mit VIA |
| `tools/` | Generatoren für Keycode-Tabelle und Standard-Belegung aus QMK-Daten |

## Bekannte Grenzen
- Makros und Tap-Dance fehlen noch (die VIA-Befehle dafür sind vorbereitet, aber nicht in der Oberfläche).
- Effekt-IDs hängen an der Reihenfolge der in QMK aktivierten Animationen (`src/config.js`); bei Abweichungen dort anpassen.
- Mit nur 3 Layern wegen des kleinen EEPROMs (`firmware/.../config.h`).
