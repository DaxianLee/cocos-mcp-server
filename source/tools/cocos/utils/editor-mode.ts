export type EditorMode = 'scene' | 'prefab-edit' | 'unknown';

export interface EditorModeInfo {
    mode: EditorMode;
    currentRoot: { name: string; uuid: string; type: string } | null;
    assetUuid: string | null;
}

const unknown = (): EditorModeInfo => ({ mode: 'unknown', currentRoot: null, assetUuid: null });

/**
 * Creator uses a temporary cc.Scene to edit a prefab. Its root UUID is not
 * the prefab UUID and some 3.8 versions omit the hidden hierarchy wrapper.
 * Identify the open asset first, and reject incomplete transition snapshots.
 */
export async function queryEditorMode(): Promise<EditorModeInfo> {
    try {
        if (!await Editor.Message.request('scene', 'query-is-ready')) return unknown();
        const current = await Editor.Message.request('scene', 'query-current-scene');
        const ref = typeof current === 'string' ? current : current?.uuid || current?.url;
        if (!ref) return unknown();
        const asset = await Editor.Message.request('asset-db', 'query-asset-info', ref);
        if (!asset?.uuid || !asset.url?.startsWith('db://')) return unknown();

        const tree = await Editor.Message.request('scene', 'query-node-tree') as any;
        const root = Array.isArray(tree) ? tree[0] : tree;
        const uuid = root?.uuid?.value ?? root?.uuid;
        const children = root?.children ?? root?.__children__;
        if (typeof uuid !== 'string' || !uuid || !Array.isArray(children)) return unknown();

        const currentRoot = { name: root.name?.value ?? root.name ?? '', uuid, type: root.type || root.__type__ || '' };
        const assetUuid = asset.uuid;
        if (asset.url.endsWith('.prefab') && children.length) {
            return { mode: 'prefab-edit', assetUuid, currentRoot };
        }
        const wrapped = children.some(child => (child?.name?.value ?? child?.name) === 'should_hide_in_hierarchy');
        if (asset.url.endsWith('.scene') && !wrapped) {
            return { mode: 'scene', assetUuid, currentRoot };
        }
    } catch {
        // The scene panel can be unavailable between scene:close and scene:ready.
    }
    return unknown();
}
