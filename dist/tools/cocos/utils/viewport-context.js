"use strict";
/**
 * Viewport Context — design resolution aware bounds checking.
 * Lets AI know the visible screen area and warns when nodes are off-screen.
 *
 * Coordinate system (Canvas children):
 *   Canvas anchor = (0.5, 0.5), so children use CENTER-ORIGIN:
 *   (0,0) = screen center
 *   visible range: x∈[-designWidth/2, designWidth/2], y∈[-designHeight/2, designHeight/2]
 *   top-right = (designWidth/2, designHeight/2)
 *   bottom-left = (-designWidth/2, -designHeight/2)
 *
 * Bounding box formula:
 *   left   = x - w * anchorX
 *   right  = x + w * (1 - anchorX)
 *   bottom = y - h * anchorY
 *   top    = y + h * (1 - anchorY)
 *   default anchor = (0.5, 0.5)
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.getViewportContext = getViewportContext;
exports.checkBounds = checkBounds;
const project_context_1 = require("./project-context");
// --- Public API ---
/**
 * Get viewport context from cached project design resolution.
 * Reuses getProjectContext()'s 30s cache — zero extra API overhead.
 */
async function getViewportContext() {
    const ctx = await (0, project_context_1.getProjectContext)();
    const { width, height } = ctx.designResolution;
    const halfW = width / 2, halfH = height / 2;
    return {
        designResolution: { width, height },
        visibleRect: { xMin: -halfW, xMax: halfW, yMin: -halfH, yMax: halfH },
        center: { x: 0, y: 0 },
        coordinateHint: `Canvas children: (0,0)=screen center. Visible: (-${halfW},-${halfH})~(${halfW},${halfH}). Design: ${width}x${height}`
    };
}
/**
 * Pure-function bounds check — no async, safe for high-frequency loops.
 * Detects fully off-screen, partially off-screen, and oversized nodes.
 * Uses center-origin: visible range is [-halfW, halfW] x [-halfH, halfH].
 */
function checkBounds(position, size, anchor, designResolution, nodeName) {
    var _a, _b, _c, _d;
    const w = (_a = size === null || size === void 0 ? void 0 : size.width) !== null && _a !== void 0 ? _a : 0, h = (_b = size === null || size === void 0 ? void 0 : size.height) !== null && _b !== void 0 ? _b : 0;
    const ax = (_c = anchor === null || anchor === void 0 ? void 0 : anchor.x) !== null && _c !== void 0 ? _c : 0.5, ay = (_d = anchor === null || anchor === void 0 ? void 0 : anchor.y) !== null && _d !== void 0 ? _d : 0.5;
    const drW = designResolution.width, drH = designResolution.height;
    const halfW = drW / 2, halfH = drH / 2;
    const left = position.x - w * ax;
    const right = position.x + w * (1 - ax);
    const bottom = position.y - h * ay;
    const top = position.y + h * (1 - ay);
    const warnings = [];
    const fullyOff = right < -halfW || left > halfW || top < -halfH || bottom > halfH;
    const fullyIn = left >= -halfW && right <= halfW && bottom >= -halfH && top <= halfH;
    if (fullyOff) {
        warnings.push(`⚠ "${nodeName}" FULLY OFF-SCREEN: bbox(${left},${bottom})~(${right},${top}) outside (-${halfW},-${halfH})~(${halfW},${halfH}).`);
    }
    else if (!fullyIn) {
        const clips = [];
        if (left < -halfW)
            clips.push(`left=${left}<-${halfW}`);
        if (right > halfW)
            clips.push(`right=${right}>${halfW}`);
        if (bottom < -halfH)
            clips.push(`bottom=${bottom}<-${halfH}`);
        if (top > halfH)
            clips.push(`top=${top}>${halfH}`);
        warnings.push(`⚠ "${nodeName}" PARTIALLY OFF-SCREEN: ${clips.join(', ')}. Visible: (-${halfW},-${halfH})~(${halfW},${halfH}).`);
    }
    // Oversized check: 1.5x threshold avoids false positives for full-screen backgrounds
    if (w > drW * 1.5 || h > drH * 1.5) {
        warnings.push(`⚠ "${nodeName}" OVERSIZED: ${w}x${h} >> design ${drW}x${drH}.`);
    }
    return { isFullyVisible: fullyIn, warnings };
}
