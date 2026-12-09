import {MOTION} from './design.js';

/**
 * Leaf angle in degrees (0 = flat on the upper half, 180 = flat on the lower
 * half) for linear progress u in 0..1. Released from rest, accelerating under
 * "gravity", then a small rebound off the stop.
 */
export function leafAngle(u, m = MOTION) {
    if (u <= 0) return 0;
    if (u >= 1) return 180;
    const uf = m.FALL_FRACTION;
    if (u <= uf)
        return 180 * Math.pow(u / uf, m.FALL_EXPONENT);
    const v = (u - uf) / (1 - uf);
    return 180 - m.BOUNCE_DEG * Math.sin(Math.PI * v) * (1 - v);
}

/** Progress at which the leaf is edge-on (90 degrees): the face swap instant. */
export function swapProgress(m = MOTION) {
    return m.FALL_FRACTION * Math.pow(0.5, 1 / m.FALL_EXPONENT);
}
