/* Copyright 2021 Glorious, LLC <salman@pcgamingrace.com>
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 2 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <http://www.gnu.org/licenses/>.
 */

#include QMK_KEYBOARD_H

// Each layer gets a name for readability, which is then used in the keymap matrix below.
// The underscores don't mean anything - you can have a layer called STUFF or any other name.
#define _BL 0
#define _FL 1
#define _L2 2

const uint16_t PROGMEM keymaps[][MATRIX_ROWS][MATRIX_COLS] = {
  /* Keymap _BL: Base Layer (Default Layer)
   */
[_BL] = LAYOUT(
  QK_GESC,  KC_F1,    KC_F2,    KC_F3,    KC_F4,    KC_F5,    KC_F6,    KC_F7,    KC_F8,    KC_F9,    KC_F10,   KC_F11,   KC_F12,   KC_PSCR,  KC_DEL,   KC_INS,   KC_PGUP,  KC_PGDN,
  KC_GRV,   KC_1,     KC_2,     KC_3,     KC_4,     KC_5,     KC_6,     KC_7,     KC_8,     KC_9,     KC_0,     KC_MINS,  KC_EQL,   KC_BSPC,  KC_NUM,   KC_PSLS,  KC_PAST,  KC_PMNS,
  KC_TAB,   KC_Q,     KC_W,     KC_E,     KC_R,     KC_T,     KC_Y,     KC_U,     KC_I,     KC_O,     KC_P,     KC_LBRC,  KC_RBRC,  KC_ENT,   KC_P7,    KC_P8,    KC_P9,    KC_PPLS,
  KC_CAPS,  KC_A,     KC_S,     KC_D,     KC_F,     KC_G,     KC_H,     KC_J,     KC_K,     KC_L,     KC_SCLN,  KC_QUOT,  KC_NUHS,            KC_P4,    KC_P5,    KC_P6,
  KC_LSFT,  KC_NUBS,  KC_Z,     KC_X,     KC_C,     KC_V,     KC_B,     KC_N,     KC_M,     KC_COMM,  KC_DOT,   KC_SLSH,  KC_RSFT,  KC_UP,    KC_P1,    KC_P2,    KC_P3,    KC_PENT,
  KC_LCTL,  KC_LGUI,  KC_LALT,                      KC_SPC,                                 KC_RALT,  MO(_FL),  KC_RCTL,  KC_LEFT,  KC_DOWN,  KC_RGHT,  KC_P0,    KC_PDOT),

  /* Keymap _FL: Function Layer
   */
[_FL] = LAYOUT(
  QK_BOOT,  KC_MYCM,  KC_WHOM,  KC_CALC,  KC_MSEL,  KC_MPRV,  KC_MRWD,  KC_MPLY,  KC_MSTP,  KC_MUTE,  KC_VOLU,  KC_VOLD,  _______,   _______,  _______,  _______,  _______,  _______,
  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,   _______,  _______,  _______,  _______,  _______,
  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,   _______,  _______,  _______,  _______,  _______,
  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,  _______,             _______,  _______,  _______,
  _______,  _______,  RM_SATU,  RM_SATD,  RM_SPDD,  RM_SPDU,  _______,  _______,  _______,  _______,  _______,  _______,  _______,   RM_VALU,  _______,  _______,  _______,  _______,
  _______,  UC_WIN,   _______,                      _______,                                _______,  _______,  _______,  RM_PREV,   RM_VALD,  RM_NEXT,  _______,  _______),

  /* Layer 2: frei belegbar mit der Studio-App (alles durchlaessig) */
[_L2] = LAYOUT(
  _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______,
  _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______,
  _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______,
  _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______,
  _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______,
  _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______, _______)
};

/* ---------------------------------------------------------------------------
 * PXKeys: Einzeltasten-Anzeigen (Indikatoren) + Bootloader-Befehl über VIA-Raw-HID
 *
 *  0x0B                    Bootloader starten (Firmware-Update aus der App)
 *  0x43 [sub] ...          Eigene Farben pro Taste (Palette, Karte, Speichern, Lesen)
 *  0x50 [n] [1|0]          (Tastatur -> App) Aktionstaste n (QK_USER_0..15) gedrückt/losgelassen
 *  0x40 [mode] [Einträge]  mode 0: Einträge setzen, mode 1: alle Anzeigen löschen
 *                          Eintrag = 5 Bytes: Zeile, Spalte, R, G, B (R=G=B=0 -> Anzeige aus)
 *                          Bis zu 6 Einträge pro Paket. Ohne Auffrischung innerhalb von
 *                          3,5 s erlöschen alle Anzeigen von selbst (App beendet/abgestürzt).
 * Zusätzlich leuchtet Caps Lock weiß, wenn aktiv, und Num Lock orange, wenn AUS.
 * ------------------------------------------------------------------------- */
