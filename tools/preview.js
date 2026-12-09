// Renders the real draw code with gjs to PNGs:  gjs -m tools/preview.js <outdir>
import Cairo from 'cairo';
import GLib from 'gi://GLib';
import {paintCard} from '../nocturne-clock@pruthviraj36/lib/draw.js';
import {leafAngle, swapProgress} from '../nocturne-clock@pruthviraj36/lib/motion.js';

const out = ARGV[0] ?? '.';
const S = 447;

function card(from, to, phi, landed = false) {
    const s = new Cairo.ImageSurface(Cairo.Format.ARGB32, S, S);
    const cr = new Cairo.Context(s);
    paintCard(cr, S, from, to, phi, landed);
    cr.$dispose();
    return s;
}
function sheet(name, w, h, items, cols) {
    const s = new Cairo.ImageSurface(Cairo.Format.ARGB32, w, h);
    const cr = new Cairo.Context(s);
    cr.setSourceRGB(0, 0, 0); cr.paint();
    items.forEach((it, i) => {
        cr.setSourceSurface(it, (i % cols) * (S + 20) + 10, Math.floor(i / cols) * (S + 20) + 10);
        cr.paint();
    });
    cr.$dispose();
    s.writeToPNG(`${out}/${name}.png`);
}

const am9 = {text: '9', label: 'AM'};
const z0 = {text: '00', label: ''};
sheet('static', 2 * (S + 20) + 10, S + 20, [card(am9, null, 0), card(z0, null, 0)], 2);

const f0 = {text: '00', label: ''}, f1 = {text: '01', label: ''};
const phis = [0, 25, 55, 80, 100, 125, 155, 176, 180];
const frames = phis.map(p => card(f0, f1, p, p >= 180 || p === 176 && false));
sheet('flip', 3 * (S + 20) + 10, 3 * (S + 20) + 10, frames, 3);

const faces = ['12', '10', '11', '17', '45', '23'].map(t => card({text: t, label: t.length === 2 && t[0] === '1' ? 'PM' : ''}, null, 0));
sheet('digits', 3 * (S + 20) + 10, 2 * (S + 20) + 10, faces, 3);
print('swap at u=', swapProgress().toFixed(3), 'angles', [0, .2, .5, .72, .8, .9, 1].map(u => leafAngle(u).toFixed(1)).join(' '));
