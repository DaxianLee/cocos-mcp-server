"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.nodeGuide = void 0;
exports.nodeGuide = {
    desc: 'Scene node operations: find, create, modify, move, duplicate, clipboard, scripts',
    actions: {
        find: {
            desc: 'Search nodes by name pattern',
            params: {
                node: { type: 'string', req: true, desc: 'Search pattern (name, UUID, or path)' },
                exactMatch: { type: 'boolean', desc: 'Exact name match', default: false }
            },
            returns: 'Array of matching nodes with uuid, name, path',
            example: { input: { action: 'find', node: 'Button' } }
        },
        info: {
            desc: 'Get detailed node info (transform, components, children)',
            params: {
                node: { type: 'string', req: true, desc: 'Target node: UUID, path, or name' }
            },
            returns: 'Node details: name, uuid, path, position, rotation, scale, components, children',
            example: { input: { action: 'info', node: 'Canvas/Player' } }
        },
        list: {
            desc: 'List top-level nodes in scene',
            returns: 'Array of root-level nodes',
            example: { input: { action: 'list' } }
        },
        tree: {
            desc: 'Get node hierarchy tree',
            params: {
                node: { type: 'string', desc: 'Root node (default: entire scene)' },
                maxDepth: { type: 'number', desc: 'Max traversal depth', default: 10 }
            },
            returns: 'Tree structure with children',
            example: { input: { action: 'tree', node: 'Canvas', maxDepth: 3 } }
        },
        create: {
            desc: 'Create a new node. Use "type" for built-in UI controls (Button, Label, etc.) — creates complete control from engine prefab.',
            params: {
                name: { type: 'string', desc: 'Node name (default: "New Node")' },
                parent: { type: 'string', desc: 'Parent node: UUID, path, or name' },
                nodeType: { type: 'string', desc: 'Preset type: "2D", "3D", "UI"' },
                type: { type: 'string', desc: 'Built-in UI control type — creates complete control from engine prefab. Types: Button, Label, Sprite, EditBox, ScrollView, PageView, Slider, ProgressBar, Toggle, ToggleContainer, RichText, etc.' },
                components: { type: 'array', desc: 'Components to add (e.g. ["cc.Sprite","cc.Button"])' },
                initialTransform: { type: 'object', desc: '{position:{x,y,z}, rotation:{x,y,z}, scale:{x,y,z}}' }
            },
            notes: [
                'Auto-adds cc.UITransform if parent is a UI node',
                'Use "type" for complete UI controls (preferred). Use nodeType/components for custom setup.',
                'UI node response includes viewport context (designResolution, visibleRect, center)',
                'For batch UI creation, prefer cocos_composite(action:"create_ui") or cocos_builder with type field'
            ],
            example: { input: { action: 'create', name: 'MyButton', parent: 'Canvas', type: 'Button' } }
        },
        delete: {
            desc: 'Delete a node from scene',
            params: {
                node: { type: 'string', req: true, desc: 'Target node: UUID, path, or name' }
            },
            example: { input: { action: 'delete', node: 'Canvas/OldPanel' } }
        },
        modify: {
            desc: 'Modify node properties (name, active, transform)',
            params: {
                node: { type: 'string', req: true, desc: 'Target node: UUID, path, or name' },
                name: { type: 'string', desc: 'New node name' },
                active: { type: 'boolean', desc: 'Set active state' },
                layer: { type: 'number', desc: 'Set node layer' },
                position: { type: 'object', desc: '{x, y, z}' },
                rotation: { type: 'object', desc: '{x, y, z} in degrees' },
                scale: { type: 'object', desc: '{x, y, z}' }
            },
            notes: [
                'Canvas children: (0,0)=screen center. Visible: (-designWidth/2,-designHeight/2)~(designWidth/2,designHeight/2)',
                'Modifying position on UI nodes returns viewport context + out-of-bounds warnings'
            ],
            example: { input: { action: 'modify', node: 'Canvas/Player', position: { x: 100, y: 200, z: 0 } } }
        },
        move: {
            desc: 'Move node to new parent or change sibling order',
            params: {
                node: { type: 'string', req: true, desc: 'Target node: UUID, path, or name' },
                targetParent: { type: 'string', desc: 'New parent: UUID, path, or name' },
                siblingIndex: { type: 'number', desc: 'Position among siblings' }
            },
            example: { input: { action: 'move', node: 'Canvas/Button', targetParent: 'Canvas/Panel', siblingIndex: 0 } }
        },
        duplicate: {
            desc: 'Duplicate a node',
            params: {
                node: { type: 'string', req: true, desc: 'Target node: UUID, path, or name' },
                includeChildren: { type: 'boolean', desc: 'Include children', default: true }
            },
            returns: 'New node UUID',
            example: { input: { action: 'duplicate', node: 'Canvas/ListItem' } }
        },
        copy: {
            desc: 'Copy node(s) to clipboard',
            params: {
                node: { type: 'string', desc: 'Single node: UUID, path, or name' },
                uuids: { type: 'array', desc: 'Multiple node UUIDs' }
            },
            notes: ['Use node for single, uuids for multiple'],
            example: { input: { action: 'copy', node: 'Canvas/Template' } }
        },
        paste: {
            desc: 'Paste node(s) from clipboard',
            params: {
                parent: { type: 'string', desc: 'Target parent: UUID, path, or name' },
                uuids: { type: 'array', desc: 'Specific UUIDs to paste' },
                keepWorldTransform: { type: 'boolean', desc: 'Keep world transform', default: false }
            },
            example: { input: { action: 'paste', parent: 'Canvas/Container' } }
        },
        cut: {
            desc: 'Cut node(s) to clipboard',
            params: {
                node: { type: 'string', desc: 'Single node: UUID, path, or name' },
                uuids: { type: 'array', desc: 'Multiple node UUIDs' }
            },
            example: { input: { action: 'cut', node: 'Canvas/OldItem' } }
        },
        mount_script: {
            desc: 'Mount a TypeScript/JavaScript script component to node',
            params: {
                node: { type: 'string', req: true, desc: 'Target node: UUID, path, or name' },
                scriptPath: { type: 'string', req: true, desc: 'Script asset path (e.g. "db://assets/scripts/Player.ts")' }
            },
            returns: 'Script info + assignableProperties[] listing public properties that need node/asset assignment',
            notes: [
                'WORKFLOW: mount_script > check assignableProperties > set_property for each.',
                'Smart resolution: pass node NAME or PATH as value — no need to look up UUIDs manually.',
                'Node refs: value:"PlayerNode" or "Canvas/Player". Component refs: value:"ScoreLabel" (auto-finds matching component).',
                'For images: propertyType:"spriteFrame" + "db://assets/..." path. For prefabs: propertyType:"prefab" + "db://..." path.',
                'Do NOT write runtime code (find/getChildByName) — use MCP set_property instead.'
            ],
            example: { input: { action: 'mount_script', node: 'Canvas/Player', scriptPath: 'db://assets/scripts/PlayerController.ts' } }
        },
        remove_script: {
            desc: 'Remove a script component from node',
            params: {
                node: { type: 'string', req: true, desc: 'Target node: UUID, path, or name' },
                scriptCid: { type: 'string', req: true, desc: 'Script CID (get from component.list)' }
            },
            see: ['component.list'],
            example: { input: { action: 'remove_script', node: 'Canvas/Player', scriptCid: '1abnc...' } }
        },
        reset: {
            desc: 'Reset node property, transform, or component to defaults',
            params: {
                node: { type: 'string', req: true, desc: 'Target node: UUID, path, or name' },
                resetType: { type: 'string', desc: 'What to reset', enum: ['property', 'transform', 'component'] },
                path: { type: 'string', desc: 'Property path for reset_property type' }
            },
            example: { input: { action: 'reset', node: 'Canvas/Player', resetType: 'transform' } }
        },
        detect_type: {
            desc: 'Detect node type (UI/2D/3D) and component summary',
            params: {
                node: { type: 'string', req: true, desc: 'Target node: UUID, path, or name' }
            },
            returns: 'Node type classification and component list',
            example: { input: { action: 'detect_type', node: 'Canvas/Player' } }
        },
        batch_modify: {
            desc: 'Batch modify multiple nodes\' transforms in one call. Use when adjusting 3+ nodes.',
            params: {
                nodes: {
                    type: 'array', req: true,
                    desc: 'Array of node modifications. Each: {node(required), position:{x,y,z}, scale:{x,y,z}, rotation:{x,y,z}, active:bool, name:string, anchor:{x,y}, size:{width,height}}'
                }
            },
            returns: 'Array of results for each node modification',
            notes: [
                'Preferred over multiple modify calls for layout adjustments',
                'Each entry in the array is processed sequentially with the same atomicity guarantees',
                'If a node is not found, that entry fails but others still succeed'
            ],
            example: {
                input: {
                    action: 'batch_modify',
                    nodes: [
                        { node: 'Canvas/Header', position: { x: 0, y: 280, z: 0 } },
                        { node: 'Canvas/Content', position: { x: 0, y: 0, z: 0 } },
                        { node: 'Canvas/Footer', position: { x: 0, y: -280, z: 0 } }
                    ]
                }
            }
        }
    }
};
