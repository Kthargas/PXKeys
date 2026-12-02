/* PXKeys: Effekte mit frei wählbarem Basislicht.
 *   Hauptfarbe (Farbton, Sättigung, Helligkeit)  = Farbe der Reaktion
 *   px_base (App: Basislicht)                    = Farbe, die ohne Tastendruck leuchtet (oder aus)
 * Die Effekt-IDs ergeben sich aus der Reihenfolge hier, nach den eingebauten Effekten (ab 45). */
RGB_MATRIX_EFFECT(PX_BASE_REACT)     /* 45 Taste blitzt auf und verblasst */
RGB_MATRIX_EFFECT(PX_BASE_WAVE)      /* 46 Ring wandert von der Taste nach außen */
RGB_MATRIX_EFFECT(PX_BASE_AFTERGLOW) /* 47 Taste leuchtet lange nach */
RGB_MATRIX_EFFECT(PX_BASE_SPLASH)    /* 48 gefüllter Splash, mehrere gleichzeitig */
RGB_MATRIX_EFFECT(PX_BASE_WIDE)      /* 49 weicher Lichtfleck um die Taste */
RGB_MATRIX_EFFECT(PX_BASE_CROSS)     /* 50 Kreuz aus Zeile und Spalte */
RGB_MATRIX_EFFECT(PX_BASE_DIAMOND)   /* 51 Raute wandert nach außen */
RGB_MATRIX_EFFECT(PX_BASE_HEAT)      /* 52 Heatmap: oft getippte Tasten glühen */
RGB_MATRIX_EFFECT(PX_BASE_RAINBOW)   /* 53 Ring in Regenbogenfarben */
RGB_MATRIX_EFFECT(PX_BASE_SPARKLE)   /* 54 zufällige Funken, ganz ohne Tastendruck */
RGB_MATRIX_EFFECT(PX_BASE_SCANNER)   /* 55 Lichtbalken pendelt hin und her */
RGB_MATRIX_EFFECT(PX_BASE_BREATHE)   /* 56 Basislicht atmet, Tastendruck blitzt */
RGB_MATRIX_EFFECT(PX_CUSTOM_STATIC)  /* 57 Eigene Farben pro Taste */
RGB_MATRIX_EFFECT(PX_CUSTOM_REACT)   /* 58 Eigene Farben, Tastendruck blitzt in der Hauptfarbe */

#ifdef RGB_MATRIX_CUSTOM_EFFECT_IMPLS
#    include "px_base.h"

static RGB px_mix(RGB a, RGB b, uint8_t t) { /* t = 0 -> a, t = 255 -> b */
    RGB o;
    o.r = (uint8_t)(((uint16_t)a.r * (255 - t) + (uint16_t)b.r * t) / 255);
    o.g = (uint8_t)(((uint16_t)a.g * (255 - t) + (uint16_t)b.g * t) / 255);
    o.b = (uint8_t)(((uint16_t)a.b * (255 - t) + (uint16_t)b.b * t) / 255);
    return o;
}

static RGB px_base_rgb(void) {
    RGB c = {0, 0, 0};
    if (px_base.on) {
        HSV h = {px_base.h, px_base.s, scale8(px_base.v, rgb_matrix_config.hsv.v)};
        c     = rgb_matrix_hsv_to_rgb(h);
    }
    return c;
}

static uint8_t px_fade(uint16_t tick, uint16_t life) { return tick >= life ? 0 : (uint8_t)(255 - ((uint32_t)tick * 255) / life); }

/* ---- Tastendruck-Effekte: Stärke der Reaktion (0..255) einer einzelnen Taste ---- */
static uint8_t px_hit_amp(uint8_t led, uint8_t slow) {
    uint16_t max_tick = 65535 / qadd8(rgb_matrix_config.speed, 1);
    uint16_t tick     = max_tick;
    for (int8_t j = g_last_hit_tracker.count - 1; j >= 0; j--) {
        if (g_last_hit_tracker.index[j] == led && g_last_hit_tracker.tick[j] < tick) {
            tick = g_last_hit_tracker.tick[j];
            break;
        }
    }
    uint16_t offset = scale16by8(tick, (uint8_t)(qadd8(rgb_matrix_config.speed, 1) / slow + 1));
    return offset >= 255 ? 0 : (uint8_t)(255 - offset);
}

