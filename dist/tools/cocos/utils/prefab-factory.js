"use strict";
/**
 * Prefab Factory — Create UI controls from built-in prefab templates.
 *
 * This is the core factory that replaces manual node+component assembly.
 * One call to createFromBuiltinPrefab() produces a complete control
 * identical to what the Cocos Creator editor menu creates.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.createFromBuiltinPrefab = createFromBuiltinPrefab;
const mcp_logger_1 = require("./mcp-logger");
const builtin_prefab_loader_1 = require("./builtin-prefab-loader");
const node_tree_cache_1 = require("./node-tree-cache");
/**
 * Create a UI control by instantiating its built-in prefab template.
 *
 * This is equivalent to right-clicking in the Cocos Creator editor and
 * selecting Create → UI → {type}. The engine handles all internal structure,
 * child nodes, component bindings, and default property values.
 *
 * @param type - Control type: "Button", "ScrollView", "ProgressBar", etc.
 * @param parent - Parent node UUID
 * @param name - Optional name override (defaults to the prefab's built-in name)
 */
async function createFromBuiltinPrefab(type, parent, name) {
    // 1. Resolve prefab UUID
    const prefabUuid = (0, builtin_prefab_loader_1.getBuiltinPrefabUuid)(type);
    if (!prefabUuid) {
        const available = (0, builtin_prefab_loader_1.getAvailablePrefabTypes)().join(', ');
        return { error: `Unknown built-in prefab type "${type}". Available types: ${available}` };
    }
    // 2. Instantiate prefab via Editor API
    let rootUuid;
    try {
        const result = await Editor.Message.request('scene', 'create-node', {
            parent,
            assetUuid: prefabUuid,
            unlinkPrefab: true,
        });
        rootUuid = extractUuid(result);
        if (!rootUuid) {
            return { error: `create-node returned no UUID for type "${type}"` };
        }
        node_tree_cache_1.NodeTreeCache.invalidate();
        mcp_logger_1.MCPLogger.info('PrefabFactory', `Created ${type} from prefab ${prefabUuid} → ${rootUuid}`);
    }
    catch (e) {
        return { error: `Failed to instantiate ${type} prefab: ${e.message}` };
    }
    // 3. Rename if requested
    if (name) {
        try {
            await Editor.Message.request('scene', 'set-property', {
                uuid: rootUuid,
                path: 'name',
                dump: { value: name }
            });
        }
        catch (e) {
            mcp_logger_1.MCPLogger.warn('PrefabFactory', `Failed to rename ${type} to "${name}": ${e.message}`);
        }
    }
    // 4. Discover children and components
    const childUuids = await discoverChildren(rootUuid);
    const components = await discoverComponents(rootUuid);
    const finalName = name || type;
    return { uuid: rootUuid, name: finalName, childUuids, components };
}
/**
 * Discover all child nodes under a root node.
 * Returns a flat map of child name → UUID.
 * For duplicate names, appends index (e.g. "Checkmark", "Checkmark_1").
 */
async function discoverChildren(rootUuid) {
    const map = {};
    try {
        const tree = await Editor.Message.request('scene', 'query-node-tree', rootUuid);
        if (tree && tree.children) {
            walkTree(tree.children, map, new Map());
        }
    }
    catch (e) {
        mcp_logger_1.MCPLogger.warn('PrefabFactory', `Failed to discover children for ${rootUuid}: ${e.message}`);
    }
    return map;
}
function walkTree(children, map, nameCount) {
    for (const child of children) {
        const name = child.name || child._name || 'unknown';
        const uuid = child.uuid || child._uuid;
        if (!uuid)
            continue;
        const count = nameCount.get(name) || 0;
        const key = count === 0 ? name : `${name}_${count}`;
        map[key] = uuid;
        nameCount.set(name, count + 1);
        if (child.children && child.children.length > 0) {
            walkTree(child.children, map, nameCount);
        }
    }
}
/**
 * Discover component types on the root node.
 */
async function discoverComponents(rootUuid) {
    try {
        const dump = await Editor.Message.request('scene', 'query-node', rootUuid);
        if (dump && dump.__comps__) {
            return dump.__comps__
                .map((c) => c.__type__ || c.type || '')
                .filter((t) => t && t !== 'cc.CompPrefabInfo');
        }
    }
    catch (_a) { }
    return [];
}
/**
 * Extract UUID from create-node result (handles various return formats).
 */
function extractUuid(result) {
    if (!result)
        return '';
    if (typeof result === 'string')
        return result;
    if (Array.isArray(result))
        return result[0] || '';
    if (result.uuid)
        return result.uuid;
    return '';
}
