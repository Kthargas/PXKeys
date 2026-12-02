# Veröffentlichen & automatische Updates

PXKeys prüft über **electron-updater** auf neue Versionen. Die fertigen Installer liegen als **GitHub Release** im Repository. Ohne Repository bleibt die Update-Funktion still (Einstellungen → „Automatische Updates sind noch nicht eingerichtet“).

## Einmalig einrichten
1. GitHub-Repository anlegen (**öffentlich** ist am einfachsten – dann braucht der Updater keinen Zugangs-Token; bei einem privaten Repository müsste ein Token in der App stehen, davon wird abgeraten).
2. In `package.json` unter `build` ist das Repository `Kthargas/PXKeys` bereits eingetragen:
   ```json
   "publish": [{ "provider": "github", "owner": "DEIN-NAME", "repo": "pxkeys" }]
   ```
3. Code hochladen (`git init`, `git remote add origin …`, `git push`). Die Datei `.github/workflows/release.yml` baut dann automatisch.

## Neue Version veröffentlichen
1. `version` in `package.json` erhöhen (z. B. `0.9.1`) und committen.
2. Tag setzen und hochladen: `git tag v0.9.1` und `git push origin v0.9.1`.
3. GitHub Actions baut Installer + Portable und legt das Release samt `latest.yml` an. Installierte Apps finden es beim nächsten Start (oder per „Jetzt suchen“) und fragen vor dem Installieren.

Die **portable Version** aktualisiert sich nicht selbst; nur der Installer tut das.

## Signierung (optional, aber empfohlen)
Ohne Signatur funktioniert alles, Windows SmartScreen zeigt aber beim ersten Start „Unbekannter Herausgeber“ (Klick auf „Weitere Informationen“ → „Trotzdem ausführen“).
- **Zertifikat (.pfx)** von einer Zertifizierungsstelle: als Secrets `CSC_LINK` (Base64 der .pfx oder URL) und `CSC_KEY_PASSWORD` im Repository hinterlegen. Der Workflow nutzt sie automatisch.
- **Azure Trusted Signing** oder **SignPath** (für Open-Source-Projekte teils kostenlos) sind Alternativen ohne eigene Zertifikatsdatei; sie brauchen zusätzliche Einrichtung im Build.
- Ein Zertifikat gilt nur für die Windows-App. Die Tastatur-Firmware wird nicht signiert.

## Firmware
Die Firmware (`resources/firmware/*.bin`) liegt im Installer. Bei einer neuen Firmware-Version bietet die App im Bereich „Firmware“ das Flashen an. Quelltext der Keymap: `firmware/keymaps/studio` (GPL-2.0-or-later, wird auch im Installer unter `resources/firmware-source` mitgeliefert).
