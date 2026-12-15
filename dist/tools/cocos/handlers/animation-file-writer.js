"use strict";
/**
 * Animation File Writer — direct .anim file writing for cocos_animation
 * Extracted from animation-handler.ts for better code organization.
 * External interface unchanged — AnimationHandler imports these helpers.
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.handleBatchViaFile = handleBatchViaFile;
const fs = __importStar(require("fs"));
const asset_ref_resolver_1 = require("../utils/asset-ref-resolver");
const mcp_logger_1 = require("../utils/mcp-logger");
const api_adapter_1 = require("../../../compat/api-adapter");
/**
 * Write animation data directly to .anim file when animation-operation API fails.
 * Bypasses the need for animation edit mode entirely.
 */
async function handleBatchViaFile(args, data, delayFn) {
    var _a, _b, _c, _d, _f, _g, _h, _j, _k, _l;
    // Auto-parse data if passed as string (MCP JSON transport may stringify nested objects)
    if (typeof data === 'string') {
        try {
            data = JSON.parse(data);
        }
        catch ( /* keep as-is */_m) { /* keep as-is */ }
    }
    const clipUuid = args.clipUuid;
    // 1. Resolve clip UUID to file path
    let filePath;
    try {
        const assetInfo = await Editor.Message.request('asset-db', 'query-asset-info', clipUuid);
        if (!assetInfo || !assetInfo.file) {
            const assetUrl = await Editor.Message.request('asset-db', 'query-url', clipUuid);
            if (assetUrl) {
                const pathResult = await Editor.Message.request('asset-db', 'query-path', assetUrl);
                if (pathResult) {
                    filePath = pathResult;
                }
                else {
                    return { success: false, error: `Cannot resolve file path for clip ${clipUuid}. Provide the clip's db:// URL or ensure the clip exists.` };
                }
            }
            else {
                return { success: false, error: `Cannot find asset for clip UUID: ${clipUuid}. Make sure the AnimationClip exists in the project.` };
            }
        }
        else {
            filePath = assetInfo.file;
        }
    }
    catch (e) {
        return { success: false, error: `Failed to query asset info for clip ${clipUuid}: ${e.message}` };
    }
    mcp_logger_1.MCPLogger.info('AnimationFileWriter', `batchViaFile: resolved clip path: ${filePath}`);
    // 2. If animation editor is currently editing this clip, exit edit mode first
    try {
        const editInfo = await Editor.Message.request('scene', 'query-current-animation-info');
        if (editInfo && editInfo.clip) {
            mcp_logger_1.MCPLogger.info('AnimationFileWriter', `batchViaFile: animation editor is active (clip: ${editInfo.clip}), exiting edit mode first`);
            if (editInfo.node) {
                try {
                    await (0, api_adapter_1.saveClipCache)(editInfo.node, editInfo.clip);
                }
                catch (_e) { /* ignore save failure */ }
            }
            if (editInfo.rootNode || editInfo.node) {
                try {
                    await (0, api_adapter_1.recordAnimation)(editInfo.rootNode || editInfo.node, false);
                    mcp_logger_1.MCPLogger.info('AnimationFileWriter', 'batchViaFile: exited animation edit mode');
                    await delayFn(200);
                }
                catch (_e) { /* ignore exit failure */ }
            }
        }
    }
    catch (_e) {
        // query failed — not in edit mode, safe to proceed
    }
    // 3a. Read existing .anim file to preserve name/meta
    let existingData = null;
    let clipName = 'animation';
    try {
        const content = fs.readFileSync(filePath, 'utf-8');
        existingData = JSON.parse(content);
        if (Array.isArray(existingData) && existingData.length > 0) {
            clipName = existingData[0]._name || clipName;
        }
    }
    catch (e) {
        mcp_logger_1.MCPLogger.warn('AnimationFileWriter', `batchViaFile: could not read existing file: ${e.message}`);
    }
    // 3b. Build the .anim JSON content
    const sample = (_c = (_a = data.sample) !== null && _a !== void 0 ? _a : ((_b = existingData === null || existingData === void 0 ? void 0 : existingData[0]) === null || _b === void 0 ? void 0 : _b.sample)) !== null && _c !== void 0 ? _c : 30;
    const speed = (_g = (_d = data.speed) !== null && _d !== void 0 ? _d : ((_f = existingData === null || existingData === void 0 ? void 0 : existingData[0]) === null || _f === void 0 ? void 0 : _f.speed)) !== null && _g !== void 0 ? _g : 1;
    let wrapMode = (_k = (_h = data.wrapMode) !== null && _h !== void 0 ? _h : ((_j = existingData === null || existingData === void 0 ? void 0 : existingData[0]) === null || _j === void 0 ? void 0 : _j.wrapMode)) !== null && _k !== void 0 ? _k : 1;
    if (typeof wrapMode === 'string') {
        const wrapModeMap = {
            'default': 0, 'normal': 1, 'loop': 2, 'ping-pong': 36, 'pingpong': 36,
            'reverse': 22, 'loop-reverse': 5, 'loopreverse': 5
        };
        wrapMode = (_l = wrapModeMap[wrapMode.toLowerCase()]) !== null && _l !== void 0 ? _l : 1;
    }
    const animObjects = [];
    const trackRefs = [];
    if (data.tracks && Array.isArray(data.tracks)) {
        for (const track of data.tracks) {
            const propKey = track.propKey || track.path || track.prop;
            if (!propKey)
                continue;
            const trackNodePath = track.nodePath || args.nodePath || '/';
            const keyframes = track.keyframes || [];
            const trackRef = await buildAnimFileTrack(animObjects, propKey, trackNodePath, keyframes, sample);
            trackRefs.push(trackRef);
        }
    }
    const events = [];
    if (data.events && Array.isArray(data.events)) {
        for (const evt of data.events) {
            events.push({
                frame: Number(evt.frame),
                func: evt.func || evt.funcName || '',
                params: evt.params || [],
            });
        }
    }
    let maxTime = 0;
    if (data.tracks && Array.isArray(data.tracks)) {
        for (const track of data.tracks) {
            if (track.keyframes) {
                for (const kf of track.keyframes) {
                    const time = Number(kf.frame) / sample;
                    if (time > maxTime)
                        maxTime = time;
                }
            }
        }
    }
    if (events.length > 0) {
        for (const evt of events) {
            const time = evt.frame / sample;
            if (time > maxTime)
                maxTime = time;
        }
    }
    if (maxTime === 0)
        maxTime = 1;
    const rootClip = {
        __type__: 'cc.AnimationClip',
        _name: clipName,
        _objFlags: 0,
        __editorExtras__: { embeddedPlayerGroups: [] },
        _native: '',
        sample,
        speed,
        wrapMode,
        enableTrsBlending: false,
        _duration: maxTime,
        _hash: Date.now() % 2147483647,
        _tracks: trackRefs,
        _exoticAnimation: null,
        _events: events,
        _embeddedPlayers: [],
        _additiveSettings: { __id__: animObjects.length + 1 },
        _auxiliaryCurveEntries: [],
    };
    const finalArray = [rootClip, ...animObjects, {
            __type__: 'cc.AnimationClipAdditiveSettings',
            enabled: false,
            refClip: null,
        }];
    // 4. Write file
    const jsonContent = JSON.stringify(finalArray, null, 2);
    try {
        fs.writeFileSync(filePath, jsonContent, 'utf-8');
        mcp_logger_1.MCPLogger.info('AnimationFileWriter', `batchViaFile: wrote ${jsonContent.length} bytes to ${filePath}`);
    }
    catch (e) {
        return { success: false, error: `Failed to write .anim file: ${e.message}` };
    }
    // 5. Refresh asset in Creator
    try {
        const dbUrl = await Editor.Message.request('asset-db', 'query-url', clipUuid);
        if (dbUrl) {
            await Editor.Message.request('asset-db', 'refresh-asset', dbUrl);
            mcp_logger_1.MCPLogger.info('AnimationFileWriter', `batchViaFile: refreshed asset ${dbUrl}`);
        }
    }
    catch (e) {
        mcp_logger_1.MCPLogger.warn('AnimationFileWriter', `batchViaFile: refresh-asset failed: ${e.message}, Creator may need manual refresh`);
    }
    return {
        success: true,
        data: { filePath, method: 'file-write', tracksCount: trackRefs.length, eventsCount: events.length, duration: maxTime },
        message: `Animation written directly to file (${trackRefs.length} tracks, ${events.length} events, ${maxTime.toFixed(2)}s). File: ${filePath}. Note: If animation doesn't update in scene, reselect the node or reopen the scene.`,
    };
}
/**
 * Build a single VectorTrack/RealTrack/ObjectTrack for .anim file format.
 */
