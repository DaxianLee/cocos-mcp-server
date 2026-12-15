"use strict";
/**
 * Animation Presets — preset builders for cocos_animation
 * Extracted from animation-handler.ts for better code organization.
 * External interface unchanged — AnimationHandler imports these helpers.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.PRESETS = void 0;
exports.listPresets = listPresets;
exports.buildPresetData = buildPresetData;
const asset_ref_resolver_1 = require("../utils/asset-ref-resolver");
// --- Preset Definitions ---
exports.PRESETS = {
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
function listPresets() {
    const grouped = {};
    for (const preset of Object.values(exports.PRESETS)) {
        if (!grouped[preset.category])
            grouped[preset.category] = [];
        grouped[preset.category].push({ name: preset.name, description: preset.description, params: preset.params });
    }
    return { success: true, data: grouped, message: 'Available animation presets by category.' };
}
async function buildPresetData(presetName, args) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k;
    const duration = (_a = args.duration) !== null && _a !== void 0 ? _a : 30;
    switch (presetName) {
        // --- Sprite ---
        case 'sprite_sequence': return await buildSpriteSequence(args);
        case 'sprite_fade_in': return buildFade(duration, 0, 255);
        case 'sprite_fade_out': return buildFade(duration, 255, 0);
        // --- Transform ---
        case 'transform_move': return buildTransform(duration, 'position', args.startValue || [0, 0, 0], args.endValue || [0, 0, 0]);
        case 'transform_scale': return buildTransform(duration, 'scale', args.startValue || [0, 0, 0], args.endValue || [1, 1, 1]);
        case 'transform_rotate': {
            const data = buildTransform((_b = args.duration) !== null && _b !== void 0 ? _b : 30, 'eulerAngles', args.startValue || [0, 0, 0], args.endValue || [0, 0, 360]);
            data.wrapMode = (_c = args.wrapMode) !== null && _c !== void 0 ? _c : 'loop';
            return data;
        }
        // --- Effect ---
        case 'effect_blink': return buildBlink(duration, (_d = args.count) !== null && _d !== void 0 ? _d : 3);
        case 'effect_bounce': return buildBounce(duration);
        case 'effect_shake': return buildShake((_e = args.duration) !== null && _e !== void 0 ? _e : 20, (_f = args.intensity) !== null && _f !== void 0 ? _f : 10, (_g = args.count) !== null && _g !== void 0 ? _g : 5);
        case 'effect_float': {
            const data = buildFloat((_h = args.duration) !== null && _h !== void 0 ? _h : 60, (_j = args.distance) !== null && _j !== void 0 ? _j : 20);
            data.wrapMode = (_k = args.wrapMode) !== null && _k !== void 0 ? _k : 'loop';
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
async function buildSpriteSequence(args) {
    var _a;
    let imagePaths = [];
    if (args.images && Array.isArray(args.images) && args.images.length > 0) {
        imagePaths = args.images;
    }
    else if (args.folder) {
        const folder = args.folder.endsWith('/') ? args.folder : args.folder + '/';
        const pattern = folder + '**/*';
        const assets = await Editor.Message.request('asset-db', 'query-assets', { pattern });
        if (!assets || assets.length === 0) {
            throw new Error(`No images found in folder "${folder}". Verify the path exists.`);
        }
        const imageExts = /\.(png|jpe?g|bmp|webp|gif)$/i;
        imagePaths = assets
            .map((a) => a.url || a.path || '')
            .filter((p) => imageExts.test(p))
            .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
        if (imagePaths.length === 0) {
            throw new Error(`No image files found in folder "${folder}".`);
        }
    }
    else {
        throw new Error('sprite_sequence requires "folder" or "images" parameter.');
    }
    const keyframes = [];
    for (let i = 0; i < imagePaths.length; i++) {
        const ref = await (0, asset_ref_resolver_1.resolveAssetRef)(imagePaths[i], 'spriteFrame');
        if ('error' in ref) {
            throw new Error(`Failed to resolve image "${imagePaths[i]}": ${ref.error}`);
        }
        keyframes.push({ frame: i, value: { uuid: ref.uuid } });
    }
    const data = {
        tracks: [{ propKey: 'cc.Sprite.spriteFrame', keyframes }],
        sample: (_a = args.sample) !== null && _a !== void 0 ? _a : 12,
    };
    if (args.wrapMode !== undefined)
        data.wrapMode = args.wrapMode;
    else
        data.wrapMode = 'loop';
    return data;
}
function buildFade(duration, startOpacity, endOpacity) {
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
function buildTransform(duration, propKey, startValue, endValue) {
    while (startValue.length < 3)
        startValue.push(propKey === 'scale' ? 1 : 0);
    while (endValue.length < 3)
        endValue.push(propKey === 'scale' ? 1 : 0);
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
function buildBlink(duration, count) {
    const keyframes = [];
    const interval = Math.floor(duration / (count * 2));
    for (let i = 0; i < count; i++) {
        keyframes.push({ frame: i * 2 * interval, value: 255 });
        keyframes.push({ frame: (i * 2 + 1) * interval, value: 0 });
    }
    keyframes.push({ frame: duration, value: 255 });
    return { tracks: [{ propKey: 'cc.UIOpacity.opacity', keyframes }] };
}
function buildBounce(duration) {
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
function buildShake(duration, intensity, count) {
    const keyframes = [{ frame: 0, value: [0, 0, 0] }];
    const interval = Math.max(1, Math.floor(duration / (count * 2)));
    for (let i = 0; i < count; i++) {
        const offset = (i % 2 === 0 ? 1 : -1) * intensity;
        keyframes.push({ frame: (i * 2 + 1) * interval, value: [offset, 0, 0] });
        keyframes.push({ frame: (i * 2 + 2) * interval, value: [-offset, 0, 0] });
    }
    keyframes.push({ frame: duration, value: [0, 0, 0] });
    return { tracks: [{ propKey: 'position', keyframes }] };
}
function buildFloat(duration, distance) {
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
function buildComboEnter(args) {
    var _a, _b;
    const duration = (_a = args.duration) !== null && _a !== void 0 ? _a : 30;
    const distance = (_b = args.distance) !== null && _b !== void 0 ? _b : 500;
    const direction = args.direction || 'left';
    const startPos = directionToOffset(direction, distance);
    return {
        tracks: [
            { propKey: 'position', keyframes: [{ frame: 0, value: startPos }, { frame: duration, value: [0, 0, 0] }] },
            { propKey: 'cc.UIOpacity.opacity', keyframes: [{ frame: 0, value: 0 }, { frame: duration, value: 255 }] },
        ],
    };
}
function buildComboExit(args) {
    var _a, _b;
    const duration = (_a = args.duration) !== null && _a !== void 0 ? _a : 30;
    const distance = (_b = args.distance) !== null && _b !== void 0 ? _b : 500;
    const direction = args.direction || 'right';
    const endPos = directionToOffset(direction, distance);
    return {
        tracks: [
            { propKey: 'position', keyframes: [{ frame: 0, value: [0, 0, 0] }, { frame: duration, value: endPos }] },
            { propKey: 'cc.UIOpacity.opacity', keyframes: [{ frame: 0, value: 255 }, { frame: duration, value: 0 }] },
        ],
    };
}
function buildComboPopup(duration) {
    const mid = Math.floor(duration * 0.6);
    return {
        tracks: [
            { propKey: 'scale', keyframes: [{ frame: 0, value: [0, 0, 0] }, { frame: mid, value: [1.1, 1.1, 1.1] }, { frame: duration, value: [1, 1, 1] }] },
            { propKey: 'cc.UIOpacity.opacity', keyframes: [{ frame: 0, value: 0 }, { frame: Math.floor(duration * 0.3), value: 255 }] },
        ],
    };
}
function buildComboAttention(args) {
    var _a, _b, _c;
    const duration = (_a = args.duration) !== null && _a !== void 0 ? _a : 30;
    const half = Math.floor(duration / 2);
    const intensity = (_b = args.intensity) !== null && _b !== void 0 ? _b : 10;
    const count = (_c = args.count) !== null && _c !== void 0 ? _c : 3;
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
    const shakeKeyframes = [];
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
function directionToOffset(direction, distance) {
    switch (direction.toLowerCase()) {
        case 'left': return [-distance, 0, 0];
        case 'right': return [distance, 0, 0];
        case 'top':
        case 'up': return [0, distance, 0];
        case 'bottom':
        case 'down': return [0, -distance, 0];
        default: return [-distance, 0, 0];
    }
}
