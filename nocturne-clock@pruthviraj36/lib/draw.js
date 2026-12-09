import Cairo from 'cairo';

import {DESIGN} from './design.js';
import {faceShape} from './shapes.js';

const RADIANS_PER_DEGREE = Math.PI / 180;

/** Trace a flat [x, y, x, y, ...] polygon as a closed path. */
function tracePolygon(context, points) {
    context.moveTo(points[0], points[1]);
    for (let index = 2; index < points.length; index += 2)
        context.lineTo(points[index], points[index + 1]);
    context.closePath();
}

/**
 * Trace a polygon after rotating the card plane about the hinge and applying
 * a perspective projection from a camera in front of the card.
 */
function traceProjected(context, points, projection) {
    for (let index = 0; index < points.length; index += 2) {
        const offsetY = points[index + 1] - projection.hingeY;
        // depth towards the viewer is positive
        const depth = projection.direction * offsetY * projection.sine;
        const perspective = projection.cameraDistance / (projection.cameraDistance - depth);
        const screenX = projection.centerX + (points[index] - projection.centerX) * perspective;
        const screenY = projection.hingeY + offsetY * projection.cosine * perspective;
        if (index === 0)
            context.moveTo(screenX, screenY);
        else
            context.lineTo(screenX, screenY);
    }
    context.closePath();
}

/** Fill the card, its digits and its label, darkened by brightness (0..1). */
function fillFace(context, shape, brightness, tracer) {
    const [cardRed, cardGreen, cardBlue] = DESIGN.CARD;
    const [inkRed, inkGreen, inkBlue] = DESIGN.INK;

    context.setFillRule(Cairo.FillRule.EVEN_ODD);
    context.setSourceRGB(cardRed * brightness, cardGreen * brightness, cardBlue * brightness);
    tracer(context, shape.card);
    context.fill();

    context.setSourceRGB(inkRed * brightness, inkGreen * brightness, inkBlue * brightness);
    for (const contour of shape.digits)
        tracer(context, contour);
    context.fill();
    for (const contour of shape.label)
        tracer(context, contour);
    context.fill();
}

/** Polygon of the top or bottom half of a card, leaving the hinge gap open. */
function halfRectangle(cardSize, half) {
    const middle = cardSize / 2;
    const hingeHalfGap = DESIGN.HINGE * cardSize / 2;
    if (half === 'top')
        return [0, 0, cardSize, 0, cardSize, middle - hingeHalfGap, 0, middle - hingeHalfGap];
    return [0, middle + hingeHalfGap, cardSize, middle + hingeHalfGap, cardSize, cardSize, 0, cardSize];
}

/** Paint one static half of a card, with an optional shadow near the hinge. */
function paintHalf(context, cardSize, shape, half, shadeAlpha) {
    context.save();
    tracePolygon(context, halfRectangle(cardSize, half));
    context.clip();
    fillFace(context, shape, 1, tracePolygon);

    if (shadeAlpha > 0.003) {
        const middle = cardSize / 2;
        const shadowReach = cardSize * 0.45;
        const gradient = half === 'top'
            ? new Cairo.LinearGradient(0, middle, 0, middle - shadowReach)
            : new Cairo.LinearGradient(0, middle, 0, middle + shadowReach);
        gradient.addColorStopRGBA(0, 0, 0, 0, shadeAlpha);
        gradient.addColorStopRGBA(1, 0, 0, 0, 0);
        context.setSource(gradient);
        tracePolygon(context, halfRectangle(cardSize, half));
        context.fill();
    }
    context.restore();
}

/** Paint the moving leaf, tilted angleDegrees away from flat. */
function paintLeaf(context, cardSize, shape, half, angleDegrees) {
    const angle = angleDegrees * RADIANS_PER_DEGREE;
    const projection = {
        hingeY: cardSize / 2,
        centerX: cardSize / 2,
        cameraDistance: DESIGN.CAMERA * cardSize,
        sine: Math.sin(angle),
        cosine: Math.cos(angle),
        direction: half === 'top' ? -1 : 1,
    };
    if (projection.cosine < 0.002)
        return;   // edge-on: nothing to see

    const brightness = 1 - DESIGN.LEAF_DIM * projection.sine;
    context.save();
    traceProjected(context, halfRectangle(cardSize, half), projection);
    context.clip();
    fillFace(context, shape, brightness,
        (target, points) => traceProjected(target, points, projection));
    context.restore();
}

/**
 * Paint one card.
 * @param context   cairo context (transparent surface, logical px)
 * @param cardSize  card edge in px
 * @param fromFace  face currently shown {text, label}
 * @param toFace    face being flipped to, or null when idle
 * @param leafDegrees leaf angle 0..180 (ignored when idle)
 * @param landed    true once the leaf has touched the lower half
 */
export function paintCard(context, cardSize, fromFace, toFace, leafDegrees, landed) {
    const fromShape = faceShape(fromFace, cardSize);
    if (!toFace || leafDegrees <= 0) {
        paintHalf(context, cardSize, fromShape, 'top', 0);
        paintHalf(context, cardSize, fromShape, 'bottom', 0);
        return;
    }

    const toShape = faceShape(toFace, cardSize);
    const shade = DESIGN.SHADE * Math.sin(leafDegrees * RADIANS_PER_DEGREE);
    paintHalf(context, cardSize, toShape, 'top', shade * 0.6);
    paintHalf(context, cardSize, landed ? toShape : fromShape, 'bottom', landed ? 0 : shade);
    if (leafDegrees < 90)
        paintLeaf(context, cardSize, fromShape, 'top', leafDegrees);
    else
        paintLeaf(context, cardSize, toShape, 'bottom', 180 - leafDegrees);
}
