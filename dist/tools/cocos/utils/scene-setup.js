"use strict";
/**
 * Scene setup utilities — ensure essential nodes (Camera, Canvas) exist.
 * Used by builder-handler and scene-tools to auto-create missing infrastructure.
 *
 * Standard Cocos Creator 3.x 2D scene hierarchy:
 *   Scene (root)
 *   ├── Camera  (cc.Camera — at root level, NOT inside Canvas)
 *   └── Canvas  (cc.Canvas + cc.UITransform + cc.Widget)
 *
 * DESIGN DECISIONS:
 * - Always create 2D-style Camera (ORTHO + SOLID_COLOR + UI_2D) because our
 *   builder/template system is UI-focused. Users needing 3D cameras should
 *   configure them manually.
 * - Always create Canvas — it's required for runtime UI rendering.
 * - Detect existing Camera/Canvas by COMPONENT (cc.Camera, cc.Canvas), not just
 *   by name, to avoid duplicates when the editor auto-creates infrastructure.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.ensureCanvasAndCamera = ensureCanvasAndCamera;
const mcp_logger_1 = require("./mcp-logger");
const async_utils_1 = require("./async-utils");
const project_context_1 = require("./project-context");
// --- Cocos Creator 3.x Camera enum values (from engine source: cocos/scene-graph/layers.ts) ---
// clearFlags: DONT_CLEAR=0, DEPTH_ONLY=6, SOLID_COLOR=7, SKYBOX=14
// projection: ORTHO=0, PERSPECTIVE=1
// Layer bitmask values (from engine):
//   NONE             = 0x00000000
//   IGNORE_RAYCAST   = 0x00100000 (bit 20)
//   GIZMOS           = 0x00200000 (bit 21)  — editor only
//   EDITOR           = 0x00400000 (bit 22)  — editor only
//   UI_3D            = 0x00800000 (bit 23)
//   SCENE_GIZMO      = 0x01000000 (bit 24)  — editor only
//   UI_2D            = 0x02000000 (bit 25)
//   PROFILER         = 0x10000000 (bit 28)  — engine internal
//   DEFAULT          = 0x40000000 (bit 30)
//   User layers      = bits 0-19 (0x000FFFFF)
// Engine default camera mask: CAMERA_DEFAULT_MASK = 0xEC9FFFFF (excludes UI_2D, GIZMOS, EDITOR, SCENE_GIZMO, PROFILER)
const CLEAR_FLAGS_SOLID_COLOR = 7;
const PROJECTION_ORTHO = 0;
const LAYER_UI_2D = 0x02000000; // 1 << 25 — node layer for 2D UI rendering
// Camera visibility: DEFAULT | UI_2D | UI_3D | IGNORE_RAYCAST | user layers (bits 0-19)
// = 0x40000000 | 0x02000000 | 0x00800000 | 0x00100000 | 0x000FFFFF = 0x429FFFFF
// This ensures the camera sees nodes on ALL common layers, not just UI_2D.
const CAMERA_VISIBILITY = 0x429FFFFF; // 1117782015
/** Extract value from Cocos Creator's `{ value, type, default }` wrapper or raw string. */
function extractValue(v) {
    if (!v)
        return '';
    if (typeof v === 'object' && v.value !== undefined)
        return String(v.value);
    return String(v);
}
/** Extract UUID from `create-node` result (may be array, object, or string). */
function extractUuid(result) {
    if (Array.isArray(result))
        return result[0] || '';
    if (typeof result === 'object' && result !== null) {
        return result.uuid || result.id || result.value || '';
    }
    return String(result || '');
}
/**
 * Search scene root children for nodes with a specific component.
 * Returns the UUID of the first node found, or null.
 * Queries each root child's components individually (slower but reliable).
 */
async function findNodeByComponent(children, componentType) {
    for (const child of children) {
        const uuid = extractValue(child.uuid);
        if (!uuid)
            continue;
        try {
            const nodeData = await Editor.Message.request('scene', 'query-node', uuid);
            if (nodeData === null || nodeData === void 0 ? void 0 : nodeData.__comps__) {
                const hasComp = nodeData.__comps__.some((c) => (c.__type__ || c.cid || '') === componentType);
                if (hasComp)
                    return uuid;
            }
        }
        catch (_a) { }
    }
    return null;
}
/**
 * Find ALL nodes at scene root with a specific component.
 * Returns array of { uuid, name }.
 */
