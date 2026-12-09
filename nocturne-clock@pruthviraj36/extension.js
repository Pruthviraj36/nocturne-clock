// SPDX-License-Identifier: GPL-2.0-or-later
// Nocturne: a mechanical flip clock for the GNOME lock screen.

import {Extension, InjectionManager} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {FlipLockScreen} from './lib/lockscreen.js';

export default class NocturneExtension extends Extension {
    enable() {
        this._injections = new InjectionManager();
        this._active = new Map();   // UnlockDialog -> FlipLockScreen

        const shield = Main.screenShield;
        if (!shield)
            return;

        // The shield creates a fresh UnlockDialog on every lock; decorate each.
        const ext = this;
        this._injections.overrideMethod(shield, '_ensureUnlockDialog', original => {
            return function (...args) {
                const result = original.apply(this, args);
                ext._attach(this._dialog);
                return result;
            };
        });

        // Extension enabled while a dialog already exists (e.g. enabled at login).
        if (shield._dialog)
            this._attach(shield._dialog);
    }

    // This extension uses the 'unlock-dialog' session mode because its whole
    // purpose is to replace the clock on the lock screen: it must stay enabled
    // while the screen is locked. disable() still removes every injection and
    // restores the stock UnlockDialog, so it is safe to call in either mode.
    disable() {
        this._injections?.clear();
        this._injections = null;

        for (const [dialog, deco] of this._active ?? []) {
            dialog.disconnectObject(this);
            deco.destroy(false);
        }
        this._active = null;
    }

    _attach(dialog) {
        if (!dialog || this._active.has(dialog))
            return;
        // Only the stock UnlockDialog has these; skip anything else (e.g. greeter).
        if (!dialog._backgroundGroup || !dialog._clock || !dialog._adjustment ||
            !dialog._notificationsBox) {
            console.warn(`${this.uuid}: unexpected lock dialog layout, not decorating`);
            return;
        }

        const deco = new FlipLockScreen(dialog);
        this._active.set(dialog, deco);
        dialog.connectObject('destroy', () => {
            deco.destroy(true);
            this._active?.delete(dialog);
        }, this);
    }
}
