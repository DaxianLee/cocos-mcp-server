"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.prefabGuide = void 0;
exports.prefabGuide = {
    desc: 'Prefab lifecycle: list, create, instantiate, edit mode, apply/revert',
    actions: {
        list: {
            desc: 'List prefab assets in folder',
            params: {
                folder: { type: 'string', desc: 'Folder path (default: "db://assets")', default: 'db://assets' }
            },
            returns: 'Array of prefab info {name, path, uuid}',
            example: { input: { action: 'list', folder: 'db://assets/prefabs' } }
        },
        info: {
            desc: 'Get prefab asset metadata',
            params: {
                prefabPath: { type: 'string', req: true, desc: 'Prefab path (e.g. "db://assets/prefabs/Button.prefab")' }
            },
            returns: 'Prefab metadata: uuid, path, dependencies',
            example: { input: { action: 'info', prefabPath: 'db://assets/prefabs/Button.prefab' } }
        },
        validate: {
            desc: 'Validate prefab asset integrity',
            params: {
                prefabPath: { type: 'string', req: true, desc: 'Prefab path' }
            },
            returns: 'Validation result with warnings',
            example: { input: { action: 'validate', prefabPath: 'db://assets/prefabs/Button.prefab' } }
        },
        create: {
            desc: 'Create prefab from existing scene node',
            params: {
                nodeUuid: { type: 'string', desc: 'Source node UUID' },
                node: { type: 'string', desc: 'Source node: UUID, path, or name (alternative to nodeUuid)' },
                prefabName: { type: 'string', desc: 'Prefab file name' },
                savePath: { type: 'string', desc: 'Save folder path (e.g. "db://assets/prefabs")' }
            },
            notes: ['Either nodeUuid or node required. Node must exist in scene.'],
            example: { input: { action: 'create', node: 'Canvas/MyButton', prefabName: 'MyButton', savePath: 'db://assets/prefabs' } }
        },
        delete: {
            desc: 'Delete prefab asset file',
            params: {
                prefabPath: { type: 'string', req: true, desc: 'Prefab path' }
            },
            example: { input: { action: 'delete', prefabPath: 'db://assets/prefabs/OldButton.prefab' } }
        },
        instantiate: {
            desc: 'Instantiate prefab into scene',
            params: {
                prefabPath: { type: 'string', req: true, desc: 'Prefab path' },
                parentUuid: { type: 'string', desc: 'Parent node UUID' },
                parent: { type: 'string', desc: 'Parent node: UUID, path, or name (alternative to parentUuid)' },
                position: { type: 'object', desc: 'Initial position: {x, y, z}' }
            },
            returns: 'New node UUID',
            example: { input: { action: 'instantiate', prefabPath: 'db://assets/prefabs/Enemy.prefab', parent: 'Canvas/GameLayer', position: { x: 100, y: 200, z: 0 } } }
        },
        unlink: {
            desc: 'Unlink node from its prefab (make independent)',
            params: {
                nodeUuid: { type: 'string', desc: 'Node UUID' },
                node: { type: 'string', desc: 'Node: UUID, path, or name (alternative)' }
            },
            example: { input: { action: 'unlink', node: 'Canvas/MyButton' } }
        },
        apply: {
            desc: 'Apply scene changes back to prefab asset',
            params: {
                nodeUuid: { type: 'string', desc: 'Prefab instance node UUID' },
                node: { type: 'string', desc: 'Node: UUID, path, or name (alternative)' }
            },
            notes: ['Node must be a prefab instance in scene'],
            example: { input: { action: 'apply', node: 'Canvas/MyButton' } }
        },
        revert: {
            desc: 'Revert prefab instance to original prefab state',
            params: {
                nodeUuid: { type: 'string', desc: 'Prefab instance node UUID' },
                node: { type: 'string', desc: 'Node: UUID, path, or name (alternative)' }
            },
            example: { input: { action: 'revert', node: 'Canvas/MyButton' } }
        },
        edit_enter: {
            desc: 'Enter prefab edit mode (opens prefab for editing)',
            params: {
                prefabPath: { type: 'string', req: true, desc: 'Prefab path' }
            },
            notes: [
                'Start from a saved scene. Use edit_exit to restore that same scene.',
                'Check cocos_scene query_mode. Continue only after a successful, verified switch.'
            ],
            example: { input: { action: 'edit_enter', prefabPath: 'db://assets/prefabs/Button.prefab' } },
            see: ['prefab.edit_save', 'prefab.edit_exit']
        },
        edit_save: {
            desc: 'Save changes in prefab edit mode',
            params: {
                prefabPath: { type: 'string', desc: 'Defaults to the active edit_enter path and must match it' }
            },
            example: { input: { action: 'edit_save', prefabPath: 'db://assets/prefabs/Button.prefab' } }
        },
        edit_exit: {
            desc: 'Exit prefab edit mode (restores previous scene)',
            params: {
                prefabPath: { type: 'string', desc: 'Defaults to the active edit_enter path and must match it' }
            },
            notes: ['Always call edit_save before edit_exit if changes were made'],
            example: { input: { action: 'edit_exit', prefabPath: 'db://assets/prefabs/Button.prefab' } },
            see: ['prefab.edit_enter', 'prefab.edit_save']
        },
        edit_test: {
            desc: 'Test prefab by instantiating into current scene temporarily',
            params: {
                prefabPath: { type: 'string', req: true, desc: 'Prefab path' },
                parentUuid: { type: 'string', desc: 'Parent node UUID' },
                parent: { type: 'string', desc: 'Parent node: UUID, path, or name' }
            },
            example: { input: { action: 'edit_test', prefabPath: 'db://assets/prefabs/Button.prefab', parent: 'Canvas' } }
        }
    }
};
