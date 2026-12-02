#pragma once

/* Number of layers that can be edited at runtime via the app.
 * The keyboard EEPROM is small (wear leveling, 2 KB backing) – 3 layers fit safely.
 * If the build works with more layers, you can increase this
 * (and adjust LAYER_COUNT in the app's src/config.js to match). */
#define DYNAMIC_KEYMAP_LAYER_COUNT 3

/* Allows the app to read the switch matrix (key test straight from the hardware).
 * Side effect according to QMK: programs with access to the raw HID interface
 * could read key presses. Uncritical on a private computer;
 * if you don't want that, remove the line (the key test then uses system events). */
#define VIA_INSECURE

/* Firmware version read by the app (increase on every change, also in resources/firmware/manifest.json) */
#define VIA_FIRMWARE_VERSION 0x00000007

/* Allows "reset EEPROM" from the app */
#define VIA_EEPROM_ALLOW_RESET

/* The last 86 bytes of the EEPROM belong to PXKeys (base light, macro loops, colors per key). The macro memory ends before that. */
#define DYNAMIC_KEYMAP_EEPROM_MAX_ADDR (TOTAL_EEPROM_BYTE_COUNT - 87)
