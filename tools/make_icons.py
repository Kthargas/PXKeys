"""Erzeugt alle App-Icons aus den Logo-Dateien in branding/ (nur ganzzahlige Skalierung, ohne Glättung).
Regeln laut Logo-Stylesheet: 16 und 32 px sind gezeichnet, größere Größen sind Vielfache (x2, x4, x8 ...)."""
import struct, io, pathlib
from PIL import Image
root = pathlib.Path(__file__).parent.parent; b = root / 'branding'
def load(n): return Image.open(b / n).convert('RGBA')
def up(im, k): return im.resize((im.width * k, im.height * k), Image.NEAREST)
def png_bytes(im):
    buf = io.BytesIO(); im.save(buf, format='PNG'); return buf.getvalue()

icon16, icon32 = load('regenbogen-icon-16.png'), load('regenbogen-icon-32.png')
# Windows-ICO mit PNG-Einträgen (PIL würde die Größen weichzeichnen)
entries = [(16, icon16), (32, icon32), (64, up(icon32, 2)), (128, up(icon32, 4)), (256, up(icon32, 8))]
data = [png_bytes(im) for _, im in entries]
out = struct.pack('<HHH', 0, 1, len(entries)); offset = 6 + 16 * len(entries); dirs = b''
for (size, im), d in zip(entries, data):
    dirs += struct.pack('<BBBBHHII', size % 256, size % 256, 0, 0, 1, 32, len(d), offset); offset += len(d)
(root / 'build').mkdir(exist_ok=True); (root / 'build' / 'icon.ico').write_bytes(out + dirs + b''.join(data))
up(icon32, 16).save(root / 'build' / 'icon.png')          # 512 px
up(icon32, 8).save(root / 'resources' / 'icon.png')       # Fenster-/Taskleisten-Icon, 256 px
icon32.save(root / 'src' / 'assets' / 'logo.png')         # Seitenleiste (32 px, 1x)
# Tray: freistehendes Zeichen, transparenter Hintergrund, je Hintergrund eine Fassung (16 px, 2x, 3x)
for kind, name in (('dark', 'dunkel'), ('light', 'hell')):
    z16, z32 = load(f'regenbogen-zeichen-fuer-{name}-16.png'), load(f'regenbogen-zeichen-fuer-{name}-32.png')
    z16.save(root / 'resources' / f'tray-{kind}-16.png'); z32.save(root / 'resources' / f'tray-{kind}-32.png'); up(z16, 3).save(root / 'resources' / f'tray-{kind}-48.png')
print('Icons erzeugt')
