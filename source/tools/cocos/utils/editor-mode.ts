/**
 * Editor Mode Detection Utility
 * Detects whether the editor is in scene mode or prefab-edit mode
 * by inspecting the root node type from query-node-tree.
 */

export type EditorMode = 'scene' | 'prefab-edit' | 'unknown';

export interface EditorModeInfo {
    mode: EditorMode;
    currentRoot: { name: string; uuid: string; type: string } | null;
}

/**
 * Query the current editor mode by checking the root node type.
 * - If root node type is 'cc.Scene', we are in scene mode.
 * - Otherwise (e.g. prefab root), we are in prefab-edit mode.
 */
export async function queryEditorMode(): Promise<EditorModeInfo> {
    try {
        const tree = await Editor.Message.request('scene', 'query-node-tree') as any;
        if (!tree) {
            return { mode: 'unknown', currentRoot: null };
        }

        const rootNode = Array.isArray(tree) ? tree[0] : tree;
        if (!rootNode) {
            return { mode: 'unknown', currentRoot: null };
        }

        const rootType: string = rootNode.type || (rootNode as any).__type__ || '';
        const rootName: string = typeof rootNode.name === 'object' ? (rootNode.name as any).value : String(rootNode.name || '');
        const rootUuid: string = typeof rootNode.uuid === 'object' ? (rootNode.uuid as any).value : String(rootNode.uuid || '');

        const currentRoot = { name: rootName, uuid: rootUuid, type: rootType };

        // In prefab edit mode, root is still cc.Scene but its first child is
        // a node named "should_hide_in_hierarchy" wrapping the prefab content.
        // Check children to distinguish scene mode from prefab-edit mode.
        const children = rootNode.children || [];
        const isPrefabEdit = children.length > 0 &&
            children.some((child: any) => {
                const childName = typeof child.name === 'object' ? child.name?.value : String(child.name || '');
                return childName === 'should_hide_in_hierarchy';
            });

        if (isPrefabEdit) {
            return { mode: 'prefab-edit', currentRoot };
        } else {
            return { mode: 'scene', currentRoot };
        }
    } catch (err: any) {
        console.error('[editor-mode] Failed to query editor mode:', err);
        return { mode: 'unknown', currentRoot: null };
    }
}
