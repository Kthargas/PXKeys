# Publishing & automatic updates

PXKeys checks for new versions through **electron-updater**. The finished installers live as a **GitHub Release** in the repository. Without a repository the update feature stays silent (Settings → "Automatic updates are not set up yet").

## One-time setup
1. Create a GitHub repository (**public** is simplest – the updater then needs no access token; with a private repository a token would have to be shipped in the app, which is discouraged).
2. In `package.json` under `build` the repository `Kthargas/PXKeys` is already configured:
   ```json
   "publish": [{ "provider": "github", "owner": "Kthargas", "repo": "PXKeys" }]
   ```
3. Push the code (`git init`, `git remote add origin …`, `git push`). The file `.github/workflows/release.yml` then builds automatically.

## Publishing a new version
1. Raise `version` in `package.json` (e.g. `0.1.1`) and commit.
2. Tag and push: `git tag v0.1.1` and `git push origin v0.1.1`.
3. GitHub Actions builds the installer + portable version and creates the release including `latest.yml`. Installed apps find it on the next start (or via "Check now") and ask before installing.

The **portable version** does not update itself; only the installer does.

## Signing (optional, but recommended)
Everything works without a signature, but Windows SmartScreen shows "Unknown publisher" on first launch (click "More info" → "Run anyway").
- **Certificate (.pfx)** from a certificate authority: store the secrets `CSC_LINK` (Base64 of the .pfx or a URL) and `CSC_KEY_PASSWORD` in the repository. The workflow uses them automatically.
- **Azure Trusted Signing** or **SignPath** (partly free for open-source projects) are alternatives without your own certificate file; they need additional build setup.
- A certificate only applies to the Windows app. The keyboard firmware is not signed.

## Firmware
The firmware (`resources/firmware/*.bin`) ships inside the installer. For a new firmware version the app offers flashing in the "Firmware" section. Keymap source: `firmware/keymaps/studio` (GPL-2.0-or-later, also shipped in the installer under `resources/firmware-source`).

## Installer languages
The NSIS installer offers a language selector (English, German, French, Spanish, Italian, Brazilian Portuguese, Dutch, Polish, Russian, Japanese, Korean, Simplified Chinese) and preselects the Windows display language. The chosen language is written to `HKCU\Software\PXKeys\InstallerLanguage` and becomes the app's initial language.

### Firmware version numbers
The keyboard reports an internal revision (`VIA_FIRMWARE_VERSION`, `manifest.json` → `version`). The app shows release numbers instead: revision 7 is **v1** (the first public firmware), revision 8 will be v2, and so on; older development revisions show as v0.x (`fwShow` in `src/ui/core.js`). Keep the internal revision rising with every firmware build; the file name `gmmk2-studio-fw-v<revision>.bin` uses the internal number.
