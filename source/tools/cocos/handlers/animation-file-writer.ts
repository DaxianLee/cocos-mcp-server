/**
 * Animation File Writer — direct .anim file writing for cocos_animation
 * Extracted from animation-handler.ts for better code organization.
 * External interface unchanged — AnimationHandler imports these helpers.
 */

import * as fs from 'fs';
import { ToolResponse } from '../../../types';
import { resolveAssetRef } from '../utils/asset-ref-resolver';
import { MCPLogger } from '../utils/mcp-logger';
import { saveClipCache, recordAnimation } from '../../../compat/api-adapter';

declare const Editor: any;

/**
 * Write animation data directly to .anim file when animation-operation API fails.
 * Bypasses the need for animation edit mode entirely.
 */
export async function handleBatchViaFile(args: any, data: any, delayFn: (ms: number) => Promise<void>): Promise<ToolResponse> {
    // Auto-parse data if passed as string (MCP JSON transport may stringify nested objects)
    if (typeof data === 'string') {
        try { data = JSON.parse(data); } catch { /* keep as-is */ }
    }
    const clipUuid = args.clipUuid;

    // 1. Resolve clip UUID to file path
    let filePath: string;
    try {
        const assetInfo = await Editor.Message.request('asset-db', 'query-asset-info', clipUuid);
        if (!assetInfo || !assetInfo.file) {
            const assetUrl = await Editor.Message.request('asset-db', 'query-url', clipUuid);
            if (assetUrl) {
                const pathResult = await Editor.Message.request('asset-db', 'query-path', assetUrl);
                if (pathResult) {
                    filePath = pathResult;
                } else {
                    return { success: false, error: `Cannot resolve file path for clip ${clipUuid}. Provide the clip's db:// URL or ensure the clip exists.` };
                }
            } else {
                return { success: false, error: `Cannot find asset for clip UUID: ${clipUuid}. Make sure the AnimationClip exists in the project.` };
            }
        } else {
            filePath = assetInfo.file;
        }
    } catch (e: any) {
        return { success: false, error: `Failed to query asset info for clip ${clipUuid}: ${e.message}` };
    }

    MCPLogger.info('AnimationFileWriter', `batchViaFile: resolved clip path: ${filePath}`);

    // 2. If animation editor is currently editing this clip, exit edit mode first
    try {
        const editInfo = await Editor.Message.request('scene', 'query-current-animation-info');
        if (editInfo && editInfo.clip) {
            MCPLogger.info('AnimationFileWriter', `batchViaFile: animation editor is active (clip: ${editInfo.clip}), exiting edit mode first`);
            if (editInfo.node) {
                try {
                    await saveClipCache(editInfo.node, editInfo.clip);
                } catch (_e) { /* ignore save failure */ }
            }
            if (editInfo.rootNode || editInfo.node) {
                try {
                    await recordAnimation(editInfo.rootNode || editInfo.node, false);
                    MCPLogger.info('AnimationFileWriter', 'batchViaFile: exited animation edit mode');
                    await delayFn(200);
                } catch (_e) { /* ignore exit failure */ }
            }
        }
    } catch (_e) {
        // query failed — not in edit mode, safe to proceed
    }

    // 3a. Read existing .anim file to preserve name/meta
    let existingData: any[] | null = null;
    let clipName = 'animation';
    try {
        const content = fs.readFileSync(filePath, 'utf-8');
        existingData = JSON.parse(content);
        if (Array.isArray(existingData) && existingData.length > 0) {
            clipName = existingData[0]._name || clipName;
        }
    } catch (e: any) {
        MCPLogger.warn('AnimationFileWriter', `batchViaFile: could not read existing file: ${e.message}`);
    }

    // 3b. Build the .anim JSON content
    const sample = data.sample ?? (existingData?.[0]?.sample) ?? 30;
    const speed = data.speed ?? (existingData?.[0]?.speed) ?? 1;
    let wrapMode = data.wrapMode ?? (existingData?.[0]?.wrapMode) ?? 1;

    if (typeof wrapMode === 'string') {
        const wrapModeMap: Record<string, number> = {
            'default': 0, 'normal': 1, 'loop': 2, 'ping-pong': 36, 'pingpong': 36,
            'reverse': 22, 'loop-reverse': 5, 'loopreverse': 5
        };
        wrapMode = wrapModeMap[wrapMode.toLowerCase()] ?? 1;
    }

    const animObjects: any[] = [];
    const trackRefs: any[] = [];

    if (data.tracks && Array.isArray(data.tracks)) {
        for (const track of data.tracks) {
            const propKey = track.propKey || track.path || track.prop;
            if (!propKey) continue;

            const trackNodePath = track.nodePath || args.nodePath || '/';
            const keyframes = track.keyframes || [];

            const trackRef = await buildAnimFileTrack(animObjects, propKey, trackNodePath, keyframes, sample);
            trackRefs.push(trackRef);
        }
    }

    const events: any[] = [];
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
                    if (time > maxTime) maxTime = time;
                }
            }
        }
    }
    if (events.length > 0) {
        for (const evt of events) {
            const time = evt.frame / sample;
            if (time > maxTime) maxTime = time;
        }
    }
    if (maxTime === 0) maxTime = 1;

    const rootClip: any = {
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
        MCPLogger.info('AnimationFileWriter', `batchViaFile: wrote ${jsonContent.length} bytes to ${filePath}`);
    } catch (e: any) {
        return { success: false, error: `Failed to write .anim file: ${e.message}` };
    }

    // 5. Refresh asset in Creator
    try {
        const dbUrl = await Editor.Message.request('asset-db', 'query-url', clipUuid);
        if (dbUrl) {
            await Editor.Message.request('asset-db', 'refresh-asset', dbUrl);
            MCPLogger.info('AnimationFileWriter', `batchViaFile: refreshed asset ${dbUrl}`);
        }
    } catch (e: any) {
        MCPLogger.warn('AnimationFileWriter', `batchViaFile: refresh-asset failed: ${e.message}, Creator may need manual refresh`);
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
async function buildAnimFileTrack(animObjects: any[], propKey: string, nodePath: string, keyframes: any[], sample: number): Promise<any> {
    const vectorProps = ['position', 'scale', 'eulerAngles', 'color'];
    const isVector = vectorProps.includes(propKey) || propKey === 'pos' || propKey === 'rotation';
    const isSpriteFrame = propKey === 'spriteFrame' || propKey === 'cc.Sprite.spriteFrame';

    const pathParts: any[] = [];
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
    } else if (propKey.includes('.')) {
        const segments = propKey.split('.');
        const compName = segments.slice(0, -1).join('.');
        const prop = segments[segments.length - 1];
        pathParts.push({ __type__: 'cc.animation.ComponentPath', component: compName });
        pathParts.push(prop);
    } else {
        pathParts.push(propKey);
    }

    if (isVector) {
        return buildVectorTrack(animObjects, pathParts, keyframes, sample);
    } else {
        return buildRealTrack(animObjects, pathParts, keyframes, sample);
    }
}

