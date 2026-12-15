"use strict";
/**
 * Animation Handler — cocos_animation
 * Complete animation editing: playback control, keyframe operations,
 * track management, clip properties, events, and queries.
 *
 * Parameters simplified: 22 → 13
 * - frame/frames/srcFrames merged → frame (number|number[])
 * - dstFrame/offsets/spacingFrames merged → target (number)
 * - funcName/params/events merged → eventData (object|array)
 * - customData/curveData merged → data (any)
 * - srcPath/dstPath removed → reuse nodePath + target
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.AnimationHandler = void 0;
const param_validator_1 = require("../utils/param-validator");
const mcp_logger_1 = require("../utils/mcp-logger");
const asset_ref_resolver_1 = require("../utils/asset-ref-resolver");
const node_resolver_1 = require("../utils/node-resolver");
const animation_presets_1 = require("./animation-presets");
const animation_file_writer_1 = require("./animation-file-writer");
const api_adapter_1 = require("../../../compat/api-adapter");
const ACTION_PARAMS = {
    // Playback control
    play: { required: ['clipUuid'], optional: ['nodeUuid'] },
    pause: { required: ['clipUuid'] },
    resume: { required: ['clipUuid'] },
    stop: { required: ['clipUuid'] },
    // Clip properties
    change_sample: { required: ['clipUuid', 'sample'] },
    change_speed: { required: ['clipUuid', 'speed'] },
    change_wrap_mode: {
        required: ['clipUuid', 'wrapMode'],
        enums: { wrapMode: ['0', '1', '2', '22', '36'] }
    },
    // Track (property) operations
    create_prop: { required: ['clipUuid', 'nodePath', 'propKey'] },
    remove_prop: { required: ['clipUuid', 'nodePath', 'propKey'] },
    // Keyframe operations
    create_key: { required: ['clipUuid', 'nodePath', 'propKey', 'frame'], optional: ['data'] },
    update_key: { required: ['clipUuid', 'nodePath', 'propKey', 'frame'] },
    remove_key: { required: ['clipUuid', 'nodePath', 'propKey', 'frame'] },
    move_keys: { required: ['clipUuid', 'nodePath', 'propKey', 'frame', 'target'] },
    copy_keys_to: { required: ['clipUuid', 'nodePath', 'propKey', 'frame', 'target'] },
    spacing_keys: { required: ['clipUuid', 'nodePath', 'propKey', 'frame', 'target'] },
    clear_keys: { required: ['clipUuid', 'nodePath', 'propKey'] },
    // Curve editing
    modify_curve: { required: ['clipUuid', 'nodePath', 'propKey', 'frame', 'data'] },
    // Event operations
    add_event: { required: ['clipUuid', 'frame', 'eventData'] },
    delete_event: { required: ['clipUuid', 'frame'] },
    update_event: { required: ['clipUuid', 'frame', 'eventData'] },
    move_events: { required: ['clipUuid', 'frame', 'target'] },
    copy_events_to: { required: ['clipUuid', 'frame', 'target'] },
    // Node data operations
    remove_node: { required: ['clipUuid', 'nodePath'] },
    change_node_path: { required: ['clipUuid', 'nodePath', 'target'] },
    // Query operations
    query_clips_info: { required: ['nodeUuid'] },
    query_clip: { required: ['nodeUuid', 'clipUuid'] },
    query_clip_dump: { required: ['nodeUuid', 'clipUuid'] },
    query_value_at_frame: { required: ['clipUuid', 'nodePath', 'propKey', 'frame'] },
    query_properties: { required: ['nodeUuid'] },
    query_state: {},
    // Animation edit mode
    query_edit_info: {},
    enter_edit: { required: ['nodeUuid', 'clipUuid'] },
    exit_edit: { required: ['nodeUuid'] },
    // Save
    save_clip: { required: ['nodeUuid', 'clipUuid'] },
    // Create new clip file
    create_clip: { required: ['url'], optional: ['clipName'] },
    // Batch: one-call intent-driven animation creation
    batch: { required: ['clipUuid', 'data'], optional: ['nodePath'] },
    // Batch via file: write .anim file directly (no edit mode needed)
    batch_file: { required: ['clipUuid', 'data'], optional: ['nodePath'] },
    // Preset: one-call common animations
    preset_list: {},
    preset: {
        required: ['clipUuid', 'preset'],
        optional: ['nodePath', 'nodeUuid', 'folder', 'images', 'sample', 'wrapMode',
            'duration', 'direction', 'distance', 'count', 'intensity',
            'startValue', 'endValue', 'events', 'writeMode']
    },
};
class AnimationHandler {
    getToolDefinition() {
        return {
            name: 'animation',
            description: 'Animation editing — clips, keyframes, tracks, events, presets, batch operations.\nRecommended: batch_file (no edit mode needed), fallback to batch. Use preset for common animations.\nExample: {action:"preset", clipUuid:"...", preset:"sprite_fade_in"} or {action:"add_event", clipUuid:"...", frame:10, eventData:{func:"onHit"}}',
            inputSchema: {
                type: 'object',
                properties: {
                    action: {
                        type: 'string',
                        enum: Object.keys(ACTION_PARAMS),
                        description: 'Animation action to perform'
                    },
                    // Common params
                    nodeUuid: { type: 'string', description: 'Node UUID (has Animation component)' },
                    node: { type: 'string', description: 'Node name or path, e.g. "Canvas/GameRoot"' },
                    clipUuid: { type: 'string', description: 'AnimationClip UUID' },
                    nodePath: { type: 'string', description: 'Node path in clip, e.g. "/" for root' },
                    propKey: { type: 'string', description: 'Property key, e.g. "position", "cc.Sprite.spriteFrame". For modify_curve specify a scalar channel such as "position.x".' },
                    // Unified frame param
                    frame: {
                        description: 'Frame index (number) or array of indices'
                    },
                    target: {
                        description: 'Target: dest frame, offset, spacing, or node path'
                    },
                    data: {
                        description: 'Action-specific data. Supports db:// path auto-resolve'
                    },
                    eventData: {
                        description: 'Event data: {func, params} or array of events'
                    },
                    // Clip properties
                    sample: { type: 'number', description: 'Sample rate (frames per second)' },
                    speed: { type: 'number', description: 'Playback speed' },
                    wrapMode: {
                        type: 'number',
                        description: 'Wrap mode: 0=Default, 1=Normal, 2=Loop, 36=PingPong'
                    },
                    // Preset params
                    preset: { type: 'string', description: 'Preset name, e.g. "sprite_fade_in", "effect_bounce", "sprite_sequence"' },
                    folder: { type: 'string', description: 'Image folder for sprite_sequence' },
                    images: { type: 'array', items: { type: 'string' }, description: 'Image paths for sprite_sequence' },
                    duration: { type: 'number', description: 'Duration in frames, default 30' },
                    direction: { type: 'string', description: 'Direction: left, right, top, bottom' },
                    distance: { type: 'number', description: 'Distance for slide/float, default 500' },
                    count: { type: 'number', description: 'Repeat count for blink/shake, default 3' },
                    intensity: { type: 'number', description: 'Intensity for shake, default 10' },
                    startValue: { description: 'Start value, e.g. [0,0,0]' },
                    endValue: { description: 'End value, e.g. [100,200,0]' },
                    events: { type: 'array', items: { type: 'object', properties: { frame: { type: 'number' }, func: { type: 'string' }, params: { type: 'array', items: { type: 'string' } } } }, description: 'Event array: [{frame, func, params}]' },
                    writeMode: { type: 'string', enum: ['api', 'file'], description: 'Write mode: "api" or "file" (no edit mode needed)' },
                    url: { type: 'string', description: 'db:// path for create_clip' },
                    clipName: { type: 'string', description: 'Clip name, default derived from filename' },
                },
                required: ['action']
            }
        };
    }
    async execute(args) {
        // Auto-fix args for low-capability models sending wrong formats
        await this.autoFixArgs(args);
        // Resolve node name/path to UUID if 'node' provided instead of 'nodeUuid'
        if (args.node && !args.nodeUuid) {
            const resolved = await (0, node_resolver_1.safeResolveNode)(args.node, 'node');
            if (typeof resolved === 'string') {
                args.nodeUuid = resolved;
            }
            else {
                return resolved; // error response
            }
        }
        // Normalize frame: ensure array where needed
        this.normalizeFrame(args);
        const validationError = (0, param_validator_1.validateArgs)(args, 'animation', ACTION_PARAMS);
        if (validationError)
            return validationError;
        const { action } = args;
        mcp_logger_1.MCPLogger.info('AnimationHandler', `execute: action=${action}`);
        try {
            switch (action) {
                // Playback
                case 'play': return await this.changeClipState('play', args.clipUuid);
                case 'pause': return await this.changeClipState('pause', args.clipUuid);
                case 'resume': return await this.changeClipState('resume', args.clipUuid);
                case 'stop': return await this.changeClipState('stop', args.clipUuid);
                // Clip properties
                case 'change_sample': return await this.animationOp('changeSample', [args.clipUuid, Number(args.sample)], args);
                case 'change_speed': return await this.animationOp('changeSpeed', [args.clipUuid, Number(args.speed)], args);
                case 'change_wrap_mode': return await this.animationOp('changeWrapMode', [args.clipUuid, Number(args.wrapMode)], args);
                // Track operations
                case 'create_prop': return await this.animationOp('createProp', [args.clipUuid, args.nodePath, args.propKey], args);
                case 'remove_prop': return await this.animationOp('removeProp', [args.clipUuid, args.nodePath, args.propKey], args);
                // Keyframe operations
                case 'create_key': return await this.animationOp('createKey', [args.clipUuid, args.nodePath, args.propKey, Number(args.frame), args.data || null], args);
                case 'update_key': return await this.animationOp('updateKey', [args.clipUuid, args.nodePath, args.propKey, args.frame], args);
                case 'remove_key': return await this.animationOp('removeKey', [args.clipUuid, args.nodePath, args.propKey, args.frame], args);
                case 'move_keys': return await this.animationOp('moveKeys', [args.clipUuid, args.nodePath, args.propKey, args.frame, args.target], args);
                case 'copy_keys_to': return await this.animationOp('copyKeysTo', [args.clipUuid, args.nodePath, args.propKey, args.frame, Number(args.target)], args);
                case 'spacing_keys': return await this.animationOp('spacingKeys', [args.clipUuid, args.nodePath, args.propKey, args.frame, Number(args.target)], args);
                case 'clear_keys': return await this.animationOp('clearKeys', [args.clipUuid, args.nodePath, args.propKey], args);
                // Curve editing
                case 'modify_curve': return await this.animationOp('modifyCurveOfKey', [args.clipUuid, args.nodePath, args.propKey, Number(args.frame), args.data], args);
                // Event operations
                case 'add_event': {
                    const evt = args.eventData || {};
                    return await this.animationOp('addEvent', [args.clipUuid, Number(args.frame), evt.func || evt.funcName || '', evt.params || []], args);
                }
                case 'delete_event': return await this.animationOp('deleteEvent', [args.clipUuid, args.frame], args);
                case 'update_event': return await this.animationOp('updateEvent', [args.clipUuid, args.frame, Array.isArray(args.eventData) ? args.eventData : [args.eventData]], args);
                case 'move_events': return await this.animationOp('moveEvents', [args.clipUuid, args.frame, Number(args.target)], args);
                case 'copy_events_to': return await this.animationOp('copyEventsTo', [args.clipUuid, args.frame, Number(args.target)], args);
                // Node data operations
                case 'remove_node': return await this.animationOp('removeNode', [args.clipUuid, args.nodePath], args);
                case 'change_node_path': return await this.animationOp('changeNodeDataPath', [args.clipUuid, args.nodePath, args.target], args);
                // Queries
                case 'query_clips_info': return await this.queryClipsInfo(args.nodeUuid);
                case 'query_clip': return await this.queryClip(args.nodeUuid, args.clipUuid);
                case 'query_clip_dump': return await this.queryClipDump(args.nodeUuid, args.clipUuid);
                case 'query_value_at_frame': return await this.queryValueAtFrame(args.clipUuid, args.nodePath, args.propKey, Number(args.frame));
                case 'query_properties': return await this.queryProperties(args.nodeUuid);
                case 'query_state': return await this.queryState();
                // Animation edit mode
                case 'query_edit_info': return await this.queryEditInfo();
                case 'enter_edit': return await this.enterEditMode(args.nodeUuid, args.clipUuid);
                case 'exit_edit': return await this.exitEditMode(args.nodeUuid);
                // Create new clip
                case 'create_clip': return await this.createClip(args.url, args.clipName);
                // Save
                case 'save_clip': return await this.saveClip(args.nodeUuid, args.clipUuid);
                // Batch: intent-driven one-call animation creation
                case 'batch': return await this.handleBatch(args);
                // Batch via file: write .anim file directly (no edit mode needed)
                case 'batch_file': return await (0, animation_file_writer_1.handleBatchViaFile)(args, args.data, this.delay);
                // Preset: one-call common animations
                case 'preset_list': return this.handlePresetList();
                case 'preset': return await this.handlePreset(args);
                default:
                    return { success: false, error: `Unknown animation action: ${action}`, instruction: (0, param_validator_1.guideHint)('animation') };
            }
        }
        catch (err) {
            return { success: false, error: `Animation ${action} failed: ${err.message}`, instruction: (0, param_validator_1.guideHint)('animation', action) };
        }
    }
    // --- Normalize frame: single number → array where the API expects arrays ---
    normalizeFrame(args) {
        const arrayActions = ['update_key', 'remove_key', 'move_keys', 'copy_keys_to', 'spacing_keys', 'delete_event', 'update_event', 'move_events', 'copy_events_to'];
        if (arrayActions.includes(args.action) && typeof args.frame === 'number') {
            args.frame = [args.frame];
        }
    }
    // --- Self-check / Auto-fix for args sent by low-capability models ---
    async autoFixArgs(args) {
        // 1. URL auto-fix: add db:// prefix and .anim extension
        if (args.url) {
            if (!args.url.startsWith('db://')) {
                args.url = 'db://' + args.url;
            }
            if (!args.url.endsWith('.anim')) {
                args.url = args.url + '.anim';
            }
        }
        // 2. wrapMode string-to-number mapping
        if (args.wrapMode !== undefined && typeof args.wrapMode === 'string') {
            const wrapModeMap = {
                'default': 0, 'normal': 1, 'loop': 2, 'ping-pong': 3, 'pingpong': 3,
                'reverse': 4, 'loop-reverse': 5, 'loopreverse': 5
            };
            const lower = args.wrapMode.toLowerCase();
            if (wrapModeMap[lower] !== undefined) {
                mcp_logger_1.MCPLogger.info('AnimationHandler', `autoFix: wrapMode "${args.wrapMode}" -> ${wrapModeMap[lower]}`);
                args.wrapMode = wrapModeMap[lower];
            }
        }
        // 3. Track path alias mapping
        const pathAliases = {
            'rotation': 'eulerAngles', 'rot': 'eulerAngles',
            'pos': 'position', 'translate': 'position',
            'scl': 'scale', 'size': 'scale',
            'colour': 'color', 'col': 'color',
            'alpha': 'opacity',
            'visible': 'active',
            'sprite': 'spriteFrame'
        };
        // Fix propKey alias
        if (args.propKey && typeof args.propKey === 'string' && pathAliases[args.propKey]) {
            mcp_logger_1.MCPLogger.info('AnimationHandler', `autoFix: propKey "${args.propKey}" -> "${pathAliases[args.propKey]}"`);
            args.propKey = pathAliases[args.propKey];
        }
        // Fix tracks array if present
        if (args.tracks && Array.isArray(args.tracks)) {
            for (const track of args.tracks) {
                if (track.path && pathAliases[track.path]) {
                    mcp_logger_1.MCPLogger.info('AnimationHandler', `autoFix: track.path "${track.path}" -> "${pathAliases[track.path]}"`);
                    track.path = pathAliases[track.path];
                }
            }
        }
        // 4. Keyframe value normalization
        if (args.tracks && Array.isArray(args.tracks)) {
            for (const track of args.tracks) {
                if (track.keyframes && Array.isArray(track.keyframes)) {
                    for (const kf of track.keyframes) {
                        // Convert string values to numbers
                        if (typeof kf.value === 'string') {
                            const num = parseFloat(kf.value);
                            if (!isNaN(num))
                                kf.value = num;
                        }
                        // Pad short arrays for position/scale/eulerAngles (need [x,y,z])
                        if (Array.isArray(kf.value) && ['position', 'scale', 'eulerAngles'].includes(track.path)) {
                            while (kf.value.length < 3)
                                kf.value.push(track.path === 'scale' ? 1 : 0);
                        }
                    }
                }
            }
        }
        // Also fix data (formerly customData) keyframe values for create_key action
        if (args.data && args.data.newValue !== undefined) {
            const val = args.data.newValue;
            if (typeof val === 'string') {
                const num = parseFloat(val);
                if (!isNaN(num))
                    args.data.newValue = num;
            }
            if (Array.isArray(val) && args.propKey && ['position', 'scale', 'eulerAngles'].includes(args.propKey)) {
                while (val.length < 3)
                    val.push(args.propKey === 'scale' ? 1 : 0);
            }
        }
        // 5. SpriteFrame UUID validation
        if (args.tracks && Array.isArray(args.tracks)) {
            for (const track of args.tracks) {
                if (track.path === 'spriteFrame' && track.keyframes) {
                    for (const kf of track.keyframes) {
                        if (typeof kf.value === 'string') {
                            kf.value = await this.fixSpriteFrameUuid(kf.value);
                        }
                    }
                }
            }
        }
        // Also handle spriteFrame in data (formerly customData) for create_key
        if (args.propKey === 'cc.Sprite.spriteFrame' || args.propKey === 'spriteFrame') {
            if (args.data && args.data.newValue && typeof args.data.newValue.uuid === 'string') {
                args.data.newValue.uuid = await this.fixSpriteFrameUuid(args.data.newValue.uuid);
            }
        }
        // 6. Backward compat: map old param names to new unified ones
        if (args.customData && !args.data)
            args.data = args.customData;
        if (args.curveData && !args.data)
            args.data = args.curveData;
        if (args.srcFrames && !args.frame)
            args.frame = args.srcFrames;
        if (args.dstFrame !== undefined && args.target === undefined)
            args.target = args.dstFrame;
        if (args.offsets !== undefined && args.target === undefined)
            args.target = args.offsets;
        if (args.spacingFrames !== undefined && args.target === undefined)
            args.target = args.spacingFrames;
        if (args.offset !== undefined && args.target === undefined)
            args.target = args.offset;
        if (args.srcPath && !args.nodePath)
            args.nodePath = args.srcPath;
        if (args.dstPath !== undefined && args.target === undefined)
            args.target = args.dstPath;
        // eventData compat: old funcName/params → eventData
        if (args.funcName && !args.eventData) {
            args.eventData = { func: args.funcName, params: args.params || [] };
        }
        if (args.events && !args.eventData)
            args.eventData = args.events;
    }
    // --- SpriteFrame UUID fix helper ---
    async fixSpriteFrameUuid(value) {
        const ref = await (0, asset_ref_resolver_1.resolveAssetRef)(value, 'spriteFrame');
        if ('error' in ref) {
            mcp_logger_1.MCPLogger.warn('AnimationHandler', `SpriteFrame resolve failed for "${value}": ${ref.error}`);
            return value; // Return original to avoid breaking — caller handles errors
        }
        return ref.uuid;
    }
    // --- Core: animation-operation ---
    async animationOp(funcName, opArgs, rawArgs) {
        const result = await (0, api_adapter_1.animationOperation)([{ funcName, args: opArgs }], null);
        // Check for operation failure
        if (result && result.state === 'failure') {
            return {
                success: false,
                error: `Animation operation "${funcName}" failed${result.reason ? ': ' + result.reason : ''}. Make sure you have entered animation edit mode first: use action "enter_edit" with nodeUuid and clipUuid.`,
                data: result,
            };
        }
        // Auto-save clip cache if nodeUuid is available
        if (rawArgs.nodeUuid && rawArgs.clipUuid) {
            try {
                await (0, api_adapter_1.saveClipCache)(rawArgs.nodeUuid, rawArgs.clipUuid);
            }
            catch (e) {
                mcp_logger_1.MCPLogger.warn('AnimationHandler', `save-clip-cache failed: ${e.message}`);
            }
        }
        return {
            success: true,
            data: result,
            message: `Animation operation "${funcName}" executed successfully.`
        };
    }
    // --- Playback Control ---
    async changeClipState(state, clipUuid) {
        const result = await Editor.Message.request('scene', 'change-clip-state', state, clipUuid);
        return {
            success: true,
            data: result,
            message: `Animation clip state changed to "${state}".`
        };
    }
    // --- Query Operations ---
    async queryClipsInfo(nodeUuid) {
        const result = await Editor.Message.request('scene', 'query-animation-clips-info', nodeUuid);
        return {
            success: true,
            data: result,
            message: `Queried animation clips info for node ${nodeUuid}.`
        };
    }
    async queryClip(nodeUuid, clipUuid) {
        const result = await Editor.Message.request('scene', 'query-animation-clip', nodeUuid, clipUuid);
        return {
            success: true,
            data: result,
            message: `Queried animation clip ${clipUuid}.`
        };
    }
    async queryClipDump(nodeUuid, clipUuid) {
        const result = await Editor.Message.request('scene', 'execute-scene-script', {
            name: 'animator',
            method: 'queryClipDump',
            args: [nodeUuid, clipUuid]
        });
        return {
            success: true,
            data: result,
            message: `Queried clip dump for ${clipUuid}.`
        };
    }
    async queryValueAtFrame(clipUuid, nodePath, propKey, frame) {
        const result = await Editor.Message.request('scene', 'query-property-value-at-frame', clipUuid, nodePath, propKey, frame);
        return {
            success: true,
            data: result,
            message: `Value at frame ${frame} for ${propKey}: retrieved.`
        };
    }
    async queryProperties(nodeUuid) {
        const result = await Editor.Message.request('scene', 'query-animation-properties', nodeUuid);
        return {
            success: true,
            data: result,
            message: `Queried animatable properties for node ${nodeUuid}.`
        };
    }
    async queryState() {
        const result = await Editor.Message.request('scene', 'query-animation-state');
        return {
            success: true,
            data: result,
            message: 'Queried current animation state.'
        };
    }
    async queryEditInfo() {
        try {
            const info = await Editor.Message.request('scene', 'query-current-animation-info');
            const state = await Editor.Message.request('scene', 'query-animation-state');
            const isEditing = !!((info === null || info === void 0 ? void 0 : info.clip) || (info === null || info === void 0 ? void 0 : info.clipid));
            return {
                success: true,
                data: {
                    isEditing,
                    clip: (info === null || info === void 0 ? void 0 : info.clip) || (info === null || info === void 0 ? void 0 : info.clipid) || null,
                    node: (info === null || info === void 0 ? void 0 : info.node) || (info === null || info === void 0 ? void 0 : info.rootid) || null,
                    rootNode: (info === null || info === void 0 ? void 0 : info.rootNode) || (info === null || info === void 0 ? void 0 : info.rootid) || null,
                    state: state || null,
                    info,
                },
                message: isEditing
                    ? `Animation edit mode active. Use the clipUuid from data.clip to perform write operations.`
                    : 'Not in animation edit mode. User must open Animation panel in Creator and select a clip first.',
            };
        }
        catch (err) {
            return {
                success: true,
                data: { isEditing: false, clip: null, node: null },
                message: 'Not in animation edit mode. User must open Animation panel in Creator and select a clip first.',
            };
        }
    }
    // --- Batch: intent-driven one-call animation creation ---
    async handleBatch(args) {
        var _a, _b, _c;
        const { clipUuid, data } = args;
        const nodePath = args.nodePath || '/';
        if (!data || typeof data !== 'object') {
            return { success: false, error: 'batch action requires data to be an object with tracks/events/clip properties' };
        }
        // Property alias map (same as autoFixArgs)
        const pathAliases = {
            'rotation': 'eulerAngles', 'rot': 'eulerAngles',
            'pos': 'position', 'translate': 'position',
            'scl': 'scale', 'size': 'scale',
            'colour': 'color', 'col': 'color',
            'alpha': 'opacity',
            'visible': 'active',
            'sprite': 'spriteFrame'
        };
        const operations = [];
        // 1. Clip properties
        if (data.sample !== undefined) {
            operations.push({ funcName: 'changeSample', args: [clipUuid, Number(data.sample)] });
        }
        if (data.speed !== undefined) {
            operations.push({ funcName: 'changeSpeed', args: [clipUuid, Number(data.speed)] });
        }
        if (data.wrapMode !== undefined) {
            let wrapMode = data.wrapMode;
            if (typeof wrapMode === 'string') {
                const wrapModeMap = {
                    'default': 0, 'normal': 1, 'loop': 2, 'ping-pong': 3, 'pingpong': 3,
                    'reverse': 4, 'loop-reverse': 5, 'loopreverse': 5
                };
                wrapMode = (_a = wrapModeMap[wrapMode.toLowerCase()]) !== null && _a !== void 0 ? _a : Number(wrapMode);
            }
            operations.push({ funcName: 'changeWrapMode', args: [clipUuid, Number(wrapMode)] });
        }
        // 2. Tracks: createProp + createKey for each track
        if (data.tracks && Array.isArray(data.tracks)) {
            for (const track of data.tracks) {
                let propKey = track.propKey || track.path || track.prop;
                if (!propKey)
                    continue;
                // Auto-fix alias
                if (pathAliases[propKey]) {
                    mcp_logger_1.MCPLogger.info('AnimationHandler', `batch autoFix: propKey "${propKey}" -> "${pathAliases[propKey]}"`);
                    propKey = pathAliases[propKey];
                }
                const trackNodePath = track.nodePath || nodePath;
                // Create the property track
                operations.push({ funcName: 'createProp', args: [clipUuid, trackNodePath, propKey] });
                // Create keyframes
                if (track.keyframes && Array.isArray(track.keyframes)) {
                    for (const kf of track.keyframes) {
                        const frame = Number(kf.frame);
                        let customData = null;
                        if (kf.value !== undefined) {
                            let value = kf.value;
                            // Auto-fix: string to number
                            if (typeof value === 'string') {
                                const num = parseFloat(value);
                                if (!isNaN(num))
                                    value = num;
                            }
                            // Auto-fix: pad short arrays for vector properties
                            if (Array.isArray(value) && ['position', 'scale', 'eulerAngles'].includes(propKey)) {
                                value = [...value];
                                while (value.length < 3)
                                    value.push(propKey === 'scale' ? 1 : 0);
                            }
                            // Auto-fix: spriteFrame UUID
                            if (propKey === 'spriteFrame' || propKey === 'cc.Sprite.spriteFrame') {
                                if (typeof value === 'string') {
                                    value = { uuid: await this.fixSpriteFrameUuid(value) };
                                }
                                else if (value && typeof value === 'object' && typeof value.uuid === 'string') {
                                    value.uuid = await this.fixSpriteFrameUuid(value.uuid);
                                }
                            }
                            customData = { newValue: value };
                        }
                        operations.push({ funcName: 'createKey', args: [clipUuid, trackNodePath, propKey, frame, customData] });
                    }
                    // Curve modifications (separate pass — keys must exist first)
                    for (const kf of track.keyframes) {
                        if (kf.curve !== undefined) {
                            operations.push({
                                funcName: 'modifyCurveOfKey',
                                args: [clipUuid, trackNodePath, propKey, Number(kf.frame), kf.curve]
                            });
                        }
                    }
                }
            }
        }
        // 3. Events
        if (data.events && Array.isArray(data.events)) {
            for (const evt of data.events) {
                const frame = Number(evt.frame);
                const func = evt.func || evt.funcName || '';
                const params = evt.params || [];
                operations.push({ funcName: 'addEvent', args: [clipUuid, frame, func, params] });
            }
        }
        if (operations.length === 0) {
            return { success: false, error: 'batch action: no operations generated from data. Provide tracks, events, or clip properties.' };
        }
        mcp_logger_1.MCPLogger.info('AnimationHandler', `batch: executing ${operations.length} operations in one call`);
        // Execute all operations via adapter (atomic on 3.8+, sequential fallback on < 3.8)
        const result = await (0, api_adapter_1.animationOperation)(operations, null);
        // Check for operation failure
        if (result && result.state === 'failure') {
            mcp_logger_1.MCPLogger.warn('AnimationHandler', 'batch: animation-operation failed');
            return { success: false, error: 'Batch animation-operation failed. Ensure the Animation panel is open, a clip is selected, and the clipUuid is correct.' };
        }
        // Auto-save clip cache if nodeUuid is available
        if (args.nodeUuid && clipUuid) {
            try {
                await (0, api_adapter_1.saveClipCache)(args.nodeUuid, clipUuid);
            }
            catch (e) {
                mcp_logger_1.MCPLogger.warn('AnimationHandler', `save-clip-cache failed: ${e.message}`);
            }
        }
        return {
            success: true,
            data: result,
            message: `Batch animation: ${operations.length} operations executed successfully (${((_b = data.tracks) === null || _b === void 0 ? void 0 : _b.length) || 0} tracks, ${((_c = data.events) === null || _c === void 0 ? void 0 : _c.length) || 0} events).`
        };
    }
    // --- Preset System (delegated to animation-presets.ts) ---
    handlePresetList() {
        return (0, animation_presets_1.listPresets)();
    }
    async handlePreset(args) {
        const presetName = args.preset;
        if (!animation_presets_1.PRESETS[presetName]) {
            return { success: false, error: `Unknown preset: "${presetName}". Use action "preset_list" to see available presets.` };
        }
        mcp_logger_1.MCPLogger.info('AnimationHandler', `preset: building "${presetName}"`);
        let batchData;
        try {
            batchData = await (0, animation_presets_1.buildPresetData)(presetName, args);
        }
        catch (err) {
            return { success: false, error: `Preset "${presetName}" build failed: ${err.message}` };
        }
        if (args.writeMode === 'file') {
            return await (0, animation_file_writer_1.handleBatchViaFile)(Object.assign(Object.assign({}, args), { data: batchData }), batchData, this.delay);
        }
        return await this.handleBatch(Object.assign(Object.assign({}, args), { data: batchData }));
    }
    // --- File-based .anim Writing (delegated to animation-file-writer.ts) ---
    // --- Animation Edit Mode ---
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
    async enterEditMode(nodeUuid, clipUuid) {
        mcp_logger_1.MCPLogger.info('AnimationHandler', `enterEditMode: nodeUuid=${nodeUuid}, clipUuid=${clipUuid}`);
        const steps = [];
        try {
            // Step 1: Select the node in the editor (triggers hierarchy panel focus)
            try {
                Editor.Selection.select('node', nodeUuid);
                steps.push('node selected');
                mcp_logger_1.MCPLogger.info('AnimationHandler', 'enterEditMode: node selected');
            }
            catch (e) {
                steps.push(`select failed: ${e.message}`);
            }
            // Step 2: Open the animator panel
            try {
                Editor.Panel.open('animator');
                steps.push('animator panel opened');
                mcp_logger_1.MCPLogger.info('AnimationHandler', 'enterEditMode: animator panel opened');
            }
            catch (e) {
                steps.push(`panel open failed: ${e.message}`);
            }
            // Step 3: Wait for panel to initialize and detect the selected node
            await this.delay(800);
            // Step 4: Enter animation recording mode (adapter handles arg format per version)
            try {
                const recordResult = await (0, api_adapter_1.recordAnimation)(nodeUuid, true, clipUuid);
                steps.push(`record-animation: ${recordResult}`);
                mcp_logger_1.MCPLogger.info('AnimationHandler', `enterEditMode: record-animation result: ${recordResult}`);
            }
            catch (e) {
                steps.push(`record-animation failed: ${e.message}`);
            }
            // Step 5: Try version-specific APIs (adapter handles availability per version)
            const setClipOk = await (0, api_adapter_1.trySetEditClip)(clipUuid);
            steps.push(setClipOk ? 'set-edit-clip: done' : 'set-edit-clip: skipped');
            // Wait for FSM transition to complete
            await this.delay(500);
            // Step 6: Verify edit mode with retry
            let editInfo = null;
            let isEditing = false;
            for (let attempt = 0; attempt < 3; attempt++) {
                try {
                    editInfo = await Editor.Message.request('scene', 'query-current-animation-info');
                    isEditing = !!((editInfo === null || editInfo === void 0 ? void 0 : editInfo.clip) || (editInfo === null || editInfo === void 0 ? void 0 : editInfo.clipid));
                    steps.push(`verify(${attempt + 1}): isEditing=${isEditing}, clip=${(editInfo === null || editInfo === void 0 ? void 0 : editInfo.clip) || (editInfo === null || editInfo === void 0 ? void 0 : editInfo.clipid) || 'none'}`);
                    if (isEditing)
                        break;
                }
                catch (e) {
                    steps.push(`verify(${attempt + 1}): ${e.message}`);
                }
                if (attempt < 2) {
                    // Retry: re-select node and re-trigger record-animation
                    await this.delay(500);
                    try {
                        Editor.Selection.select('node', nodeUuid);
                        await (0, api_adapter_1.recordAnimation)(nodeUuid, true, clipUuid);
                        steps.push(`retry(${attempt + 1}): re-triggered record-animation`);
                    }
                    catch (e) {
                        steps.push(`retry(${attempt + 1}): ${e.message}`);
                    }
                    await this.delay(500);
                }
            }
            // Step 7: If still not editing, try fallback APIs (adapter handles availability)
            if (!isEditing) {
                const rootOk = await (0, api_adapter_1.tryChangeAnimationRoot)(nodeUuid, clipUuid);
                steps.push(rootOk ? 'change-animation-root: done' : 'change-animation-root: skipped');
                if (rootOk) {
                    await this.delay(300);
                    try {
                        editInfo = await Editor.Message.request('scene', 'query-current-animation-info');
                        isEditing = !!((editInfo === null || editInfo === void 0 ? void 0 : editInfo.clip) || (editInfo === null || editInfo === void 0 ? void 0 : editInfo.clipid));
                        steps.push(`verify-after-fallback: isEditing=${isEditing}`);
                    }
                    catch (e) {
                        steps.push(`verify-after-fallback: ${e.message}`);
                    }
                }
                // query-animation-state: gather debug info
                try {
                    const state = await Editor.Message.request('scene', 'query-animation-state');
                    steps.push(`animation-state: ${JSON.stringify(state)}`);
                }
                catch (e) {
                    steps.push(`query-animation-state: ${e.message}`);
                }
            }
            const activeClipUuid = (editInfo === null || editInfo === void 0 ? void 0 : editInfo.clip) || (editInfo === null || editInfo === void 0 ? void 0 : editInfo.clipid) || null;
            return Object.assign(Object.assign({ success: isEditing }, (!isEditing && { error: 'Creator did not activate animation edit mode.' })), { data: {
                    isEditing,
                    clipUuid: activeClipUuid,
                    editInfo,
                    steps,
                }, message: isEditing
                    ? `Animation edit mode active. Active clipUuid: ${activeClipUuid}. Use this UUID for write operations.`
                    : `Animation panel opened but edit mode not fully activated. RECOMMENDED: Use action "batch_file" or "preset" with writeMode:"file" instead — these write .anim files directly without needing edit mode. If you must use edit mode, click the clip in the Animation panel manually, then call query_edit_info.` });
        }
        catch (err) {
            return { success: false, error: `Failed to enter animation edit mode: ${err.message}`, data: { steps } };
        }
    }
    async exitEditMode(nodeUuid) {
        mcp_logger_1.MCPLogger.info('AnimationHandler', `exitEditMode: nodeUuid=${nodeUuid}`);
        try {
            await (0, api_adapter_1.recordAnimation)(nodeUuid, false);
            return {
                success: true,
                message: 'Exited animation edit mode.'
            };
        }
        catch (err) {
            return { success: false, error: `Failed to exit animation edit mode: ${err.message}` };
        }
    }
    // --- Save ---
    async saveClip(nodeUuid, clipUuid) {
        await (0, api_adapter_1.saveAnimClip)(nodeUuid, clipUuid);
        return {
            success: true,
            message: `Animation clip ${clipUuid} saved.`
        };
    }
    // --- Create New Clip ---
    async createClip(url, clipName) {
        // Normalize url
        if (!url.startsWith('db://')) {
            url = 'db://' + url;
        }
        if (!url.endsWith('.anim')) {
            url += '.anim';
        }
        // Derive clip name from url if not provided
        if (!clipName) {
            const fileName = url.split('/').pop() || 'animation.anim';
            clipName = fileName.replace(/\.anim$/, '');
        }
        // Build minimal valid AnimationClip content
        const clipContent = JSON.stringify([
            {
                __type__: 'cc.AnimationClip',
                _name: clipName,
                _objFlags: 0,
                __editorExtras__: { embeddedPlayerGroups: [] },
                _native: '',
                sample: 30,
                speed: 1,
                wrapMode: 1,
                enableTrsBlending: false,
                _duration: 1,
                _hash: Date.now() % 2147483647,
                _tracks: [],
                _exoticAnimation: null,
                _events: [],
                _embeddedPlayers: [],
                _additiveSettings: { __id__: 1 },
                _auxiliaryCurveEntries: [],
            },
            {
                __type__: 'cc.AnimationClipAdditiveSettings',
                enabled: false,
                refClip: null,
            },
        ]);
        try {
            const result = await Editor.Message.request('asset-db', 'create-asset', url, clipContent);
            if (!result || !result.uuid) {
                return { success: false, error: `Failed to create animation clip at "${url}": no result returned.` };
            }
            return {
                success: true,
                data: {
                    uuid: result.uuid,
                    url,
                    clipName,
                },
                message: `Animation clip "${clipName}" created at ${url}. UUID: ${result.uuid}. Use this UUID with batch_file or preset (writeMode:"file") to add tracks and keyframes.`,
            };
        }
        catch (e) {
            return { success: false, error: `Failed to create animation clip: ${e.message}` };
        }
    }
}
exports.AnimationHandler = AnimationHandler;
