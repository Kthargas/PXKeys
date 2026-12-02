"""Liest firmware/keymaps/studio/keymap.c und erzeugt src/default-keymap.js (Werksstand + Demo-Modus)."""
import json, re, pathlib
root = pathlib.Path(__file__).parent.parent
t = (root / "src/keycodes-data.js").read_text(encoding="utf8")
rows = json.loads(t[t.index("[["):t.rindex("]") + 1])
by = {}
for r in rows:
    for a in r[4]: by[a] = r[0]
src = (root / "firmware/keymaps/studio/keymap.c").read_text(encoding="utf8")
src = re.sub(r"/\*.*?\*/", "", src, flags=re.S)
body = src[src.index("keymaps[]"):]
layers = []
for m in re.finditer(r"\[\w+\]\s*=\s*LAYOUT\(", body):
    i = m.end(); depth = 1; j = i
    while depth:
        depth += {"(": 1, ")": -1}.get(body[j], 0); j += 1
    toks, cur, d = [], "", 0
    for ch in body[i:j - 1]:
        if ch == "(": d += 1
        if ch == ")": d -= 1
        if ch == "," and d == 0: toks.append(cur.strip()); cur = ""
        else: cur += ch
    if cur.strip(): toks.append(cur.strip())
    codes = []
    for k in toks:
        if k == "_______": codes.append(1)
        elif k.startswith("MO("): codes.append(0x5220 | {"_FL": 1, "_L2": 2}.get(k[3:-1], 0))
        elif k in by: codes.append(by[k])
        else: print("unbekannt:", k); codes.append(0)
    assert len(codes) == 100, len(codes)
    layers.append(codes)
(root / "src/default-keymap.js").write_text("// AUTO-GENERIERT von tools/gen_default_keymap.py – Reihenfolge = LAYOUT_KEYS\nexport const DEFAULT_KEYMAP = " + json.dumps(layers) + ";\n", encoding="utf8")
print(len(layers), "Layer")