function buildTrackPathObj(animObjects: any[], pathParts: any[]): number {
    const nextId = () => animObjects.length + 1;
    const resolvedPaths: any[] = [];
    for (const part of pathParts) {
        if (typeof part === 'string') {
            resolvedPaths.push(part);
        } else {
            const partId = nextId();
            animObjects.push(part);
            resolvedPaths.push({ __id__: partId });
        }
    }
    const trackPathId = nextId();
    animObjects.push({ __type__: 'cc.animation.TrackPath', _paths: resolvedPaths });
    return trackPathId;
}

function buildVectorTrack(animObjects: any[], pathParts: any[], keyframes: any[], sample: number): any {
    const nextId = () => animObjects.length + 1;

    const trackId = nextId();
    const trackIdx = animObjects.length;
    animObjects.push(null); // placeholder

    const trackPathId = buildTrackPathObj(animObjects, pathParts);

    const channelRefIds: number[] = [];

    for (let ch = 0; ch < 4; ch++) {
        const channelId = nextId();
        channelRefIds.push(channelId);
        const curveId = channelId + 1;

        animObjects.push({ __type__: 'cc.animation.Channel', _curve: { __id__: curveId } });

        const times: number[] = [];
        const values: any[] = [];

        if (ch < 3) {
            for (const kf of keyframes) {
                times.push(Number(kf.frame) / sample);
                let val = 0;
                if (Array.isArray(kf.value) && ch < kf.value.length) {
                    val = Number(kf.value[ch]);
                } else if (typeof kf.value === 'number') {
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

function buildRealTrack(animObjects: any[], pathParts: any[], keyframes: any[], sample: number): any {
    const nextId = () => animObjects.length + 1;

    const trackId = nextId();
    const trackIdx = animObjects.length;
    animObjects.push(null);

    const trackPathId = buildTrackPathObj(animObjects, pathParts);

    const channelId = nextId();
    const curveId = channelId + 1;

    animObjects.push({ __type__: 'cc.animation.Channel', _curve: { __id__: curveId } });

    const times: number[] = [];
    const values: any[] = [];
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

async function buildObjectTrack(animObjects: any[], pathParts: any[], keyframes: any[], sample: number): Promise<any> {
    const nextId = () => animObjects.length + 1;

    const trackId = nextId();
    const trackIdx = animObjects.length;
    animObjects.push(null);

    const trackPathId = buildTrackPathObj(animObjects, pathParts);

    const channelId = nextId();
    const curveId = channelId + 1;

    animObjects.push({ __type__: 'cc.animation.Channel', _curve: { __id__: curveId } });

    const times: number[] = [];
    const values: any[] = [];

    for (const kf of keyframes) {
        times.push(Number(kf.frame) / sample);

        let uuid: string;
        if (typeof kf.value === 'string') {
            const ref = await resolveAssetRef(kf.value, 'spriteFrame');
            if ('error' in ref) {
                throw new Error(`Failed to resolve spriteFrame "${kf.value}": ${ref.error}`);
            }
            uuid = ref.uuid;
        } else if (kf.value && typeof kf.value === 'object' && kf.value.uuid) {
            uuid = kf.value.uuid;
            if (!uuid.includes('@')) {
                uuid += '@f9941';
            }
        } else {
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

function makeRealKeyframeValue(value: number): any {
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
