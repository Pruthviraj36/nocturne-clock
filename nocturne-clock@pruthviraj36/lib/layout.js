import {DESIGN} from './design.js';

/**
 * Card sizes and positions on a monitor of the given size in logical pixels.
 * Two full-size cards (hours, minutes); with `seconds`, a third card scaled by
 * DESIGN.SECONDS_SCALE, bottom-aligned with the others.
 * Each card is {x, y, size}; cardSize is the edge of a full-size card.
 */
export function clockLayout(monitorWidth, monitorHeight, seconds = false) {
    const secondsScale = seconds ? DESIGN.SECONDS_SCALE : 0;
    // row width measured in full card widths
    const rowUnits = 2 + DESIGN.GAP + (seconds ? DESIGN.GAP + secondsScale : 0);
    const cardSize = Math.floor(Math.min(
        (monitorWidth * DESIGN.CLOCK_W_FRAC) / rowUnits,
        monitorHeight * DESIGN.CLOCK_H_FRAC));
    const gap = Math.round(cardSize * DESIGN.GAP);
    const secondsSize = Math.round(cardSize * secondsScale);
    const rowWidth = 2 * cardSize + gap + (seconds ? gap + secondsSize : 0);
    const left = Math.round((monitorWidth - rowWidth) / 2);
    const top = Math.round((monitorHeight - cardSize) / 2);

    const cards = [
        {x: left, y: top, size: cardSize},
        {x: left + cardSize + gap, y: top, size: cardSize},
    ];
    if (seconds) {
        cards.push({
            x: left + 2 * (cardSize + gap),
            y: top + cardSize - secondsSize,
            size: secondsSize,
        });
    }
    return {cardSize, gap, cards};
}
