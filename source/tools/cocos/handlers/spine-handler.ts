/**
 * Spine Handler — cocos_spine
 * Manage sp.Skeleton components: query info, list animations/skins,
 * set animation/skin, change properties, swap skeleton data.
 */

import { ToolResponse } from '../../../types';
import { validateArgs, ActionDef } from '../utils/param-validator';
import { safeResolveNode } from '../utils/node-resolver';

declare const Editor: any;

const ACTION_PARAMS: Record<string, ActionDef> = {
    info: { required: ['node'] },
    list_animations: { required: ['node'] },
    list_skins: { required: ['node'] },
    set_animation: { required: ['node', 'animation'] },
    set_skin: { required: ['node', 'skin'] },
    set_property: { required: ['node', 'property', 'value'] },
    set_data: { required: ['node', 'skeletonData'] },
    add_socket: { required: ['node', 'path', 'target'] },
    remove_socket: { required: ['node', 'path'] },
};

export class SpineHandler {
    getToolDefinition() {
        return {
            name: 'spine',
            description: 'Spine (sp.Skeleton) — query animations/skins, set animation/skin, change properties, swap skeleton data, manage sockets.\n'
                + 'Actions: info, list_animations, list_skins, set_animation, set_skin, set_property, set_data, add_socket, remove_socket.\n'
                + 'Note: "node" is the node path or UUID with sp.Skeleton component.\n'
                + 'Example: {action:"list_animations", node:"spinNode"} or {action:"set_animation", node:"spinNode", animation:"idle"}',
            inputSchema: {
                type: 'object',
                properties: {
                    action: {
                        type: 'string',
                        enum: Object.keys(ACTION_PARAMS),
                        description: 'Spine operation to perform'
                    },
                    node: { type: 'string', description: 'Node path or UUID with sp.Skeleton component' },
                    animation: { type: 'string', description: 'Animation name (set_animation). Use list_animations to see available names.' },
                    skin: { type: 'string', description: 'Skin name (set_skin). Use list_skins to see available names.' },
                    property: {
                        type: 'string',
                        enum: ['loop', 'timeScale', 'premultipliedAlpha', 'defaultCacheMode', 'useTint', 'enableBatch', 'color', 'debugSlots', 'debugBones', 'debugMesh'],
                        description: 'Property name (set_property)'
                    },
                    value: { description: 'Property value (set_property). Type depends on property.' },
                    skeletonData: { type: 'string', description: 'Spine skeleton data asset path (db://...) or UUID (set_data)' },
                    path: { type: 'string', description: 'Bone path for socket operations' },
                    target: { type: 'string', description: 'Target node path or UUID to attach to socket (add_socket)' },
                },
                required: ['action']
            }
        };
    }

    async execute(args: any): Promise<ToolResponse> {
        if (args.nodePath && !args.node) args.node = args.nodePath;
        if (args.animationName && !args.animation) args.animation = args.animationName;
        if (args.skinName && !args.skin) args.skin = args.skinName;

        const validationError = validateArgs(args, 'spine', ACTION_PARAMS);
        if (validationError) return validationError;

        try {
            switch (args.action) {
                case 'info': return await this.handleInfo(args);
                case 'list_animations': return await this.handleListAnimations(args);
                case 'list_skins': return await this.handleListSkins(args);
                case 'set_animation': return await this.handleSetAnimation(args);
                case 'set_skin': return await this.handleSetSkin(args);
                case 'set_property': return await this.handleSetProperty(args);
                case 'set_data': return await this.handleSetData(args);
                case 'add_socket': return await this.handleAddSocket(args);
                case 'remove_socket': return await this.handleRemoveSocket(args);
                default: return { success: false, error: `Unknown spine action: ${args.action}` };
            }
        } catch (err: any) {
            return { success: false, error: err.message };
        }
    }

    // ─── Helpers ──────────────────────────────────────

