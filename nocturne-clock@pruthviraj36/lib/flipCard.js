import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import St from 'gi://St';

import {paintCard} from './draw.js';
import {leafAngle} from './motion.js';
import {MOTION} from './design.js';
import {sameFace} from './clock.js';

/**
 * One card (hours or minutes). The widget is `pad` px wider than the card on
 * each side so a leaf turning towards the viewer can overflow like a real one.
 */
export const FlipCard = GObject.registerClass(
class FlipCard extends St.DrawingArea {
    _init(S, pad) {
        super._init({width: S + 2 * pad, height: S});
        this._S = S;
        this._pad = pad;
        this._face = {text: '', label: ''};
        this._to = null;
        this._u = 0;

        // Same mechanism the stock unlock dialog uses for its transitions.
        this._adj = new St.Adjustment({
            actor: this,
            lower: 0,
            upper: 2,
            page_size: 1,
            page_increment: 1,
        });
        this._adj.connect('notify::value', () => {
            if (!this._to)
                return;
            this._u = this._adj.value;
            this.queue_repaint();
        });
    }

    /** Show `face`; flip to it when `animate` and the card is on screen. */
    setFace(face, animate) {
        if (sameFace(face, this._to ?? this._face))
            return;

        this._settle();

        if (!animate || !this.mapped) {
            this._face = face;
            this.queue_repaint();
            return;
        }

        this._to = face;
        this._u = 0;
        this._adj.value = 0;
        this._adj.ease(1, {
            duration: MOTION.DURATION,
            mode: Clutter.AnimationMode.LINEAR,
            onStopped: finished => {
                if (finished)
                    this._settle();
            },
        });
    }

    _settle() {
        if (!this._to)
            return;
        const to = this._to;
        this._to = null;
        this._adj.remove_transition('value');
        this._face = to;
        this.queue_repaint();
    }

    vfunc_repaint() {
        const cr = this.get_context();
        cr.translate(this._pad, 0);
        if (this._to) {
            paintCard(cr, this._S, this._face, this._to,
                leafAngle(this._u), this._u >= MOTION.FALL_FRACTION);
        } else {
            paintCard(cr, this._S, this._face, null, 0, false);
        }
        cr.$dispose();
    }
});
