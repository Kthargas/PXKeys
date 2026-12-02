// Tray-Icon: freistehendes Zeichen mit transparentem Hintergrund, passend zur Taskleiste (hell/dunkel).
const { nativeImage } = require('electron');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

/** Liest aus der Registry, ob die Windows-Taskleiste hell ist (SystemUsesLightTheme = 1). */
function taskbarIsLight() {
  return new Promise((resolve) => {
    if (process.platform !== 'win32') return resolve(false);
    const p = spawn('reg', ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize', '/v', 'SystemUsesLightTheme'], { windowsHide: true });
    let out = '';
    p.stdout.on('data', (d) => (out += d));
    p.on('error', () => resolve(false));
    p.on('close', () => resolve(/0x1\b/.test(out)));
  });
}

/** Bild mit drei Größen (100 %, 200 %, 300 % Skalierung) aus den gezeichneten 16/32 px und deren Vielfachen. */
async function trayImage(resDir) {
  const kind = (await taskbarIsLight()) ? 'light' : 'dark';
  const img = nativeImage.createEmpty();
  for (const [scaleFactor, size] of [[1, 16], [2, 32], [3, 48]]) {
    img.addRepresentation({ scaleFactor, buffer: fs.readFileSync(path.join(resDir, `tray-${kind}-${size}.png`)) });
  }
  return img;
}

module.exports = { trayImage, taskbarIsLight };
