import { $, esc, state } from './core.js';
import { switchView } from './nav.js';

// ---------- Einführung beim ersten Start ----------
const KEY = 'pxkeys.introDone';
const STEPS = [
  { t: 'Willkommen bei PXKeys', body: () => 'Deine Steuerzentrale für die Glorious GMMK2: Belegung ändern, Licht gestalten, Makros aufnehmen und alles automatisch an das Programm anpassen, das gerade im Vordergrund läuft.' },
  { t: 'Deine Tastatur', body: () => {
    if (state.mode === 'live') return `Verbunden. ${state.fwDevice != null && state.fwInfo && state.fwDevice < state.fwInfo.version ? 'Auf der Tastatur läuft noch eine ältere Firmware – im Bereich „Firmware“ kannst du sie mit einem Klick aktualisieren und bekommst alle neuen Funktionen.' : 'Die Firmware ist aktuell.'}`;
    if (state.mode === 'demo') return 'Du siehst gerade den Demo-Modus mit einer simulierten Tastatur. Schließe die GMMK2 per USB an und klicke oben auf „Verbinden“.';
    return 'Schließe die GMMK2 per USB an und klicke auf „Verbinden“. Für Makros, Schleifen, Basislicht und Effekte mit Tastendruck brauchst du einmalig die PXKeys-Firmware (Bereich „Firmware“) – das geht direkt in der App, ohne Terminal.'; } },
  { t: 'Profile pro Programm', body: () => 'Lege Profile an und ordne ihnen Programme zu. Sobald ein Programm in den Vordergrund kommt, wechseln Licht und optional die Belegung von selbst. Welche Programme du zuletzt benutzt hast, siehst du direkt im Profil-Editor.' },
  { t: 'Gut zu wissen', body: () => '<ul><li><kbd>Strg</kbd>+<kbd>K</kbd> öffnet die Schnellsuche für alles.</li><li><kbd>Strg</kbd>+<kbd>Z</kbd> macht Änderungen an der Belegung rückgängig.</li><li>Rechtsklick auf das PXKeys-Symbol im Infobereich: Profil wechseln, Helligkeit, Licht aus.</li><li>Unter „Sicherung“ exportierst du alles in eine Datei.</li></ul>' },
];
let dlg = null;
export function showIntro(startStep = 0) {
  if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'intro'; document.body.append(dlg); }
  let i = startStep;
  const draw = () => {
    const s = STEPS[i], last = i === STEPS.length - 1;
    dlg.innerHTML = `<div class="intro"><div class="intro-step">Schritt ${i + 1} von ${STEPS.length}</div><h3>${esc(s.t)}</h3><div class="intro-body">${s.body()}</div>
      <div class="intro-dots">${STEPS.map((_, k) => `<span class="${k === i ? 'on' : ''}"></span>`).join('')}</div>
      <div class="dlg-actions">${last ? "" : '<button class="btn" data-a="skip">Überspringen</button>'}<span style="flex:1"></span>${i ? '<button class="btn" data-a="back">Zurück</button>' : ''}<button class="btn primary" data-a="next">${last ? 'Los geht’s' : 'Weiter'}</button></div></div>`;
  };
  dlg.onclick = (e) => {
    const a = e.target.closest('button')?.dataset.a; if (!a) return;
    if (a === 'back') { i--; draw(); } else if (a === 'next') { if (i < STEPS.length - 1) { i++; draw(); } else dlg.close(); } else dlg.close();
  };
  dlg.onclose = () => { localStorage.setItem(KEY, '1'); };
  draw(); if (!dlg.open) dlg.showModal();
}
export function maybeShowIntro() {
  if (localStorage.getItem(KEY)) return;
  setTimeout(() => { if (!$('#dlg').open && !localStorage.getItem(KEY)) showIntro(); }, 900);
  void switchView;
}
