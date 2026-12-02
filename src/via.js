// VIA-Protokoll (QMK Raw HID, 32-Byte-Pakete) – https://www.caniusevia.com/docs/specification
import { MATRIX_ROWS, MATRIX_COLS } from './layout-data.js';
import { PK_MAP_BYTES, PK_SLOTS, hexTo565, packMap, rgb565ToHex, unpackMap } from './perkey.js';

export const CMD = {
  GET_PROTOCOL: 0x01, GET_KB_VALUE: 0x02, SET_KB_VALUE: 0x03, GET_KEYCODE: 0x04, SET_KEYCODE: 0x05,
  KEYMAP_RESET: 0x06, CUSTOM_SET: 0x07, CUSTOM_GET: 0x08, CUSTOM_SAVE: 0x09, EEPROM_RESET: 0x0a,
  BOOTLOADER: 0x0b, INDICATORS: 0x40, BASE: 0x41, MACRO_LOOP: 0x42, PERKEY: 0x43, ACTION: 0x50, MACRO_COUNT: 0x0c, MACRO_BUF_SIZE: 0x0d, MACRO_GET: 0x0e, MACRO_SET: 0x0f, MACRO_RESET: 0x10, GET_LAYERS: 0x11, GET_BUFFER: 0x12, SET_BUFFER: 0x13,
};
export const KB_VALUE = { UPTIME: 0x01, LAYOUT_OPTIONS: 0x02, MATRIX: 0x03, FIRMWARE: 0x04 };
export const RGB_CHANNEL = 0x03; // id_qmk_rgb_matrix_channel
export const RGB_VALUE = { BRIGHTNESS: 1, EFFECT: 2, SPEED: 3, COLOR: 4 };
export const PACKET = 32;
const BYTES_PER_KEY = 2;

/** Transport: { send(Uint8Array(32)) → Promise<Uint8Array(32)> } */
export class Via {
  constructor(transport) { this.t = transport; this.queue = Promise.resolve(); }

