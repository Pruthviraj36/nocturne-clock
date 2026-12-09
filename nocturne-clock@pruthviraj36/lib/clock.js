/** Pure time logic: what each card shows, and when the next tick is due. */

/**
 * @param {number} hours   0..23
 * @param {number} minutes 0..59
 * @param {string} format  '12h' | '24h'
 * @param {number} [seconds] 0..59
 */
export function facesFor(hours, minutes, format, seconds = 0) {
    const mm = String(minutes).padStart(2, '0');
    const seconds_ = {text: String(seconds).padStart(2, '0'), label: ''};
    if (format === '24h')
        return {hours: {text: String(hours).padStart(2, '0'), label: ''}, minutes: {text: mm, label: ''}, seconds: seconds_};
    const h12 = hours % 12 === 0 ? 12 : hours % 12;
    return {hours: {text: String(h12), label: hours < 12 ? 'AM' : 'PM'}, minutes: {text: mm, label: ''}, seconds: seconds_};
}

export function sameFace(a, b) {
    return !!a && !!b && a.text === b.text && a.label === b.label;
}

/** ms from nowMs (epoch ms) to the next multiple of periodMs, never less than 1. */
export function msToNext(nowMs, periodMs) {
    const r = periodMs - (nowMs % periodMs);
    return r <= 0 ? periodMs : r;
}

export function msToNextMinute(nowMs) {
    return msToNext(nowMs, 60000);
}

/** Ticks since the epoch (UTC-based; only used to compare two instants). */
export function tickIndex(nowMs, periodMs) {
    return Math.floor(nowMs / periodMs);
}

export function minuteIndex(nowMs) {
    return tickIndex(nowMs, 60000);
}
