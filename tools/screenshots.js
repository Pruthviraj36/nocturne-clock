// Renders the README images with the extension's real drawing code.
//   gjs -m tools/screenshots.js docs/images
// Produces lockscreen-12h.png, lockscreen-24h.png and flip-NN.png frames
// (tools/screenshots.sh assembles the frames into flip.gif with ImageMagick).
import Cairo from 'cairo';
import {paintCard} from '../nocturne-clock@pruthviraj36/lib/draw.js';
import {leafAngle} from '../nocturne-clock@pruthviraj36/lib/motion.js';
import {clockLayout} from '../nocturne-clock@pruthviraj36/lib/layout.js';
import {facesFor} from '../nocturne-clock@pruthviraj36/lib/clock.js';

const out = ARGV[0] ?? '.';

function drawCard(cr, card, from, to = null, phi = 0, landed = false) {
    cr.save();
    cr.translate(card.x, card.y);
    paintCard(cr, card.size, from, to, phi, landed);
    cr.restore();
}

/** A full lock screen: black monitor with hours, minutes and seconds cards. */
function lockscreen(name, W, H, h, m, s, format) {
    const surface = new Cairo.ImageSurface(Cairo.Format.RGB24, W, H);
    const cr = new Cairo.Context(surface);
    cr.setSourceRGB(0, 0, 0);
    cr.paint();
    const {cards} = clockLayout(W, H, true);
    const f = facesFor(h, m, format, s);
    drawCard(cr, cards[0], f.hours);
    drawCard(cr, cards[1], f.minutes);
    drawCard(cr, cards[2], f.seconds);
    cr.$dispose();
    surface.writeToPNG(`${out}/${name}.png`);
}

/** Close-up of one card flipping 41 -> 42, sampled along the real motion curve. */
function flipFrames(S, count) {
    const from = {text: '41', label: ''}, to = {text: '42', label: ''};
    const pad = Math.round(S * 0.08);
    for (let i = 0; i < count; i++) {
        const u = i / (count - 1);
        const surface = new Cairo.ImageSurface(Cairo.Format.RGB24, S + 2 * pad, S + 2 * pad);
        const cr = new Cairo.Context(surface);
        cr.setSourceRGB(0, 0, 0);
        cr.paint();
        const card = {x: pad, y: pad, size: S};
        if (u >= 1)
            drawCard(cr, card, to, null, 0, true);
        else
            drawCard(cr, card, from, to, leafAngle(u), false);
        cr.$dispose();
        surface.writeToPNG(`${out}/flip-${String(i).padStart(2, '0')}.png`);
    }
}

lockscreen('lockscreen-12h', 1920, 1080, 21, 41, 7, '12h');
lockscreen('lockscreen-24h', 1920, 1080, 23, 58, 42, '24h');
flipFrames(360, 24);
print(`wrote images to ${out}`);