static bool px_runner_flash(effect_params_t *params, uint8_t slow) {
    RGB_MATRIX_USE_LIMITS(led_min, led_max);
    RGB base  = px_base_rgb();
    RGB react = rgb_matrix_hsv_to_rgb(rgb_matrix_config.hsv);
    for (uint8_t i = led_min; i < led_max; i++) {
        RGB_MATRIX_TEST_LED_FLAGS();
        RGB c = px_mix(base, react, px_hit_amp(i, slow));
        rgb_matrix_set_color(i, c.r, c.g, c.b);
    }
    return rgb_matrix_check_finished_leds(led_max);
}

/* ---- Mehrfach-Treffer-Effekte: fn berechnet die Stärke einer Taste zu einem Treffer (dx, dy in LED-Einheiten, tick) ---- */
typedef uint8_t (*px_hit_fn)(int16_t dx, int16_t dy, uint16_t tick, uint8_t *hue);

static bool px_runner_hits(effect_params_t *params, px_hit_fn fn, bool use_hue) {
    RGB_MATRIX_USE_LIMITS(led_min, led_max);
    RGB     base  = px_base_rgb();
    RGB     react = rgb_matrix_hsv_to_rgb(rgb_matrix_config.hsv);
    uint8_t spd   = qadd8(rgb_matrix_config.speed, 1);
    for (uint8_t i = led_min; i < led_max; i++) {
        RGB_MATRIX_TEST_LED_FLAGS();
        uint8_t amp = 0, hue = 0;
        for (uint8_t j = 0; j < g_last_hit_tracker.count; j++) {
            uint16_t tick = scale16by8(g_last_hit_tracker.tick[j], spd);
            if (tick > 700) continue;
            int16_t dx = (int16_t)g_led_config.point[i].x - (int16_t)g_last_hit_tracker.x[j];
            int16_t dy = (int16_t)g_led_config.point[i].y - (int16_t)g_last_hit_tracker.y[j];
            uint8_t h  = 0;
            uint8_t a  = fn(dx, dy, tick, &h);
            if (a > amp) { amp = a; hue = h; }
        }
        RGB src = react;
        if (use_hue && amp) {
            HSV hv = {hue, 255, rgb_matrix_config.hsv.v};
            src    = rgb_matrix_hsv_to_rgb(hv);
        }
        RGB c = px_mix(base, src, amp);
        rgb_matrix_set_color(i, c.r, c.g, c.b);
    }
    return rgb_matrix_check_finished_leds(led_max);
}

static int16_t px_abs(int16_t v) { return v < 0 ? -v : v; }
static uint8_t px_dist(int16_t dx, int16_t dy) { return sqrt16((uint16_t)(dx * dx + dy * dy)); }

