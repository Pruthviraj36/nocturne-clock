import {DESIGN} from './design.js';
import {GLYPHS, CAP_HEIGHT, LABEL_TRACK, LABEL_STRETCH} from './glyphs.js';

/** Flat [x, y, ...] polygon of a rounded rectangle. */
export function roundedRect(left, top, width, height, radius, segments = 16) {
    const points = [];
    const addCorner = (centerX, centerY, startAngle) => {
        for (let step = 0; step <= segments; step++) {
            const angle = startAngle + (Math.PI / 2) * (step / segments);
            points.push(centerX + radius * Math.cos(angle), centerY + radius * Math.sin(angle));
        }
    };
    addCorner(left + width - radius, top + radius, -Math.PI / 2);
    addCorner(left + width - radius, top + height - radius, 0);
    addCorner(left + radius, top + height - radius, Math.PI / 2);
    addCorner(left + radius, top + radius, Math.PI);
    return points;
}

/** Scale and move glyph contours from font units into card pixels. */
function placeContours(contours, scaleX, scaleY, offsetX, offsetY) {
    return contours.map(contour => {
        const placed = new Array(contour.length);
        for (let index = 0; index < contour.length; index += 2) {
            placed[index] = offsetX + contour[index] * scaleX;
            placed[index + 1] = offsetY + contour[index + 1] * scaleY;
        }
        return placed;
    });
}

/** Copy of a contour moved horizontally by deltaX. */
function shiftContour(contour, deltaX) {
    const shifted = new Array(contour.length);
    for (let index = 0; index < contour.length; index += 2) {
        shifted[index] = contour[index] + deltaX;
        shifted[index + 1] = contour[index + 1];
    }
    return shifted;
}

/**
 * Digits of a card, centred (by ink) in a square card. Glyphs are spaced by
 * their ink, not their advance, so every pair sits DIGIT_GAP apart (wide pairs
 * like "48" or "44" used to collide with plain negative tracking).
 */
export function layoutDigits(text, cardSize) {
    const digitHeight = DESIGN.DIGIT_H * cardSize;
    let pen = 0;
    let previousInkRight = null;
    let inkLeft = Infinity, inkRight = -Infinity;
    const placed = [];

    for (const character of text) {
        const glyph = GLYPHS[character];
        if (!glyph)
            continue;
        if (previousInkRight !== null)
            pen = previousInkRight + DESIGN.DIGIT_GAP - glyph.bbox[0];
        placed.push({glyph, pen});
        inkLeft = Math.min(inkLeft, pen + glyph.bbox[0]);
        inkRight = Math.max(inkRight, pen + glyph.bbox[2]);
        previousInkRight = pen + glyph.bbox[2];
    }

    const offsetX = cardSize / 2 - ((inkLeft + inkRight) / 2) * digitHeight;
    const offsetY = DESIGN.DIGIT_TOP * cardSize;
    const contours = [];
    for (const {glyph, pen: glyphPen} of placed) {
        const shifted = glyph.contours.map(contour => shiftContour(contour, glyphPen));
        contours.push(...placeContours(shifted, digitHeight, digitHeight, offsetX, offsetY));
    }
    return contours;
}

/** "AM"/"PM" label at the top-left of the card. */
export function layoutLabel(text, cardSize) {
    if (!text)
        return [];
    const scale = (DESIGN.LABEL_CAP * cardSize) / CAP_HEIGHT;   // px per font unit
    let pen = 0;
    let inkLeft = Infinity;
    const placed = [];

    for (const character of text) {
        const glyph = GLYPHS[character];
        if (!glyph)
            continue;
        placed.push({glyph, pen});
        inkLeft = Math.min(inkLeft, pen + glyph.bbox[0]);
        pen += glyph.adv + LABEL_TRACK * CAP_HEIGHT;
    }

    const capTop = GLYPHS.M.bbox[1];
    const scaleX = scale * LABEL_STRETCH;
    const offsetX = DESIGN.LABEL_X * cardSize - inkLeft * scaleX;
    const offsetY = DESIGN.LABEL_TOP * cardSize - capTop * scale;
    const contours = [];
    for (const {glyph, pen: glyphPen} of placed) {
        const shifted = glyph.contours.map(contour => shiftContour(contour, glyphPen));
        contours.push(...placeContours(shifted, scaleX, scale, offsetX, offsetY));
    }
    return contours;
}

/** Leftmost x of any ink between bandTop and bandBottom (edges clipped to the band). */
export function minXInBand(polygons, bandTop, bandBottom) {
    let minX = Infinity;
    for (const polygon of polygons) {
        const length = polygon.length;
        for (let index = 0; index < length; index += 2) {
            const next = (index + 2) % length;
            let startX = polygon[index], startY = polygon[index + 1];
            let endX = polygon[next], endY = polygon[next + 1];
            if (startY > endY)
                [startX, startY, endX, endY] = [endX, endY, startX, startY];
            if (endY < bandTop || startY > bandBottom)
                continue;
            const enterT = startY < bandTop ? (bandTop - startY) / (endY - startY) : 0;
            const exitT = endY > bandBottom ? (bandBottom - startY) / (endY - startY) : 1;
            minX = Math.min(minX,
                startX + (endX - startX) * enterT,
                startX + (endX - startX) * exitT);
        }
    }
    return minX;
}

/**
 * The "1" in Oswald has a long left flag that runs into the AM/PM label on
 * 10, 11 and 12. Nudge the digits right just enough to clear it, as long as a
 * minimum right margin survives. Digits that don't collide (e.g. "9") stay put.
 */
function clearLabel(digits, label, cardSize) {
    if (!label.length || !digits.length)
        return digits;

    const clearance = 0.022 * cardSize;
    let labelTop = Infinity, labelBottom = -Infinity, labelRight = -Infinity;
    for (const polygon of label) {
        for (let index = 0; index < polygon.length; index += 2) {
            labelRight = Math.max(labelRight, polygon[index]);
            labelTop = Math.min(labelTop, polygon[index + 1]);
            labelBottom = Math.max(labelBottom, polygon[index + 1]);
        }
    }

    const digitsLeft = minXInBand(digits, labelTop - clearance, labelBottom + clearance);
    const overlap = labelRight + clearance - digitsLeft;
    if (!(overlap > 0))
        return digits;

    let digitsRight = -Infinity;
    for (const polygon of digits) {
        for (let index = 0; index < polygon.length; index += 2)
            digitsRight = Math.max(digitsRight, polygon[index]);
    }
    const roomOnRight = Math.max(0, cardSize * (1 - 0.045) - digitsRight);
    const nudge = Math.min(overlap, roomOnRight);
    return digits.map(polygon => shiftContour(polygon, nudge));
}

const shapeCache = new Map();

/** Polygons (px, card space) for one face; cached per size. */
export function faceShape(face, cardSize) {
    const key = `${cardSize}|${face.text}|${face.label}`;
    let shape = shapeCache.get(key);
    if (!shape) {
        if (shapeCache.size > 200)
            shapeCache.clear();
        const label = layoutLabel(face.label, cardSize);
        shape = {
            card: roundedRect(0, 0, cardSize, cardSize, DESIGN.RADIUS * cardSize),
            digits: clearLabel(layoutDigits(face.text, cardSize), label, cardSize),
            label,
        };
        shapeCache.set(key, shape);
    }
    return shape;
}
