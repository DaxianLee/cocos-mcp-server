"use strict";
/**
 * Node resolver — resolves node identifiers (UUID, path, name) to node UUIDs.
 * Supports three resolution strategies:
 *   1. UUID — direct passthrough if input is a valid UUID
 *   2. Path — e.g. "Canvas/Panel/Button" walks the node tree
 *   3. Name — fuzzy search by node name, returns all matches
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.NodeResolver = void 0;
exports.safeResolveNode = safeResolveNode;
exports.resolveNodeNearby = resolveNodeNearby;
exports.safeResolveNodeFull = safeResolveNodeFull;
const node_tree_cache_1 = require("./node-tree-cache");
// UUID v4 pattern (loose match for Cocos Creator UUIDs which may use compressed format)
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COMPRESSED_UUID_PATTERN = /^[0-9a-zA-Z+/]{20,}$/;
class NodeResolver {
    /**
     * Resolve a node identifier to a UUID.
     * Tries: UUID → Path → Name (first match)
     */
    static async resolveNode(id) {
        var _a;
        if (!id)
            return null;
        // Strategy 1: Direct UUID
        if (UUID_PATTERN.test(id) || COMPRESSED_UUID_PATTERN.test(id)) {
            // Verify it exists
            try {
                const nodeData = await Editor.Message.request('scene', 'query-node', id);
                if (nodeData) {
                    const path = await this.buildNodePath(id);
                    return { uuid: id, name: String(((_a = nodeData.name) === null || _a === void 0 ? void 0 : _a.value) || id), path };
                }
            }
            catch (_b) {
                // Not a valid UUID, fall through to path/name resolution
            }
        }
        // Strategy 2: Path resolution (contains '/')
        if (id.includes('/')) {
            const result = await this.resolveByPath(id);
            if (result)
                return result;
        }
        // Strategy 3: Name search (return first match)
        const matches = await this.findAllByName(id);
        if (matches.length > 0) {
            return matches[0];
        }
        return null;
    }
    /**
     * Resolve a node by path like "Canvas/Panel/Button" or "Panel/Button".
     * First tries walking from scene root; if that fails, searches for the
     * first path segment anywhere in the tree and walks from there.
     */
    static async resolveByPath(path) {
        const tree = await node_tree_cache_1.NodeTreeCache.getTree();
        if (!tree)
            return null;
        const parts = path.split('/').filter(p => p.length > 0);
        if (parts.length === 0)
            return null;
        // Try 1: Walk from scene root (handles "Canvas/GameRoot/Coin1")
        const fromRoot = this.walkPath(tree.children || [], parts);
        if (fromRoot)
            return { uuid: fromRoot.uuid, name: fromRoot.name, path };
        // Try 2: Find the first segment anywhere in the tree, then walk remaining parts
        // This handles partial paths like "GameRoot/Coin1" where GameRoot is not a direct scene child
        const startNodes = [];
        this.findNodesByNameInTree(tree, parts[0], startNodes);
        for (const startNode of startNodes) {
            if (parts.length === 1) {
                return { uuid: startNode.uuid, name: startNode.name, path };
            }
            const result = this.walkPath(startNode.children || [], parts.slice(1));
            if (result)
                return { uuid: result.uuid, name: result.name, path };
        }
        return null;
    }
    static walkPath(candidates, parts) {
        let currentNode = null;
        let remaining = candidates;
        for (const part of parts) {
            currentNode = remaining.find((child) => child.name === part);
            if (!currentNode)
                return null;
            remaining = currentNode.children || [];
        }
        return currentNode;
    }
    static findNodesByNameInTree(node, name, results) {
        if (node.children) {
            for (const child of node.children) {
                if (child.name === name)
                    results.push(child);
                this.findNodesByNameInTree(child, name, results);
            }
        }
    }
    /**
     * Find ALL nodes matching a name (handles duplicates).
     * Returns array with full paths for disambiguation.
     */
    static async findAllByName(name) {
        const tree = await node_tree_cache_1.NodeTreeCache.getTree();
        if (!tree)
            return [];
        const results = [];
        this.walkTree(tree, '', name, results);
        return results;
    }
    /**
     * Check if a node is a UI node (has UITransform, or parent chain has Canvas).
     */
    static async isUINode(nodeUuid) {
        try {
            const nodeData = await Editor.Message.request('scene', 'query-node', nodeUuid);
            if (!nodeData)
                return false;
            // Check if this node or ancestors have Canvas/UITransform
            if (nodeData.__comps__) {
                const hasUIComponent = nodeData.__comps__.some((comp) => {
                    const type = comp.__type__ || comp.cid || '';
                    return type === 'cc.Canvas' || type === 'cc.UITransform' || type === 'cc.Widget';
                });
                if (hasUIComponent)
                    return true;
            }
            // Check parent chain by building path and looking for Canvas
            const path = await this.buildNodePath(nodeUuid);
            return path.includes('Canvas');
        }
        catch (_a) {
            return false;
        }
    }
    /**
     * Build the full path from scene root to a node by UUID.
     */
    static async buildNodePath(nodeUuid) {
        const tree = await node_tree_cache_1.NodeTreeCache.getTree();
        if (!tree)
            return '';
        const path = [];
        if (this.findPathInTree(tree, nodeUuid, path)) {
            return path.join('/');
        }
        return '';
    }
    /**
     * Strict node resolution — same as resolveNode() but returns ambiguity info
     * instead of silently picking the first match when multiple nodes share a name.
     * UUID and path resolution are unambiguous by nature.
     */
    static async resolveNodeStrict(id) {
        var _a;
        if (!id)
            return { resolved: null, candidates: [], ambiguous: false };
        // Strategy 1: Direct UUID (always unambiguous)
        if (UUID_PATTERN.test(id) || COMPRESSED_UUID_PATTERN.test(id)) {
            try {
                const nodeData = await Editor.Message.request('scene', 'query-node', id);
                if (nodeData) {
                    const path = await this.buildNodePath(id);
                    const resolved = { uuid: id, name: String(((_a = nodeData.name) === null || _a === void 0 ? void 0 : _a.value) || id), path };
                    return { resolved, candidates: [resolved], ambiguous: false };
                }
            }
            catch (_b) {
                // Not a valid UUID, fall through
            }
        }
        // Strategy 2: Path resolution (always unambiguous)
        if (id.includes('/')) {
            const result = await this.resolveByPath(id);
            if (result)
                return { resolved: result, candidates: [result], ambiguous: false };
        }
        // Strategy 3: Name search — check for duplicates
        const matches = await this.findAllByName(id);
        if (matches.length === 1) {
            return { resolved: matches[0], candidates: matches, ambiguous: false };
        }
        if (matches.length > 1) {
            return { resolved: null, candidates: matches, ambiguous: true };
        }
        return { resolved: null, candidates: [], ambiguous: false };
    }
    // --- Private helpers ---
    static walkTree(node, currentPath, targetName, results) {
        const nodePath = currentPath ? `${currentPath}/${node.name}` : node.name;
        if (node.name === targetName && node.uuid) {
            results.push({
                uuid: node.uuid,
                name: node.name,
                path: nodePath
            });
        }
        if (node.children) {
            for (const child of node.children) {
                this.walkTree(child, nodePath, targetName, results);
            }
        }
    }
    static findPathInTree(node, targetUuid, path) {
        if (node.uuid === targetUuid) {
            // Don't include scene root in path
            if (node.type !== 'cc.Scene') {
                path.push(node.name);
            }
            return true;
        }
        if (node.children) {
            for (const child of node.children) {
                if (this.findPathInTree(child, targetUuid, path)) {
                    // Prepend parent name (but not scene root)
                    if (node.type !== 'cc.Scene') {
                        path.unshift(node.name);
                    }
                    return true;
                }
            }
        }
        return false;
    }
}
exports.NodeResolver = NodeResolver;
/**
 * Safe node resolution — returns UUID string on success, ToolResponse error on failure/ambiguity.
 * Use this in handlers to replace the old resolveUuid() pattern.
 */