#include "raw_hid.h"
#include <lib/lib8tion/lib8tion.h>
#include "dynamic_keymap.h"
#include "eeprom.h"
#include "px_base.h"

#define IND_TIMEOUT_MS 3500
#define CAPS_ROW 0
#define CAPS_COL 3
#define NUM_ROW 4
#define NUM_COL 6

static uint8_t  ind_rgb[RGB_MATRIX_LED_COUNT][3];
static bool     ind_on[RGB_MATRIX_LED_COUNT];
static uint32_t ind_last = 0;

/* ---- Heatmap: jeder Tastendruck erwärmt die Taste und ihre Nachbarn; die Wärme kühlt langsam ab ---- */
uint8_t px_heat[RGB_MATRIX_LED_COUNT];
static void px_heat_hit(uint8_t led) {
    int16_t cx = g_led_config.point[led].x, cy = g_led_config.point[led].y;
    for (uint8_t i = 0; i < RGB_MATRIX_LED_COUNT; i++) {
        int16_t dx = (int16_t)g_led_config.point[i].x - cx, dy = (int16_t)g_led_config.point[i].y - cy;
        uint8_t d  = sqrt16((uint16_t)(dx * dx + dy * dy));
        if (d < 26) px_heat[i] = qadd8(px_heat[i], (uint8_t)(70 - d * 2));
    }
}
/* ---- Makro-Schleifen: je Makro (0..15) ein Byte im EEPROM ----
 *   Bit 0-1: 0 = einmal, 1 = wiederholen, solange die Taste gehalten wird, 2 = umschalten (läuft bis zum nächsten Druck)
 *   Bit 2-7: Pause zwischen den Durchläufen in 50-ms-Schritten
 * Der erste Durchlauf läuft ganz normal über QMK, die weiteren übernimmt matrix_scan_user(). */
#define PX_LOOP_ADDR ((void *)(uintptr_t)(TOTAL_EEPROM_BYTE_COUNT - 26))
#define PX_LOOP_MAGIC 0xB6
static uint8_t px_macro_cfg[16];
static struct {
    bool     active, armed;
    uint8_t  id, mode, row, col;
    uint32_t next;
} px_loop;
static uint32_t px_loop_gap_ms(uint8_t id) { return (uint32_t)(px_macro_cfg[id] >> 2) * 50u; }
static void px_loop_fix(void) {
    for (uint8_t i = 0; i < 16; i++) if ((px_macro_cfg[i] & 3) == 3) px_macro_cfg[i] &= (uint8_t)~3;
}
static void px_loop_save(void) {
    uint8_t b[18] = {PX_LOOP_MAGIC, 1};
    memcpy(b + 2, px_macro_cfg, 16);
    eeprom_update_block(b, PX_LOOP_ADDR, sizeof(b));
}
static void px_loop_load(void) {
    uint8_t b[18];
    eeprom_read_block(b, PX_LOOP_ADDR, sizeof(b));
    if (b[0] == PX_LOOP_MAGIC && b[1] == 1) { memcpy(px_macro_cfg, b + 2, 16); px_loop_fix(); }
}

static void px_action_send(uint8_t n, bool pressed);
bool process_record_user(uint16_t keycode, keyrecord_t *record) {
    uint8_t r = record->event.key.row, c = record->event.key.col;
    if (keycode >= QK_USER_0 && keycode <= QK_USER_15) { px_action_send((uint8_t)(keycode - QK_USER_0), record->event.pressed); return false; }
    if (record->event.pressed && r < MATRIX_ROWS && c < MATRIX_COLS) {
        uint8_t led = g_led_config.matrix_co[r][c];
        if (led < RGB_MATRIX_LED_COUNT) px_heat_hit(led);
    }
    if (IS_QK_MACRO(keycode) && (keycode - QK_MACRO) < 16) {
        uint8_t id = (uint8_t)(keycode - QK_MACRO), mode = px_macro_cfg[id] & 3;
        if (record->event.pressed) {
            bool was = px_loop.active, same = px_loop.id == id;
            px_loop.active = false;
            if (was && same && px_loop.mode == 2) return false; /* zweiter Druck beendet die Umschalt-Schleife */
            if (mode == 1 || mode == 2) { px_loop.active = true; px_loop.armed = false; px_loop.id = id; px_loop.mode = mode; px_loop.row = r; px_loop.col = c; }
        } else if (px_loop.active && px_loop.mode == 1 && px_loop.row == r && px_loop.col == c) {
            px_loop.active = false; /* Taste losgelassen */
        }
    }
    return true;
}
void matrix_scan_user(void) {
    static uint32_t last = 0;
    if (timer_elapsed32(last) >= 60) {
        last = timer_read32();
        for (uint8_t i = 0; i < RGB_MATRIX_LED_COUNT; i++) if (px_heat[i]) px_heat[i]--;
    }
    if (px_loop.active) {
        uint32_t now = timer_read32();
        if (!px_loop.armed) {
            px_loop.armed = true; /* der erste Durchlauf ist gerade fertig geworden */
            px_loop.next  = now + px_loop_gap_ms(px_loop.id) + 1;
        } else if (timer_expired32(now, px_loop.next)) {
            dynamic_keymap_macro_send(px_loop.id);
            px_loop.next = timer_read32() + px_loop_gap_ms(px_loop.id) + 1;
        }
    }
}

