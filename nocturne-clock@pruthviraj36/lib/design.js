// Proportions measured from the fliqlo.com screenshot (card edge S = 447 px,
// screen 985x556). Everything is a fraction of S unless noted.
export const DESIGN = {
    // colours, 0..1
    CARD: [22 / 255, 22 / 255, 22 / 255],
    INK: [184 / 255, 184 / 255, 184 / 255],

    // screen layout: N square cards in a row, kept off the screen edges.
    // The whole row is at most CLOCK_W_FRAC of the monitor width and the cards
    // at most CLOCK_H_FRAC of its height (whichever limits first).
    CLOCK_W_FRAC: 0.59,
    CLOCK_H_FRAC: 0.50,
    GAP: 0.0828,           // between cards, of S
    SECONDS_SCALE: 0.5,    // seconds card size, of S

    // card
    RADIUS: 0.085,
    HINGE: 0.010,          // black gap between the two halves

    // digits
    DIGIT_TOP: 0.1186,
    DIGIT_H: 0.7696,
    DIGIT_GAP: 0.0523,     // ink-to-ink gap between two digits, of digit height

    // AM / PM label (top-left of the hours card)
    LABEL_X: 0.065,
    LABEL_TOP: 0.132,
    LABEL_CAP: 0.0738,

    // flip look
    CAMERA: 2.6,           // camera distance in card widths (bigger = flatter)
    SHADE: 0.5,            // max shadow cast on the static halves
    LEAF_DIM: 0.4,         // how much the leaf darkens as it turns
};

// flip motion (ms / degrees)
export const MOTION = {
    DURATION: 480,
    FALL_FRACTION: 0.72,   // share of the duration spent falling
    FALL_EXPONENT: 1.8,    // >1 = released from rest, accelerating
    BOUNCE_DEG: 4,         // rebound off the stop
};
