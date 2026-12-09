import test from 'node:test';
import assert from 'node:assert/strict';

import {leafAngle, swapProgress} from '../nocturne-clock@pruthviraj36/lib/motion.js';
import {MOTION, DESIGN} from '../nocturne-clock@pruthviraj36/lib/design.js';
import {facesFor, msToNextMinute, minuteIndex, sameFace, msToNext, tickIndex} from '../nocturne-clock@pruthviraj36/lib/clock.js';
import {clockLayout} from '../nocturne-clock@pruthviraj36/lib/layout.js';
import {faceShape, roundedRect, minXInBand} from '../nocturne-clock@pruthviraj36/lib/shapes.js';
import {GLYPHS} from '../nocturne-clock@pruthviraj36/lib/glyphs.js';

const bounds = polys => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of polys) for (let i = 0; i < p.length; i += 2) {
        x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]);
        y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]);
    }
    return {x0, y0, x1, y1};
};

test('motion: endpoints, monotonic fall, rebound', () => {
    assert.equal(leafAngle(0), 0);
    assert.equal(leafAngle(1), 180);
    assert.equal(leafAngle(-1), 0);
    assert.equal(leafAngle(2), 180);
    const uf = MOTION.FALL_FRACTION;
    assert.ok(Math.abs(leafAngle(uf) - 180) < 1e-9);
    let prev = -1;
    for (let u = 0; u <= uf; u += 0.01) {
        const a = leafAngle(u);
        assert.ok(a >= prev, 'fall must be monotonic');
        prev = a;
    }
    // released from rest: very slow at first
    assert.ok(leafAngle(0.05) < 2);
    // rebound lifts the leaf back a few degrees, never past the stop
    let min = 180;
    for (let u = uf; u <= 1; u += 0.005) {
        const a = leafAngle(u);
        assert.ok(a <= 180 + 1e-9);
        min = Math.min(min, a);
    }
    assert.ok(min < 180 - 1 && min > 180 - MOTION.BOUNCE_DEG - 0.01);
});

test('motion: swap instant is exactly where the leaf is edge-on', () => {
    assert.ok(Math.abs(leafAngle(swapProgress()) - 90) < 1e-9);
});

test('motion: no frame jumps more than ~20 degrees at 60 Hz', () => {
    const frames = Math.round(MOTION.DURATION / (1000 / 60));
    let worst = 0;
    for (let i = 1; i <= frames; i++)
        worst = Math.max(worst, Math.abs(leafAngle(i / frames) - leafAngle((i - 1) / frames)));
    assert.ok(worst < 20, `worst step ${worst}`);
});

test('clock: 12h faces, no leading zero, AM/PM', () => {
    assert.deepEqual(facesFor(9, 0, '12h', 7), {hours: {text: '9', label: 'AM'}, minutes: {text: '00', label: ''}, seconds: {text: '07', label: ''}});
    assert.deepEqual(facesFor(0, 5, '12h').hours, {text: '12', label: 'AM'});
    assert.deepEqual(facesFor(12, 59, '12h').hours, {text: '12', label: 'PM'});
    assert.deepEqual(facesFor(23, 7, '12h').hours, {text: '11', label: 'PM'});
});

test('clock: 24h faces, leading zero, no label', () => {
    assert.deepEqual(facesFor(9, 0, '24h'), {hours: {text: '09', label: ''}, minutes: {text: '00', label: ''}, seconds: {text: '00', label: ''}});
    assert.deepEqual(facesFor(0, 0, '24h').hours.text, '00');
});

test('clock: next-minute timing and minute index', () => {
    assert.equal(msToNextMinute(0), 60000);
    assert.equal(msToNextMinute(59_999), 1);
    assert.equal(msToNextMinute(60_000 * 10 + 250), 59_750);
    assert.equal(minuteIndex(119_999), 1);
    assert.equal(minuteIndex(120_000), 2);
    assert.equal(msToNext(12_250, 1000), 750);
    assert.equal(msToNext(13_000, 1000), 1000);
    assert.equal(tickIndex(12_999, 1000), 12);
    assert.ok(sameFace({text: '1', label: ''}, {text: '1', label: ''}));
    assert.ok(!sameFace({text: '1', label: ''}, {text: '1', label: 'AM'}));
});

test('layout: 16:9, with and without seconds, centred with screen margins', () => {
    for (const sec of [false, true]) {
        const L = clockLayout(1920, 1080, sec);
        const last = L.cards[L.cards.length - 1];
        const total = last.x + last.size - L.cards[0].x;
        assert.equal(L.cards.length, sec ? 3 : 2);
        assert.ok(total <= 1920 * DESIGN.CLOCK_W_FRAC + 1, `sec=${sec} too wide`);
        assert.ok(L.cardSize <= 1080 * DESIGN.CLOCK_H_FRAC);
        assert.ok(L.cards[0].x >= 1920 * 0.08);
        assert.ok(L.cards[0].y >= 1080 * 0.15);
        assert.ok(Math.abs((L.cards[0].x + total / 2) - 960) <= 1);
        assert.ok(Math.abs((L.cards[0].y + L.cardSize / 2) - 540) <= 1);
        assert.equal(L.cards[1].x, L.cards[0].x + L.cardSize + L.gap);
        assert.equal(L.cards[0].size, L.cardSize);
        assert.equal(L.cards[1].size, L.cardSize);
    }
});