async function safeResolveNode(id, paramLabel = 'node') {
    if (!id) {
        return { success: false, error: `"${paramLabel}" parameter is required.` };
    }
    const result = await NodeResolver.resolveNodeStrict(id);
    if (result.ambiguous) {
        const candidateList = result.candidates
            .map((c, i) => `  ${i + 1}. path: "${c.path}"  uuid: "${c.uuid}"`)
            .join('\n');
        return {
            success: false,
            error: `Ambiguous ${paramLabel}: "${id}" matches ${result.candidates.length} nodes.\nCandidates:\n${candidateList}\n\nTo disambiguate, use the full path (e.g. "${result.candidates[0].path}") or the UUID.`
        };
    }
    if (!result.resolved) {
        return { success: false, error: `Cannot resolve ${paramLabel}: "${id}". Provide a valid UUID, path, or name.` };
    }
    return result.resolved.uuid;
}
/**
 * Nearby-first node resolution — resolves node name with context-aware disambiguation.
 * Priority: child of context → sibling of context → closest ancestor match → global unique → ambiguity error.
 * UUID and path inputs bypass nearby logic (always unambiguous).
 */
async function resolveNodeNearby(id, contextNodeUuid, paramLabel = 'node') {
    var _a;
    if (!id)
        return { success: false, error: `"${paramLabel}" is required.` };
    // UUID and path → direct standard resolution (no ambiguity)
    if (UUID_PATTERN.test(id) || COMPRESSED_UUID_PATTERN.test(id) || id.includes('/')) {
        return safeResolveNode(id, paramLabel);
    }
    // Name resolution → nearby-first
    const allMatches = await NodeResolver.findAllByName(id);
    if (allMatches.length === 0) {
        return { success: false, error: `Cannot find node named "${id}".` };
    }
    if (allMatches.length === 1) {
        return allMatches[0].uuid;
    }
    // Multiple same-name nodes → nearby matching
    const contextPath = await NodeResolver.buildNodePath(contextNodeUuid);
    if (contextPath) {
        // Normalize: walkTree includes scene root name, buildNodePath excludes it.
        // Detect and strip scene root prefix from match paths so they align with contextPath.
        const firstMatchPath = ((_a = allMatches[0]) === null || _a === void 0 ? void 0 : _a.path) || '';
        let sceneRootPrefix = '';
        if (firstMatchPath && !firstMatchPath.startsWith(contextPath.split('/')[0])) {
            // Match paths likely have scene root prefix that contextPath lacks
            const firstSlash = firstMatchPath.indexOf('/');
            if (firstSlash > 0) {
                const candidate = firstMatchPath.substring(0, firstSlash);
                // Verify: all matches should share same root prefix
                if (allMatches.every(m => m.path.startsWith(candidate + '/'))) {
                    sceneRootPrefix = candidate + '/';
                }
            }
        }
        const normalizePath = (p) => sceneRootPrefix && p.startsWith(sceneRootPrefix) ? p.substring(sceneRootPrefix.length) : p;
        // Priority 1: child of contextNode (path = "contextPath/name")
        const childMatch = allMatches.find(m => normalizePath(m.path) === `${contextPath}/${id}`);
        if (childMatch)
            return childMatch.uuid;
        // Priority 2: sibling of contextNode (same parent path)
        const parentPath = contextPath.includes('/') ? contextPath.substring(0, contextPath.lastIndexOf('/')) : '';
        if (parentPath) {
            const siblingMatch = allMatches.find(m => normalizePath(m.path) === `${parentPath}/${id}`);
            if (siblingMatch)
                return siblingMatch.uuid;
        }
        // Priority 3: longest common path prefix (closest ancestor)
        const scored = allMatches.map(m => {
            const common = commonPrefixLength(contextPath, normalizePath(m.path));
            return { match: m, score: common };
        }).sort((a, b) => b.score - a.score);
        if (scored[0].score > scored[1].score) {
            return scored[0].match.uuid; // clear winner
        }
    }
    // Still ambiguous → return candidate list
    const list = allMatches.map((c, i) => `  ${i + 1}. "${c.path}" (${c.uuid})`).join('\n');
    return {
        success: false,
        error: `Ambiguous: "${id}" matches ${allMatches.length} nodes:\n${list}\nUse full path to disambiguate.`
    };
}
function commonPrefixLength(a, b) {
    let i = 0;
    while (i < a.length && i < b.length && a[i] === b[i])
        i++;
    return i;
}
/**
 * Safe node resolution returning full ResolvedNode — for handlers that need name/path info.
 */
async function safeResolveNodeFull(id, paramLabel = 'node') {
    if (!id) {
        return { success: false, error: `"${paramLabel}" parameter is required.` };
    }
    const result = await NodeResolver.resolveNodeStrict(id);
    if (result.ambiguous) {
        const candidateList = result.candidates
            .map((c, i) => `  ${i + 1}. path: "${c.path}"  uuid: "${c.uuid}"`)
            .join('\n');
        return {
            success: false,
            error: `Ambiguous ${paramLabel}: "${id}" matches ${result.candidates.length} nodes.\nCandidates:\n${candidateList}\n\nTo disambiguate, use the full path (e.g. "${result.candidates[0].path}") or the UUID.`
        };
    }
    if (!result.resolved) {
        return { success: false, error: `Cannot resolve ${paramLabel}: "${id}". Provide a valid UUID, path, or name.` };
    }
    return result.resolved;
}