static uint8_t px_fn_wave(int16_t dx, int16_t dy, uint16_t tick, uint8_t *hue) {
    int16_t diff = px_abs((int16_t)px_dist(dx, dy) - (int16_t)(tick >> 1));
    if (diff >= 28) return 0;
    return scale8((uint8_t)(255 - (diff * 255) / 28), px_fade(tick, 400));
}
static uint8_t px_fn_rainbow(int16_t dx, int16_t dy, uint16_t tick, uint8_t *hue) {
    uint8_t d = px_dist(dx, dy);
    *hue      = (uint8_t)(d * 3 + (tick >> 1));
    return px_fn_wave(dx, dy, tick, hue);
}
static uint8_t px_fn_splash(int16_t dx, int16_t dy, uint16_t tick, uint8_t *hue) {
    int16_t  d    = px_dist(dx, dy);
    int16_t  r    = (int16_t)(tick >> 1);
    uint8_t  fade = px_fade(tick, 500);
    if (d <= r) return fade;
    if (d <= r + 10) return scale8(fade, (uint8_t)(((r + 10 - d) * 255) / 10));
    return 0;
}
static uint8_t px_fn_wide(int16_t dx, int16_t dy, uint16_t tick, uint8_t *hue) {
    uint8_t d = px_dist(dx, dy);
    if (d >= 30) return 0;
    return scale8((uint8_t)(255 - (d * 255) / 30), px_fade(tick, 450));
}
static uint8_t px_fn_cross(int16_t dx, int16_t dy, uint16_t tick, uint8_t *hue) {
    int16_t adx = px_abs(dx), ady = px_abs(dy), ext = (int16_t)(tick >> 1) + 12;
    bool    col = adx < 7 && ady <= ext, row = ady < 6 && adx <= ext;
    if (!col && !row) return 0;
    int16_t far = col ? ady : adx;
    return scale8((uint8_t)(255 - (far * 160) / (ext + 1)), px_fade(tick, 450));
}
static uint8_t px_fn_diamond(int16_t dx, int16_t dy, uint16_t tick, uint8_t *hue) {
    int16_t diff = px_abs(px_abs(dx) + px_abs(dy) - (int16_t)(tick >> 1));
    if (diff >= 24) return 0;
    return scale8((uint8_t)(255 - (diff * 255) / 24), px_fade(tick, 420));
}

static bool PX_BASE_REACT(effect_params_t *params) { return px_runner_flash(params, 1); }
static bool PX_BASE_AFTERGLOW(effect_params_t *params) { return px_runner_flash(params, 4); }
static bool PX_BASE_WAVE(effect_params_t *params) { return px_runner_hits(params, px_fn_wave, false); }
static bool PX_BASE_SPLASH(effect_params_t *params) { return px_runner_hits(params, px_fn_splash, false); }
static bool PX_BASE_WIDE(effect_params_t *params) { return px_runner_hits(params, px_fn_wide, false); }
static bool PX_BASE_CROSS(effect_params_t *params) { return px_runner_hits(params, px_fn_cross, false); }
static bool PX_BASE_DIAMOND(effect_params_t *params) { return px_runner_hits(params, px_fn_diamond, false); }
static bool PX_BASE_RAINBOW(effect_params_t *params) { return px_runner_hits(params, px_fn_rainbow, true); }

/* ---- Heatmap: px_heat[] wird in keymap.c bei jedem Tastendruck erhöht und kühlt langsam ab ---- */
static bool PX_BASE_HEAT(effect_params_t *params) {
    RGB_MATRIX_USE_LIMITS(led_min, led_max);
    RGB base  = px_base_rgb();
    RGB react = rgb_matrix_hsv_to_rgb(rgb_matrix_config.hsv);
    for (uint8_t i = led_min; i < led_max; i++) {
        RGB_MATRIX_TEST_LED_FLAGS();
        RGB c = px_mix(base, react, px_heat[i]);
        rgb_matrix_set_color(i, c.r, c.g, c.b);
    }
    return rgb_matrix_check_finished_leds(led_max);
}

/* ---- Funken: zufällige Tasten funkeln von selbst ---- */
static bool PX_BASE_SPARKLE(effect_params_t *params) {
    RGB_MATRIX_USE_LIMITS(led_min, led_max);
    RGB      base  = px_base_rgb();
    RGB      react = rgb_matrix_hsv_to_rgb(rgb_matrix_config.hsv);
    uint32_t t     = ((uint32_t)g_rgb_timer * qadd8(rgb_matrix_config.speed, 1)) >> 7;
    for (uint8_t i = led_min; i < led_max; i++) {
        RGB_MATRIX_TEST_LED_FLAGS();
        uint32_t x   = t + (uint32_t)i * 733u;
        uint16_t ph  = (uint16_t)(x & 1023u);
        uint32_t cyc = x >> 10;
        bool     on  = ((((cyc * 2654435761u) ^ ((uint32_t)i * 40503u)) >> 11) & 3u) == 0u;
        uint8_t  amp = (on && ph < 255) ? (uint8_t)(255 - ph) : 0;
        RGB      c   = px_mix(base, react, amp);
        rgb_matrix_set_color(i, c.r, c.g, c.b);
    }
    return rgb_matrix_check_finished_leds(led_max);
}

