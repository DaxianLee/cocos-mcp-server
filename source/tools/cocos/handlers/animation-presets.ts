/**
 * Animation Presets — preset builders for cocos_animation
 * Extracted from animation-handler.ts for better code organization.
 * External interface unchanged — AnimationHandler imports these helpers.
 */

import { ToolResponse } from '../../../types';
import { resolveAssetRef } from '../utils/asset-ref-resolver';

declare const Editor: any;

// --- Preset Definitions ---

export const PRESETS: Record<string, {
    name: string; description: string; category: string;
    params: Record<string, string>;
}> = {
    // Sprite
    sprite_sequence: { name: 'sprite_sequence', category: 'sprite', description: 'Create sprite sequence animation from folder or image list', params: { 'folder': 'Image folder path (db://...)', 'images': 'Image path array (alternative to folder)', 'sample': 'Frame rate (default: 12)', 'wrapMode': 'Wrap mode (default: loop)' } },
    sprite_fade_in: { name: 'sprite_fade_in', category: 'sprite', description: 'Fade in: opacity 0→255', params: { 'duration': 'Duration in frames (default: 30)' } },
    sprite_fade_out: { name: 'sprite_fade_out', category: 'sprite', description: 'Fade out: opacity 255→0', params: { 'duration': 'Duration in frames (default: 30)' } },
    // Transform
    transform_move: { name: 'transform_move', category: 'transform', description: 'Move from startValue to endValue', params: { 'startValue': '[x,y,z] start position', 'endValue': '[x,y,z] end position', 'duration': 'Duration in frames (default: 30)' } },
    transform_scale: { name: 'transform_scale', category: 'transform', description: 'Scale from startValue to endValue', params: { 'startValue': '[x,y,z] start scale (default: [0,0,0])', 'endValue': '[x,y,z] end scale (default: [1,1,1])', 'duration': 'Duration in frames (default: 30)' } },
    transform_rotate: { name: 'transform_rotate', category: 'transform', description: 'Rotate animation', params: { 'startValue': 'Start euler angles (default: [0,0,0])', 'endValue': 'End euler angles (default: [0,0,360])', 'duration': 'Duration in frames (default: 30)', 'wrapMode': 'Wrap mode (default: loop)' } },
    // Effect
    effect_blink: { name: 'effect_blink', category: 'effect', description: 'Opacity blink effect', params: { 'duration': 'Duration in frames (default: 30)', 'count': 'Blink count (default: 3)' } },
    effect_bounce: { name: 'effect_bounce', category: 'effect', description: 'Bounce scale: 0→1.2→1', params: { 'duration': 'Duration in frames (default: 30)' } },
    effect_shake: { name: 'effect_shake', category: 'effect', description: 'Position shake effect', params: { 'duration': 'Duration in frames (default: 20)', 'intensity': 'Shake intensity in pixels (default: 10)', 'count': 'Shake count (default: 5)' } },
    effect_float: { name: 'effect_float', category: 'effect', description: 'Gentle up-down floating', params: { 'duration': 'Duration in frames (default: 60)', 'distance': 'Float distance (default: 20)', 'wrapMode': 'Wrap mode (default: loop)' } },
    // Event
    event_batch: { name: 'event_batch', category: 'event', description: 'Batch add frame events', params: { 'events': '[{frame, func, params}] array (required)' } },
    // Combo
    combo_enter: { name: 'combo_enter', category: 'combo', description: 'Enter: slide in + fade in', params: { 'direction': 'left/right/top/bottom (default: left)', 'distance': 'Slide distance (default: 500)', 'duration': 'Duration in frames (default: 30)' } },
    combo_exit: { name: 'combo_exit', category: 'combo', description: 'Exit: slide out + fade out', params: { 'direction': 'left/right/top/bottom (default: right)', 'distance': 'Slide distance (default: 500)', 'duration': 'Duration in frames (default: 30)' } },
    combo_popup: { name: 'combo_popup', category: 'combo', description: 'Popup: scale bounce + fade in', params: { 'duration': 'Duration in frames (default: 20)' } },
    combo_attention: { name: 'combo_attention', category: 'combo', description: 'Attention: scale bounce + shake', params: { 'duration': 'Duration in frames (default: 30)' } },
};

// --- Public API ---

export function listPresets(): ToolResponse {
    const grouped: Record<string, any[]> = {};
    for (const preset of Object.values(PRESETS)) {
        if (!grouped[preset.category]) grouped[preset.category] = [];
        grouped[preset.category].push({ name: preset.name, description: preset.description, params: preset.params });
    }
    return { success: true, data: grouped, message: 'Available animation presets by category.' };
}

