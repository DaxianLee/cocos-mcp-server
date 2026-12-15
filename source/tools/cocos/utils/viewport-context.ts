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

import { getProjectContext } from './project-context';

// --- Interfaces ---

export interface ViewportContext {
    designResolution: { width: number; height: number };
    visibleRect: { xMin: number; xMax: number; yMin: number; yMax: number };
    center: { x: number; y: number };
    coordinateHint: string;
}

export interface BoundsCheckResult {
    isFullyVisible: boolean;
    warnings: string[];
}

// --- Public API ---

/**
 * Get viewport context from cached project design resolution.
 * Reuses getProjectContext()'s 30s cache — zero extra API overhead.
 */
export async function getViewportContext(): Promise<ViewportContext> {
    const ctx = await getProjectContext();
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
export function checkBounds(
    position: { x: number; y: number },
    size: { width: number; height: number } | undefined,
    anchor: { x: number; y: number } | undefined,
    designResolution: { width: number; height: number },
    nodeName: string
): BoundsCheckResult {
    const w = size?.width ?? 0, h = size?.height ?? 0;
    const ax = anchor?.x ?? 0.5, ay = anchor?.y ?? 0.5;
    const drW = designResolution.width, drH = designResolution.height;
    const halfW = drW / 2, halfH = drH / 2;

    const left = position.x - w * ax;
    const right = position.x + w * (1 - ax);
    const bottom = position.y - h * ay;
    const top = position.y + h * (1 - ay);

    const warnings: string[] = [];
    const fullyOff = right < -halfW || left > halfW || top < -halfH || bottom > halfH;
    const fullyIn = left >= -halfW && right <= halfW && bottom >= -halfH && top <= halfH;

    if (fullyOff) {
        warnings.push(`⚠ "${nodeName}" FULLY OFF-SCREEN: bbox(${left},${bottom})~(${right},${top}) outside (-${halfW},-${halfH})~(${halfW},${halfH}).`);
    } else if (!fullyIn) {
        const clips: string[] = [];
        if (left < -halfW) clips.push(`left=${left}<-${halfW}`);
        if (right > halfW) clips.push(`right=${right}>${halfW}`);
        if (bottom < -halfH) clips.push(`bottom=${bottom}<-${halfH}`);
        if (top > halfH) clips.push(`top=${top}>${halfH}`);
        warnings.push(`⚠ "${nodeName}" PARTIALLY OFF-SCREEN: ${clips.join(', ')}. Visible: (-${halfW},-${halfH})~(${halfW},${halfH}).`);
    }

    // Oversized check: 1.5x threshold avoids false positives for full-screen backgrounds
    if (w > drW * 1.5 || h > drH * 1.5) {
        warnings.push(`⚠ "${nodeName}" OVERSIZED: ${w}x${h} >> design ${drW}x${drH}.`);
    }

    return { isFullyVisible: fullyIn, warnings };
}
