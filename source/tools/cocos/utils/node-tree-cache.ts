/**
 * Request-level cache for query-node-tree results.
 * TTL: 2 seconds — prevents redundant Editor API calls within a single tool operation.
 */

interface CacheEntry {
    data: any;
    timestamp: number;
}

const TTL_MS = 2000;

let cache: CacheEntry | null = null;

export class NodeTreeCache {
    /**
     * Get the cached node tree, or fetch fresh from Editor API.
     */
    static async getTree(): Promise<any> {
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
    static invalidate(): void {
        cache = null;
    }
}
