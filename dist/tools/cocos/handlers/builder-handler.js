"use strict";
/**
 * Builder Handler — cocos_builder
 * One-call scene builder: pass a JSON node tree to recursively create
 * complete hierarchies with components and properties.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.BuilderHandler = void 0;
const node_resolver_1 = require("../utils/node-resolver");
const async_utils_1 = require("../utils/async-utils");
const smart_defaults_1 = require("../utils/smart-defaults");
const mcp_logger_1 = require("../utils/mcp-logger");
const param_validator_1 = require("../utils/param-validator");
const scene_setup_1 = require("../utils/scene-setup");
const viewport_context_1 = require("../utils/viewport-context");
const node_tree_cache_1 = require("../utils/node-tree-cache");
const prefab_factory_1 = require("../utils/prefab-factory");
const builtin_prefab_loader_1 = require("../utils/builtin-prefab-loader");
// --- Constants ---
const MAX_NODES = 200;
const MAX_DEPTH = 15;
// Cocos Creator layer bitmask for 2D UI nodes
const LAYER_UI_2D = 33554432; // 1 << 25 (0x2000000)
// Built-in sprite keywords that should default to SLICED type
const BUILTIN_SPRITE_KEYWORDS = [
    'default', 'button', 'panel', 'image',
    'toggle', 'scrollbar', 'progressbar', 'editbox'
];
// All Renderer subclass types — only ONE Renderer per node (inherited @disallowMultiple from cc.Renderer)
const UI_RENDERER_TYPES = [
    'cc.Sprite', 'cc.Label', 'cc.RichText', 'cc.Graphics',
    'cc.TiledMap', 'cc.Spine', 'cc.DragonBones',
    'cc.ParticleSystem2D', 'cc.MotionStreak', 'cc.UIStaticBatch', 'cc.TiledLayer'
];
const MODEL_RENDERER_TYPES = [
    'cc.MeshRenderer', 'cc.SpriteRenderer', 'cc.ParticleSystem', 'cc.Line'
];
const ALL_RENDERER_TYPES = [...UI_RENDERER_TYPES, ...MODEL_RENDERER_TYPES];
// Components that need post-build property linking
const POST_BUILD_COMPONENTS = {
    'cc.ScrollView': { property: 'content', propertyType: 'node', childNameHint: 'content', desc: 'Link ScrollView.content to the content node' },
    'cc.ProgressBar': { property: 'barSprite', propertyType: 'component', childNameHint: 'bar', desc: 'Link ProgressBar.barSprite to bar Sprite component' },
    'cc.Slider': { property: 'handle', propertyType: 'component', childNameHint: 'handle', desc: 'Link Slider.handle to handle node' },
    'cc.Toggle': { property: 'checkMark', propertyType: 'component', childNameHint: 'checkmark', desc: 'Link Toggle.checkMark to checkmark Sprite' },
};
const ACTION_PARAMS = {
    build: { required: ['tree'], optional: ['parent', 'clean'] }
};
// --- Property Type Registry ---
/** Known property types by component. Used for automatic dump type annotation. */
const PROPERTY_TYPE_MAP = {
    'cc.Sprite': {
        spriteFrame: 'cc.SpriteFrame',
        color: 'cc.Color',
        spriteAtlas: 'cc.SpriteAtlas',
    },
    'cc.Label': {
        color: 'cc.Color',
        font: 'cc.Font',
        customMaterial: 'cc.Material',
    },
    'cc.Button': {
        normalColor: 'cc.Color',
        pressedColor: 'cc.Color',
        hoverColor: 'cc.Color',
        disabledColor: 'cc.Color',
        normalSprite: 'cc.SpriteFrame',
        pressedSprite: 'cc.SpriteFrame',
        hoverSprite: 'cc.SpriteFrame',
        disabledSprite: 'cc.SpriteFrame',
    },
    'cc.RichText': {
        font: 'cc.Font',
    },
    'cc.ParticleSystem2D': {
        spriteFrame: 'cc.SpriteFrame',
        customMaterial: 'cc.Material',
    },
};
// --- Handler ---
class BuilderHandler {
    constructor() {
        // Context for sprite resolution warnings (set during applyProps, read by resolveSpriteFrame)
        this._currentNodePath = '';
        this._currentWarnings = [];
    }
    getToolDefinition() {
        return {
            name: 'builder',
            description: 'Build node tree from JSON — create complete hierarchies with components in one call.\nNote: Use this (NOT composite/node) when building complex multi-level UI structures. Query tool_guide for JSON format.\nPrefab shortcut: use "type":"Button" (or Label, Sprite, ScrollView, etc.) instead of components[] to create complete UI controls from engine prefab templates.\nExample: {action:"build", parent:"Canvas", tree:{name:"Panel", components:["cc.Sprite"], children:[{name:"MyBtn", type:"Button"}]}}',
            inputSchema: {
                type: 'object',
                properties: {
                    action: {
                        type: 'string',
                        enum: ['build'],
                        description: 'Builder action: build'
                    },
                    parent: { type: 'string', description: 'Parent node, e.g. "Canvas". Default: Canvas' },
                    tree: { type: 'object', description: 'Node tree JSON definition. Use "props" or "properties" for component properties.' },
                    clean: { type: 'boolean', description: 'Remove parent\'s children before building' }
                },
                required: ['action']
            }
        };
    }
    async execute(args) {
        const validationError = (0, param_validator_1.validateArgs)(args, 'builder', ACTION_PARAMS);
        if (validationError)
            return validationError;
        const { action } = args;
        mcp_logger_1.MCPLogger.info('BuilderHandler', `execute: action=${action}`);
        switch (action) {
            case 'build':
                return await this.handleBuild(args);
            default:
                return { success: false, error: `Unknown builder action: ${action}`, instruction: (0, param_validator_1.guideHint)('builder') };
        }
    }
    // --- Build Action ---
    /** Recursively normalize tree: accept "properties" as alias for "props" */
    normalizeTreeDef(node) {
        if (!node || typeof node !== 'object')
            return;
        // Accept "properties" as alias for "props"
        if (node.properties && !node.props) {
            node.props = node.properties;
            delete node.properties;
        }
        if (node.children && Array.isArray(node.children)) {
            for (const child of node.children) {
                this.normalizeTreeDef(child);
            }
        }
    }
    async handleBuild(args) {
        const tree = args.tree;
        if (!tree || typeof tree !== 'object' || !tree.name) {
            return {
                success: false,
                error: 'Invalid tree: must be an object with at least a "name" field.',
                instruction: (0, param_validator_1.guideHint)('builder', 'build')
            };
        }
        // Normalize: accept "properties" as alias for "props"
        this.normalizeTreeDef(tree);
        // Count total nodes to enforce limit
        const totalNodes = this.countNodes(tree);
        if (totalNodes > MAX_NODES) {
            return {
                success: false,
                error: `Tree has ${totalNodes} nodes, exceeds maximum of ${MAX_NODES}.`,
                instruction: 'Split your tree into smaller chunks and call builder multiple times.'
            };
        }
        // Check max depth
        const maxDepth = this.measureDepth(tree);
        if (maxDepth > MAX_DEPTH) {
            return {
                success: false,
                error: `Tree depth is ${maxDepth}, exceeds maximum of ${MAX_DEPTH}.`,
                instruction: 'Flatten your node hierarchy or split into sub-trees.'
            };
        }
        // Resolve parent — auto-create Canvas + Camera if 'Canvas' not found
        const parentId = args.parent || 'Canvas';
        let parentResult = await (0, node_resolver_1.safeResolveNode)(parentId, 'parent');
        if (typeof parentResult !== 'string' && (parentId === 'Canvas' || parentId === 'canvas')) {
            // Canvas doesn't exist — auto-create Camera + Canvas
            mcp_logger_1.MCPLogger.info('Builder', 'Canvas not found, auto-creating Camera + Canvas...');
            try {
                const setup = await (0, scene_setup_1.ensureCanvasAndCamera)();
                if (setup.created.length > 0) {
                    mcp_logger_1.MCPLogger.info('Builder', `Auto-created: ${setup.created.join(', ')}`);
                }
                if (setup.canvasUuid) {
                    parentResult = setup.canvasUuid;
                }
                else {
                    return {
                        success: false,
                        error: 'Canvas auto-creation succeeded but returned no UUID.',
                        instruction: 'Ensure the scene has a Canvas node, or specify a different parent.'
                    };
                }
            }
            catch (setupErr) {
                return {
                    success: false,
                    error: `Canvas not found and auto-creation failed: ${setupErr.message}`,
                    instruction: 'Ensure the scene has a Canvas node, or specify a different parent.'
                };
            }
        }
        if (typeof parentResult !== 'string')
            return parentResult;
        const parentUuid = parentResult;
        // Snapshot for atomicity
        await Editor.Message.request('scene', 'snapshot');
        try {
            // Clean children if requested
            if (args.clean) {
                await this.cleanChildren(parentUuid);
            }
            const nodes = [];
            const errors = [];
            const warnings = [];
            const postBuildActions = [];
            const parentPath = await this.getNodePath(parentUuid);
            // Get viewport context for bounds checking
            const viewport = await (0, viewport_context_1.getViewportContext)();
            const rootUuid = await this.buildNode(tree, parentUuid, nodes, errors, warnings, postBuildActions, parentPath, 0, viewport, { x: 0, y: 0 });
            if (!rootUuid) {
                try {
                    await Editor.Message.request('scene', 'snapshot-abort');
                }
                catch (_a) { }
                return {
                    success: false,
                    error: `Failed to create root node "${tree.name}".`,
                    data: { errors },
                    instruction: (0, param_validator_1.guideHint)('builder', 'build')
                };
            }
            node_tree_cache_1.NodeTreeCache.invalidate();
            const postBuildMsg = postBuildActions.length > 0
                ? ` ⚠️ ${postBuildActions.length} post-build action(s) required (see postBuildActions).`
                : '';
            return {
                success: true,
                data: {
                    rootUuid,
                    rootName: tree.name,
                    totalCreated: nodes.length,
                    nodes,
                    errors,
                    warnings,
                    postBuildActions: postBuildActions.length > 0 ? postBuildActions : undefined,
                    designResolution: viewport.designResolution,
                    viewport
                },
                message: `Built "${tree.name}" with ${nodes.length} node${nodes.length > 1 ? 's' : ''} under ${parentId}.${errors.length > 0 ? ` (${errors.length} errors)` : ''}${warnings.length > 0 ? ` (${warnings.length} warnings)` : ''}${postBuildMsg} [${viewport.coordinateHint}]`
            };
        }
        catch (err) {
            try {
                await Editor.Message.request('scene', 'snapshot-abort');
            }
            catch (_b) { }
            return {
                success: false,
                error: `Build failed: ${err.message}`,
                instruction: (0, param_validator_1.guideHint)('builder', 'build')
            };
        }
    }
    // --- Core Recursive Builder ---
    async buildNode(def, parentUuid, nodes, errors, warnings, postBuildActions, parentPath, depth, viewport, parentWorldPos, nodeDefMap) {
        var _a, _b, _c, _d, _e, _f, _g, _h;
        const nodePath = `${parentPath}/${def.name}`;
        // 1. Create node — use prefab factory for known UI types, else manual creation
        let nodeUuid;
        let prefabChildUuids;
        if (def.type && (0, builtin_prefab_loader_1.isBuiltinPrefabType)(def.type)) {
            // Prefab factory path: creates complete UI control with all children and bindings
            const prefabResult = await (0, prefab_factory_1.createFromBuiltinPrefab)(def.type, parentUuid, def.name);
            if ('error' in prefabResult) {
                errors.push(`[${nodePath}] prefab factory failed for type "${def.type}": ${prefabResult.error}`);
                return null;
            }
            nodeUuid = prefabResult.uuid;
            prefabChildUuids = prefabResult.childUuids;
            mcp_logger_1.MCPLogger.info('Builder', `[${nodePath}] Created ${def.type} via prefab factory → ${nodeUuid}`);
        }
        else {
            // Manual creation: 2D UI node with cc.UITransform + UI_2D layer
            try {
                const raw = await Editor.Message.request('scene', 'create-node', {
                    parent: parentUuid,
                    name: def.name,
                    components: ['cc.UITransform']
                });
                nodeUuid = this.extractUuid(raw);
                if (!nodeUuid) {
                    errors.push(`[${nodePath}] create-node returned no UUID`);
                    return null;
                }
            }
            catch (err) {
                errors.push(`[${nodePath}] create-node failed: ${err.message}`);
                return null;
            }
        }
        await (0, async_utils_1.sleep)(30);
        // Set node layer to UI_2D so it's visible to the 2D camera
        try {
            await Editor.Message.request('scene', 'set-property', {
                uuid: nodeUuid, path: 'layer',
                dump: { value: LAYER_UI_2D }
            });
        }
        catch (_j) { }
        const buildResult = { name: def.name, uuid: nodeUuid, path: nodePath, depth };
        if (prefabChildUuids) {
            buildResult.childUuids = prefabChildUuids;
            buildResult.prefabType = def.type;
        }
        nodes.push(buildResult);
        // Track NodeDef for post-build verification
        if (nodeDefMap) {
            nodeDefMap.set(nodeUuid, def);
        }
        // 2. Set active (if explicitly false)
        if (def.active === false) {
            try {
                await Editor.Message.request('scene', 'set-property', {
                    uuid: nodeUuid, path: 'active',
                    dump: { value: false }
                });
            }
            catch (err) {
                warnings.push(`[${nodePath}] set active failed: ${err.message}`);
            }
        }
        // 3. Add components (skip if prefab factory was used — it already has all components)
        const componentIndexMap = { 'cc.UITransform': 0 };
        let nextIndex = 1;
        let addedRendererType = null;
        const addedComponents = [];
        // When using prefab factory, read actual component indices from the node
        if (prefabChildUuids) {
            try {
                const prefabDump = await Editor.Message.request('scene', 'query-node', nodeUuid);
                if (prefabDump === null || prefabDump === void 0 ? void 0 : prefabDump.__comps__) {
                    for (let i = 0; i < prefabDump.__comps__.length; i++) {
                        const cType = prefabDump.__comps__[i].__type__ || prefabDump.__comps__[i].cid || prefabDump.__comps__[i].type;
                        if (cType) {
                            componentIndexMap[cType] = i;
                            addedComponents.push(cType);
                        }
                    }
                    nextIndex = prefabDump.__comps__.length;
                }
            }
            catch (_k) { }
        }
        if (def.components && !prefabChildUuids) {
            for (const comp of def.components) {
                if (comp === 'cc.UITransform')
                    continue;
                // Renderer conflict check — only ONE Renderer subclass per node
                if (ALL_RENDERER_TYPES.includes(comp)) {
                    if (addedRendererType) {
                        warnings.push(`[${nodePath}] skipped ${comp}: conflicts with ${addedRendererType} (Renderer conflict). Place in a child node.`);
                        continue;
                    }
                    addedRendererType = comp;
                }
                try {
                    await Editor.Message.request('scene', 'create-component', {
                        uuid: nodeUuid, component: comp
                    });
                    componentIndexMap[comp] = nextIndex++;
                    addedComponents.push(comp);
                }
                catch (err) {
                    errors.push(`[${nodePath}] add component ${comp} failed: ${err.message}`);
                }
            }
            await (0, async_utils_1.sleep)(20);
            // Verify all components were actually added — retry missing ones
            if (addedComponents.length > 0) {
                try {
                    const verifyDump = await Editor.Message.request('scene', 'query-node', nodeUuid);
                    if (verifyDump === null || verifyDump === void 0 ? void 0 : verifyDump.__comps__) {
                        const existingTypes = verifyDump.__comps__.map((c) => c.__type__ || c.cid || c.type);
                        for (const comp of addedComponents) {
                            if (!existingTypes.includes(comp)) {
                                mcp_logger_1.MCPLogger.info('Builder', `[${nodePath}] Component ${comp} missing after creation, retrying...`);
                                try {
                                    await Editor.Message.request('scene', 'create-component', {
                                        uuid: nodeUuid, component: comp
                                    });
                                    await (0, async_utils_1.sleep)(30);
                                    warnings.push(`[${nodePath}] component ${comp} required retry to add (type shortcut)`);
                                }
                                catch (retryErr) {
                                    errors.push(`[${nodePath}] retry add component ${comp} failed: ${retryErr.message}`);
                                }
                            }
                        }
                        // Rebuild componentIndexMap from actual node state after verification
                        const finalDump = await Editor.Message.request('scene', 'query-node', nodeUuid);
                        if (finalDump === null || finalDump === void 0 ? void 0 : finalDump.__comps__) {
                            for (let i = 0; i < finalDump.__comps__.length; i++) {
                                const cType = finalDump.__comps__[i].__type__ || finalDump.__comps__[i].cid || finalDump.__comps__[i].type;
                                if (cType)
                                    componentIndexMap[cType] = i;
                            }
                            nextIndex = finalDump.__comps__.length;
                        }
                    }
                }
                catch (verifyErr) {
                    mcp_logger_1.MCPLogger.info('Builder', `[${nodePath}] Component verification query failed: ${verifyErr.message}`);
                }
            }
        }
        // 4. Sprite special handling: sizeMode + default spriteFrame + SLICED (skip for prefab factory nodes)
        const hasSpriteComp = componentIndexMap['cc.Sprite'] !== undefined;
        if (hasSpriteComp && !prefabChildUuids) {
            const sprIdx = componentIndexMap['cc.Sprite'];
            const hasUserSpriteFrame = !!((_b = (_a = def.props) === null || _a === void 0 ? void 0 : _a['cc.Sprite']) === null || _b === void 0 ? void 0 : _b.spriteFrame);
            // Always set sizeMode=0 (CUSTOM) when size is specified
            if (def.size) {
                try {
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: nodeUuid, path: `__comps__.${sprIdx}.sizeMode`,
                        dump: { value: 0 }
                    });
                }
                catch (err) {
                    warnings.push(`[${nodePath}] set Sprite.sizeMode=0 failed: ${err.message}`);
                }
            }
            // If no spriteFrame specified → set default + SLICED
            if (!hasUserSpriteFrame) {
                try {
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: nodeUuid, path: `__comps__.${sprIdx}.spriteFrame`,
                        dump: { type: 'cc.SpriteFrame', value: { uuid: smart_defaults_1.DEFAULT_SPRITE_FRAME_UUID } }
                    });
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: nodeUuid, path: `__comps__.${sprIdx}.type`,
                        dump: { value: 1 } // SLICED
                    });
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: nodeUuid, path: `__comps__.${sprIdx}.sizeMode`,
                        dump: { value: 0 } // CUSTOM
                    });
                }
                catch (err) {
                    warnings.push(`[${nodePath}] set default Sprite defaults failed: ${err.message}`);
                }
            }
        }
        // 5. Apply component props
        if (def.props) {
            await this.applyProps(nodeUuid, def.props, componentIndexMap, nodePath, errors, warnings);
        }
        // 5.5. Auto-set Sprite type after spriteFrame is applied (skip for prefab factory nodes)
        if (hasSpriteComp && !prefabChildUuids) {
            const userSF = (_d = (_c = def.props) === null || _c === void 0 ? void 0 : _c['cc.Sprite']) === null || _d === void 0 ? void 0 : _d.spriteFrame;
            const hasExplicitType = ((_f = (_e = def.props) === null || _e === void 0 ? void 0 : _e['cc.Sprite']) === null || _f === void 0 ? void 0 : _f.type) !== undefined;
            if (!hasExplicitType && typeof userSF === 'string') {
                const sprIdx = componentIndexMap['cc.Sprite'];
                if (BUILTIN_SPRITE_KEYWORDS.includes(userSF)) {
                    // Built-in sprite keywords (default, button, panel) → SLICED for proper 9-slice rendering
                    try {
                        await Editor.Message.request('scene', 'set-property', {
                            uuid: nodeUuid, path: `__comps__.${sprIdx}.type`,
                            dump: { value: 1 } // SLICED
                        });
                        await Editor.Message.request('scene', 'set-property', {
                            uuid: nodeUuid, path: `__comps__.${sprIdx}.sizeMode`,
                            dump: { value: 0 } // CUSTOM
                        });
                    }
                    catch (err) {
                        warnings.push(`[${nodePath}] set Sprite SLICED for built-in keyword failed: ${err.message}`);
                    }
                }
                else {
                    // User-specified custom spriteFrame → SIMPLE (avoid SLICED distortion on non-9slice textures)
                    try {
                        await Editor.Message.request('scene', 'set-property', {
                            uuid: nodeUuid, path: `__comps__.${sprIdx}.type`,
                            dump: { value: 0 } // SIMPLE
                        });
                        await Editor.Message.request('scene', 'set-property', {
                            uuid: nodeUuid, path: `__comps__.${sprIdx}.sizeMode`,
                            dump: { value: 0 } // CUSTOM
                        });
                    }
                    catch (_l) { }
                }
            }
        }
        // 6. Apply shortcut fields (position, size, color, anchor, scale, rotation, opacity)
        await this.applyShortcuts(nodeUuid, def, componentIndexMap, nodePath, warnings);
        // 6.5. Bounds checking — compute world position and detect off-screen nodes
        const localPos = def.position || { x: 0, y: 0 };
        const worldPos = {
            x: parentWorldPos.x + (localPos.x || 0),
            y: parentWorldPos.y + (localPos.y || 0)
        };
        if (def.position || def.size) {
            const sizeForCheck = def.size ? { width: def.size.width || 0, height: def.size.height || 0 } : undefined;
            const anchorForCheck = def.anchor ? { x: (_g = def.anchor.x) !== null && _g !== void 0 ? _g : 0.5, y: (_h = def.anchor.y) !== null && _h !== void 0 ? _h : 0.5 } : undefined;
            const boundsResult = (0, viewport_context_1.checkBounds)(worldPos, sizeForCheck, anchorForCheck, viewport.designResolution, nodePath);
            warnings.push(...boundsResult.warnings);
        }
        // 7. Recurse into children
        if (def.children && def.children.length > 0) {
            for (const childDef of def.children) {
                // For prefab factory nodes: if child name matches a prefab child, apply props to existing child instead of creating new one
                if (prefabChildUuids && prefabChildUuids[childDef.name]) {
                    const existingChildUuid = prefabChildUuids[childDef.name];
                    const childPath = `${nodePath}/${childDef.name}`;
                    // Apply props to existing prefab child
                    if (childDef.props) {
                        // Read component indices from existing child
                        try {
                            const childDump = await Editor.Message.request('scene', 'query-node', existingChildUuid);
                            if (childDump === null || childDump === void 0 ? void 0 : childDump.__comps__) {
                                const childCompMap = {};
                                for (let i = 0; i < childDump.__comps__.length; i++) {
                                    const cType = childDump.__comps__[i].__type__ || childDump.__comps__[i].cid || childDump.__comps__[i].type;
                                    if (cType)
                                        childCompMap[cType] = i;
                                }
                                await this.applyProps(existingChildUuid, childDef.props, childCompMap, childPath, errors, warnings);
                            }
                        }
                        catch (e) {
                            warnings.push(`[${childPath}] apply props to prefab child failed: ${e.message}`);
                        }
                    }
                    // Apply shortcuts (position, size, color, etc.)
                    if (childDef.position || childDef.size || childDef.color || childDef.anchor || childDef.scale !== undefined || childDef.rotation !== undefined || childDef.opacity !== undefined) {
                        try {
                            const childDump = await Editor.Message.request('scene', 'query-node', existingChildUuid);
                            const childCompMap = {};
                            if (childDump === null || childDump === void 0 ? void 0 : childDump.__comps__) {
                                for (let i = 0; i < childDump.__comps__.length; i++) {
                                    const cType = childDump.__comps__[i].__type__ || childDump.__comps__[i].cid || childDump.__comps__[i].type;
                                    if (cType)
                                        childCompMap[cType] = i;
                                }
                            }
                            await this.applyShortcuts(existingChildUuid, childDef, childCompMap, childPath, warnings);
                        }
                        catch (e) {
                            warnings.push(`[${childPath}] apply shortcuts to prefab child failed: ${e.message}`);
                        }
                    }
                    nodes.push({ name: childDef.name, uuid: existingChildUuid, path: childPath, depth: depth + 1 });
                    continue;
                }
                await this.buildNode(childDef, nodeUuid, nodes, errors, warnings, postBuildActions, nodePath, depth + 1, viewport, worldPos, nodeDefMap);
            }
        }
        // 8. Record added components on the build result
        if (addedComponents.length > 0) {
            buildResult.components = addedComponents;
        }
        // 9. Auto-execute post-build property linking for ScrollView, ProgressBar, Slider, Toggle (skip for prefab — already linked)
        if (prefabChildUuids) {
            if (addedComponents.length > 0)
                buildResult.components = addedComponents;
            return nodeUuid;
        }
        for (const comp of addedComponents) {
            const postBuildInfo = POST_BUILD_COMPONENTS[comp];
            if (!postBuildInfo)
                continue;
            // Try to find a matching child node by name hint (search recursively, not just direct children)
            const childNode = nodes.find(n => n.uuid !== nodeUuid &&
                n.path.startsWith(nodePath + '/') &&
                n.name.toLowerCase().includes(postBuildInfo.childNameHint));
            if (childNode) {
                try {
                    if (postBuildInfo.propertyType === 'node') {
                        // Node reference: set UUID directly
                        const compIndex = componentIndexMap[comp];
                        if (compIndex !== undefined) {
                            await Editor.Message.request('scene', 'set-property', {
                                uuid: nodeUuid,
                                path: `__comps__.${compIndex}.${postBuildInfo.property}`,
                                dump: { type: 'cc.Node', value: { uuid: childNode.uuid } }
                            });
                            mcp_logger_1.MCPLogger.info('Builder', `Auto-linked ${comp}.${postBuildInfo.property} → "${childNode.name}"`);
                        }
                    }
                    else if (postBuildInfo.propertyType === 'component') {
                        // Component reference: find the target component (e.g. Sprite) on the child node
                        const childDump = await Editor.Message.request('scene', 'query-node', childNode.uuid);
                        if (childDump === null || childDump === void 0 ? void 0 : childDump.__comps__) {
                            const targetCompType = 'cc.Sprite';
                            const targetIdx = childDump.__comps__.findIndex((c) => c.cid === targetCompType || c.type === targetCompType);
                            if (targetIdx >= 0) {
                                const compIndex = componentIndexMap[comp];
                                if (compIndex !== undefined) {
                                    await Editor.Message.request('scene', 'set-property', {
                                        uuid: nodeUuid,
                                        path: `__comps__.${compIndex}.${postBuildInfo.property}`,
                                        dump: { type: 'cc.Sprite', value: { uuid: childNode.uuid, __expectedType__: targetCompType } }
                                    });
                                    mcp_logger_1.MCPLogger.info('Builder', `Auto-linked ${comp}.${postBuildInfo.property} → "${childNode.name}" ${targetCompType}`);
                                }
                            }
                        }
                    }
                }
                catch (linkErr) {
                    // If auto-link fails, fall back to postBuildAction instruction
                    warnings.push(`[${nodePath}] auto-link ${comp}.${postBuildInfo.property} failed: ${linkErr.message}`);
                    postBuildActions.push(`${postBuildInfo.desc}: cocos_component(action:"set_property", node:"${nodePath}", componentType:"${comp}", property:"${postBuildInfo.property}", propertyType:"${postBuildInfo.propertyType}", value:"${childNode.uuid}")`);
                }
            }
            else {
                postBuildActions.push(`${postBuildInfo.desc}: cocos_component(action:"set_property", node:"${nodePath}", componentType:"${comp}", property:"${postBuildInfo.property}", propertyType:"${postBuildInfo.propertyType}", value:"<TARGET_UUID>") — find or create the target node first`);
            }
        }
        return nodeUuid;
    }
    // --- Apply Component Props ---
    async applyProps(nodeUuid, props, componentIndexMap, nodePath, errors, warnings) {
        var _a, _b;
        // Set context for resolveSpriteFrame warnings
        this._currentNodePath = nodePath;
        this._currentWarnings = warnings;
        for (const [compType, compProps] of Object.entries(props)) {
            const compIndex = componentIndexMap[compType];
            if (compIndex === undefined) {
                warnings.push(`[${nodePath}] component ${compType} not found in componentIndexMap (not in components list?)`);
                continue;
            }
            for (const [propName, rawValue] of Object.entries(compProps)) {
                try {
                    // Special handling: UITransform contentSize must be set as width+height
                    if (compType === 'cc.UITransform' && (propName === 'contentSize' || propName === '_contentSize')) {
                        if (typeof rawValue === 'object' && rawValue !== null) {
                            await this.setContentSize(nodeUuid, compIndex, rawValue.width || 100, rawValue.height || 100);
                            continue;
                        }
                    }
                    // Special handling: UITransform anchorPoint must be set as anchorX+anchorY
                    if (compType === 'cc.UITransform' && (propName === 'anchorPoint' || propName === '_anchorPoint')) {
                        if (typeof rawValue === 'object' && rawValue !== null) {
                            await Editor.Message.request('scene', 'set-property', {
                                uuid: nodeUuid, path: `__comps__.${compIndex}.anchorX`, dump: { value: (_a = rawValue.x) !== null && _a !== void 0 ? _a : 0.5 }
                            });
                            await Editor.Message.request('scene', 'set-property', {
                                uuid: nodeUuid, path: `__comps__.${compIndex}.anchorY`, dump: { value: (_b = rawValue.y) !== null && _b !== void 0 ? _b : 0.5 }
                            });
                            continue;
                        }
                    }
                    // Unwrap {type, value} format from AI clients:
                    // e.g. {"type":"integer","value":0} → 0, {"type":"spriteFrame","value":"db://..."} → "db://..."
                    let actualValue = rawValue;
                    if (typeof rawValue === 'object' && rawValue !== null && !Array.isArray(rawValue)
                        && 'value' in rawValue && 'type' in rawValue && typeof rawValue.type === 'string') {
                        // Always extract the value — formatDump handles type inference from the value itself
                        actualValue = rawValue.value;
                    }
                    const dump = await this.formatDump(compType, propName, actualValue);
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: nodeUuid,
                        path: `__comps__.${compIndex}.${propName}`,
                        dump
                    });
                }
                catch (err) {
                    errors.push(`[${nodePath}] set ${compType}.${propName} failed: ${err.message}`);
                }
            }
        }
    }
    // --- Apply Shortcut Fields ---
    async applyShortcuts(nodeUuid, def, componentIndexMap, nodePath, warnings) {
        var _a, _b, _c, _d;
        // Position
        if (def.position) {
            try {
                await Editor.Message.request('scene', 'set-property', {
                    uuid: nodeUuid, path: 'position',
                    dump: {
                        type: 'cc.Vec3',
                        value: { x: def.position.x || 0, y: def.position.y || 0, z: def.position.z || 0 }
                    }
                });
            }
            catch (err) {
                warnings.push(`[${nodePath}] set position failed: ${err.message}`);
            }
        }
        // Anchor
        if (def.anchor) {
            const uiIdx = componentIndexMap['cc.UITransform'];
            if (uiIdx !== undefined) {
                try {
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: nodeUuid, path: `__comps__.${uiIdx}.anchorX`,
                        dump: { value: (_a = def.anchor.x) !== null && _a !== void 0 ? _a : 0.5 }
                    });
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: nodeUuid, path: `__comps__.${uiIdx}.anchorY`,
                        dump: { value: (_b = def.anchor.y) !== null && _b !== void 0 ? _b : 0.5 }
                    });
                }
                catch (err) {
                    warnings.push(`[${nodePath}] set anchor failed: ${err.message}`);
                }
            }
        }
        // Scale
        if (def.scale !== undefined) {
            try {
                const sx = typeof def.scale === 'number' ? def.scale : ((_c = def.scale.x) !== null && _c !== void 0 ? _c : 1);
                const sy = typeof def.scale === 'number' ? def.scale : ((_d = def.scale.y) !== null && _d !== void 0 ? _d : 1);
                await Editor.Message.request('scene', 'set-property', {
                    uuid: nodeUuid, path: 'scale',
                    dump: { type: 'cc.Vec3', value: { x: sx, y: sy, z: 1 } }
                });
            }
            catch (err) {
                warnings.push(`[${nodePath}] set scale failed: ${err.message}`);
            }
        }
        // Rotation (Z-axis Euler angle)
        if (def.rotation !== undefined) {
            try {
                await Editor.Message.request('scene', 'set-property', {
                    uuid: nodeUuid, path: 'angle',
                    dump: { value: def.rotation }
                });
            }
            catch (err) {
                warnings.push(`[${nodePath}] set rotation failed: ${err.message}`);
            }
        }
        // Color (node-level → Sprite color if Sprite exists, otherwise UIRenderer.color)
        if (def.color !== undefined) {
            const colorValue = this.parseColor(def.color);
            // Try Sprite first, then any renderer
            const sprIdx = componentIndexMap['cc.Sprite'];
            if (sprIdx !== undefined) {
                try {
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: nodeUuid, path: `__comps__.${sprIdx}.color`,
                        dump: { type: 'cc.Color', value: colorValue }
                    });
                }
                catch (err) {
                    warnings.push(`[${nodePath}] set color on Sprite failed: ${err.message}`);
                }
            }
            else {
                // Try Label
                const labelIdx = componentIndexMap['cc.Label'];
                if (labelIdx !== undefined) {
                    try {
                        await Editor.Message.request('scene', 'set-property', {
                            uuid: nodeUuid, path: `__comps__.${labelIdx}.color`,
                            dump: { type: 'cc.Color', value: colorValue }
                        });
                    }
                    catch (err) {
                        warnings.push(`[${nodePath}] set color on Label failed: ${err.message}`);
                    }
                }
            }
        }
        // Opacity (auto-add UIOpacity component)
        if (def.opacity !== undefined && def.opacity < 255) {
            try {
                let opacityIdx = componentIndexMap['cc.UIOpacity'];
                if (opacityIdx === undefined) {
                    await Editor.Message.request('scene', 'create-component', {
                        uuid: nodeUuid, component: 'cc.UIOpacity'
                    });
                    // Determine new index: count existing mapped components
                    const maxIdx = Math.max(0, ...Object.values(componentIndexMap));
                    opacityIdx = maxIdx + 1;
                    componentIndexMap['cc.UIOpacity'] = opacityIdx;
                    await (0, async_utils_1.sleep)(20);
                }
                await Editor.Message.request('scene', 'set-property', {
                    uuid: nodeUuid, path: `__comps__.${opacityIdx}.opacity`,
                    dump: { value: def.opacity }
                });
            }
            catch (err) {
                warnings.push(`[${nodePath}] set opacity failed: ${err.message}`);
            }
        }
        // Size (set UITransform width/height — AFTER sprite props to prevent override)
        // IMPORTANT: spriteFrame assignment in applyProps may reset sizeMode to TRIMMED(1),
        // causing the engine to auto-resize UITransform to the sprite's original dimensions.
        // We must re-set sizeMode=CUSTOM(0) right before setting size to ensure our size sticks.
        if (def.size) {
            const sprIdx = componentIndexMap['cc.Sprite'];
            if (sprIdx !== undefined) {
                try {
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: nodeUuid, path: `__comps__.${sprIdx}.sizeMode`,
                        dump: { value: 0 } // CUSTOM — re-enforce after spriteFrame assignment
                    });
                }
                catch (_e) { }
            }
            const uiIdx = componentIndexMap['cc.UITransform'];
            if (uiIdx !== undefined) {
                try {
                    await this.setContentSize(nodeUuid, uiIdx, def.size.width || 100, def.size.height || 100);
                }
                catch (err) {
                    warnings.push(`[${nodePath}] set size failed: ${err.message}`);
                }
            }
        }
    }
    // --- Dump Formatting ---
    /**
     * Format a property value into the dump format expected by set-property.
     * Uses the property type registry and value shape inference.
     */
    async formatDump(compType, propName, value) {
        var _a;
        // 1. Check known type registry
        const knownType = (_a = PROPERTY_TYPE_MAP[compType]) === null || _a === void 0 ? void 0 : _a[propName];
        if (knownType) {
            return this.formatTypedDump(knownType, value);
        }
        // 2. Infer type from value shape
        return this.inferDump(value);
    }
    async formatTypedDump(type, value) {
        switch (type) {
            case 'cc.Color':
                return { type: 'cc.Color', value: this.parseColor(value) };
            case 'cc.SpriteFrame':
                const sfUuid = await this.resolveSpriteFrame(value, this._currentNodePath, this._currentWarnings);
                return { type: 'cc.SpriteFrame', value: { uuid: sfUuid } };
            case 'cc.SpriteAtlas':
            case 'cc.Font':
            case 'cc.Material':
                // Asset reference — resolve path to UUID
                const assetUuid = await this.resolveAssetRef(value);
                return { type, value: assetUuid ? { uuid: assetUuid } : { uuid: '' } };
            default:
                return { type, value };
        }
    }
    async inferDump(value) {
        // String: could be color hex or asset path
        if (typeof value === 'string') {
            if (value.startsWith('#')) {
                return { type: 'cc.Color', value: this.parseColor(value) };
            }
            if (value.startsWith('db://')) {
                const uuid = await this.resolveAssetRef(value);
                return uuid ? { value: { uuid } } : { value };
            }
            return { value };
        }
        // Object: check shape
        if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
            // Color shape {r,g,b}
            if ('r' in value && 'g' in value && 'b' in value) {
                return { type: 'cc.Color', value: this.parseColor(value) };
            }
            // Vec3 shape {x,y,z}
            if ('x' in value && 'y' in value && 'z' in value) {
                return { type: 'cc.Vec3', value: { x: value.x, y: value.y, z: value.z } };
            }
            // Vec2 shape {x,y}
            if ('x' in value && 'y' in value) {
                return { type: 'cc.Vec2', value: { x: value.x, y: value.y } };
            }
            // Size shape {width,height}
            if ('width' in value && 'height' in value) {
                return { type: 'cc.Size', value: { width: value.width, height: value.height } };
            }
            // Fallback: pass as-is
            return { value };
        }
        // Primitive: number, boolean
        return { value };
    }
    // --- Helpers ---
    extractUuid(result) {
        if (Array.isArray(result))
            return result[0];
        if (typeof result === 'object' && result !== null) {
            return result.uuid || result.id || result.value || '';
        }
        return String(result || '');
    }
    parseColor(color) {
        var _a, _b, _c, _d;
        if (typeof color === 'string' && color.startsWith('#')) {
            const hex = color.slice(1);
            return {
                r: parseInt(hex.substring(0, 2), 16) || 0,
                g: parseInt(hex.substring(2, 4), 16) || 0,
                b: parseInt(hex.substring(4, 6), 16) || 0,
                a: hex.length === 8 ? parseInt(hex.substring(6, 8), 16) : 255
            };
        }
        if (typeof color === 'object' && color !== null) {
            return {
                r: (_a = color.r) !== null && _a !== void 0 ? _a : 255,
                g: (_b = color.g) !== null && _b !== void 0 ? _b : 255,
                b: (_c = color.b) !== null && _c !== void 0 ? _c : 255,
                a: (_d = color.a) !== null && _d !== void 0 ? _d : 255
            };
        }
        return { r: 255, g: 255, b: 255, a: 255 };
    }
    async setContentSize(uuid, compIndex, width, height) {
        await Editor.Message.request('scene', 'set-property', {
            uuid, path: `__comps__.${compIndex}.width`, dump: { value: Number(width) }
        });
        await Editor.Message.request('scene', 'set-property', {
            uuid, path: `__comps__.${compIndex}.height`, dump: { value: Number(height) }
        });
    }
    async resolveSpriteFrame(value, nodePath, warnings) {
        if (!value)
            return smart_defaults_1.DEFAULT_SPRITE_FRAME_UUID;
        const str = String(value);
        // Built-in context keywords
        if (str === 'default' || str === 'button' || str === 'panel' || str === 'image'
            || str === 'toggle' || str === 'scrollbar' || str === 'progressbar' || str === 'editbox') {
            return (0, smart_defaults_1.resolveBuiltinSpriteFrame)(str);
        }
        // Asset path or raw UUID → resolve to SpriteFrame sub-asset
        if (str.startsWith('db://') || str.length > 20) {
            const sfUuid = await (0, smart_defaults_1.resolveImageToSpriteFrame)(str);
            if (sfUuid)
                return sfUuid;
            // Asset not found — warn instead of silently using default
            const warnMsg = `⚠️ SpriteFrame NOT FOUND: "${str}" — asset does not exist in the project. Using default placeholder. Import the asset first, then re-set the spriteFrame.`;
            console.warn(`[Builder] ${nodePath || ''} ${warnMsg}`);
            if (warnings)
                warnings.push(`[${nodePath || '?'}] ${warnMsg}`);
            return smart_defaults_1.DEFAULT_SPRITE_FRAME_UUID;
        }
        return smart_defaults_1.DEFAULT_SPRITE_FRAME_UUID;
    }
    async resolveAssetRef(value) {
        const str = String(value || '');
        if (str.startsWith('db://')) {
            try {
                const uuid = await Editor.Message.request('asset-db', 'query-uuid', str);
                return uuid || null;
            }
            catch (_a) {
                return null;
            }
        }
        // Already a UUID?
        if (str.length > 20)
            return str;
        return null;
    }
    async getNodePath(uuid) {
        try {
            const nodeData = await Editor.Message.request('scene', 'query-node', uuid);
            if (nodeData) {
                const name = typeof nodeData.name === 'object' ? nodeData.name.value : String(nodeData.name || '');
                return name || uuid;
            }
        }
        catch (_a) { }
        return uuid;
    }
    async cleanChildren(parentUuid) {
        try {
            const tree = await Editor.Message.request('scene', 'query-node-tree', parentUuid);
            if (tree && tree.children && Array.isArray(tree.children)) {
                for (const child of tree.children) {
                    const childUuid = typeof child.uuid === 'object' ? child.uuid.value : child.uuid;
                    if (childUuid) {
                        try {
                            await Editor.Message.request('scene', 'remove-node', { uuid: childUuid });
                            await (0, async_utils_1.sleep)(10);
                        }
                        catch (_a) { }
                    }
                }
            }
        }
        catch (err) {
            mcp_logger_1.MCPLogger.warn('BuilderHandler', `cleanChildren failed: ${err.message}`);
        }
    }
    countNodes(def) {
        let count = 1;
        if (def.children) {
            for (const child of def.children) {
                count += this.countNodes(child);
            }
        }
        return count;
    }
    measureDepth(def, current = 0) {
        let max = current;
        if (def.children) {
            for (const child of def.children) {
                max = Math.max(max, this.measureDepth(child, current + 1));
            }
        }
        return max;
    }
}
exports.BuilderHandler = BuilderHandler;