test('layout: seconds card is smaller and bottom-aligned', () => {
    const L = clockLayout(1920, 1080, true);
    const [, m, s] = L.cards;
    assert.ok(Math.abs(s.size - L.cardSize * DESIGN.SECONDS_SCALE) <= 1);
    assert.equal(s.y + s.size, m.y + m.size);
    assert.equal(s.x, m.x + m.size + L.gap);
});

test('layout: ultrawide is height-limited, portrait is width-limited', () => {
    const uw = clockLayout(3440, 1440, true);
    assert.ok(Math.abs(uw.cardSize - Math.floor(1440 * DESIGN.CLOCK_H_FRAC)) <= 1);
    const pt = clockLayout(1080, 1920, true);
    const last = pt.cards[2];
    assert.ok(pt.cardSize < 1920 * DESIGN.CLOCK_H_FRAC);
    assert.ok(pt.cards[0].x > 0 && last.x + last.size < 1080);
});

test('shapes: no two digits overlap, and every pair fits inside the card', () => {
    const S = 447;
    for (const a of '0123456789') for (const b of '0123456789') {
        const [d1, d2] = [faceShape({text: a, label: ''}, S), faceShape({text: b, label: ''}, S)];
        const pair = faceShape({text: a + b, label: ''}, S).digits;
        const n1 = GLYPHS[a].contours.length;
        const left = bounds(pair.slice(0, n1)), right = bounds(pair.slice(n1));
        assert.ok(right.x0 - left.x1 > 0.03 * S, `${a}${b}: gap ${(right.x0 - left.x1).toFixed(1)}`);
        const all = bounds(pair);
        assert.ok(all.x0 > 0.03 * S && all.x1 < 0.97 * S, `${a}${b}: margins`);
        assert.ok(d1 && d2);
    }
});

test('shapes: single digit and zero pair are centred like the reference', () => {
    const S = 447;
    const nine = bounds(faceShape({text: '9', label: ''}, S).digits);
    assert.ok(Math.abs((nine.x0 + nine.x1) / 2 - S / 2) < 1.5);
    assert.ok(Math.abs((nine.y1 - nine.y0) - DESIGN.DIGIT_H * S) < 4);
    const zz = bounds(faceShape({text: '00', label: ''}, S).digits);
    assert.ok(Math.abs((zz.x0 + zz.x1) / 2 - S / 2) < 1.5);
    // reference: group 382 px wide, 32 px margins on a 447 px card
    assert.ok(Math.abs((zz.x1 - zz.x0) - 382) < 8, `group width ${zz.x1 - zz.x0}`);
});

test('shapes: AM label sits top-left at the measured size', () => {
    const S = 447;
    const b = bounds(faceShape({text: '9', label: 'AM'}, S).label);
    assert.ok(Math.abs(b.x0 - 0.065 * S) < 2);
    assert.ok(Math.abs(b.y0 - 0.132 * S) < 2);
    assert.ok(Math.abs((b.y1 - b.y0) - 33) < 2);
    assert.ok(Math.abs((b.x1 - b.x0) - 54) < 3);
    assert.equal(faceShape({text: '9', label: ''}, S).label.length, 0);
});

test('shapes: two-digit hours never touch the AM/PM label (ink, not boxes)', () => {
    const S = 447;
    for (const lab of ['AM', 'PM']) for (const t of ['10', '11', '12']) {
        const sh = faceShape({text: t, label: lab}, S);
        const l = bounds(sh.label);
        const x = minXInBand(sh.digits, l.y0, l.y1);
        assert.ok(x > l.x1 + 0.01 * S, `${t} ${lab}: ink at ${x.toFixed(1)} vs label right ${l.x1.toFixed(1)}`);
        const d = bounds(sh.digits);
        assert.ok(d.x1 <= S * (1 - 0.04), `${t} ${lab}: right margin kept`);
    }
});

test('shapes: a lone 9 is not nudged (exact reference placement)', () => {
    const S = 447;
    const d = bounds(faceShape({text: '9', label: 'AM'}, S).digits);
    assert.ok(Math.abs((d.x0 + d.x1) / 2 - S / 2) < 1.5);
});

test('shapes: every glyph is present and closed polygons are non-degenerate', () => {
    for (const ch of '0123456789AMP') {
        const g = GLYPHS[ch];
        assert.ok(g && g.contours.length > 0, ch);
        for (const c of g.contours) assert.ok(c.length >= 6 && c.length % 2 === 0);
    }
    assert.equal(GLYPHS['0'].contours.length, 2);   // outer + counter
    const r = roundedRect(0, 0, 100, 100, 10);
    assert.ok(r.length > 100);
});
