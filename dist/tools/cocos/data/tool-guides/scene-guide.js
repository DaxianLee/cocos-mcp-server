"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sceneGuide = void 0;
exports.sceneGuide = {
    desc: 'Scene management: open, save, create, hierarchy, undo, script execution, class queries',
    actions: {
        get_info: {
            desc: 'Get current scene info (name, uuid, path)',
            returns: 'Scene name, uuid, url',
            example: { input: { action: 'get_info' } }
        },
        list: {
            desc: 'List all scene assets in project',
            returns: 'Array of scene {name, path, uuid}',
            example: { input: { action: 'list' } }
        },
        open: {
            desc: 'Open a scene by path',
            params: {
                scenePath: { type: 'string', req: true, desc: 'Scene path (e.g. "db://assets/scenes/Game.scene")' }
            },
            example: { input: { action: 'open', scenePath: 'db://assets/scenes/Game.scene' } }
        },
        save: {
            desc: 'Save the current scene',
            example: { input: { action: 'save' } }
        },
        create: {
            desc: 'Create a new scene asset with Camera + Canvas auto-created',
            params: {
                sceneName: { type: 'string', req: true, desc: 'Scene file name' },
                savePath: { type: 'string', req: true, desc: 'Save folder (e.g. "db://assets/scenes")' }
            },
            returns: 'Scene info + autoCreated[] listing nodes auto-created (Camera, Canvas)',
            notes: [
                'Scene is auto-opened after creation and Camera + Canvas are created automatically',
                'Canvas has cc.Canvas + cc.UITransform + cc.Widget (full-screen). Camera has cc.Camera (ORTHO)',
                'No need to manually create Camera or Canvas — they are always included in new scenes'
            ],
            example: { input: { action: 'create', sceneName: 'Level2', savePath: 'db://assets/scenes' } }
        },
        close: {
            desc: 'Close the current scene',
            example: { input: { action: 'close' } }
        },
        hierarchy: {
            desc: 'Get full scene hierarchy tree',
            params: {
                includeComponents: { type: 'boolean', desc: 'Include component details', default: false }
            },
            returns: 'Full node tree with optional component info',
            example: { input: { action: 'hierarchy', includeComponents: true } }
        },
        is_ready: {
            desc: 'Check if scene is loaded and ready',
            returns: 'Boolean ready state',
            example: { input: { action: 'is_ready' } }
        },
        is_dirty: {
            desc: 'Check if scene has unsaved changes',
            returns: 'Boolean dirty state',
            example: { input: { action: 'is_dirty' } }
        },
        snapshot: {
            desc: 'Create an undo snapshot of current scene state',
            returns: 'Snapshot ID',
            example: { input: { action: 'snapshot' } }
        },
        snapshot_abort: {
            desc: 'Abort/discard current snapshot',
            example: { input: { action: 'snapshot_abort' } }
        },
        undo_begin: {
            desc: 'Begin an undo group (for batching changes)',
            params: {
                nodeUuid: { type: 'string', desc: 'Target node UUID for undo context' }
            },
            returns: 'undoId for use with undo_end/undo_cancel',
            example: { input: { action: 'undo_begin', nodeUuid: 'abc-123' } },
            see: ['scene.undo_end', 'scene.undo_cancel']
        },
        undo_end: {
            desc: 'End and commit an undo group',
            params: {
                undoId: { type: 'string', req: true, desc: 'Undo ID from undo_begin' }
            },
            example: { input: { action: 'undo_end', undoId: 'undo-123' } }
        },
        undo_cancel: {
            desc: 'Cancel an undo group (rollback)',
            params: {
                undoId: { type: 'string', req: true, desc: 'Undo ID from undo_begin' }
            },
            example: { input: { action: 'undo_cancel', undoId: 'undo-123' } }
        },
        execute_method: {
            desc: 'Execute a method on a component in scene',
            params: {
                uuid: { type: 'string', req: true, desc: 'Component UUID' },
                name: { type: 'string', req: true, desc: 'Method name to execute' },
                args: { type: 'array', desc: 'Method arguments', default: [] }
            },
            example: { input: { action: 'execute_method', uuid: 'comp-uuid-123', name: 'resetState', args: [] } }
        },
        execute_script: {
            desc: 'Execute a script/plugin method',
            params: {
                name: { type: 'string', req: true, desc: 'Plugin/extension name' },
                method: { type: 'string', req: true, desc: 'Method name' },
                args: { type: 'array', desc: 'Method arguments', default: [] }
            },
            example: { input: { action: 'execute_script', name: 'my-extension', method: 'doSomething' } }
        },
        soft_reload: {
            desc: 'Soft-reload the scene (re-run scripts without full reload)',
            example: { input: { action: 'soft_reload' } }
        },
        list_classes: {
            desc: 'List registered script classes',
            params: {
                extends: { type: 'string', desc: 'Filter by base class (e.g. "cc.Component")' }
            },
            returns: 'Array of class names',
            example: { input: { action: 'list_classes', extends: 'cc.Component' } }
        },
        list_components: {
            desc: 'List all registered component types',
            returns: 'Array of component class names',
            example: { input: { action: 'list_components' } }
        },
        check_script: {
            desc: 'Check if a script class is registered',
            params: {
                className: { type: 'string', req: true, desc: 'Class name to check' }
            },
            returns: 'Boolean exists + class info',
            example: { input: { action: 'check_script', className: 'PlayerController' } }
        },
        find_nodes_by_asset: {
            desc: 'Find all nodes referencing a specific asset',
            params: {
                assetUuid: { type: 'string', req: true, desc: 'Asset UUID to search for' }
            },
            returns: 'Array of nodes using the asset',
            example: { input: { action: 'find_nodes_by_asset', assetUuid: 'asset-uuid-123' } }
        },
        restore_prefab: {
            desc: 'Restore a broken prefab instance',
            params: {
                nodeUuid: { type: 'string', req: true, desc: 'Node UUID of broken prefab instance' },
                assetUuid: { type: 'string', req: true, desc: 'Original prefab asset UUID' }
            },
            example: { input: { action: 'restore_prefab', nodeUuid: 'node-123', assetUuid: 'prefab-456' } }
        },
        query_mode: {
            desc: 'Query current editor/scene mode (normal, prefab-edit, etc.)',
            returns: 'Current mode info',
            example: { input: { action: 'query_mode' } }
        }
    }
};
