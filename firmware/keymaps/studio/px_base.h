#pragma once
#include <stdbool.h>
#include <stdint.h>

/* Base light for the PXKeys effects "Base + …": shines permanently, the reaction to key presses comes on top. */
typedef struct {
    bool    on;
    uint8_t h, s, v; // color; v = brightness relative to the global brightness
} px_base_t;

extern px_base_t px_base;

/* Heatmap: heat per LED (0..255), raised on key presses and cooling down (keymap.c) */
extern uint8_t px_heat[];

/* Custom colors per key: 8 colors (RGB565) + palette slot per LED (0..7), valid when px_pk_valid */
extern bool     px_pk_valid;
extern uint16_t px_pk_pal[8];
extern uint8_t  px_pk_led[];