export async function buildPresetData(presetName: string, args: any): Promise<any> {
    const duration = args.duration ?? 30;

    switch (presetName) {
        // --- Sprite ---
        case 'sprite_sequence': return await buildSpriteSequence(args);
        case 'sprite_fade_in': return buildFade(duration, 0, 255);
        case 'sprite_fade_out': return buildFade(duration, 255, 0);

        // --- Transform ---
        case 'transform_move': return buildTransform(duration, 'position', args.startValue || [0, 0, 0], args.endValue || [0, 0, 0]);
        case 'transform_scale': return buildTransform(duration, 'scale', args.startValue || [0, 0, 0], args.endValue || [1, 1, 1]);
        case 'transform_rotate': {
            const data = buildTransform(args.duration ?? 30, 'eulerAngles', args.startValue || [0, 0, 0], args.endValue || [0, 0, 360]);
            data.wrapMode = args.wrapMode ?? 'loop';
            return data;
        }

        // --- Effect ---
        case 'effect_blink': return buildBlink(duration, args.count ?? 3);
        case 'effect_bounce': return buildBounce(duration);
        case 'effect_shake': return buildShake(args.duration ?? 20, args.intensity ?? 10, args.count ?? 5);
        case 'effect_float': {
            const data = buildFloat(args.duration ?? 60, args.distance ?? 20);
            data.wrapMode = args.wrapMode ?? 'loop';
            return data;
        }

        // --- Event ---
        case 'event_batch': {
            if (!args.events || !Array.isArray(args.events) || args.events.length === 0) {
                throw new Error('event_batch requires "events" parameter: [{frame, func, params}]');
            }
            return { events: args.events };
        }

        // --- Combo ---
        case 'combo_enter': return buildComboEnter(args);
        case 'combo_exit': return buildComboExit(args);
        case 'combo_popup': return buildComboPopup(duration);
        case 'combo_attention': return buildComboAttention(args);

        default:
            throw new Error(`No builder for preset "${presetName}"`);
    }
}

// --- Preset Builders ---

async function buildSpriteSequence(args: any): Promise<any> {
    let imagePaths: string[] = [];

    if (args.images && Array.isArray(args.images) && args.images.length > 0) {
        imagePaths = args.images;
    } else if (args.folder) {
        const folder = args.folder.endsWith('/') ? args.folder : args.folder + '/';
        const pattern = folder + '**/*';
        const assets = await Editor.Message.request('asset-db', 'query-assets', { pattern });
        if (!assets || assets.length === 0) {
            throw new Error(`No images found in folder "${folder}". Verify the path exists.`);
        }
        const imageExts = /\.(png|jpe?g|bmp|webp|gif)$/i;
        imagePaths = assets
            .map((a: any) => a.url || a.path || '')
            .filter((p: string) => imageExts.test(p))
            .sort((a: string, b: string) => a.localeCompare(b, undefined, { numeric: true }));

        if (imagePaths.length === 0) {
            throw new Error(`No image files found in folder "${folder}".`);
        }
    } else {
        throw new Error('sprite_sequence requires "folder" or "images" parameter.');
    }

    const keyframes: any[] = [];
    for (let i = 0; i < imagePaths.length; i++) {
        const ref = await resolveAssetRef(imagePaths[i], 'spriteFrame');
        if ('error' in ref) {
            throw new Error(`Failed to resolve image "${imagePaths[i]}": ${ref.error}`);
        }
        keyframes.push({ frame: i, value: { uuid: ref.uuid } });
    }

    const data: any = {
        tracks: [{ propKey: 'cc.Sprite.spriteFrame', keyframes }],
        sample: args.sample ?? 12,
    };
    if (args.wrapMode !== undefined) data.wrapMode = args.wrapMode;
    else data.wrapMode = 'loop';
    return data;
}

function buildFade(duration: number, startOpacity: number, endOpacity: number): any {
    return {
        tracks: [{
            propKey: 'cc.UIOpacity.opacity',
            keyframes: [
                { frame: 0, value: startOpacity },
                { frame: duration, value: endOpacity },
            ],
        }],
    };
}

function buildTransform(duration: number, propKey: string, startValue: number[], endValue: number[]): any {
    while (startValue.length < 3) startValue.push(propKey === 'scale' ? 1 : 0);
    while (endValue.length < 3) endValue.push(propKey === 'scale' ? 1 : 0);
    return {
        tracks: [{
            propKey,
            keyframes: [
                { frame: 0, value: [...startValue] },
                { frame: duration, value: [...endValue] },
            ],
        }],
    };
}

function buildBlink(duration: number, count: number): any {
    const keyframes: any[] = [];
    const interval = Math.floor(duration / (count * 2));
    for (let i = 0; i < count; i++) {
        keyframes.push({ frame: i * 2 * interval, value: 255 });
        keyframes.push({ frame: (i * 2 + 1) * interval, value: 0 });
    }
    keyframes.push({ frame: duration, value: 255 });
    return { tracks: [{ propKey: 'cc.UIOpacity.opacity', keyframes }] };
}

