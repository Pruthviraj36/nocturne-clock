import Cairo from 'cairo';

import {DESIGN} from './design.js';
import {faceShape} from './shapes.js';

const DEG = Math.PI / 180;

function trace(cr, pts) {
    cr.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2)
        cr.lineTo(pts[i], pts[i + 1]);
    cr.closePath();
}

/** Trace pts after rotating the card plane about the hinge and projecting. */
function traceProjected(cr, pts, p) {
    for (let i = 0; i < pts.length; i += 2) {
        const dy = pts[i + 1] - p.hinge;
        const z = p.sgn * dy * p.sin;                 // towards the viewer = +
        const k = p.d / (p.d - z);
        const X = p.cx + (pts[i] - p.cx) * k;
        const Y = p.hinge + dy * p.cos * k;
        if (i === 0) cr.moveTo(X, Y); else cr.lineTo(X, Y);
    }
    cr.closePath();
}

function fillFace(cr, shape, f, tracer) {
    cr.setFillRule(Cairo.FillRule.EVEN_ODD);
    cr.setSourceRGB(DESIGN.CARD[0] * f, DESIGN.CARD[1] * f, DESIGN.CARD[2] * f);
    tracer(cr, shape.card);
    cr.fill();
    cr.setSourceRGB(DESIGN.INK[0] * f, DESIGN.INK[1] * f, DESIGN.INK[2] * f);
    for (const c of shape.digits) tracer(cr, c);
    cr.fill();
    for (const c of shape.label) tracer(cr, c);
    cr.fill();
}

function halfRect(S, half) {
    const h = S / 2, t = DESIGN.HINGE * S / 2;
    return half === 'top' ? [0, 0, S, 0, S, h - t, 0, h - t] : [0, h + t, S, h + t, S, S, 0, S];
}

function paintHalf(cr, S, shape, half, shadeAlpha) {
    cr.save();
    trace(cr, halfRect(S, half));
    cr.clip();
    fillFace(cr, shape, 1, trace);
    if (shadeAlpha > 0.003) {
        const h = S / 2;
        const g = half === 'top'
            ? new Cairo.LinearGradient(0, h, 0, h - S * 0.45)
            : new Cairo.LinearGradient(0, h, 0, h + S * 0.45);
        g.addColorStopRGBA(0, 0, 0, 0, shadeAlpha);
        g.addColorStopRGBA(1, 0, 0, 0, 0);
        cr.setSource(g);
        trace(cr, halfRect(S, half));
        cr.fill();
    }
    cr.restore();
}

function paintLeaf(cr, S, shape, half, thetaDeg) {
    const th = thetaDeg * DEG;
    const p = {
        hinge: S / 2, cx: S / 2, d: DESIGN.CAMERA * S,
        sin: Math.sin(th), cos: Math.cos(th),
        sgn: half === 'top' ? -1 : 1,
    };
    if (p.cos < 0.002) return;                       // edge-on: nothing to see
    const f = 1 - DESIGN.LEAF_DIM * p.sin;
    cr.save();
    traceProjected(cr, halfRect(S, half), p);
    cr.clip();
    fillFace(cr, shape, f, (c, pts) => traceProjected(c, pts, p));
    cr.restore();
}

/**
 * Paint one card.
 * @param cr   cairo context (transparent surface, logical px)
 * @param S    card edge in px
 * @param from face currently shown {text,label}
 * @param to   face being flipped to, or null when idle
 * @param phi  leaf angle 0..180 (ignored when idle)
 * @param landed true once the leaf has touched the lower half
 */
export function paintCard(cr, S, from, to, phi, landed) {
    const a = faceShape(from, S);
    if (!to || phi <= 0) {
        paintHalf(cr, S, a, 'top', 0);
        paintHalf(cr, S, a, 'bottom', 0);
        return;
    }
    const b = faceShape(to, S);
    const shade = DESIGN.SHADE * Math.sin(phi * DEG);
    paintHalf(cr, S, b, 'top', shade * 0.6);
    paintHalf(cr, S, landed ? b : a, 'bottom', landed ? 0 : shade);
    if (phi < 90)
        paintLeaf(cr, S, a, 'top', phi);
    else
        paintLeaf(cr, S, b, 'bottom', 180 - phi);
}