/* ---- Eigene Farben pro Taste: 8 Paletten-Farben (RGB565) + 3 Bit je Matrixposition (Zeile*8+Spalte) ----
 *  EEPROM-Block (60 Bytes): [magic, version, Palette 16 Bytes, Karte 42 Bytes]
 *  0x43 sub 0: Palette setzen [16 Bytes]       sub 1: Karten-Stück [offset, len, Daten]
 *  sub 2: anwenden [an]  sub 5: dauerhaft speichern
 *  sub 3: lesen -> data[2]=an, data[3..18]=Palette   sub 4: Karte lesen [offset, len] -> data[4..] */
#define PX_PK_ADDR ((void *)(uintptr_t)(TOTAL_EEPROM_BYTE_COUNT - 86))
#define PX_PK_MAGIC 0xB7
#define PX_PK_MAP_BYTES 42
bool     px_pk_valid = false;
uint16_t px_pk_pal[8];
uint8_t  px_pk_led[RGB_MATRIX_LED_COUNT];
static uint8_t px_pk_map[PX_PK_MAP_BYTES];
static uint8_t px_pk_get(uint8_t i) {
    uint16_t b = (uint16_t)i * 3; uint8_t v = 0;
    for (uint8_t k = 0; k < 3; k++) { uint16_t bb = b + k; v |= (uint8_t)(((px_pk_map[bb >> 3] >> (bb & 7)) & 1) << k); }
    return v;
}
static void px_pk_rebuild(void) {
    memset(px_pk_led, 0, sizeof(px_pk_led));
    for (uint8_t r = 0; r < MATRIX_ROWS; r++)
        for (uint8_t c = 0; c < MATRIX_COLS; c++) {
            uint8_t led = g_led_config.matrix_co[r][c];
            if (led < RGB_MATRIX_LED_COUNT) px_pk_led[led] = px_pk_get((uint8_t)(r * 8 + c));
        }
}
static void px_pk_save(void) {
    uint8_t b[60] = {PX_PK_MAGIC, px_pk_valid ? 1 : 2};
    for (uint8_t i = 0; i < 8; i++) { b[2 + i * 2] = (uint8_t)(px_pk_pal[i] & 0xFF); b[3 + i * 2] = (uint8_t)(px_pk_pal[i] >> 8); }
    memcpy(b + 18, px_pk_map, PX_PK_MAP_BYTES);
    eeprom_update_block(b, PX_PK_ADDR, sizeof(b));
}
static void px_pk_load(void) {
    uint8_t b[60];
    eeprom_read_block(b, PX_PK_ADDR, sizeof(b));
    if (b[0] == PX_PK_MAGIC && (b[1] == 1 || b[1] == 2)) {
        for (uint8_t i = 0; i < 8; i++) px_pk_pal[i] = (uint16_t)(b[2 + i * 2] | (b[3 + i * 2] << 8));
        memcpy(px_pk_map, b + 18, PX_PK_MAP_BYTES);
        px_pk_valid = b[1] == 1;
        px_pk_rebuild();
    }
}

/* ---- Aktionstasten: QK_USER_0..15 melden sich bei der App (0x50) und tun sonst nichts ---- */
static void px_action_send(uint8_t n, bool pressed) {
    uint8_t buf[32] = {0};
    buf[0] = 0x50; buf[1] = n; buf[2] = pressed ? 1 : 0;
    raw_hid_send(buf, sizeof(buf));
}

