import {MOTION} from './design.js';

/**
 * Leaf angle in degrees (0 = flat on the upper half, 180 = flat on the lower
 * half) for linear progress 0..1. Released from rest, accelerating under
 * "gravity", then a small rebound off the stop.
 */
export function leafAngle(progress, motion = MOTION) {
    if (progress <= 0)
        return 0;
    if (progress >= 1)
        return 180;

    const fallEnd = motion.FALL_FRACTION;
    if (progress <= fallEnd)
        return 180 * Math.pow(progress / fallEnd, motion.FALL_EXPONENT);

    const bounceProgress = (progress - fallEnd) / (1 - fallEnd);
    const rebound = Math.sin(Math.PI * bounceProgress) * (1 - bounceProgress);
    return 180 - motion.BOUNCE_DEG * rebound;
}

/** Progress at which the leaf is edge-on (90 degrees): the face swap instant. */
export function swapProgress(motion = MOTION) {
    return motion.FALL_FRACTION * Math.pow(0.5, 1 / motion.FALL_EXPONENT);
}