/* ---- Scanner: Lichtbalken pendelt von links nach rechts ---- */
static bool PX_BASE_SCANNER(effect_params_t *params) {
    RGB_MATRIX_USE_LIMITS(led_min, led_max);
    RGB      base  = px_base_rgb();
    RGB      react = rgb_matrix_hsv_to_rgb(rgb_matrix_config.hsv);
    uint16_t m     = (uint16_t)((((uint32_t)g_rgb_timer * qadd8(rgb_matrix_config.speed, 1)) >> 8) % 1000u);
    int16_t  pos   = (int16_t)((m < 500 ? m : 1000 - m) * 224 / 500);
    for (uint8_t i = led_min; i < led_max; i++) {
        RGB_MATRIX_TEST_LED_FLAGS();
        int16_t d   = px_abs((int16_t)g_led_config.point[i].x - pos);
        uint8_t amp = d < 28 ? (uint8_t)(255 - (d * 255) / 28) : 0;
        RGB     c   = px_mix(base, react, amp);
        rgb_matrix_set_color(i, c.r, c.g, c.b);
    }
    return rgb_matrix_check_finished_leds(led_max);
}

/* ---- Atmen: Basislicht pulsiert sanft, Tastendrücke blitzen darüber ---- */
static bool PX_BASE_BREATHE(effect_params_t *params) {
    RGB_MATRIX_USE_LIMITS(led_min, led_max);
    RGB      base  = px_base_rgb();
    RGB      react = rgb_matrix_hsv_to_rgb(rgb_matrix_config.hsv);
    uint16_t t     = (uint16_t)(((uint32_t)g_rgb_timer * qadd8(rgb_matrix_config.speed, 1)) >> 9);
    uint8_t  k     = (uint8_t)(90 + (((uint16_t)sin8((uint8_t)t) * 165) >> 8));
    RGB      b     = {scale8(base.r, k), scale8(base.g, k), scale8(base.b, k)};
    for (uint8_t i = led_min; i < led_max; i++) {
        RGB_MATRIX_TEST_LED_FLAGS();
        RGB c = px_mix(b, react, px_hit_amp(i, 1));
        rgb_matrix_set_color(i, c.r, c.g, c.b);
    }
    return rgb_matrix_check_finished_leds(led_max);
}

/* ---- Eigene Farben pro Taste (App: Bereich Farben) ---- */
static RGB px_pk_rgb(uint8_t led) {
    uint16_t c = px_pk_pal[px_pk_led[led] & 7];
    uint8_t  r = (c >> 11) & 31, g = (c >> 5) & 63, b = c & 31;
    RGB      o = {(uint8_t)((r << 3) | (r >> 2)), (uint8_t)((g << 2) | (g >> 4)), (uint8_t)((b << 3) | (b >> 2))};
    uint8_t  v = rgb_matrix_config.hsv.v;
    o.r = scale8(o.r, v); o.g = scale8(o.g, v); o.b = scale8(o.b, v);
    return o;
}
static bool px_pk_runner(effect_params_t *params, bool react_on) {
    RGB_MATRIX_USE_LIMITS(led_min, led_max);
    RGB base  = px_base_rgb();
    RGB react = rgb_matrix_hsv_to_rgb(rgb_matrix_config.hsv);
    for (uint8_t i = led_min; i < led_max; i++) {
        RGB_MATRIX_TEST_LED_FLAGS();
        RGB c = px_pk_valid ? px_pk_rgb(i) : base;
        if (react_on) c = px_mix(c, react, px_hit_amp(i, 1));
        rgb_matrix_set_color(i, c.r, c.g, c.b);
    }
    return rgb_matrix_check_finished_leds(led_max);
}
static bool PX_CUSTOM_STATIC(effect_params_t *params) { return px_pk_runner(params, false); }
static bool PX_CUSTOM_REACT(effect_params_t *params) { return px_pk_runner(params, true); }
#endif