/* ---- Basislicht (0x41): [0x41, 0, an, h, s, v] setzt und speichert; [0x41, 1] liest -> data[2..5] ---- */
px_base_t px_base = {false, 0, 0, 120};
#define PX_EEPROM_ADDR ((void *)(uintptr_t)(TOTAL_EEPROM_BYTE_COUNT - 8))
#define PX_MAGIC 0xB5
static void px_base_save(void) {
    uint8_t b[8] = {PX_MAGIC, 1, px_base.on, px_base.h, px_base.s, px_base.v, 0, 0};
    eeprom_update_block(b, PX_EEPROM_ADDR, sizeof(b));
}
void keyboard_post_init_user(void) {
    uint8_t b[8];
    eeprom_read_block(b, PX_EEPROM_ADDR, sizeof(b));
    if (b[0] == PX_MAGIC && b[1] == 1) { px_base.on = b[2] != 0; px_base.h = b[3]; px_base.s = b[4]; px_base.v = b[5]; }
    px_loop_load();
    px_pk_load();
}

bool via_command_kb(uint8_t *data, uint8_t length) {
    switch (data[0]) {
        case 0x0B:
            bootloader_jump();
            return true;
        case 0x43:
            switch (data[1]) {
                case 0: for (uint8_t i = 0; i < 8; i++) px_pk_pal[i] = (uint16_t)(data[2 + i * 2] | (data[3 + i * 2] << 8)); break;
                case 1: { uint8_t off = data[2], n = data[3]; if (n <= 24 && (uint16_t)off + n <= PX_PK_MAP_BYTES) memcpy(px_pk_map + off, data + 4, n); break; }
                case 2: px_pk_valid = data[2] != 0; px_pk_rebuild(); break;
                case 5: px_pk_save(); break;
                case 3: data[2] = px_pk_valid; for (uint8_t i = 0; i < 8; i++) { data[3 + i * 2] = (uint8_t)(px_pk_pal[i] & 0xFF); data[4 + i * 2] = (uint8_t)(px_pk_pal[i] >> 8); } break;
                case 4: { uint8_t off = data[2], n = data[3]; if (n <= 24 && (uint16_t)off + n <= PX_PK_MAP_BYTES) memcpy(data + 4, px_pk_map + off, n); break; }
                default: break;
            }
            raw_hid_send(data, length);
            return true;
        case 0x42: /* Makro-Schleifen: [0x42, 0, 16 Bytes] setzt und speichert, [0x42, 1] liest -> data[2..17] */
            if (data[1] == 0) {
                memcpy(px_macro_cfg, data + 2, 16);
                px_loop_fix();
                px_loop.active = false;
                px_loop_save();
            }
            memcpy(data + 2, px_macro_cfg, 16);
            raw_hid_send(data, length);
            return true;
        case 0x41:
            if (data[1] == 0) {
                px_base.on = data[2] != 0; px_base.h = data[3]; px_base.s = data[4]; px_base.v = data[5];
                px_base_save();
            }
            data[2] = px_base.on; data[3] = px_base.h; data[4] = px_base.s; data[5] = px_base.v;
            raw_hid_send(data, length);
            return true;
        case 0x40: {
            if (data[1] == 1) {
                memset(ind_on, 0, sizeof(ind_on));
            } else {
                for (uint8_t o = 2; (uint8_t)(o + 4) < length; o += 5) {
                    uint8_t row = data[o], col = data[o + 1];
                    if (row == 0xFF) break;
                    if (row >= MATRIX_ROWS || col >= MATRIX_COLS) continue;
                    uint8_t led = g_led_config.matrix_co[row][col];
                    if (led >= RGB_MATRIX_LED_COUNT) continue;
                    uint8_t r = data[o + 2], g = data[o + 3], b = data[o + 4];
                    if (!(r | g | b)) {
                        ind_on[led] = false;
                    } else {
                        ind_rgb[led][0] = r; ind_rgb[led][1] = g; ind_rgb[led][2] = b; ind_on[led] = true;
                    }
                }
            }
            ind_last = timer_read32() | 1; // nie 0
            raw_hid_send(data, length);
            return true;
        }
    }
    return false;
}

bool rgb_matrix_indicators_advanced_user(uint8_t led_min, uint8_t led_max) {
    if (ind_last && timer_elapsed32(ind_last) > IND_TIMEOUT_MS) {
        memset(ind_on, 0, sizeof(ind_on));
        ind_last = 0;
    }
    for (uint8_t i = led_min; i < led_max; i++) {
        if (ind_on[i]) rgb_matrix_set_color(i, ind_rgb[i][0], ind_rgb[i][1], ind_rgb[i][2]);
    }
    led_t leds = host_keyboard_led_state();
    uint8_t cl = g_led_config.matrix_co[CAPS_ROW][CAPS_COL];
    uint8_t nl = g_led_config.matrix_co[NUM_ROW][NUM_COL];
    if (leds.caps_lock && cl >= led_min && cl < led_max) rgb_matrix_set_color(cl, 255, 255, 255);
    if (!leds.num_lock && nl >= led_min && nl < led_max) rgb_matrix_set_color(nl, 255, 110, 0);
    return true;
}