async function buildAnimFileTrack(animObjects, propKey, nodePath, keyframes, sample) {
    const vectorProps = ['position', 'scale', 'eulerAngles', 'color'];
    const isVector = vectorProps.includes(propKey) || propKey === 'pos' || propKey === 'rotation';
    const isSpriteFrame = propKey === 'spriteFrame' || propKey === 'cc.Sprite.spriteFrame';
    const pathParts = [];
    if (nodePath && nodePath !== '/') {
        const parts = nodePath.split('/').filter(Boolean);
        for (const part of parts) {
            pathParts.push({ __type__: 'cc.animation.HierarchyPath', path: part });
        }
    }
    if (isSpriteFrame) {
        pathParts.push({ __type__: 'cc.animation.ComponentPath', component: 'cc.Sprite' });
        pathParts.push('spriteFrame');
        return await buildObjectTrack(animObjects, pathParts, keyframes, sample);
    }
    else if (propKey.includes('.')) {
        const segments = propKey.split('.');
        const compName = segments.slice(0, -1).join('.');
        const prop = segments[segments.length - 1];
        pathParts.push({ __type__: 'cc.animation.ComponentPath', component: compName });
        pathParts.push(prop);
    }
    else {
        pathParts.push(propKey);
    }
    if (isVector) {
        return buildVectorTrack(animObjects, pathParts, keyframes, sample);
    }
    else {
        return buildRealTrack(animObjects, pathParts, keyframes, sample);
    }
}
function buildTrackPathObj(animObjects, pathParts) {
    const nextId = () => animObjects.length + 1;
    const resolvedPaths = [];
    for (const part of pathParts) {
        if (typeof part === 'string') {
            resolvedPaths.push(part);
        }
        else {
            const partId = nextId();
            animObjects.push(part);
            resolvedPaths.push({ __id__: partId });
        }
    }
    const trackPathId = nextId();
    animObjects.push({ __type__: 'cc.animation.TrackPath', _paths: resolvedPaths });
    return trackPathId;
}
function buildVectorTrack(animObjects, pathParts, keyframes, sample) {
    const nextId = () => animObjects.length + 1;
    const trackId = nextId();
    const trackIdx = animObjects.length;
    animObjects.push(null); // placeholder
    const trackPathId = buildTrackPathObj(animObjects, pathParts);
    const channelRefIds = [];
    for (let ch = 0; ch < 4; ch++) {
        const channelId = nextId();
        channelRefIds.push(channelId);
        const curveId = channelId + 1;
        animObjects.push({ __type__: 'cc.animation.Channel', _curve: { __id__: curveId } });
        const times = [];
        const values = [];
        if (ch < 3) {
            for (const kf of keyframes) {
                times.push(Number(kf.frame) / sample);
                let val = 0;
                if (Array.isArray(kf.value) && ch < kf.value.length) {
                    val = Number(kf.value[ch]);
                }
                else if (typeof kf.value === 'number') {
                    val = kf.value;
                }
                values.push(makeRealKeyframeValue(val));
            }
        }
        animObjects.push({
            __type__: 'cc.RealCurve',
            _times: times,
            _values: values,
            preExtrapolation: 1,
            postExtrapolation: 1,
        });
    }
    animObjects[trackIdx] = {
        __type__: 'cc.animation.VectorTrack',
        _binding: {
            __type__: 'cc.animation.TrackBinding',
            path: { __id__: trackPathId },
            proxy: null,
        },
        _channels: channelRefIds.map(id => ({ __id__: id })),
        _nComponents: 3,
    };
    return { __id__: trackId };
}
function buildRealTrack(animObjects, pathParts, keyframes, sample) {
    const nextId = () => animObjects.length + 1;
    const trackId = nextId();
    const trackIdx = animObjects.length;
    animObjects.push(null);
    const trackPathId = buildTrackPathObj(animObjects, pathParts);
    const channelId = nextId();
    const curveId = channelId + 1;
    animObjects.push({ __type__: 'cc.animation.Channel', _curve: { __id__: curveId } });
    const times = [];
    const values = [];
    for (const kf of keyframes) {
        times.push(Number(kf.frame) / sample);
        const val = typeof kf.value === 'number' ? kf.value : (Array.isArray(kf.value) ? kf.value[0] : Number(kf.value));
        values.push(makeRealKeyframeValue(val));
    }
    animObjects.push({
        __type__: 'cc.RealCurve',
        _times: times,
        _values: values,
        preExtrapolation: 1,
        postExtrapolation: 1,
    });
    animObjects[trackIdx] = {
        __type__: 'cc.animation.RealTrack',
        _binding: {
            __type__: 'cc.animation.TrackBinding',
            path: { __id__: trackPathId },
            proxy: null,
        },
        _channel: { __id__: channelId },
    };
    return { __id__: trackId };
}
async function buildObjectTrack(animObjects, pathParts, keyframes, sample) {
    const nextId = () => animObjects.length + 1;
    const trackId = nextId();
    const trackIdx = animObjects.length;
    animObjects.push(null);
    const trackPathId = buildTrackPathObj(animObjects, pathParts);
    const channelId = nextId();
    const curveId = channelId + 1;
    animObjects.push({ __type__: 'cc.animation.Channel', _curve: { __id__: curveId } });
    const times = [];
    const values = [];
    for (const kf of keyframes) {
        times.push(Number(kf.frame) / sample);
        let uuid;
        if (typeof kf.value === 'string') {
            const ref = await (0, asset_ref_resolver_1.resolveAssetRef)(kf.value, 'spriteFrame');
            if ('error' in ref) {
                throw new Error(`Failed to resolve spriteFrame "${kf.value}": ${ref.error}`);
            }
            uuid = ref.uuid;
        }
        else if (kf.value && typeof kf.value === 'object' && kf.value.uuid) {
            uuid = kf.value.uuid;
            if (!uuid.includes('@')) {
                uuid += '@f9941';
            }
        }
        else {
            throw new Error(`Invalid spriteFrame keyframe value: ${JSON.stringify(kf.value)}. Use a db:// path string or {uuid: "..."}`);
        }
        values.push({
            __uuid__: uuid,
            __expectedType__: 'cc.Asset',
        });
    }
    animObjects.push({
        __type__: 'cc.ObjectCurve',
        _times: times,
        _values: values,
        preExtrapolation: 1,
        postExtrapolation: 1,
    });
    animObjects[trackIdx] = {
        __type__: 'cc.animation.ObjectTrack',
        _binding: {
            __type__: 'cc.animation.TrackBinding',
            path: { __id__: trackPathId },
            proxy: null,
        },
        _channel: { __id__: channelId },
    };
    return { __id__: trackId };
}
function makeRealKeyframeValue(value) {
    return {
        __type__: 'cc.RealKeyframeValue',
        interpolationMode: 0,
        tangentWeightMode: 0,
        value,
        rightTangent: 0,
        rightTangentWeight: 1,
        leftTangent: 0,
        leftTangentWeight: 1,
        easingMethod: 0,
        __editorExtras__: { tangentMode: 0 },
    };
}
