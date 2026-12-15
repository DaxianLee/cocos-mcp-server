"use strict";
/**
 * Spine Handler — cocos_spine
 * Manage sp.Skeleton components: query info, list animations/skins,
 * set animation/skin, change properties, swap skeleton data.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.SpineHandler = void 0;
const param_validator_1 = require("../utils/param-validator");
const node_resolver_1 = require("../utils/node-resolver");
const ACTION_PARAMS = {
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
class SpineHandler {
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
    async execute(args) {
        if (args.nodePath && !args.node)
            args.node = args.nodePath;
        if (args.animationName && !args.animation)
            args.animation = args.animationName;
        if (args.skinName && !args.skin)
            args.skin = args.skinName;
        const validationError = (0, param_validator_1.validateArgs)(args, 'spine', ACTION_PARAMS);
        if (validationError)
            return validationError;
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
        }
        catch (err) {
            return { success: false, error: err.message };
        }
    }
    // ─── Helpers ──────────────────────────────────────
    /**
     * Resolve node → find sp.Skeleton comp index + props.
     * query-node.__comps__[i] = { cid, type, value: { propName: { value, type, ... }, ... } }
     */
    async resolveSpineNode(args) {
        const resolved = await (0, node_resolver_1.safeResolveNode)(args.node);
        if (typeof resolved !== 'string')
            return resolved;
        const nodeUuid = resolved;
        const nodeDump = await Editor.Message.request('scene', 'query-node', nodeUuid);
        if (!(nodeDump === null || nodeDump === void 0 ? void 0 : nodeDump.__comps__)) {
            return { success: false, error: `Node has no components.` };
        }
        const comps = nodeDump.__comps__;
        const compIndex = comps.findIndex((c) => c.cid === 'sp.Skeleton' || c.type === 'sp.Skeleton');
        if (compIndex < 0) {
            const types = comps.map((c) => c.cid || c.type || 'unknown');
            return {
                success: false,
                error: `No sp.Skeleton component found on "${args.node}". Components: [${types.join(', ')}]`
            };
        }
        const props = comps[compIndex].value || {};
        return { nodeUuid, compIndex, props };
    }
    /** Shorthand: read prop.value from the component dump */
    pv(props, key) {
        var _a;
        return (_a = props === null || props === void 0 ? void 0 : props[key]) === null || _a === void 0 ? void 0 : _a.value;
    }
    /** Read skeleton data file → extract animation/skin names.
     *  Supports both .json (parse directly) and .skel (look for companion .json). */
    async readSkeletonJson(props) {
        var _a, _b;
        const dataUuid = ((_a = this.pv(props, '_skeletonData')) === null || _a === void 0 ? void 0 : _a.uuid) || ((_b = this.pv(props, 'skeletonData')) === null || _b === void 0 ? void 0 : _b.uuid);
        if (!dataUuid)
            return { animations: [], skins: [] };
        try {
            const assetInfo = await Editor.Message.request('asset-db', 'query-asset-info', dataUuid);
            if (!(assetInfo === null || assetInfo === void 0 ? void 0 : assetInfo.url))
                return { animations: [], skins: [] };
            const filePath = await Editor.Message.request('asset-db', 'query-path', assetInfo.url);
            if (!filePath)
                return { animations: [], skins: [] };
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
                    }
                    catch ( /* ignore */_c) { /* ignore */ }
                    if (!found)
                        return { animations: [], skins: [] };
                }
            }
            const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
            const animations = Object.keys(data.animations || {});
            let skins;
            if (Array.isArray(data.skins)) {
                skins = data.skins.map((s) => s.name || s);
            }
            else {
                skins = Object.keys(data.skins || {});
            }
            return { animations, skins };
        }
        catch (_d) {
            return { animations: [], skins: [] };
        }
    }
    // ─── Action Handlers ──────────────────────────────
    async handleInfo(args) {
        var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k;
        const r = await this.resolveSpineNode(args);
        if ('success' in r)
            return r;
        const { nodeUuid, compIndex, props } = r;
        const { animations, skins } = await this.readSkeletonJson(props);
        return {
            success: true,
            message: `✅ Spine info: ${animations.length} animations, ${skins.length} skins`,
            data: {
                node: args.node, nodeUuid, componentIndex: compIndex,
                skeletonData: ((_a = this.pv(props, '_skeletonData')) === null || _a === void 0 ? void 0 : _a.uuid) || null,
                defaultAnimation: (_b = this.pv(props, 'defaultAnimation')) !== null && _b !== void 0 ? _b : '',
                defaultSkin: (_c = this.pv(props, 'defaultSkin')) !== null && _c !== void 0 ? _c : '',
                loop: (_d = this.pv(props, 'loop')) !== null && _d !== void 0 ? _d : true,
                timeScale: (_e = this.pv(props, '_timeScale')) !== null && _e !== void 0 ? _e : 1,
                premultipliedAlpha: (_f = this.pv(props, '_premultipliedAlpha')) !== null && _f !== void 0 ? _f : true,
                cacheMode: (_g = this.pv(props, '_cacheMode')) !== null && _g !== void 0 ? _g : 0,
                useTint: (_h = this.pv(props, '_useTint')) !== null && _h !== void 0 ? _h : false,
                enableBatch: (_j = this.pv(props, '_enableBatch')) !== null && _j !== void 0 ? _j : false,
                color: (_k = this.pv(props, '_color')) !== null && _k !== void 0 ? _k : { r: 255, g: 255, b: 255, a: 255 },
                animations, skins,
                sockets: this.pv(props, 'sockets') || [],
            }
        };
    }
    async handleListAnimations(args) {
        var _a;
        const r = await this.resolveSpineNode(args);
        if ('success' in r)
            return r;
        const { animations } = await this.readSkeletonJson(r.props);
        return {
            success: true,
            message: animations.length ? `✅ ${animations.length} animations available` : 'No animations found.',
            data: { animations, current: (_a = this.pv(r.props, 'defaultAnimation')) !== null && _a !== void 0 ? _a : '' }
        };
    }
    async handleListSkins(args) {
        var _a;
        const r = await this.resolveSpineNode(args);
        if ('success' in r)
            return r;
        const { skins } = await this.readSkeletonJson(r.props);
        return {
            success: true,
            message: skins.length ? `✅ ${skins.length} skins available` : 'No skins found.',
            data: { skins, current: (_a = this.pv(r.props, 'defaultSkin')) !== null && _a !== void 0 ? _a : '' }
        };
    }
    async handleSetAnimation(args) {
        const r = await this.resolveSpineNode(args);
        if ('success' in r)
            return r;
        const { nodeUuid, compIndex, props } = r;
        const { animations } = await this.readSkeletonJson(props);
        const idx = animations.indexOf(args.animation);
        if (idx < 0) {
            return { success: false, error: `Animation "${args.animation}" not found.`, data: { available: animations } };
        }
        // _animationIndex enum: 0 = <None>, 1+ = animation by order
        await Editor.Message.request('scene', 'set-property', {
            uuid: nodeUuid,
            path: `__comps__.${compIndex}._animationIndex`,
            dump: { type: 'Enum', value: idx + 1 }
        });
        return { success: true, message: `✅ Animation set to "${args.animation}"`, data: { animation: args.animation } };
    }
    async handleSetSkin(args) {
        const r = await this.resolveSpineNode(args);
        if ('success' in r)
            return r;
        const { nodeUuid, compIndex, props } = r;
        const { skins } = await this.readSkeletonJson(props);
        const idx = skins.indexOf(args.skin);
        if (idx < 0) {
            return { success: false, error: `Skin "${args.skin}" not found.`, data: { available: skins } };
        }
        await Editor.Message.request('scene', 'set-property', {
            uuid: nodeUuid,
            path: `__comps__.${compIndex}._defaultSkinIndex`,
            dump: { type: 'Enum', value: idx }
        });
        return { success: true, message: `✅ Skin set to "${args.skin}"`, data: { skin: args.skin } };
    }
    async handleSetProperty(args) {
        const r = await this.resolveSpineNode(args);
        if ('success' in r)
            return r;
        const { nodeUuid, compIndex } = r;
        const PROP_MAP = {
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
        const dump = { value: args.value };
        if (propDef.dumpType)
            dump.type = propDef.dumpType;
        await Editor.Message.request('scene', 'set-property', {
            uuid: nodeUuid,
            path: `__comps__.${compIndex}.${propDef.path}`,
            dump
        });
        return { success: true, message: `✅ Property "${args.property}" set to ${JSON.stringify(args.value)}` };
    }
    async handleSetData(args) {
        var _a;
        const r = await this.resolveSpineNode(args);
        if ('success' in r)
            return r;
        const { nodeUuid, compIndex } = r;
        let dataUuid = args.skeletonData;
        if (dataUuid.startsWith('db://')) {
            try {
                const assetInfo = await Editor.Message.request('asset-db', 'query-asset-info', dataUuid);
                if (!assetInfo)
                    return { success: false, error: `Asset not found: ${dataUuid}` };
                dataUuid = assetInfo.uuid;
            }
            catch (e) {
                return { success: false, error: `Failed to resolve asset: ${e.message}` };
            }
        }
        await Editor.Message.request('scene', 'set-property', {
            uuid: nodeUuid,
            path: `__comps__.${compIndex}.skeletonData`,
            dump: { type: 'sp.SkeletonData', value: { uuid: dataUuid } }
        });
        // Re-query the component to get updated animation/skin list
        let animations = [];
        let skins = [];
        try {
            // Small delay to allow engine to process the new skeleton data
            await new Promise(resolve => setTimeout(resolve, 100));
            const refreshedDump = await Editor.Message.request('scene', 'query-node', nodeUuid);
            if ((_a = refreshedDump === null || refreshedDump === void 0 ? void 0 : refreshedDump.__comps__) === null || _a === void 0 ? void 0 : _a[compIndex]) {
                const refreshedProps = refreshedDump.__comps__[compIndex].value || {};
                const result = await this.readSkeletonJson(refreshedProps);
                animations = result.animations;
                skins = result.skins;
            }
        }
        catch ( /* ignore */_b) { /* ignore */ }
        return {
            success: true,
            message: `✅ Skeleton data updated${animations.length ? ` (${animations.length} animations, ${skins.length} skins)` : ''}`,
            data: { skeletonData: dataUuid, animations, skins }
        };
    }
    async handleAddSocket(args) {
        const target = await (0, node_resolver_1.safeResolveNode)(args.target, 'target');
        if (typeof target !== 'string')
            return target;
        return this.updateSockets(args, target);
    }
    async handleRemoveSocket(args) {
        return this.updateSockets(args);
    }
    async updateSockets(args, target) {
        var _a, _b, _c, _d, _e, _f, _g, _h;
        const resolved = await this.resolveSpineNode(args);
        if ('success' in resolved)
            return resolved;
        const { nodeUuid, compIndex, props } = resolved;
        const sockets = props.sockets;
        if (!Array.isArray(sockets === null || sockets === void 0 ? void 0 : sockets.value))
            return { success: false, error: 'Missing Spine socket property.' };
        // Creator serializes array elements as typed dumps, including nested cc.Node references.
        const fields = (item) => { var _a; return (_a = item.value) !== null && _a !== void 0 ? _a : item; };
        const matches = (item) => { var _a; return ((_a = fields(item).path) === null || _a === void 0 ? void 0 : _a.value) === args.path; };
        const next = sockets.value.filter((item) => !matches(item));
        const exists = next.length !== sockets.value.length;
        if (target) {
            if (exists)
                return { success: false, error: 'Socket already exists for ' + args.path };
            if (!((_b = (_a = sockets.elementTypeData) === null || _a === void 0 ? void 0 : _a.value) === null || _b === void 0 ? void 0 : _b.target))
                return { success: false, error: 'Missing SpineSocket type information.' };
            const socket = JSON.parse(JSON.stringify(sockets.elementTypeData));
            socket.value.path.value = args.path;
            socket.value.target.value = { uuid: target };
            next.push(socket);
        }
        else if (!exists) {
            return { success: false, error: 'Socket not found for ' + args.path };
        }
        await Editor.Message.request('scene', 'set-property', {
            uuid: nodeUuid, path: '__comps__.' + compIndex + '.sockets', dump: Object.assign(Object.assign({}, sockets), { value: next })
        });
        const fresh = await Editor.Message.request('scene', 'query-node', nodeUuid);
        const saved = (_f = (_e = (_d = (_c = fresh === null || fresh === void 0 ? void 0 : fresh.__comps__) === null || _c === void 0 ? void 0 : _c[compIndex]) === null || _d === void 0 ? void 0 : _d.value) === null || _e === void 0 ? void 0 : _e.sockets) === null || _f === void 0 ? void 0 : _f.value;
        const match = saved === null || saved === void 0 ? void 0 : saved.find(matches);
        if (!Array.isArray(saved) || (target ? !match || ((_h = (_g = fields(match).target) === null || _g === void 0 ? void 0 : _g.value) === null || _h === void 0 ? void 0 : _h.uuid) !== target : !!match)) {
            return { success: false, error: 'Creator did not persist the Spine socket change.' };
        }
        return { success: true, data: { path: args.path, target, count: saved.length }, message: target ? 'Socket added.' : 'Socket removed.' };
    }
}
exports.SpineHandler = SpineHandler;
