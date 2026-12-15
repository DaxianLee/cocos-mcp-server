"use strict";
/**
 * Node Handler — cocos_node
 * Merges NodeTools (8 tools) into a single intent-level tool.
 * Adds smart features: path resolution, UI node auto-detection, duplicate name handling.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.NodeHandler = void 0;
const node_tools_1 = require("../../node-tools");
const node_resolver_1 = require("../utils/node-resolver");
const node_tree_cache_1 = require("../utils/node-tree-cache");
const response_enhancer_1 = require("../utils/response-enhancer");
const param_validator_1 = require("../utils/param-validator");
const viewport_context_1 = require("../utils/viewport-context");
const ACTION_PARAMS = {
    find: { required: ['node'] },
    info: { required: ['node'] },
    list: { optional: ['includeComponents'] },
    tree: { optional: ['node', 'maxDepth'] },
    create: { optional: ['name', 'parent', 'nodeType', 'type', 'components', 'initialTransform'] },
    delete: { required: ['node'] },
    modify: { required: ['node'], optional: ['name', 'active', 'layer', 'position', 'rotation', 'scale', 'parent'] },
    move: { required: ['node'], optional: ['targetParent', 'siblingIndex'] },
    reorder: { required: ['node', 'siblingIndex'] },
    duplicate: { required: ['node'], optional: ['includeChildren'] },
    copy: { optional: ['node', 'uuids'] },
    paste: { optional: ['parent', 'uuids', 'keepWorldTransform'] },
    cut: { optional: ['node', 'uuids'] },
    mount_script: { required: ['node', 'scriptPath'] },
    remove_script: { required: ['node', 'scriptCid'] },
    reset: { required: ['node'], optional: ['resetType', 'path'], enums: { resetType: ['property', 'transform', 'component'] } },
    detect_type: { required: ['node'] },
    batch_modify: { required: ['nodes'], optional: [] }
};
class NodeHandler {
    constructor() {
        this.nodeTools = new node_tools_1.NodeTools();
    }
    getToolDefinition() {
        return {
            name: 'node',
            description: '⚡ BATCH: When modifying 3+ nodes (position/size/anchor), use "batch_modify" instead of calling "modify" repeatedly — it\'s faster and atomic.\nNode CRUD — create/find/modify/delete nodes, list all nodes, set transform, mount/remove scripts, reorder siblings.\nActions: find, info, list, tree, create, delete, modify, move, reorder, duplicate, copy, paste, cut, mount_script, remove_script, reset, detect_type, batch_modify.\nNote: "list" returns all nodes flat list, "tree" returns subtree of a node. Use "info" (NOT get_info), "reset" (NOT reset_transform). "remove_script" for scripts (NOT component.remove). "reorder" to change sibling order within same parent. "batch_modify" to modify multiple nodes in one call.\nExample: {action:"list"} or {action:"tree", node:"Canvas"} or {action:"batch_modify", nodes:[{node:"Player", position:{x:0,y:0,z:0}}]}',
            inputSchema: {
                type: 'object',
                properties: {
                    action: {
                        type: 'string',
                        enum: [
                            'find', 'info', 'list', 'tree',
                            'create', 'delete', 'modify',
                            'move', 'reorder', 'duplicate',
                            'copy', 'paste', 'cut',
                            'mount_script', 'remove_script',
                            'reset', 'detect_type', 'batch_modify'
                        ],
                        description: 'Node action to perform'
                    },
                    // Node identification — accepts UUID, path, or name
                    node: { type: 'string', description: 'Node: UUID, path, or name. e.g. "Canvas/Panel" or "Player"' },
                    // Create params
                    name: { type: 'string', description: 'Node name for create, e.g. "Player"' },
                    parent: { type: 'string', description: 'Parent node, e.g. "Canvas" or UUID. Default: scene root' },
                    nodeType: { type: 'string', description: 'Node preset type, e.g. "2D", "3D", "UI"' },
                    type: { type: 'string', description: 'Built-in UI control type — creates complete control from engine prefab template with all children and bindings. Types: Button, Label, Sprite, EditBox, ScrollView, PageView, Slider, ProgressBar, Toggle, ToggleContainer, RichText, Graphics, Mask, Layout, Widget, ParticleSystem2D, VideoPlayer, WebView, TiledMap' },
                    components: { type: 'array', items: { type: 'string' }, description: 'Components to add on create, e.g. ["cc.Sprite"]' },
                    initialTransform: {
                        type: 'object',
                        description: 'Initial transform: {position:{x,y,z}, scale:{x,y,z}}'
                    },
                    // Modify params
                    active: { type: 'boolean', description: 'Set node active state' },
                    layer: { type: 'number', description: 'Set node layer' },
                    position: { type: 'object', description: 'Position: {x, y, z}' },
                    rotation: { type: 'object', description: 'Rotation: {x, y, z}' },
                    scale: { type: 'object', description: 'Scale: {x, y, z}' },
                    // Move params
                    targetParent: { type: 'string', description: 'New parent for move: UUID, path, or name' },
                    siblingIndex: { type: 'number', description: 'Position among siblings after move' },
                    // Duplicate/clipboard params
                    includeChildren: { type: 'boolean', description: 'Include children in duplicate', default: true },
                    uuids: { type: 'array', items: { type: 'string' }, description: 'Multiple node UUIDs for copy/paste/cut' },
                    keepWorldTransform: { type: 'boolean', description: 'Keep world transform on paste', default: false },
                    // Script params
                    scriptPath: { type: 'string', description: 'Script path, e.g. "db://assets/scripts/Player.ts"' },
                    scriptCid: { type: 'string', description: 'Script CID for remove_script' },
                    // Tree params
                    maxDepth: { type: 'number', description: 'Max depth for tree action', default: 10 },
                    // Search params
                    exactMatch: { type: 'boolean', description: 'Exact match for find action', default: false },
                    // Reset params
                    resetType: { type: 'string', enum: ['property', 'transform', 'component'], description: 'What to reset: property, transform, or component' },
                    path: { type: 'string', description: 'Property path for reset_property' },
                    // batch_modify params
                    nodes: {
                        type: 'array',
                        description: 'Array of node modifications for batch_modify. Each item: {node, position?, scale?, rotation?, active?, name?, anchor?, size?}',
                        items: {
                            type: 'object',
                            properties: {
                                node: { type: 'string', description: 'Node: UUID, path, or name' },
                                position: { type: 'object', description: 'Position: {x, y, z}' },
                                scale: { type: 'object', description: 'Scale: {x, y, z}' },
                                rotation: { type: 'object', description: 'Rotation: {x, y, z}' },
                                active: { type: 'boolean', description: 'Set node active state' },
                                name: { type: 'string', description: 'Rename node' },
                                anchor: { type: 'object', description: 'Anchor point: {x, y}' },
                                size: { type: 'object', description: 'Content size: {width, height}' }
                            },
                            required: ['node']
                        }
                    }
                },
                required: ['action']
            }
        };
    }
    async execute(args) {
        var _a;
        // Auto-correct common parameter aliases
        if (args.nodePath && !args.node)
            args.node = args.nodePath;
        if (args.name && !args.node && ['find', 'info', 'modify', 'delete', 'duplicate', 'copy', 'cut', 'reset', 'detect_type', 'remove_script'].includes(args.action)) {
            args.node = args.name;
        }
        const validationError = (0, param_validator_1.validateArgs)(args, 'node', ACTION_PARAMS);
        if (validationError)
            return validationError;
        const { action } = args;
        try {
            switch (action) {
                case 'find':
                    return await this.handleFind(args);
                case 'info':
                    return await this.handleInfo(args);
                case 'list': {
                    const listResult = await this.nodeTools.execute('node_query', { action: 'list_all' });
                    // Optionally enrich with component info
                    if (args.includeComponents && listResult.success && ((_a = listResult.data) === null || _a === void 0 ? void 0 : _a.nodes)) {
                        for (const node of listResult.data.nodes) {
                            try {
                                const dump = await Editor.Message.request('scene', 'query-node', node.uuid);
                                if (dump === null || dump === void 0 ? void 0 : dump.__comps__) {
                                    node.components = dump.__comps__
                                        .map((c) => c.cid || c.type || 'unknown')
                                        .filter((t) => t !== 'cc.UITransform');
                                }
                            }
                            catch ( /* skip */_b) { /* skip */ }
                        }
                    }
                    return listResult;
                }
                case 'tree':
                    return await this.handleTree(args);
                case 'create':
                    return await this.handleCreate(args);
                case 'delete':
                    return await this.handleDelete(args);
                case 'modify':
                    return await this.handleModify(args);
                case 'move':
                    return await this.handleMove(args);
                case 'reorder':
                    return await this.handleReorder(args);
                case 'duplicate':
                    return await this.handleDuplicate(args);
                case 'copy':
                    return await this.handleCopy(args);
                case 'paste':
                    return await this.handlePaste(args);
                case 'cut':
                    return await this.handleCut(args);
                case 'mount_script':
                    return await this.handleMountScript(args);
                case 'remove_script':
                    return await this.handleRemoveScript(args);
                case 'reset':
                    return await this.handleReset(args);
                case 'detect_type':
                    return await this.handleDetectType(args);
                case 'batch_modify':
                    return await this.handleBatchModify(args);
                default:
                    return { success: false, error: `Unknown node action: ${action}`, instruction: (0, param_validator_1.guideHint)('node') };
            }
        }
        finally {
            // Invalidate cache after any mutation
            if (['create', 'delete', 'modify', 'move', 'reorder', 'duplicate', 'paste', 'cut', 'mount_script', 'remove_script', 'reset', 'batch_modify'].includes(action)) {
                node_tree_cache_1.NodeTreeCache.invalidate();
            }
        }
    }
    // --- Smart handlers with path resolution ---
    async handleTree(args) {
        let uuid = undefined;
        if (args.node) {
            // Resolve name/path to UUID (tree action's node param is optional)
            const resolved = await this.resolveNodeSafe(args.node);
            if (typeof resolved !== 'string')
                return resolved; // error response
            uuid = resolved;
        }
        return this.nodeTools.execute('node_query', { action: 'tree', uuid, maxDepth: args.maxDepth });
    }
    async handleFind(args) {
        const pattern = args.node || args.name;
        if (!pattern) {
            return { success: false, error: 'Please provide a node name or pattern via the "node" parameter.', instruction: (0, param_validator_1.guideHint)('node', 'find') };
        }
        // Use NodeResolver to find all matches (handles duplicates)
        const matches = await node_resolver_1.NodeResolver.findAllByName(pattern);
        if (matches.length > 0) {
            return {
                success: true,
                data: {
                    matches,
                    count: matches.length,
                    hasDuplicates: matches.length > 1
                },
                message: matches.length === 1
                    ? `Found node "${pattern}" at path: ${matches[0].path}`
                    : `Found ${matches.length} nodes named "${pattern}". Use full path to disambiguate.`
            };
        }
        // Fallback to existing fuzzy search
        return this.nodeTools.execute('node_query', { action: 'find', pattern, exactMatch: args.exactMatch });
    }
    async handleInfo(args) {
        const uuidOrError = await this.resolveNodeSafe(args.node);
        if (typeof uuidOrError !== 'string')
            return uuidOrError;
        return this.nodeTools.execute('node_query', { action: 'info', uuid: uuidOrError });
    }
    async handleCreate(args) {
        // Resolve parent
        let parentUuid;
        if (args.parent) {
            const parentResult = await this.resolveNodeSafe(args.parent, 'parent');
            if (typeof parentResult !== 'string')
                return parentResult;
            parentUuid = parentResult;
        }
        // Smart UI detection: auto-add UITransform if parent is a UI node
        let components = args.components || [];
        if (parentUuid) {
            const isUI = await node_resolver_1.NodeResolver.isUINode(parentUuid);
            if (isUI && !components.includes('cc.UITransform')) {
                components = ['cc.UITransform', ...components];
            }
        }
        const result = await this.nodeTools.execute('node_lifecycle', {
            action: 'create',
            name: args.name,
            parentUuid,
            nodeType: args.nodeType,
            type: args.type,
            components,
            initialTransform: args.initialTransform
        });
        // Enhance response with context
        if (result.success) {
            const parentPath = parentUuid ? await node_resolver_1.NodeResolver.buildNodePath(parentUuid) : '';
            const enhanced = (0, response_enhancer_1.addSuggestions)((0, response_enhancer_1.enhanceNodeResponse)(result, { parentPath, isUINode: components.includes('cc.UITransform'), components }), 'create_node');
            // Add viewport context for UI nodes
            if (components.includes('cc.UITransform')) {
                const viewport = await (0, viewport_context_1.getViewportContext)();
                enhanced.data = Object.assign(Object.assign({}, enhanced.data), { viewport });
            }
            return enhanced;
        }
        return result;
    }
    async handleDelete(args) {
        const uuidOrError = await this.resolveNodeSafe(args.node);
        if (typeof uuidOrError !== 'string')
            return uuidOrError;
        return this.nodeTools.execute('node_lifecycle', { action: 'delete', uuid: uuidOrError });
    }
    async handleModify(args) {
        var _a;
        const uuidOrError = await this.resolveNodeSafe(args.node);
        if (typeof uuidOrError !== 'string')
            return uuidOrError;
        const result = await this.nodeTools.execute('node_transform', {
            uuid: uuidOrError,
            name: args.name,
            active: args.active,
            layer: args.layer,
            position: args.position,
            rotation: args.rotation,
            scale: args.scale
        });
        // Handle parent change via reparenting (delegates to node_hierarchy move)
        if (args.parent && result.success) {
            const parentResolved = await this.resolveNodeSafe(args.parent, 'parent');
            if (typeof parentResolved !== 'string') {
                // Parent resolution failed - return partial success with warning
                result.data = Object.assign(Object.assign({}, result.data), { parentError: `Failed to resolve parent "${args.parent}": ${parentResolved.error}` });
            }
            else {
                console.log(`[NodeHandler] handleModify: reparenting ${uuidOrError} to ${parentResolved}`);
                const moveResult = await this.nodeTools.execute('node_hierarchy', {
                    action: 'move',
                    nodeUuid: uuidOrError,
                    newParentUuid: parentResolved
                });
                if (moveResult.success) {
                    result.data = Object.assign(Object.assign({}, result.data), { reparented: true, newParentUuid: parentResolved });
                    result.message = (result.message || '') + ` Reparented to ${args.parent}.`;
                }
                else {
                    result.data = Object.assign(Object.assign({}, result.data), { parentError: moveResult.error });
                    console.log(`[NodeHandler] handleModify: reparent failed: ${moveResult.error}`);
                }
            }
        }
        // Add viewport context + bounds check when position is modified
        if (result.success && args.position) {
            const viewport = await (0, viewport_context_1.getViewportContext)();
            result.data = Object.assign(Object.assign({}, result.data), { viewport });
            const boundsResult = (0, viewport_context_1.checkBounds)({ x: args.position.x || 0, y: args.position.y || 0 }, undefined, undefined, viewport.designResolution, args.node);
            if (boundsResult.warnings.length > 0) {
                result.data.warnings = [...(((_a = result.data) === null || _a === void 0 ? void 0 : _a.warnings) || []), ...boundsResult.warnings];
            }
        }
        return result;
    }
    async handleMove(args) {
        const nodeResult = await this.resolveNodeSafe(args.node);
        if (typeof nodeResult !== 'string')
            return nodeResult;
        let targetUuid;
        if (args.targetParent) {
            const targetResult = await this.resolveNodeSafe(args.targetParent, 'targetParent');
            if (typeof targetResult !== 'string')
                return targetResult;
            targetUuid = targetResult;
        }
        return this.nodeTools.execute('node_hierarchy', {
            action: 'move',
            nodeUuid: nodeResult,
            newParentUuid: targetUuid,
            siblingIndex: args.siblingIndex
        });
    }
    async handleReorder(args) {
        var _a;
        const nodeResult = await this.resolveNodeSafe(args.node);
        if (typeof nodeResult !== 'string')
            return nodeResult;
        // Find the node's current parent UUID
        let parentUuid;
        try {
            const dump = await Editor.Message.request('scene', 'query-node', nodeResult);
            // query-node 返回的 parent 是包装引用 {value:{uuid}}，不是普通字符串。
            // 直接取 dump.parent 会把对象当 UUID 传给 set-parent，节点会被挂到
            // 不可预期的位置（用户实测：reorder 把节点重挂到了别的场景）。
            const parentRef = dump && dump.parent;
            parentUuid = ((_a = parentRef === null || parentRef === void 0 ? void 0 : parentRef.value) === null || _a === void 0 ? void 0 : _a.uuid) || (parentRef === null || parentRef === void 0 ? void 0 : parentRef.uuid)
                || (typeof parentRef === 'string' ? parentRef : undefined);
        }
        catch (_) { /* ignore */ }
        if (!parentUuid) {
            return { success: false, error: 'Cannot reorder: failed to find parent node.' };
        }
        return this.nodeTools.execute('node_hierarchy', {
            action: 'move',
            nodeUuid: nodeResult,
            newParentUuid: parentUuid,
            siblingIndex: args.siblingIndex
        });
    }
    async handleDuplicate(args) {
        const uuidOrError = await this.resolveNodeSafe(args.node);
        if (typeof uuidOrError !== 'string')
            return uuidOrError;
        return this.nodeTools.execute('node_hierarchy', {
            action: 'duplicate',
            uuid: uuidOrError,
            includeChildren: args.includeChildren !== false
        });
    }
    async handleCopy(args) {
        if (args.uuids) {
            return this.nodeTools.execute('node_clipboard', { action: 'copy', uuids: args.uuids });
        }
        const uuidOrError = await this.resolveNodeSafe(args.node);
        if (typeof uuidOrError !== 'string')
            return uuidOrError;
        return this.nodeTools.execute('node_clipboard', { action: 'copy', uuids: [uuidOrError] });
    }
    async handlePaste(args) {
        let target;
        if (args.parent) {
            const parentResult = await this.resolveNodeSafe(args.parent, 'parent');
            if (typeof parentResult !== 'string')
                return parentResult;
            target = parentResult;
        }
        return this.nodeTools.execute('node_clipboard', {
            action: 'paste',
            target,
            uuids: args.uuids,
            keepWorldTransform: args.keepWorldTransform
        });
    }
    async handleCut(args) {
        if (args.uuids) {
            return this.nodeTools.execute('node_clipboard', { action: 'cut', uuids: args.uuids });
        }
        const uuidOrError = await this.resolveNodeSafe(args.node);
        if (typeof uuidOrError !== 'string')
            return uuidOrError;
        return this.nodeTools.execute('node_clipboard', { action: 'cut', uuids: [uuidOrError] });
    }
    async handleMountScript(args) {
        const uuidOrError = await this.resolveNodeSafe(args.node);
        if (typeof uuidOrError !== 'string')
            return uuidOrError;
        // Auto-refresh asset DB for new scripts that may not be indexed yet
        if (args.scriptPath) {
            try {
                const info = await Editor.Message.request('asset-db', 'query-asset-info', args.scriptPath);
                if (!info) {
                    const folder = args.scriptPath.substring(0, args.scriptPath.lastIndexOf('/'));
                    await Editor.Message.request('asset-db', 'refresh-asset', folder || 'db://assets');
                    await new Promise(r => setTimeout(r, 1500));
                }
            }
            catch ( /* ignore */_a) { /* ignore */ }
        }
        return this.nodeTools.execute('node_script_management', {
            action: 'attach',
            nodeUuid: uuidOrError,
            scriptPath: args.scriptPath
        });
    }
    async handleRemoveScript(args) {
        const uuidOrError = await this.resolveNodeSafe(args.node);
        if (typeof uuidOrError !== 'string')
            return uuidOrError;
        return this.nodeTools.execute('node_script_management', {
            action: 'remove',
            nodeUuid: uuidOrError,
            scriptCid: args.scriptCid
        });
    }
    async handleReset(args) {
        const uuidOrError = await this.resolveNodeSafe(args.node);
        if (typeof uuidOrError !== 'string')
            return uuidOrError;
        const resetType = args.resetType || 'transform';
        switch (resetType) {
            case 'property':
                return this.nodeTools.execute('node_property_management', { action: 'reset_property', uuid: uuidOrError, path: args.path });
            case 'transform':
                return this.nodeTools.execute('node_property_management', { action: 'reset_transform', uuid: uuidOrError });
            case 'component':
                return this.nodeTools.execute('node_property_management', { action: 'reset_component', uuid: uuidOrError });
            default:
                return { success: false, error: `Unknown reset type: ${resetType}`, instruction: (0, param_validator_1.guideHint)('node', 'reset') };
        }
    }
    async handleDetectType(args) {
        const uuidOrError = await this.resolveNodeSafe(args.node);
        if (typeof uuidOrError !== 'string')
            return uuidOrError;
        return this.nodeTools.execute('node_query', { action: 'detect_type', uuid: uuidOrError });
    }
    async handleBatchModify(args) {
        var _a, _b, _c, _d, _e, _f;
        const nodes = args.nodes;
        if (!Array.isArray(nodes) || nodes.length === 0) {
            return { success: false, error: 'nodes must be a non-empty array of node modifications.', instruction: (0, param_validator_1.guideHint)('node', 'batch_modify') };
        }
        const results = [];
        const failed = [];
        let modified = 0;
        for (const item of nodes) {
            const nodeId = item.node;
            if (!nodeId) {
                failed.push({ node: '(missing)', error: 'Each item must have a "node" field' });
                continue;
            }
            try {
                const uuidOrError = await this.resolveNodeSafe(nodeId);
                if (typeof uuidOrError !== 'string') {
                    failed.push({ node: nodeId, error: uuidOrError.error || 'Node not found' });
                    continue;
                }
                const uuid = uuidOrError;
                const itemResults = [];
                // Handle position/scale/rotation/active/name via node_transform
                const hasTransform = item.position || item.scale || item.rotation || item.active !== undefined || item.name;
                if (hasTransform) {
                    const transformResult = await this.nodeTools.execute('node_transform', {
                        uuid,
                        name: item.name,
                        active: item.active,
                        position: item.position,
                        rotation: item.rotation,
                        scale: item.scale
                    });
                    if (transformResult.success) {
                        itemResults.push('transform');
                    }
                    else {
                        failed.push({ node: nodeId, error: transformResult.error || 'Transform failed' });
                        continue;
                    }
                }
                // Handle anchor via UITransform.anchorPoint
                if (item.anchor) {
                    try {
                        const nodeData = await Editor.Message.request('scene', 'query-node', uuid);
                        const uiIdx = (_b = (_a = nodeData === null || nodeData === void 0 ? void 0 : nodeData.__comps__) === null || _a === void 0 ? void 0 : _a.findIndex((comp) => {
                            const type = comp.__type__ || comp.cid || comp.type;
                            return type === 'cc.UITransform';
                        })) !== null && _b !== void 0 ? _b : -1;
                        if (uiIdx >= 0) {
                            await Editor.Message.request('scene', 'set-property', {
                                uuid, path: `__comps__.${uiIdx}.anchorPoint`,
                                dump: { type: 'cc.Vec2', value: { x: (_c = item.anchor.x) !== null && _c !== void 0 ? _c : 0.5, y: (_d = item.anchor.y) !== null && _d !== void 0 ? _d : 0.5 } }
                            });
                            itemResults.push('anchor');
                        }
                        else {
                            failed.push({ node: nodeId, error: 'No UITransform found for anchor' });
                            continue;
                        }
                    }
                    catch (err) {
                        failed.push({ node: nodeId, error: `Anchor failed: ${err.message}` });
                        continue;
                    }
                }
                // Handle size via UITransform.contentSize
                if (item.size) {
                    try {
                        const nodeData = await Editor.Message.request('scene', 'query-node', uuid);
                        const uiIdx = (_f = (_e = nodeData === null || nodeData === void 0 ? void 0 : nodeData.__comps__) === null || _e === void 0 ? void 0 : _e.findIndex((comp) => {
                            const type = comp.__type__ || comp.cid || comp.type;
                            return type === 'cc.UITransform';
                        })) !== null && _f !== void 0 ? _f : -1;
                        if (uiIdx >= 0) {
                            if (item.size.width !== undefined) {
                                await Editor.Message.request('scene', 'set-property', {
                                    uuid, path: `__comps__.${uiIdx}.width`,
                                    dump: { value: Number(item.size.width) }
                                });
                            }
                            if (item.size.height !== undefined) {
                                await Editor.Message.request('scene', 'set-property', {
                                    uuid, path: `__comps__.${uiIdx}.height`,
                                    dump: { value: Number(item.size.height) }
                                });
                            }
                            itemResults.push('size');
                        }
                        else {
                            failed.push({ node: nodeId, error: 'No UITransform found for size' });
                            continue;
                        }
                    }
                    catch (err) {
                        failed.push({ node: nodeId, error: `Size failed: ${err.message}` });
                        continue;
                    }
                }
                modified++;
                results.push({ node: nodeId, uuid, applied: itemResults });
            }
            catch (err) {
                failed.push({ node: nodeId, error: err.message });
            }
        }
        return {
            success: modified > 0 || failed.length === 0,
            data: { modified, failed, results },
            message: `Batch modify: ${modified} succeeded, ${failed.length} failed out of ${nodes.length} total.`
        };
    }
    // --- Helpers ---
    async resolveNodeSafe(nodeId, paramLabel = 'node') {
        return (0, node_resolver_1.safeResolveNode)(nodeId, paramLabel);
    }
}
exports.NodeHandler = NodeHandler;