async function findAllNodesByComponent(children, componentType) {
    const results = [];
    for (const child of children) {
        const uuid = extractValue(child.uuid);
        const name = extractValue(child.name);
        if (!uuid)
            continue;
        try {
            const nodeData = await Editor.Message.request('scene', 'query-node', uuid);
            if (nodeData === null || nodeData === void 0 ? void 0 : nodeData.__comps__) {
                const hasComp = nodeData.__comps__.some((c) => (c.__type__ || c.cid || '') === componentType);
                if (hasComp)
                    results.push({ uuid, name });
            }
        }
        catch (_a) { }
    }
    return results;
}
/**
 * Ensure the current scene has Camera and Canvas nodes at the correct hierarchy.
 * Camera MUST be at scene root level (sibling of Canvas, NOT a child).
 *
 * Always creates 2D-style infrastructure:
 * - Camera: clearFlags=SOLID_COLOR(7), projection=ORTHO(0), visibility=DEFAULT|UI_2D|UI_3D|USER,
 *           orthoHeight=designHeight/2, position=(0,0,1000), near=1, far=2000
 * - Canvas: cc.Canvas + cc.UITransform(designWidth x designHeight) + cc.Widget(full-screen)
 *           cameraComponent linked to Camera
 */
async function ensureCanvasAndCamera() {
    const ctx = await (0, project_context_1.getProjectContext)();
    const { designResolution: dr } = ctx;
    const created = [];
    // Query scene tree
    const tree = await Editor.Message.request('scene', 'query-node-tree');
    if (!tree)
        throw new Error('No scene is currently open');
    const sceneUuid = extractValue(tree.uuid);
    if (!sceneUuid)
        throw new Error('Cannot determine scene root UUID');
    const children = tree.children || [];
    let canvasUuid = null;
    let cameraUuid = null;
    // --- Phase 1: Detect existing Camera and Canvas ---
    // First try fast name-based search
    for (const child of children) {
        const name = extractValue(child.name);
        const uuid = extractValue(child.uuid);
        if (!uuid)
            continue;
        if (name === 'Canvas') {
            canvasUuid = uuid;
        }
        if (name === 'Camera' || name === 'Main Camera') {
            cameraUuid = uuid;
        }
    }
    // If not found by name, fall back to component-based search (slower but more reliable)
    // This catches editor-auto-created Canvas/Camera with non-standard names
    if (!cameraUuid) {
        cameraUuid = await findNodeByComponent(children, 'cc.Camera');
        if (cameraUuid) {
            mcp_logger_1.MCPLogger.info('SceneSetup', `Found existing Camera by component: ${cameraUuid}`);
        }
    }
    if (!canvasUuid) {
        canvasUuid = await findNodeByComponent(children, 'cc.Canvas');
        if (canvasUuid) {
            mcp_logger_1.MCPLogger.info('SceneSetup', `Found existing Canvas by component: ${canvasUuid}`);
        }
    }
    // --- Phase 2: Create Camera if missing ---
    if (!cameraUuid) {
        mcp_logger_1.MCPLogger.info('SceneSetup', 'No Camera at scene root, creating one...');
        try {
            const raw = await Editor.Message.request('scene', 'create-node', {
                parent: sceneUuid,
                name: 'Camera'
            });
            cameraUuid = extractUuid(raw);
            await (0, async_utils_1.sleep)(100);
            if (cameraUuid) {
                // Set layer to UI_2D so this node is on the correct layer
                try {
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: cameraUuid, path: 'layer',
                        dump: { value: LAYER_UI_2D }
                    });
                }
                catch (_a) { }
                // Position: z=1000 for proper 2D rendering (far enough to see all UI layers)
                try {
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: cameraUuid,
                        path: 'position',
                        dump: { value: { x: dr.width / 2, y: dr.height / 2, z: 1000 } }
                    });
                }
                catch (_b) { }
                // Add cc.Camera component
                await Editor.Message.request('scene', 'create-component', {
                    uuid: cameraUuid,
                    component: 'cc.Camera'
                });
                await (0, async_utils_1.sleep)(80);
                // Configure cc.Camera component for 2D rendering
                const nodeData = await Editor.Message.request('scene', 'query-node', cameraUuid);
                if (nodeData === null || nodeData === void 0 ? void 0 : nodeData.__comps__) {
                    const camIdx = nodeData.__comps__.findIndex((c) => (c.__type__ || c.cid || '') === 'cc.Camera');
                    if (camIdx >= 0) {
                        const camProps = [
                            { path: 'clearFlags', value: CLEAR_FLAGS_SOLID_COLOR },
                            { path: 'projection', value: PROJECTION_ORTHO },
                            { path: 'orthoHeight', value: dr.height / 2 },
                            { path: 'near', value: 1 },
                            { path: 'far', value: 2000 },
                            { path: 'visibility', value: CAMERA_VISIBILITY },
                        ];
                        for (const prop of camProps) {
                            try {
                                await Editor.Message.request('scene', 'set-property', {
                                    uuid: cameraUuid,
                                    path: `__comps__.${camIdx}.${prop.path}`,
                                    dump: { value: prop.value }
                                });
                            }
                            catch (e) {
                                mcp_logger_1.MCPLogger.warn('SceneSetup', `Failed to set Camera.${prop.path}: ${e.message}`);
                            }
                        }
                    }
                }
                created.push(`Camera (cc.Camera, ORTHO, SOLID_COLOR, orthoHeight=${dr.height / 2}, visibility=DEFAULT|UI_2D|UI_3D|USER, pos=(${dr.width / 2},${dr.height / 2},1000))`);
                mcp_logger_1.MCPLogger.info('SceneSetup', `Created Camera at scene root: ${cameraUuid}`);
            }
        }
        catch (err) {
            mcp_logger_1.MCPLogger.warn('SceneSetup', `Failed to create Camera: ${err.message}`);
        }
    }
    // --- Phase 3: Create Canvas if missing ---
    if (!canvasUuid) {
        mcp_logger_1.MCPLogger.info('SceneSetup', `No Canvas found, creating one (${dr.width}x${dr.height})...`);
        try {
            const raw = await Editor.Message.request('scene', 'create-node', {
                parent: sceneUuid,
                name: 'Canvas',
                components: ['cc.UITransform'] // Ensure it's a 2D node from creation
            });
            canvasUuid = extractUuid(raw);
            await (0, async_utils_1.sleep)(100);
            if (canvasUuid) {
                // Set layer to UI_2D
                try {
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: canvasUuid, path: 'layer',
                        dump: { value: LAYER_UI_2D }
                    });
                }
                catch (_c) { }
                // Add cc.Canvas component (cc.UITransform already created above)
                await Editor.Message.request('scene', 'create-component', {
                    uuid: canvasUuid,
                    component: 'cc.Canvas'
                });
                await (0, async_utils_1.sleep)(50);
                // Add cc.Widget for full-screen stretching
                await Editor.Message.request('scene', 'create-component', {
                    uuid: canvasUuid,
                    component: 'cc.Widget'
                });
                await (0, async_utils_1.sleep)(50);
                // Configure Widget and UITransform
                const nodeData = await Editor.Message.request('scene', 'query-node', canvasUuid);
                if (nodeData === null || nodeData === void 0 ? void 0 : nodeData.__comps__) {
                    // Widget: align all sides for full-screen
                    const widgetIdx = nodeData.__comps__.findIndex((c) => (c.__type__ || c.cid || '') === 'cc.Widget');
                    if (widgetIdx >= 0) {
                        const widgetProps = [
                            { path: 'isAlignTop', value: true },
                            { path: 'isAlignBottom', value: true },
                            { path: 'isAlignLeft', value: true },
                            { path: 'isAlignRight', value: true },
                            { path: 'top', value: 0 },
                            { path: 'bottom', value: 0 },
                            { path: 'left', value: 0 },
                            { path: 'right', value: 0 },
                            { path: 'alignMode', value: 1 } // ON_WINDOW_RESIZE
                        ];
                        for (const prop of widgetProps) {
                            try {
                                await Editor.Message.request('scene', 'set-property', {
                                    uuid: canvasUuid,
                                    path: `__comps__.${widgetIdx}.${prop.path}`,
                                    dump: { value: prop.value }
                                });
                            }
                            catch (_d) { }
                        }
                    }
                    // UITransform: set contentSize to actual design resolution
                    const uiTransIdx = nodeData.__comps__.findIndex((c) => (c.__type__ || c.cid || '') === 'cc.UITransform');
                    if (uiTransIdx >= 0) {
                        try {
                            await Editor.Message.request('scene', 'set-property', {
                                uuid: canvasUuid,
                                path: `__comps__.${uiTransIdx}.contentSize`,
                                dump: { value: { width: dr.width, height: dr.height } }
                            });
                        }
                        catch (_e) { }
                    }
                    // Link Camera to Canvas.cameraComponent
                    if (cameraUuid) {
                        await linkCameraToCanvas(canvasUuid, cameraUuid, nodeData);
                    }
                }
                created.push(`Canvas (cc.Canvas + cc.UITransform(${dr.width}x${dr.height}) + cc.Widget full-screen)`);
                mcp_logger_1.MCPLogger.info('SceneSetup', `Created Canvas: ${canvasUuid}`);
            }
        }
        catch (err) {
            mcp_logger_1.MCPLogger.warn('SceneSetup', `Failed to create Canvas: ${err.message}`);
        }
    }
    else if (cameraUuid && created.some(s => s.startsWith('Camera'))) {
        // Canvas already existed but Camera was just created — link them
        try {
            const nodeData = await Editor.Message.request('scene', 'query-node', canvasUuid);
            await linkCameraToCanvas(canvasUuid, cameraUuid, nodeData);
        }
        catch (_f) { }
    }
    // --- Phase 4: Deduplicate Canvas ---
    // After all creation, re-query tree to detect editor-auto-created duplicate Canvas
    await deduplicateCanvas(canvasUuid);
    if (!canvasUuid)
        throw new Error('Failed to create or find Canvas node');
    if (!cameraUuid)
        throw new Error('Failed to create or find Camera node');
    return {
        canvasUuid,
        cameraUuid,
        created,
        designResolution: dr,
        is2D: ctx.is2D
    };
}
/**
 * After all infrastructure creation, check for duplicate Canvas nodes.
 * The Cocos Creator editor sometimes auto-creates Canvas when UI elements are added.
 * Remove any extra Canvas nodes, keeping `keepUuid` as the primary.
 */
