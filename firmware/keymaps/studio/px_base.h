#pragma once
#include <stdbool.h>
#include <stdint.h>

/* Basislicht für die PXKeys-Effekte "Basis + …": leuchtet dauerhaft, die Reaktion auf Tastendrücke kommt darüber. */
typedef struct {
    bool    on;
    uint8_t h, s, v; // Farbe; v = Helligkeit relativ zur globalen Helligkeit
} px_base_t;

extern px_base_t px_base;

/* Heatmap: Wärme je LED (0..255), wird bei Tastendrücken erhöht und kühlt ab (keymap.c) */
extern uint8_t px_heat[];

/* Eigene Farben pro Taste: 8 Farben (RGB565) + Palettenplatz je LED (0..7), gültig wenn px_pk_valid */
extern bool     px_pk_valid;
extern uint16_t px_pk_pal[8];
extern uint8_t  px_pk_led[];
