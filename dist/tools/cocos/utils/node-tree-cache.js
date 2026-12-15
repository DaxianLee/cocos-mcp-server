"use strict";
/**
 * Request-level cache for query-node-tree results.
 * TTL: 2 seconds — prevents redundant Editor API calls within a single tool operation.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.NodeTreeCache = void 0;
const TTL_MS = 2000;
let cache = null;
class NodeTreeCache {
    /**
     * Get the cached node tree, or fetch fresh from Editor API.
     */
    static async getTree() {
        const now = Date.now();
        if (cache && (now - cache.timestamp) < TTL_MS) {
            return cache.data;
        }
        const tree = await Editor.Message.request('scene', 'query-node-tree');
        cache = { data: tree, timestamp: now };
        return tree;
    }
    /**
     * Force invalidate the cache (call after mutations).
     */
    static invalidate() {
        cache = null;
    }
}
exports.NodeTreeCache = NodeTreeCache;