    /**
     * Resolve node → find sp.Skeleton comp index + props.
     * query-node.__comps__[i] = { cid, type, value: { propName: { value, type, ... }, ... } }
     */
    private async resolveSpineNode(args: any): Promise<
        { nodeUuid: string; compIndex: number; props: any } | ToolResponse
    > {
        const resolved = await safeResolveNode(args.node);
        if (typeof resolved !== 'string') return resolved;
        const nodeUuid = resolved;

        const nodeDump = await Editor.Message.request('scene', 'query-node', nodeUuid);
        if (!nodeDump?.__comps__) {
            return { success: false, error: `Node has no components.` };
        }

        const comps = nodeDump.__comps__;
        const compIndex = comps.findIndex((c: any) =>
            c.cid === 'sp.Skeleton' || c.type === 'sp.Skeleton'
        );

        if (compIndex < 0) {
            const types = comps.map((c: any) => c.cid || c.type || 'unknown');
            return {
                success: false,
                error: `No sp.Skeleton component found on "${args.node}". Components: [${types.join(', ')}]`
            };
        }

        const props = comps[compIndex].value || {};
        return { nodeUuid, compIndex, props };
    }

    /** Shorthand: read prop.value from the component dump */
    private pv(props: any, key: string): any {
        return props?.[key]?.value;
    }

    /** Read skeleton data file → extract animation/skin names.
     *  Supports both .json (parse directly) and .skel (look for companion .json). */
    private async readSkeletonJson(props: any): Promise<{ animations: string[]; skins: string[] }> {
        const dataUuid = this.pv(props, '_skeletonData')?.uuid || this.pv(props, 'skeletonData')?.uuid;
        if (!dataUuid) return { animations: [], skins: [] };

        try {
            const assetInfo = await Editor.Message.request('asset-db', 'query-asset-info', dataUuid);
            if (!assetInfo?.url) return { animations: [], skins: [] };

            const filePath = await Editor.Message.request('asset-db', 'query-path', assetInfo.url);
            if (!filePath) return { animations: [], skins: [] };

            const fs = require('fs');
            const path = require('path');

            let jsonPath = filePath;
            // If .skel binary, try companion .json file in same directory
            if (filePath.endsWith('.skel')) {
                const dir = path.dirname(filePath);
                const base = path.basename(filePath, '.skel');
                const candidates = [
                    path.join(dir, base + '.json'),
                    path.join(dir, base + '.spine-json'),
                ];
                // Also try any .json file in the same directory
                let found = false;
                for (const candidate of candidates) {
                    if (fs.existsSync(candidate)) {
                        jsonPath = candidate;
                        found = true;
                        break;
                    }
                }
                if (!found) {
                    // Try to find any .json in same dir that contains "animations"
                    try {
                        const files = fs.readdirSync(dir);
                        for (const f of files) {
                            if (f.endsWith('.json') && !f.endsWith('.meta')) {
                                const fullPath = path.join(dir, f);
                                const content = fs.readFileSync(fullPath, 'utf8');
                                if (content.includes('"animations"')) {
                                    jsonPath = fullPath;
                                    found = true;
                                    break;
                                }
                            }
                        }
                    } catch { /* ignore */ }
                    if (!found) return { animations: [], skins: [] };
                }
            }

            const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));

