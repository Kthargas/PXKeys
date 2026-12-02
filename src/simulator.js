// Simulierte Tastatur für den Demo-Modus und die Tests – spricht dasselbe VIA-Protokoll.
import { CMD, KB_VALUE, RGB_CHANNEL, RGB_VALUE } from './via.js';
import { MATRIX_ROWS, MATRIX_COLS, LAYOUT_KEYS } from './layout-data.js';
import { DEFAULT_KEYMAP } from './default-keymap.js';
import { LAYER_COUNT } from './config.js';

export class SimulatedKeyboard {
  constructor() {
    this.layers = LAYER_COUNT;
    this.keymap = new Uint8Array(this.layers * MATRIX_ROWS * MATRIX_COLS * 2);
    this.resetKeymap();
    this.rgb = { brightness: 200, effect: 13, speed: 120, hue: 140, sat: 255 };
    this.matrix = new Array(MATRIX_ROWS).fill(0);
    this.macroBuf = new Uint8Array(225); this.loopCfg = new Uint8Array(16); this.base = { on: false, h: 170, s: 255, v: 90 };
    this.t0 = Date.now(); this.log = []; this.indicators = new Map();
    this.perKey = { on: false, pal: new Uint8Array(16), map: new Uint8Array(42) }; this.onEvent = null;
  }
  resetKeymap() {
    this.keymap.fill(0);
    DEFAULT_KEYMAP.forEach((layer, l) => layer.forEach((code, i) => {
      const [r, c] = LAYOUT_KEYS[i]; const o = ((l * MATRIX_ROWS + r) * MATRIX_COLS + c) * 2;
      this.keymap[o] = code >> 8; this.keymap[o + 1] = code & 0xff;
    }));
  }
  /** Simuliert eine Aktionstaste (Tastatur meldet sich von selbst). */
  fireAction(n, pressed = true) { if (this.onEvent) this.onEvent(new Uint8Array([CMD.ACTION, n, pressed ? 1 : 0])); }
  press(row, col, down) { this.matrix[row] = down ? this.matrix[row] | (1 << col) : this.matrix[row] & ~(1 << col); }

  async send(pkt) {
    const d = new Uint8Array(pkt); const cmd = d[0]; this.log.push(cmd);
    switch (cmd) {
      case CMD.GET_PROTOCOL: d[1] = 0; d[2] = 12; break;
      case CMD.GET_LAYERS: d[1] = this.layers; break;
      case CMD.GET_KB_VALUE:
        if (d[1] === KB_VALUE.UPTIME) { const u = Date.now() - this.t0; d[2] = u >>> 24; d[3] = (u >> 16) & 255; d[4] = (u >> 8) & 255; d[5] = u & 255; }
        if (d[1] === KB_VALUE.FIRMWARE) d[5] = 7;
        if (d[1] === KB_VALUE.MATRIX) this.matrix.forEach((v, r) => { d[3 + r] = v & 255; });
        break;
      case CMD.GET_BUFFER: { const o = (d[1] << 8) | d[2]; d.set(this.keymap.subarray(o, o + d[3]), 4); break; }
      case CMD.SET_BUFFER: { const o = (d[1] << 8) | d[2]; this.keymap.set(d.subarray(4, 4 + d[3]), o); break; }
      case CMD.SET_KEYCODE: { const o = ((d[1] * MATRIX_ROWS + d[2]) * MATRIX_COLS + d[3]) * 2; this.keymap[o] = d[4]; this.keymap[o + 1] = d[5]; break; }
      case CMD.GET_KEYCODE: { const o = ((d[1] * MATRIX_ROWS + d[2]) * MATRIX_COLS + d[3]) * 2; d[4] = this.keymap[o]; d[5] = this.keymap[o + 1]; break; }
      case CMD.KEYMAP_RESET: this.resetKeymap(); break;
      case CMD.CUSTOM_GET: case CMD.CUSTOM_SET: {
        if (d[1] !== RGB_CHANNEL) { d[0] = 0xff; break; }
        const set = cmd === CMD.CUSTOM_SET, r = this.rgb;
        if (d[2] === RGB_VALUE.BRIGHTNESS) set ? (r.brightness = d[3]) : (d[3] = r.brightness);
        if (d[2] === RGB_VALUE.EFFECT) set ? (r.effect = d[3]) : (d[3] = r.effect);
        if (d[2] === RGB_VALUE.SPEED) set ? (r.speed = d[3]) : (d[3] = r.speed);
        if (d[2] === RGB_VALUE.COLOR) set ? ((r.hue = d[3]), (r.sat = d[4])) : ((d[3] = r.hue), (d[4] = r.sat));
        break;
      }
      case CMD.MACRO_COUNT: d[1] = 16; break;
      case CMD.MACRO_BUF_SIZE: d[1] = this.macroBuf.length >> 8; d[2] = this.macroBuf.length & 0xff; break;
      case CMD.MACRO_GET: { const o = (d[1] << 8) | d[2]; d.set(this.macroBuf.subarray(o, o + d[3]), 4); break; }
      case CMD.MACRO_SET: { const o = (d[1] << 8) | d[2]; this.macroBuf.set(d.subarray(4, 4 + d[3]), o); break; }
      case CMD.MACRO_RESET: this.macroBuf.fill(0); break;
      case CMD.MACRO_LOOP: if (d[1] === 0) this.loopCfg.set(d.subarray(2, 18)); d.set(this.loopCfg, 2); break;
      case CMD.BASE: if (d[1] === 0) this.base = { on: !!d[2], h: d[3], s: d[4], v: d[5] }; d[2] = this.base.on ? 1 : 0; d[3] = this.base.h; d[4] = this.base.s; d[5] = this.base.v; break;
      case CMD.PERKEY: {
        const p = this.perKey;
        if (d[1] === 0) p.pal.set(d.subarray(2, 18));
        else if (d[1] === 1) { if (d[3] <= 24 && d[2] + d[3] <= 42) p.map.set(d.subarray(4, 4 + d[3]), d[2]); }
        else if (d[1] === 2) p.on = d[2] !== 0;
        else if (d[1] === 3) { d[2] = p.on ? 1 : 0; d.set(p.pal, 3); }
        else if (d[1] === 4) { if (d[3] <= 24 && d[2] + d[3] <= 42) d.set(p.map.subarray(d[2], d[2] + d[3]), 4); }
        break;
      }
      case CMD.INDICATORS: {
        if (d[1] === 1) this.indicators.clear();
        else for (let o = 2; o + 4 < d.length; o += 5) { if (d[o] === 0xff) break; const k = d[o] + ',' + d[o + 1]; if (d[o + 2] | d[o + 3] | d[o + 4]) this.indicators.set(k, [d[o + 2], d[o + 3], d[o + 4]]); else this.indicators.delete(k); }
        break;
      }
      case CMD.CUSTOM_SAVE: case CMD.EEPROM_RESET: case CMD.BOOTLOADER: break;
      default: d[0] = 0xff;
    }
    return d;
  }
}