async function deduplicateCanvas(keepUuid) {
    if (!keepUuid)
        return;
    try {
        await (0, async_utils_1.sleep)(100); // small delay to let editor settle
        const tree = await Editor.Message.request('scene', 'query-node-tree');
        if (!(tree === null || tree === void 0 ? void 0 : tree.children))
            return;
        const allCanvas = await findAllNodesByComponent(tree.children, 'cc.Canvas');
        if (allCanvas.length <= 1)
            return;
        mcp_logger_1.MCPLogger.warn('SceneSetup', `Found ${allCanvas.length} Canvas nodes, removing duplicates (keeping ${keepUuid})`);
        for (const canvas of allCanvas) {
            if (canvas.uuid !== keepUuid) {
                try {
                    await Editor.Message.request('scene', 'remove-node', { uuid: canvas.uuid });
                    mcp_logger_1.MCPLogger.info('SceneSetup', `Removed duplicate Canvas: ${canvas.name} (${canvas.uuid})`);
                    await (0, async_utils_1.sleep)(50);
                }
                catch (e) {
                    mcp_logger_1.MCPLogger.warn('SceneSetup', `Failed to remove duplicate Canvas: ${e.message}`);
                }
            }
        }
    }
    catch (e) {
        mcp_logger_1.MCPLogger.debug('SceneSetup', `deduplicateCanvas check failed: ${e.message}`);
    }
}
/**
 * Link Camera component to Canvas.cameraComponent.
 * Gets the actual cc.Camera component UUID from the Camera node and sets it on Canvas.
 */
