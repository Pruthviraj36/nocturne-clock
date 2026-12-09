import {DESIGN} from './design.js';
import {GLYPHS, CAP_HEIGHT, LABEL_TRACK, LABEL_STRETCH} from './glyphs.js';

/** Flat [x,y,...] polygon of a rounded rectangle. */
export function roundedRect(x, y, w, h, r, seg = 16) {
    const p = [];
    const corner = (cx, cy, a0) => {
        for (let i = 0; i <= seg; i++) {
            const a = a0 + (Math.PI / 2) * (i / seg);
            p.push(cx + r * Math.cos(a), cy + r * Math.sin(a));
        }
    };
    corner(x + w - r, y + r, -Math.PI / 2);
    corner(x + w - r, y + h - r, 0);
    corner(x + r, y + h - r, Math.PI / 2);
    corner(x + r, y + r, Math.PI);
    return p;
}

function place(contours, sx, sy, ox, oy) {
    return contours.map(c => {
        const out = new Array(c.length);
        for (let i = 0; i < c.length; i += 2) {
            out[i] = ox + c[i] * sx;
            out[i + 1] = oy + c[i + 1] * sy;
        }
        return out;
    });
}

/**
 * Digits of a card, centred (by ink) in an S x S card. Glyphs are spaced by
 * their ink, not their advance, so every pair sits DIGIT_GAP apart (wide pairs
 * like "48" or "44" used to collide with plain negative tracking).
 */
export function layoutDigits(text, S) {
    const H = DESIGN.DIGIT_H * S;
    let pen = 0, prevInkR = null;
    const placed = [];
    let inkL = Infinity, inkR = -Infinity;
    for (const ch of text) {
        const g = GLYPHS[ch];
        if (!g) continue;
        if (prevInkR !== null)
            pen = prevInkR + DESIGN.DIGIT_GAP - g.bbox[0];
        placed.push({g, pen});
        inkL = Math.min(inkL, pen + g.bbox[0]);
        inkR = Math.max(inkR, pen + g.bbox[2]);
        prevInkR = pen + g.bbox[2];
    }
    const ox = S / 2 - ((inkL + inkR) / 2) * H;
    const oy = DESIGN.DIGIT_TOP * S;
    const out = [];
    for (const {g, pen: p} of placed)
        out.push(...place(g.contours.map(c => shift(c, p)), H, H, ox, oy));
    return out;
}

/** "AM"/"PM" label at the top-left of the card. */
export function layoutLabel(text, S) {
    if (!text) return [];
    const scale = (DESIGN.LABEL_CAP * S) / CAP_HEIGHT;   // px per normalised unit
    let pen = 0;
    const placed = [];
    let inkL = Infinity;
    for (const ch of text) {
        const g = GLYPHS[ch];
        if (!g) continue;
        placed.push({g, pen});
        inkL = Math.min(inkL, pen + g.bbox[0]);
        pen += g.adv + LABEL_TRACK * CAP_HEIGHT;
    }
    const top = GLYPHS.M.bbox[1];
    const sx = scale * LABEL_STRETCH;
    const ox = DESIGN.LABEL_X * S - inkL * sx;
    const oy = DESIGN.LABEL_TOP * S - top * scale;
    const out = [];
    for (const {g, pen: p} of placed)
        out.push(...place(g.contours.map(c => shift(c, p)), sx, scale, ox, oy));
    return out;
}

function shift(c, dx) {
    const o = new Array(c.length);
    for (let i = 0; i < c.length; i += 2) {
        o[i] = c[i] + dx;
        o[i + 1] = c[i + 1];
    }
    return o;
}

/** Leftmost x of any ink with y in [y0, y1] (segments are clipped to the band). */
export function minXInBand(polys, y0, y1) {
    let minX = Infinity;
    for (const p of polys) {
        const n = p.length;
        for (let i = 0; i < n; i += 2) {
            const j = (i + 2) % n;
            let ax = p[i], ay = p[i + 1], bx = p[j], by = p[j + 1];
            if (ay > by) { [ax, ay, bx, by] = [bx, by, ax, ay]; }
            if (by < y0 || ay > y1) continue;
            const t0 = ay < y0 ? (y0 - ay) / (by - ay) : 0;
            const t1 = by > y1 ? (y1 - ay) / (by - ay) : 1;
            minX = Math.min(minX, ax + (bx - ax) * t0, ax + (bx - ax) * t1);
        }
    }
    return minX;
}

/**
 * The "1" in Oswald has a long left flag that runs into the AM/PM label on
 * 10, 11 and 12. Nudge the digits right just enough to clear it, as long as a
 * minimum right margin survives. Digits that don't collide (e.g. "9") stay put.
 */
function clearLabel(digits, label, S) {
    if (!label.length || !digits.length)
        return digits;
    const clearance = 0.022 * S;
    let ly0 = Infinity, ly1 = -Infinity, lx1 = -Infinity;
    for (const p of label) {
        for (let i = 0; i < p.length; i += 2) {
            lx1 = Math.max(lx1, p[i]);
            ly0 = Math.min(ly0, p[i + 1]);
            ly1 = Math.max(ly1, p[i + 1]);
        }
    }
    const need = lx1 + clearance - minXInBand(digits, ly0 - clearance, ly1 + clearance);
    if (!(need > 0))
        return digits;
    let maxX = -Infinity;
    for (const p of digits) for (let i = 0; i < p.length; i += 2) maxX = Math.max(maxX, p[i]);
    const dx = Math.min(need, Math.max(0, S * (1 - 0.045) - maxX));
    return digits.map(p => shift(p, dx));
}

const cache = new Map();

/** Polygons (px, card space) for one face; cached per size. */
export function faceShape(face, S) {
    const key = `${S}|${face.text}|${face.label}`;
    let s = cache.get(key);
    if (!s) {
        if (cache.size > 200) cache.clear();
        const label = layoutLabel(face.label, S);
        s = {
            card: roundedRect(0, 0, S, S, DESIGN.RADIUS * S),
            digits: clearLabel(layoutDigits(face.text, S), label, S),
            label,
        };
        cache.set(key, s);
    }
    return s;
}
