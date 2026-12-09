import {DESIGN} from './design.js';

/**
 * Card sizes and positions on a monitor of W x H logical pixels.
 * Two full-size cards (hours, minutes); with `seconds`, a third card scaled by
 * DESIGN.SECONDS_SCALE, bottom-aligned with the others.
 * Each card is {x, y, size}. S is the full card size.
 */
export function clockLayout(W, H, seconds = false) {
    const k = seconds ? DESIGN.SECONDS_SCALE : 0;
    const units = 2 + DESIGN.GAP + (seconds ? DESIGN.GAP + k : 0);   // row width in S
    const S = Math.floor(Math.min((W * DESIGN.CLOCK_W_FRAC) / units, H * DESIGN.CLOCK_H_FRAC));
    const gap = Math.round(S * DESIGN.GAP);
    const small = Math.round(S * k);
    const total = 2 * S + gap + (seconds ? gap + small : 0);
    const x0 = Math.round((W - total) / 2);
    const y0 = Math.round((H - S) / 2);
    const cards = [{x: x0, y: y0, size: S}, {x: x0 + S + gap, y: y0, size: S}];
    if (seconds)
        cards.push({x: x0 + 2 * (S + gap), y: y0 + S - small, size: small});
    return {S, gap, cards};
}