async function linkCameraToCanvas(canvasUuid, cameraNodeUuid, canvasNodeData) {
    var _a;
    try {
        // Get Canvas node data if not provided
        if (!canvasNodeData) {
            canvasNodeData = await Editor.Message.request('scene', 'query-node', canvasUuid);
        }
        if (!(canvasNodeData === null || canvasNodeData === void 0 ? void 0 : canvasNodeData.__comps__))
            return;
        // Find cc.Canvas component index
        const canvasCompIdx = canvasNodeData.__comps__.findIndex((c) => (c.__type__ || c.cid || '') === 'cc.Canvas');
        if (canvasCompIdx < 0)
            return;
        // Get Camera node data to find cc.Camera component UUID
        const camNodeData = await Editor.Message.request('scene', 'query-node', cameraNodeUuid);
        if (!(camNodeData === null || camNodeData === void 0 ? void 0 : camNodeData.__comps__))
            return;
        const cameraComp = camNodeData.__comps__.find((c) => (c.__type__ || c.cid || '') === 'cc.Camera');
        if (!cameraComp)
            return;
        // The component's own UUID for referencing
        const camCompUuid = cameraComp.__id__ || ((_a = cameraComp.value) === null || _a === void 0 ? void 0 : _a.uuid) || '';
        // Try linking with component UUID
        if (camCompUuid) {
            await Editor.Message.request('scene', 'set-property', {
                uuid: canvasUuid,
                path: `__comps__.${canvasCompIdx}.cameraComponent`,
                dump: { value: { uuid: camCompUuid } }
            });
            mcp_logger_1.MCPLogger.info('SceneSetup', `Linked Camera component (${camCompUuid}) to Canvas.cameraComponent`);
        }
        else {
            // Fallback: try with node UUID (some editor versions accept this)
            await Editor.Message.request('scene', 'set-property', {
                uuid: canvasUuid,
                path: `__comps__.${canvasCompIdx}.cameraComponent`,
                dump: { value: { uuid: cameraNodeUuid } }
            });
            mcp_logger_1.MCPLogger.info('SceneSetup', `Linked Camera node (${cameraNodeUuid}) to Canvas.cameraComponent (fallback)`);
        }
    }
    catch (err) {
        mcp_logger_1.MCPLogger.warn('SceneSetup', `Failed to link Camera to Canvas: ${err.message}`);
    }
}
