"""Erzeugt src/keycodes-data.js aus den offiziellen QMK-Keycode-Tabellen."""
import json, re, sys, os, urllib.request, pathlib
sys.path.insert(0, os.environ.get("HJSON_PATH", ""))
import hjson  # pip install hjson
BASE = "https://raw.githubusercontent.com/qmk/qmk_firmware/master/data/constants/keycodes/"
FILES = ["keycodes_0.0.1_basic", "keycodes_0.0.2_basic", "keycodes_0.0.5_basic",
         "keycodes_0.0.4_lighting", "keycodes_0.0.1_quantum", "keycodes_0.0.3_quantum", "keycodes_0.0.1_magic"]
out = {}
for f in FILES:
    try:
        raw = urllib.request.urlopen(BASE + f + ".hjson").read().decode()
    except Exception as e:
        print("skip", f, e); continue
    raw = re.sub(r"^\s*//.*$", "", raw, flags=re.M)
    raw = re.sub(r",(\s*[}\]])", r"\1", raw)
    for code, v in hjson.loads(raw).get("keycodes", {}).items():
        out[int(code, 16)] = v
def want(c): return 0x04 <= c <= 0xE7 or 0x7840 <= c <= 0x784F or c in (0x7C00, 0x7C01, 0x7C03, 0x7C16)
rows = []
for c in sorted(out):
    if not want(c): continue
    v = out[c]
    aliases = v.get("aliases", [])
    name = next((a for a in aliases if not a.startswith("!")), v["key"])
    rows.append([c, name, v.get("label", v["key"]), v.get("group", ""), sorted({v["key"], *[a for a in aliases if not a.startswith("!")]})])
pathlib.Path(__file__).parent.parent.joinpath("src/keycodes-data.js").write_text(
    "// AUTO-GENERIERT von tools/gen_keycodes.py (QMK keycodes)\nexport const KEYCODE_TABLE = " + json.dumps(rows, ensure_ascii=False) + ";\n", encoding="utf-8")
print(len(rows), "keycodes")
