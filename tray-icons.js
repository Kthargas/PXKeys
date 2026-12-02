// Tray icon: free-standing glyph with a transparent background, matching the taskbar (light/dark).
const { nativeImage } = require('electron');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

/** Reads from the registry whether the Windows taskbar is light (SystemUsesLightTheme = 1). */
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

/** Image with three sizes (100 %, 200 %, 300 % scaling) from the drawn 16/32 px and their multiples. */
async function trayImage(resDir) {
  const kind = (await taskbarIsLight()) ? 'light' : 'dark';
  const img = nativeImage.createEmpty();
  for (const [scaleFactor, size] of [[1, 16], [2, 32], [3, 48]]) {
    img.addRepresentation({ scaleFactor, buffer: fs.readFileSync(path.join(resDir, `tray-${kind}-${size}.png`)) });
  }
  return img;
}

module.exports = { trayImage, taskbarIsLight };