function buildBounce(duration: number): any {
    const mid = Math.floor(duration * 0.6);
    return {
        tracks: [{
            propKey: 'scale',
            keyframes: [
                { frame: 0, value: [0, 0, 0] },
                { frame: mid, value: [1.2, 1.2, 1.2] },
                { frame: duration, value: [1, 1, 1] },
            ],
        }],
    };
}

function buildShake(duration: number, intensity: number, count: number): any {
    const keyframes: any[] = [{ frame: 0, value: [0, 0, 0] }];
    const interval = Math.max(1, Math.floor(duration / (count * 2)));
    for (let i = 0; i < count; i++) {
        const offset = (i % 2 === 0 ? 1 : -1) * intensity;
        keyframes.push({ frame: (i * 2 + 1) * interval, value: [offset, 0, 0] });
        keyframes.push({ frame: (i * 2 + 2) * interval, value: [-offset, 0, 0] });
    }
    keyframes.push({ frame: duration, value: [0, 0, 0] });
    return { tracks: [{ propKey: 'position', keyframes }] };
}

function buildFloat(duration: number, distance: number): any {
    const half = Math.floor(duration / 2);
    return {
        tracks: [{
            propKey: 'position',
            keyframes: [
                { frame: 0, value: [0, 0, 0] },
                { frame: half, value: [0, distance, 0] },
                { frame: duration, value: [0, 0, 0] },
            ],
        }],
    };
}

function buildComboEnter(args: any): any {
    const duration = args.duration ?? 30;
    const distance = args.distance ?? 500;
    const direction = args.direction || 'left';
    const startPos = directionToOffset(direction, distance);
    return {
        tracks: [
            { propKey: 'position', keyframes: [{ frame: 0, value: startPos }, { frame: duration, value: [0, 0, 0] }] },
            { propKey: 'cc.UIOpacity.opacity', keyframes: [{ frame: 0, value: 0 }, { frame: duration, value: 255 }] },
        ],
    };
}

function buildComboExit(args: any): any {
    const duration = args.duration ?? 30;
    const distance = args.distance ?? 500;
    const direction = args.direction || 'right';
    const endPos = directionToOffset(direction, distance);
    return {
        tracks: [
            { propKey: 'position', keyframes: [{ frame: 0, value: [0, 0, 0] }, { frame: duration, value: endPos }] },
            { propKey: 'cc.UIOpacity.opacity', keyframes: [{ frame: 0, value: 255 }, { frame: duration, value: 0 }] },
        ],
    };
}

function buildComboPopup(duration: number): any {
    const mid = Math.floor(duration * 0.6);
    return {
        tracks: [
            { propKey: 'scale', keyframes: [{ frame: 0, value: [0, 0, 0] }, { frame: mid, value: [1.1, 1.1, 1.1] }, { frame: duration, value: [1, 1, 1] }] },
            { propKey: 'cc.UIOpacity.opacity', keyframes: [{ frame: 0, value: 0 }, { frame: Math.floor(duration * 0.3), value: 255 }] },
        ],
    };
}

function buildComboAttention(args: any): any {
    const duration = args.duration ?? 30;
    const half = Math.floor(duration / 2);
    const intensity = args.intensity ?? 10;
    const count = args.count ?? 3;

    const bounceEnd = half;
    const bounceMid = Math.floor(bounceEnd * 0.6);
    const scaleTracks = {
        propKey: 'scale',
        keyframes: [
            { frame: 0, value: [1, 1, 1] },
            { frame: bounceMid, value: [1.2, 1.2, 1.2] },
            { frame: bounceEnd, value: [1, 1, 1] },
        ],
    };

    const shakeKeyframes: any[] = [];
    const shakeInterval = Math.max(1, Math.floor((duration - half) / (count * 2)));
    for (let i = 0; i < count; i++) {
        const offset = (i % 2 === 0 ? 1 : -1) * intensity;
        shakeKeyframes.push({ frame: half + (i * 2) * shakeInterval, value: [offset, 0, 0] });
        shakeKeyframes.push({ frame: half + (i * 2 + 1) * shakeInterval, value: [-offset, 0, 0] });
    }
    shakeKeyframes.push({ frame: duration, value: [0, 0, 0] });

    return {
        tracks: [
            scaleTracks,
            { propKey: 'position', keyframes: [{ frame: 0, value: [0, 0, 0] }, ...shakeKeyframes] },
        ],
    };
}

function directionToOffset(direction: string, distance: number): number[] {
    switch (direction.toLowerCase()) {
        case 'left': return [-distance, 0, 0];
        case 'right': return [distance, 0, 0];
        case 'top': case 'up': return [0, distance, 0];
        case 'bottom': case 'down': return [0, -distance, 0];
        default: return [-distance, 0, 0];
    }
}