            const animations = Object.keys(data.animations || {});
            let skins: string[];
            if (Array.isArray(data.skins)) {
                skins = data.skins.map((s: any) => s.name || s);
            } else {
                skins = Object.keys(data.skins || {});
            }
            return { animations, skins };
        } catch {
            return { animations: [], skins: [] };
        }
    }

    // ─── Action Handlers ──────────────────────────────

    private async handleInfo(args: any): Promise<ToolResponse> {
        const r = await this.resolveSpineNode(args);
        if ('success' in r) return r;
        const { nodeUuid, compIndex, props } = r;

        const { animations, skins } = await this.readSkeletonJson(props);

        return {
            success: true,
            message: `✅ Spine info: ${animations.length} animations, ${skins.length} skins`,
            data: {
                node: args.node, nodeUuid, componentIndex: compIndex,
                skeletonData: this.pv(props, '_skeletonData')?.uuid || null,
                defaultAnimation: this.pv(props, 'defaultAnimation') ?? '',
                defaultSkin: this.pv(props, 'defaultSkin') ?? '',
                loop: this.pv(props, 'loop') ?? true,
                timeScale: this.pv(props, '_timeScale') ?? 1,
                premultipliedAlpha: this.pv(props, '_premultipliedAlpha') ?? true,
                cacheMode: this.pv(props, '_cacheMode') ?? 0,
                useTint: this.pv(props, '_useTint') ?? false,
                enableBatch: this.pv(props, '_enableBatch') ?? false,
                color: this.pv(props, '_color') ?? { r: 255, g: 255, b: 255, a: 255 },
                animations, skins,
                sockets: this.pv(props, 'sockets') || [],
            }
        };
    }

    private async handleListAnimations(args: any): Promise<ToolResponse> {
        const r = await this.resolveSpineNode(args);
        if ('success' in r) return r;
        const { animations } = await this.readSkeletonJson(r.props);
        return {
            success: true,
            message: animations.length ? `✅ ${animations.length} animations available` : 'No animations found.',
            data: { animations, current: this.pv(r.props, 'defaultAnimation') ?? '' }
        };
    }

    private async handleListSkins(args: any): Promise<ToolResponse> {
        const r = await this.resolveSpineNode(args);
        if ('success' in r) return r;
        const { skins } = await this.readSkeletonJson(r.props);
        return {
            success: true,
            message: skins.length ? `✅ ${skins.length} skins available` : 'No skins found.',
            data: { skins, current: this.pv(r.props, 'defaultSkin') ?? '' }
        };
    }

    private async handleSetAnimation(args: any): Promise<ToolResponse> {
        const r = await this.resolveSpineNode(args);
        if ('success' in r) return r;
        const { nodeUuid, compIndex, props } = r;

        const { animations } = await this.readSkeletonJson(props);
        const idx = animations.indexOf(args.animation);
        if (idx < 0) {
            return { success: false, error: `Animation "${args.animation}" not found.`, data: { available: animations } } as any;
        }

        // _animationIndex enum: 0 = <None>, 1+ = animation by order
        await Editor.Message.request('scene', 'set-property', {
            uuid: nodeUuid,
            path: `__comps__.${compIndex}._animationIndex`,
            dump: { type: 'Enum', value: idx + 1 }
        });

        return { success: true, message: `✅ Animation set to "${args.animation}"`, data: { animation: args.animation } };
    }

    private async handleSetSkin(args: any): Promise<ToolResponse> {
        const r = await this.resolveSpineNode(args);
        if ('success' in r) return r;
        const { nodeUuid, compIndex, props } = r;

        const { skins } = await this.readSkeletonJson(props);
        const idx = skins.indexOf(args.skin);
        if (idx < 0) {
            return { success: false, error: `Skin "${args.skin}" not found.`, data: { available: skins } } as any;
        }

        await Editor.Message.request('scene', 'set-property', {
            uuid: nodeUuid,
            path: `__comps__.${compIndex}._defaultSkinIndex`,
            dump: { type: 'Enum', value: idx }
        });

        return { success: true, message: `✅ Skin set to "${args.skin}"`, data: { skin: args.skin } };
    }

    private async handleSetProperty(args: any): Promise<ToolResponse> {
        const r = await this.resolveSpineNode(args);
        if ('success' in r) return r;
        const { nodeUuid, compIndex } = r;

        const PROP_MAP: Record<string, { path: string; dumpType?: string }> = {
            loop: { path: 'loop' },
            timeScale: { path: '_timeScale' },
            premultipliedAlpha: { path: '_premultipliedAlpha' },
            defaultCacheMode: { path: 'defaultCacheMode', dumpType: 'Enum' },
            useTint: { path: '_useTint' },
            enableBatch: { path: '_enableBatch' },
            color: { path: '_color' },
            debugSlots: { path: '_debugSlots' },
            debugBones: { path: '_debugBones' },
            debugMesh: { path: '_debugMesh' },
        };

        const propDef = PROP_MAP[args.property];
        if (!propDef) {
            return { success: false, error: `Unknown property "${args.property}". Available: ${Object.keys(PROP_MAP).join(', ')}` };
        }

        const dump: any = { value: args.value };
        if (propDef.dumpType) dump.type = propDef.dumpType;

        await Editor.Message.request('scene', 'set-property', {
            uuid: nodeUuid,
            path: `__comps__.${compIndex}.${propDef.path}`,
            dump
        });

        return { success: true, message: `✅ Property "${args.property}" set to ${JSON.stringify(args.value)}` };
    }

    private async handleSetData(args: any): Promise<ToolResponse> {
        const r = await this.resolveSpineNode(args);
        if ('success' in r) return r;
        const { nodeUuid, compIndex } = r;

        let dataUuid = args.skeletonData;
        if (dataUuid.startsWith('db://')) {
            try {
                const assetInfo = await Editor.Message.request('asset-db', 'query-asset-info', dataUuid);
                if (!assetInfo) return { success: false, error: `Asset not found: ${dataUuid}` };
                dataUuid = assetInfo.uuid;
            } catch (e: any) {
                return { success: false, error: `Failed to resolve asset: ${e.message}` };
            }
        }

        await Editor.Message.request('scene', 'set-property', {
            uuid: nodeUuid,
            path: `__comps__.${compIndex}.skeletonData`,
            dump: { type: 'sp.SkeletonData', value: { uuid: dataUuid } }
        });

        // Re-query the component to get updated animation/skin list
        let animations: string[] = [];
        let skins: string[] = [];
        try {
            // Small delay to allow engine to process the new skeleton data
            await new Promise(resolve => setTimeout(resolve, 100));
            const refreshedDump = await Editor.Message.request('scene', 'query-node', nodeUuid);
            if (refreshedDump?.__comps__?.[compIndex]) {
                const refreshedProps = refreshedDump.__comps__[compIndex].value || {};
                const result = await this.readSkeletonJson(refreshedProps);
                animations = result.animations;
                skins = result.skins;
            }
        } catch { /* ignore */ }

        return {
            success: true,
            message: `✅ Skeleton data updated${animations.length ? ` (${animations.length} animations, ${skins.length} skins)` : ''}`,
            data: { skeletonData: dataUuid, animations, skins }
        };
    }

    private async handleAddSocket(args: any): Promise<ToolResponse> {
        const target = await safeResolveNode(args.target, 'target');
        if (typeof target !== 'string') return target;
        return this.updateSockets(args, target);
    }

    private async handleRemoveSocket(args: any): Promise<ToolResponse> {
        return this.updateSockets(args);
    }

    private async updateSockets(args: any, target?: string): Promise<ToolResponse> {
        const resolved = await this.resolveSpineNode(args);
        if ('success' in resolved) return resolved;
        const { nodeUuid, compIndex, props } = resolved;
        const sockets = props.sockets;
        if (!Array.isArray(sockets?.value)) return { success: false, error: 'Missing Spine socket property.' };

        // Creator serializes array elements as typed dumps, including nested cc.Node references.
        const fields = (item: any) => item.value ?? item;
        const matches = (item: any) => fields(item).path?.value === args.path;
        const next = sockets.value.filter((item: any) => !matches(item));
        const exists = next.length !== sockets.value.length;
        if (target) {
            if (exists) return { success: false, error: 'Socket already exists for ' + args.path };
            if (!sockets.elementTypeData?.value?.target) return { success: false, error: 'Missing SpineSocket type information.' };
            const socket = JSON.parse(JSON.stringify(sockets.elementTypeData));
            socket.value.path.value = args.path;
            socket.value.target.value = { uuid: target };
            next.push(socket);
        } else if (!exists) {
            return { success: false, error: 'Socket not found for ' + args.path };
        }

        await Editor.Message.request('scene', 'set-property', {
            uuid: nodeUuid, path: '__comps__.' + compIndex + '.sockets', dump: { ...sockets, value: next }
        });
        const fresh = await Editor.Message.request('scene', 'query-node', nodeUuid);
        const saved = fresh?.__comps__?.[compIndex]?.value?.sockets?.value;
        const match = saved?.find(matches);
        if (!Array.isArray(saved) || (target ? !match || fields(match).target?.value?.uuid !== target : !!match)) {
            return { success: false, error: 'Creator did not persist the Spine socket change.' };
        }
        return { success: true, data: { path: args.path, target, count: saved.length }, message: target ? 'Socket added.' : 'Socket removed.' };
    }
}
