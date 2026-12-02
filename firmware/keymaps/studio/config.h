#pragma once

/* Anzahl der Layer, die zur Laufzeit per App editierbar sind.
 * Der Tastatur-EEPROM ist klein (wear-leveling, 2 KB Backing) – 3 Layer passen sicher.
 * Wenn der Build mit mehr Layern funktioniert, kannst du das erhöhen
 * (und LAYER_COUNT in src/config.js der App mit anpassen). */
#define DYNAMIC_KEYMAP_LAYER_COUNT 3

/* Erlaubt der App, die Schaltmatrix auszulesen (Tastentest direkt von der Hardware).
 * Nebenwirkung laut QMK: Programme mit Zugriff auf die Raw-HID-Schnittstelle
 * könnten Tastendrücke mitlesen. Für einen privaten Rechner unkritisch;
 * wer das nicht will, entfernt die Zeile (der Tastentest nutzt dann System-Ereignisse). */
#define VIA_INSECURE

/* Firmware-Version, die die App ausliest (bei jeder Änderung erhöhen, auch in src/config.js) */
#define VIA_FIRMWARE_VERSION 0x00000007

/* Erlaubt "EEPROM zurücksetzen" aus der App */
#define VIA_EEPROM_ALLOW_RESET

/* Die letzten 86 Bytes des EEPROM gehören PXKeys (Basislicht, Makro-Schleifen, Farben pro Taste). Der Makro-Speicher endet davor. */
#define DYNAMIC_KEYMAP_EEPROM_MAX_ADDR (TOTAL_EEPROM_BYTE_COUNT - 87)
