import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import GnomeDesktop from 'gi://GnomeDesktop';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {OPTIONS} from './config.js';
import {FlipCard} from './flipCard.js';
import {clockLayout} from './layout.js';
import {facesFor, msToNext, tickIndex} from './clock.js';

// Same values the stock unlock dialog uses for its clock <-> prompt crossfade.
const FADE_OUT_TRANSLATION = 200;
const FADE_OUT_SCALE = 0.3;
const OVERFLOW_PAD = 0.13;   // of S, room for the leaf to widen
const CARD_NAMES = ['hours', 'minutes', 'seconds'];

class MonitorView {
    constructor(monitor, primary) {
        this.primary = primary;

        // Solid black, never faded.
        this.root = new St.Widget({
            x: monitor.x,
            y: monitor.y,
            width: monitor.width,
            height: monitor.height,
            style: 'background-color: #000000;',
            clip_to_allocation: true,
        });

        // Everything that fades with the unlock transition.
        this.content = new Clutter.Actor({width: monitor.width, height: monitor.height});
        this.content.set_pivot_point(0.5, 0.5);
        this.root.add_child(this.content);

        this.names = CARD_NAMES.slice(0, OPTIONS.showSeconds ? 3 : 2);
        const L = clockLayout(monitor.width, monitor.height, OPTIONS.showSeconds);
        this.cards = {};
        this.names.forEach((name, i) => {
            const {x, y, size} = L.cards[i];
            const pad = Math.ceil(size * OVERFLOW_PAD);
            const card = new FlipCard(size, pad);
            card.set_position(x - pad, y);
            this.content.add_child(card);
            this.cards[name] = card;
        });
    }

    setFaces(faces, animate) {
        for (const name of this.names)
            this.cards[name].setFace(faces[name], animate);
    }

    /**
     * Destroy this monitor's actors and drop every reference to them.
     * @param {boolean} actorsAlive false when the actors were already destroyed
     *   together with the dialog, so only the references are released.
     */
    destroy(actorsAlive = true) {
        if (actorsAlive)
            this.root?.destroy();
        this.root = null;
        this.content = null;
        this.cards = null;
    }

    /** progress: 0 = clock page, 1 = password prompt page. */
    setTransition(progress, scaleFactor) {
        if (!this.primary)
            return;   // other monitors keep showing the clock
        const s = FADE_OUT_SCALE + (1 - FADE_OUT_SCALE) * (1 - progress);
        this.content.set({
            opacity: 255 * (1 - progress),
            scale_x: s,
            scale_y: s,
            translation_y: -FADE_OUT_TRANSLATION * progress * scaleFactor,
        });
    }
}

/** Replaces the clock page of one UnlockDialog instance. */
export class FlipLockScreen {
    constructor(dialog) {
        this._dialog = dialog;
        this._views = [];
        this._destroyed = false;
        this._lastTick = null;
        this._period = OPTIONS.showSeconds ? 1000 : 60000;
        this._timeoutId = 0;
        this._ids = [];

        this._settings = new Gio.Settings({schema_id: 'org.gnome.desktop.interface'});
        this._wallClock = new GnomeDesktop.WallClock();

        this._layer = new Clutter.Actor();
        dialog.insert_child_above(this._layer, dialog._backgroundGroup);

        this._hideStock();
        this._rebuild();

        this._connect(Main.layoutManager, 'monitors-changed', () => this._rebuild());
        this._connect(dialog._adjustment, 'notify::value', () => this._syncTransition());
        this._connect(this._settings, 'changed::clock-format', () => {
            this._lastTick = null;   // snap, don't flip, on a format change
            this._tick();
        });
        // Catches suspend/resume, NTP steps and time-zone changes.
        this._connect(this._wallClock, 'notify::clock', () => this._tick());

        this._schedule();
    }

    _connect(obj, signal, fn) {
        this._ids.push([obj, obj.connect(signal, fn)]);
    }

    _hideStock() {
        const d = this._dialog;
        d._backgroundGroup.hide();
        for (const name of ['_time', '_date', '_hint'])
            d._clock[name]?.hide();

        if (!OPTIONS.showNotifications) {
            const box = d._notificationsBox;
            box.hide();
            // NotificationsBox re-shows itself when messages arrive.
            this._connect(box, 'notify::visible', () => {
                if (box.visible)
                    box.hide();
            });
        }
    }

    _restoreStock() {
        const d = this._dialog;
        d._backgroundGroup.show();
        for (const name of ['_time', '_date', '_hint'])
            d._clock[name]?.show();
        d._notificationsBox._updateVisibility?.();
    }

    _rebuild() {
        for (const view of this._views)
            view.destroy();
        const {monitors, primaryIndex} = Main.layoutManager;
        this._views = monitors.map((m, i) => {
            const v = new MonitorView(m, i === primaryIndex);
            this._layer.add_child(v.root);
            return v;
        });
        this._lastTick = null;
        this._tick();
        this._syncTransition();
    }

    _syncTransition() {
        const {scaleFactor} = St.ThemeContext.get_for_stage(global.stage);
        const progress = this._dialog._adjustment.value;
        for (const v of this._views)
            v.setTransition(progress, scaleFactor);
    }

    _tick() {
        if (this._destroyed)
            return;
        const now = GLib.DateTime.new_now_local();
        const idx = tickIndex(GLib.get_real_time() / 1000, this._period);
        // Flip only for the natural "next tick" step; snap for any jump.
        // Cards whose face did not change are left alone by setFace.
        const animate = this._lastTick !== null && idx === this._lastTick + 1;
        this._lastTick = idx;

        const format = this._settings.get_string('clock-format');
        const faces = facesFor(now.get_hour(), now.get_minute(), format, now.get_second());
        for (const v of this._views)
            v.setFaces(faces, animate);
    }

    _schedule() {
        const ms = msToNext(GLib.get_real_time() / 1000, this._period);
        this._timeoutId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms + 20, () => {
            this._timeoutId = 0;
            if (this._destroyed)
                return GLib.SOURCE_REMOVE;
            this._tick();
            this._schedule();
            return GLib.SOURCE_REMOVE;
        });
    }

    /** @param {boolean} dialogGone true when called from the dialog's own destroy */
    destroy(dialogGone = false) {
        if (this._destroyed)
            return;
        this._destroyed = true;

        if (this._timeoutId) {
            GLib.source_remove(this._timeoutId);
            this._timeoutId = 0;
        }
        for (const [obj, id] of this._ids) {
            try {
                obj.disconnect(id);
            } catch {
                // object already gone
            }
        }
        this._ids = [];
        // Dropping the last reference lets GnomeDesktop.WallClock finalize and
        // stop its own timer; its signal handler is already disconnected above.
        this._wallClock = null;
        this._settings = null;

        // When the dialog itself is being destroyed, it takes our layer and all
        // its children with it, so only the references are released.
        for (const view of this._views)
            view.destroy(!dialogGone);
        this._views = [];

        if (!dialogGone) {
            this._restoreStock();
            this._layer.destroy();
        }
        this._layer = null;
        this._dialog = null;
    }
}