  raw(bytes) {
    const run = () => {
      const pkt = new Uint8Array(PACKET); pkt.set(bytes);
      return this.t.send(pkt);
    };
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => {});
    return p;
  }

  async protocolVersion() { const r = await this.raw([CMD.GET_PROTOCOL]); return (r[1] << 8) | r[2]; }
  async layerCount() { return (await this.raw([CMD.GET_LAYERS]))[1]; }
  async firmwareVersion() {
    const r = await this.raw([CMD.GET_KB_VALUE, KB_VALUE.FIRMWARE]);
    return ((r[2] << 24) | (r[3] << 16) | (r[4] << 8) | r[5]) >>> 0;
  }
  async uptimeMs() {
    const r = await this.raw([CMD.GET_KB_VALUE, KB_VALUE.UPTIME]);
    return ((r[2] << 24) | (r[3] << 16) | (r[4] << 8) | r[5]) >>> 0;
  }

  /** Aktueller Zustand der Schaltmatrix: Array[row] von Bitmasken (Bit = Spalte). */
  async matrixState() {
    const r = await this.raw([CMD.GET_KB_VALUE, KB_VALUE.MATRIX, 0]);
    const out = [];
    const bytesPerRow = Math.ceil(MATRIX_COLS / 8);
    for (let row = 0; row < MATRIX_ROWS; row++) {
      let v = 0;
      for (let b = 0; b < bytesPerRow; b++) v = (v << 8) | r[3 + row * bytesPerRow + b];
      out.push(v);
    }
    return out;
  }

  async readBuffer(offset, length) {
    const out = new Uint8Array(length);
    for (let done = 0; done < length;) {
      const n = Math.min(28, length - done), o = offset + done;
      const r = await this.raw([CMD.GET_BUFFER, o >> 8, o & 0xff, n]);
      out.set(r.subarray(4, 4 + n), done); done += n;
    }
    return out;
  }
  async writeBuffer(offset, bytes) {
    for (let done = 0; done < bytes.length;) {
      const n = Math.min(28, bytes.length - done), o = offset + done;
      await this.raw([CMD.SET_BUFFER, o >> 8, o & 0xff, n, ...bytes.subarray(done, done + n)]); done += n;
    }
  }

  /** Komplette Tastenbelegung → keymap[layer][row][col] */
  async readKeymap(layers) {
    const buf = await this.readBuffer(0, layers * MATRIX_ROWS * MATRIX_COLS * BYTES_PER_KEY);
    const km = []; let i = 0;
    for (let l = 0; l < layers; l++) {
      km.push([]);
      for (let r = 0; r < MATRIX_ROWS; r++) {
        km[l].push([]);
        for (let c = 0; c < MATRIX_COLS; c++, i += 2) km[l][r].push((buf[i] << 8) | buf[i + 1]);
      }
    }
    return km;
  }
  async writeKeymap(km) {
    const buf = new Uint8Array(km.length * MATRIX_ROWS * MATRIX_COLS * BYTES_PER_KEY); let i = 0;
    for (const layer of km) for (const row of layer) for (const code of row) { buf[i++] = code >> 8; buf[i++] = code & 0xff; }
    await this.writeBuffer(0, buf);
  }
  setKeycode(layer, row, col, code) { return this.raw([CMD.SET_KEYCODE, layer, row, col, code >> 8, code & 0xff]); }

  // ---- RGB-Matrix (custom value, Kanal 3)
  async rgbGet() {
    const g = async (id) => (await this.raw([CMD.CUSTOM_GET, RGB_CHANNEL, id]));
    const [b, e, s, c] = await Promise.all([RGB_VALUE.BRIGHTNESS, RGB_VALUE.EFFECT, RGB_VALUE.SPEED, RGB_VALUE.COLOR].map(g));
    return { brightness: b[3], effect: e[3], speed: s[3], hue: c[3], sat: c[4] };
  }
  rgbSet(id, ...vals) { return this.raw([CMD.CUSTOM_SET, RGB_CHANNEL, id, ...vals]); }
  rgbSave() { return this.raw([CMD.CUSTOM_SAVE, RGB_CHANNEL]); }

  /** Einzeltasten-Anzeigen (Firmware v3+): entries = [{row,col,r,g,b}], r=g=b=0 schaltet die Anzeige der Taste aus. */
  async setIndicators(entries) {
    for (let i = 0; i < entries.length; i += 6) {
      const flat = []; for (const e of entries.slice(i, i + 6)) flat.push(e.row, e.col, e.r, e.g, e.b);
      if (flat.length < 30) flat.push(0xff); // Endemarke: die Null-Auffüllung darf nicht als Eintrag für Zeile 0/Spalte 0 gelesen werden
      await this.raw([CMD.INDICATORS, 0, ...flat]);
    }
  }
  clearIndicators() { return this.raw([CMD.INDICATORS, 1]); }

  // ---- Makros
  async macroCount() { return (await this.raw([CMD.MACRO_COUNT]))[1]; }
  async macroBufferSize() { const r = await this.raw([CMD.MACRO_BUF_SIZE]); return (r[1] << 8) | r[2]; }
  async readMacroBuffer(size) {
    const out = new Uint8Array(size);
    for (let done = 0; done < size;) { const n = Math.min(28, size - done), o = done; const r = await this.raw([CMD.MACRO_GET, o >> 8, o & 0xff, n]); out.set(r.subarray(4, 4 + n), done); done += n; }
    return out;
  }
  async writeMacroBuffer(bytes) {
    for (let done = 0; done < bytes.length;) { const n = Math.min(28, bytes.length - done), o = done; await this.raw([CMD.MACRO_SET, o >> 8, o & 0xff, n, ...bytes.subarray(done, done + n)]); done += n; }
  }

  /** Basislicht (Firmware v4+): { on, h, s, v } – wird in der Tastatur gespeichert. */
  async baseGet() { const r = await this.raw([CMD.BASE, 1]); return { on: !!r[2], h: r[3], s: r[4], v: r[5] }; }
  baseSet(b) { return this.raw([CMD.BASE, 0, b.on ? 1 : 0, b.h, b.s, b.v]); }

  /** Makro-Schleifen (Firmware v6+): 16 Bytes, je Makro: Bit 0-1 Modus, Bit 2-7 Pause in 50-ms-Schritten. */
  async macroLoopGet() { const r = await this.raw([CMD.MACRO_LOOP, 1]); return Array.from(r.subarray(2, 18)); }
  macroLoopSet(arr) { return this.raw([CMD.MACRO_LOOP, 0, ...arr.slice(0, 16)]); }

  /** Eigene Farben pro Taste (Firmware v7+). pk = { pal[8] als Hex, map[112] }. save: dauerhaft in den Tastatur-Speicher. */
  async perKeySet(pk, { save = false } = {}) {
    const pal = []; for (let i = 0; i < PK_SLOTS; i++) { const v = hexTo565(pk.pal[i] || '#000000'); pal.push(v & 255, v >> 8); }
    await this.raw([CMD.PERKEY, 0, ...pal]);
    const bytes = packMap(pk.map);
    for (let o = 0; o < PK_MAP_BYTES; o += 24) { const n = Math.min(24, PK_MAP_BYTES - o); await this.raw([CMD.PERKEY, 1, o, n, ...bytes.subarray(o, o + n)]); }
    await this.raw([CMD.PERKEY, 2, 1]);
    if (save) await this.raw([CMD.PERKEY, 5]);
  }
  async perKeyGet() {
    const h = await this.raw([CMD.PERKEY, 3]); const pal = [];
    for (let i = 0; i < PK_SLOTS; i++) pal.push(rgb565ToHex(h[3 + i * 2] | (h[4 + i * 2] << 8)));
    const bytes = new Uint8Array(PK_MAP_BYTES);
    for (let o = 0; o < PK_MAP_BYTES; o += 24) { const n = Math.min(24, PK_MAP_BYTES - o); const r = await this.raw([CMD.PERKEY, 4, o, n]); bytes.set(r.subarray(4, 4 + n), o); }
    return { on: !!h[2], pk: { pal, map: unpackMap(bytes) } };
  }
  /** Aktionstasten (Firmware v7+): cb(nummer 0..15, gedrückt) – die Tastatur meldet sich von selbst. */
  onAction(cb) { this.t.onEvent = (d) => { if (d[0] === CMD.ACTION) cb(d[1], !!d[2]); }; }

  eepromReset() { return this.raw([CMD.EEPROM_RESET]); }
  keymapReset() { return this.raw([CMD.KEYMAP_RESET]); }
  bootloader() { return this.t.sendNoReply ? this.t.sendNoReply(new Uint8Array([CMD.BOOTLOADER, ...new Array(PACKET - 1).fill(0)])) : this.raw([CMD.BOOTLOADER]); }
}

/** WebHID-Transport mit Zeitlimit; Antworten werden über das Befehlsbyte zugeordnet. */
export class WebHidTransport {
  constructor(device) { this.device = device; this.pending = null; this.onClose = null; this.onEvent = null;
    device.addEventListener?.('inputreport', (e) => {
      const data = new Uint8Array(e.data.buffer, e.data.byteOffset, e.data.byteLength);
      if (this.pending && data[0] === this.pending.cmd) { clearTimeout(this.pending.timer); this.pending.resolve(data); this.pending = null; }
      else if (data[0] === CMD.ACTION && this.onEvent) this.onEvent(data);
    });
  }
  static async open(device) { if (!device.opened) await device.open(); return new WebHidTransport(device); }
  send(pkt, timeout = 1500) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.pending = null; reject(new Error('Keine Antwort von der Tastatur')); }, timeout);
      this.pending = { cmd: pkt[0], resolve, timer };
      this.device.sendReport(0, pkt).catch((err) => { clearTimeout(timer); this.pending = null; reject(err); });
    });
  }
  sendNoReply(pkt) { return this.device.sendReport(0, pkt); }
}
