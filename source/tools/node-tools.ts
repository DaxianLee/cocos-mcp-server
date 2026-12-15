import { ToolDefinition, ToolResponse, ToolExecutor } from '../types';
import { ComponentTools } from './component-tools';
import { resolveAssetRef } from './cocos/utils/asset-ref-resolver';
import { MCPLogger } from './cocos/utils/mcp-logger';
import { queryComponentsList } from '../compat/api-adapter';
import { getBuiltinPrefabUuid } from './cocos/utils/builtin-prefab-loader';

declare const Editor: any;

/** Small async delay helper for reparent verification */
function reparentDelay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
}

export class NodeTools implements ToolExecutor {
    private componentTools = new ComponentTools();

    getTools(): ToolDefinition[] {
        return [
            // 1. Node Query - Search and information
            {
                name: 'node_query',
                description: 'NODE SEARCH & INFORMATION: Essential tool for finding and inspecting scene nodes. CRITICAL WORKFLOW: Always use this FIRST to get node UUIDs before any modifications. Use "find" for partial name search, "find_by_name" for exact match, "info" for detailed node data, "list_all" to see entire scene structure.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        action: {
                            type: 'string',
                            enum: ['info', 'find', 'find_by_name', 'list_all', 'detect_type', 'tree'],
                            description: 'Search/query operation: "info" = get complete node details (requires uuid) | "find" = search by partial name match (requires pattern) | "find_by_name" = find exact name (requires name) | "list_all" = get all scene nodes | "detect_type" = determine 2D/3D type (requires uuid) | "tree" = get hierarchical structure (optional uuid for subtree)'
                        },
                        uuid: {
                            type: 'string',
                            description: 'Target node UUID (REQUIRED for info/detect_type actions). For tree action: root node UUID (optional, defaults to scene root). IMPORTANT: Get UUID from find/find_by_name/list_all first! Format: "12345678-abcd-1234-5678-123456789abc"'
                        },
                        pattern: {
                            type: 'string',
                            description: 'Name search pattern (REQUIRED for find action). Supports partial matching. Examples: "Player" finds "Player", "PlayerController", "EnemyPlayer". Case-insensitive unless exactMatch=true.'
                        },
                        name: {
                            type: 'string',
                            description: 'Exact node name (REQUIRED for find_by_name action). Must match perfectly including case and spaces. Examples: "MainCamera", "UI Root", "Background Image". Use find action for partial matches.'
                        },
                        exactMatch: {
                            type: 'boolean',
                            description: 'Match mode for find action. false (default) = partial matching ("btn" finds "btnClose", "submitBtn"), true = exact matching ("btn" finds only "btn"). Recommended: false for discovery, true for precision.',
                            default: false
                        },
                        maxDepth: {
                            type: 'number',
                            description: 'Maximum tree depth to traverse. Use with action="tree". Controls how deep to traverse the node hierarchy.',
                            default: 10,
                            minimum: 1,
                            maximum: 20
                        }
                    },
                    required: ['action']
                }
            },

            // 2. Node Lifecycle - Create and delete
            {
                name: 'node_lifecycle',
                description: 'NODE CREATION & DELETION: Create new nodes or delete existing ones. CRITICAL WORKFLOW for create: 1) Use node_query to find parent UUID, 2) Provide parentUuid (scene root if omitted), 3) Add components or instantiate from prefab. Delete only needs node UUID.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        action: {
                            type: 'string',
                            enum: ['create', 'delete'],
                            description: 'Lifecycle operation: "create" = add new node to scene (requires name, optional parentUuid/components/assetPath) | "delete" = remove node from scene (requires uuid from node_query)'
                        },
                        // Create parameters
                        name: {
                            type: 'string',
                            description: 'Node name (REQUIRED for create action). Choose descriptive names. Examples: "PlayerSprite" for game character, "MainMenuButton" for UI element, "BackgroundMusic" for audio node.'
                        },
                        parentUuid: {
                            type: 'string',
                            description: 'Parent node UUID for new node placement (create action). WORKFLOW: Use node_query to find parent UUID first. If omitted, creates under scene root. Examples: Canvas UUID for UI elements, Scene root UUID for game objects.'
                        },
                        nodeType: {
                            type: 'string',
                            enum: ['Node', '2DNode', '3DNode'],
                            description: 'Node type (for create)',
                            default: 'Node'
                        },
                        components: {
                            type: 'array',
                            items: { type: 'string' },
                            description: 'Component types to attach (create action). Common combinations: ["cc.Sprite"] for images, ["cc.Label"] for text, ["cc.Button", "cc.Sprite"] for clickable images. Format: ["cc.ComponentName"]'
                        },
                        assetUuid: {
                            type: 'string',
                            description: 'Prefab asset UUID for instantiation (create action). Prefer using assetPath (db:// path) instead. If using UUID, get it from asset_query first — NEVER guess.'
                        },
                        assetPath: {
                            type: 'string',
                            description: '(Recommended over assetUuid) Prefab asset path for instantiation (create action). Examples: "db://assets/prefabs/Player.prefab", "db://assets/ui/MenuPanel.prefab". System resolves path to UUID automatically.'
                        },
                        unlinkPrefab: {
                            type: 'boolean',
                            description: 'Unlink from prefab after creation',
                            default: false
                        },
                        initialTransform: {
                            type: 'object',
                            properties: {
                                position: {
                                    type: 'object',
                                    properties: {
                                        x: { type: 'number' },
                                        y: { type: 'number' },
                                        z: { type: 'number' }
                                    }
                                },
                                rotation: {
                                    type: 'object',
                                    properties: {
                                        x: { type: 'number' },
                                        y: { type: 'number' },
                                        z: { type: 'number' }
                                    }
                                },
                                scale: {
                                    type: 'object',
                                    properties: {
                                        x: { type: 'number' },
                                        y: { type: 'number' },
                                        z: { type: 'number' }
                                    }
                                }
                            },
                            description: 'Initial transform (for create)'
                        },
                        // Delete parameters
                        uuid: {
                            type: 'string',
                            description: 'Target node UUID for deletion (REQUIRED for delete action). WORKFLOW: Use node_query to find UUID first. WARNING: Deletes node and all children permanently. Format: "12345678-abcd-1234-5678-123456789abc"'
                        }
                    },
                    required: ['action']
                }
            },

            // 3. Node Transform - Properties and transformation
            {
                name: 'node_transform',
                description: 'MODIFY NODE PROPERTIES: Use this to change node name, visibility, position, rotation, scale, or other properties. Automatically handles 2D/3D differences. ALWAYS provide uuid (get from node_query first).',
                inputSchema: {
                    type: 'object',
                    properties: {
                        uuid: {
                            type: 'string',
                            description: 'REQUIRED: UUID of node to modify. Get this from node_query first! Without UUID, cannot modify node.'
                        },
                        name: {
                            type: 'string',
                            description: 'Change node name. Example: "PlayerSprite" → "EnemySprite"'
                        },
                        active: {
                            type: 'boolean',
                            description: 'Show/hide node. true = visible, false = hidden. Hidden nodes and their children don\'t render'
                        },
                        layer: {
                            type: 'number',
                            description: 'Node layer'
                        },
                        mobility: {
                            type: 'number',
                            description: 'Node mobility setting'
                        },
                        position: {
                            type: 'object',
                            properties: {
                                x: { type: 'number' },
                                y: { type: 'number' },
                                z: { type: 'number', description: 'Z coordinate (ignored for 2D nodes)' }
                            },
                            description: 'Set node position {x, y, z}. For 2D nodes: only x,y matter (z auto-set to 0). Example: {x: 100, y: 200}'
                        },
                        rotation: {
                            type: 'object',
                            properties: {
                                x: { type: 'number', description: 'X rotation (ignored for 2D nodes)' },
                                y: { type: 'number', description: 'Y rotation (ignored for 2D nodes)' },
                                z: { type: 'number', description: 'Z rotation (main axis for 2D nodes)' }
                            },
                            description: 'Set node rotation {x, y, z} in degrees. For 2D nodes: only z matters (x,y ignored). Example 2D: {z: 45}, 3D: {x: 30, y: 45, z: 0}'
                        },
                        scale: {
                            type: 'object',
                            properties: {
                                x: { type: 'number' },
                                y: { type: 'number' },
                                z: { type: 'number', description: 'Z scale (usually 1 for 2D nodes)' }
                            },
                            description: 'Set node scale {x, y, z}. For 2D nodes: z typically stays 1. Example: {x: 2, y: 2} doubles size'
                        },
                        customProperties: {
                            type: 'object',
                            description: 'Other properties as key-value pairs'
                        }
                    },
                    required: ['uuid']
                }
            },

            // 4. Node Hierarchy - Parent-child operations
            {
                name: 'node_hierarchy',
                description: 'MOVE OR COPY NODES: Use this to change node parent (move in hierarchy) or duplicate nodes. For move: changes which node is the parent. For duplicate: creates a copy of the node.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        action: {
                            type: 'string',
                            enum: ['move', 'duplicate'],
                            description: 'Choose action: "move" = change node\'s parent | "duplicate" = create a copy of node'
                        },
                        // Move parameters
                        nodeUuid: {
                            type: 'string',
                            description: 'UUID of node to move. Use with action="move". Get UUID from node_query first!'
                        },
                        newParentUuid: {
                            type: 'string',
                            description: 'UUID of new parent node. Use with action="move". The node will become a child of this parent'
                        },
                        siblingIndex: {
                            type: 'number',
                            description: 'Sibling index in new parent',
                            default: -1
                        },
                        // Duplicate parameters
                        uuid: {
                            type: 'string',
                            description: 'UUID of node to copy. Use with action="duplicate". Creates an exact copy with new UUID'
                        },
                        includeChildren: {
                            type: 'boolean',
                            description: 'Include children when duplicating',
                            default: true
                        }
                    },
                    required: ['action']
                }
            },

            // 5. Node Clipboard Operations - Copy, paste, cut
            {
                name: 'node_clipboard',
                description: 'CLIPBOARD OPERATIONS: Copy, paste, cut nodes and manage node clipboard operations. Use this for duplicating and moving nodes within the scene hierarchy.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        action: {
                            type: 'string',
                            enum: ['copy', 'paste', 'cut'],
                            description: 'Action: "copy" = copy nodes to clipboard | "paste" = paste nodes from clipboard to target parent | "cut" = cut nodes (copy + mark for move)'
                        },
                        // For copy and cut actions
                        uuids: {
                            type: ['string', 'array'],
                            items: { type: 'string' },
                            description: 'Node UUID(s) to copy or cut. Can be a single string UUID or array of UUIDs. Get UUIDs from node_query tool first!'
                        },
                        // For paste action
                        target: {
                            type: 'string',
                            description: 'Target parent node UUID for paste operation. The copied/cut nodes will become children of this node.'
                        },
                        keepWorldTransform: {
                            type: 'boolean',
                            description: 'Preserve world coordinates when pasting (paste action only). true = keep world position, false = use local position',
                            default: false
                        }
                    },
                    required: ['action']
                }
            },

            // 6. Node Property Management - Reset properties
            {
                name: 'node_property_management',
                description: 'PROPERTY MANAGEMENT: Reset node properties, transform values, or component settings to defaults. Use this to restore original values and clean up modifications.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        action: {
                            type: 'string',
                            enum: ['reset_property', 'reset_transform', 'reset_component'],
                            description: 'Action: "reset_property" = reset specific node property | "reset_transform" = reset position/rotation/scale | "reset_component" = reset component to defaults'
                        },
                        // For reset_property and reset_transform actions
                        uuid: {
                            type: 'string',
                            description: 'Node UUID for reset_property/reset_transform actions, or Component UUID for reset_component action. Get UUID from appropriate query tools.'
                        },
                        // For reset_property action only
                        path: {
                            type: 'string',
                            description: 'Property path to reset (reset_property action only). Examples: "position", "rotation", "scale", "active", "layer"'
                        }
                    },
                    required: ['action', 'uuid']
                }
            },

            // 7. Node Array Management - Move or remove array elements
            {
                name: 'node_array_management',
                description: 'ARRAY MANAGEMENT: Move or remove elements in node array properties like component lists. Use this for reordering components or removing array items.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        action: {
                            type: 'string',
                            enum: ['move_element', 'remove_element'],
                            description: 'Action: "move_element" = change array element position | "remove_element" = delete array element at index'
                        },
                        uuid: {
                            type: 'string',
                            description: 'Node UUID that contains the array property. Get UUID from node_query tool.'
                        },
                        path: {
                            type: 'string',
                            description: 'Array property path. Common examples: "__comps__" (components), "children" (child nodes)'
                        },
                        index: {
                            type: 'number',
                            description: 'Target array index to operate on. 0-based indexing (remove_element action only)'
                        },
                        // For move_element action
                        target: {
                            type: 'number',
                            description: 'Original index of element to move (move_element action only)'
                        },
                        offset: {
                            type: 'number',
                            description: 'Position offset to move by (move_element action only). Positive = move down, negative = move up'
                        }
                    },
                    required: ['action', 'uuid', 'path']
                }
            },

            // 8. Node Script Management - Attach/remove custom scripts
            {
                name: 'node_script_management',
                description: 'NODE SCRIPT MANAGEMENT: Attach or remove custom TypeScript/JavaScript components to/from nodes. WORKFLOW: 1) Use \"attach\" with scriptPath → response includes assignableProperties listing public properties needing assignment, 2) Use set_component_property to assign nodes/spriteFrames/prefabs/assets to those script properties (do NOT write runtime code for this), 3) Use \"remove\" with scriptCid to detach. Scripts are node-based components with UUID-format CIDs.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        action: {
                            type: 'string',
                            enum: ['attach', 'remove'],
                            description: 'Script operation: \"attach\" = add custom script to node (requires nodeUuid+scriptPath) | \"remove\" = detach script from node (requires nodeUuid+scriptCid from component_query)'
                        },
                        nodeUuid: {
                            type: 'string',
                            description: 'Target node UUID (REQUIRED). Get from node_query tool first. Format: \"12345678-abcd-1234-5678-123456789abc\". Script will be attached to/removed from this node.'
                        },
                        scriptPath: {
                            type: 'string',
                            description: 'Script file path (REQUIRED for attach action). Must be valid Cocos asset path. Examples: \"db://assets/scripts/PlayerController.ts\", \"db://assets/game/GameManager.js\". Use asset_query to find script paths.'
                        },
                        scriptCid: {
                            type: 'string',
                            description: 'Script component ID (REQUIRED for remove action). UUID-like format from component_query list. Example: \"9b4a7ueT9xD6aRE+AlOusy1\". Cannot remove script without exact CID - use component_query from component-tools first!'
                        }
                    },
                    required: ['action', 'nodeUuid']
                }
            }
        ];
    }

    async execute(toolName: string, args: any): Promise<ToolResponse> {

        try {
            switch (toolName) {
                case 'node_query':
                    return await this.handleNodeQuery(args);
                case 'node_lifecycle':
                    return await this.handleNodeLifecycle(args);
                case 'node_transform':
                    return await this.handleNodeTransform(args);
                case 'node_hierarchy':
                    return await this.handleNodeHierarchy(args);
                case 'node_clipboard':
                    return await this.handleNodeClipboard(args);
                case 'node_property_management':
                    return await this.handleNodePropertyManagement(args);
                case 'node_array_management':
                    return await this.handleNodeArrayManagement(args);
                case 'node_script_management':
                    return await this.handleNodeScriptManagement(args);
                default:
                    return { success: false, error: 'Unknown tool: ' + toolName };
            }
        } catch (error) {
            console.error(`[NodeTools] Error in ${toolName}:`, error);
            return {
                success: false,
                error: error instanceof Error ? error.message : String(error)
            };
        }
    }

    private async handleNodeQuery(args: any): Promise<ToolResponse> {
        const { action } = args;

        switch (action) {
            case 'info':
                if (!args.uuid) {
                    return { success: false, error: 'UUID required for info action' };
                }
                return await this.getNodeInfo(args.uuid);

            case 'find':
                if (!args.pattern) {
                    return { success: false, error: 'Pattern required for find action' };
                }
                return await this.findNodes(args.pattern, args.exactMatch);

            case 'find_by_name':
                if (!args.name) {
                    return { success: false, error: 'Name required for find_by_name action' };
                }
                return await this.findNodeByName(args.name);

            case 'list_all':
                return await this.getAllNodes();

            case 'detect_type':
                if (!args.uuid) {
                    return { success: false, error: 'UUID required for detect_type action' };
                }
                return await this.detectNodeType(args.uuid);

            case 'tree':
                return await this.getNodeTree(args.uuid, args.maxDepth || 10);

            default:
                return { success: false, error: `Unknown query action: ${action}` };
        }
    }

    private async handleNodeLifecycle(args: any): Promise<ToolResponse> {
        const { action } = args;

        switch (action) {
            case 'create':
                if (!args.name) {
                    return { success: false, error: 'Name required for create action' };
                }
                return await this.createNode(args);

            case 'delete':
                if (!args.uuid) {
                    return { success: false, error: 'UUID required for delete action' };
                }
                return await this.deleteNode(args.uuid);

            default:
                return { success: false, error: `Unknown lifecycle action: ${action}` };
        }
    }

    private async handleNodeTransform(args: any): Promise<ToolResponse> {
        if (!args.uuid) {
            return { success: false, error: 'UUID required for transform operations' };
        }
        return await this.setNodeProperties(args.uuid, args);
    }

    private async handleNodeHierarchy(args: any): Promise<ToolResponse> {
        const { action } = args;

        switch (action) {
            case 'move':
                if (!args.nodeUuid || !args.newParentUuid) {
                    return { success: false, error: 'nodeUuid and newParentUuid required for move action' };
                }
                return await this.moveNode(args.nodeUuid, args.newParentUuid, args.siblingIndex);

            case 'duplicate':
                if (!args.uuid) {
                    return { success: false, error: 'UUID required for duplicate action' };
                }
                return await this.duplicateNode(args.uuid, args.includeChildren);

            default:
                return { success: false, error: `Unknown hierarchy action: ${action}` };
        }
    }

    private async handleNodeClipboard(args: any): Promise<ToolResponse> {
        const { action } = args;

        switch (action) {
            case 'copy':
                return await this.copyNode(args.uuids);
            case 'paste':
                return await this.pasteNode(args.target, args.uuids, args.keepWorldTransform);
            case 'cut':
                return await this.cutNode(args.uuids);
            default:
                return { success: false, error: `Unknown clipboard action: ${action}` };
        }
    }

    private async handleNodePropertyManagement(args: any): Promise<ToolResponse> {
        const { action } = args;

        switch (action) {
            case 'reset_property':
                return await this.resetNodeProperty(args.uuid, args.path);
            case 'reset_transform':
                return await this.resetNodeTransform(args.uuid);
            case 'reset_component':
                return await this.resetComponent(args.uuid);
            default:
                return { success: false, error: `Unknown property management action: ${action}` };
        }
    }

    private async handleNodeArrayManagement(args: any): Promise<ToolResponse> {
        const { action } = args;

        switch (action) {
            case 'move_element':
                return await this.moveArrayElement(args.uuid, args.path, args.target, args.offset);
            case 'remove_element':
                return await this.removeArrayElement(args.uuid, args.path, args.index);
            default:
                return { success: false, error: `Unknown array management action: ${action}` };
        }
    }

    // Implementation methods
    private async createNode(args: any): Promise<ToolResponse> {
        return new Promise(async (resolve) => {
            try {
                let targetParentUuid = args.parentUuid;

                // If no parent UUID provided, get scene root
                if (!targetParentUuid) {
                    try {
                        const sceneInfo = await Editor.Message.request('scene', 'query-node-tree');
                        if (sceneInfo && typeof sceneInfo === 'object' && !Array.isArray(sceneInfo) && Object.prototype.hasOwnProperty.call(sceneInfo, 'uuid')) {
                            targetParentUuid = (sceneInfo as any).uuid;
                            console.log(`No parent specified, using scene root: ${targetParentUuid}`);
                        } else if (Array.isArray(sceneInfo) && sceneInfo.length > 0 && sceneInfo[0].uuid) {
                            targetParentUuid = sceneInfo[0].uuid;
                            console.log(`No parent specified, using scene root: ${targetParentUuid}`);
                        } else {
                            const currentScene = await Editor.Message.request('scene', 'query-current-scene');
                            if (currentScene && currentScene.uuid) {
                                targetParentUuid = currentScene.uuid;
                            }
                        }
                    } catch (err) {
                        console.warn('Failed to get scene root, will use default behavior');
                    }
                }

                // Resolve built-in prefab type (e.g. type:"ScrollView" → assetUuid)
                let finalAssetUuid = args.assetUuid;
                if (args.type && !finalAssetUuid) {
                    const prefabUuid = getBuiltinPrefabUuid(args.type);
                    if (prefabUuid) {
                        finalAssetUuid = prefabUuid;
                        // Built-in prefabs should be unlinked to avoid prefab instance coupling
                        args.unlinkPrefab = true;
                        MCPLogger.info('NodeTools', `Resolved type "${args.type}" to built-in prefab UUID: ${prefabUuid}`);
                    } else {
                        MCPLogger.warn('NodeTools', `Unknown built-in type "${args.type}", creating plain node`);
                    }
                }

                // Resolve asset reference (path or UUID) using centralized resolver
                if (args.assetPath && typeof args.assetPath === 'string') {
                    // Only resolve db:// paths through the resolver; raw UUIDs (e.g. built-in prefabs)
                    // may not exist in the project asset-db and should be passed through directly.
                    const ref = await resolveAssetRef(args.assetPath, 'prefab');
                    if (ref.error) {
                        resolve({ success: false, error: ref.error });
                        return;
                    }
                    finalAssetUuid = ref.uuid;
                }

                // Build create-node options
                const createNodeOptions: any = {
                    name: args.name
                };

                if (targetParentUuid) {
                    createNodeOptions.parent = targetParentUuid;
                }

                if (finalAssetUuid) {
                    createNodeOptions.assetUuid = finalAssetUuid;
                    if (args.unlinkPrefab) {
                        createNodeOptions.unlinkPrefab = true;
                    }
                }

                if (args.components && args.components.length > 0) {
                    createNodeOptions.components = args.components;
                } else if (args.nodeType && args.nodeType !== 'Node' && !finalAssetUuid) {
                    createNodeOptions.components = [args.nodeType];
                }

                if (args.keepWorldTransform) {
                    createNodeOptions.keepWorldTransform = true;
                }

                console.log('Creating node with options:', createNodeOptions);

                // Create node
                const nodeUuid = await Editor.Message.request('scene', 'create-node', createNodeOptions);
                const uuid = Array.isArray(nodeUuid) ? nodeUuid[0] : nodeUuid;

                // Handle sibling index
                if (args.siblingIndex !== undefined && args.siblingIndex >= 0 && uuid && targetParentUuid) {
                    try {
                        await new Promise(resolve => setTimeout(resolve, 100));
                        await Editor.Message.request('scene', 'set-parent', {
                            parent: targetParentUuid,
                            uuids: [uuid],
                            keepWorldTransform: args.keepWorldTransform || false
                        });
                    } catch (err) {
                        console.warn('Failed to set sibling index:', err);
                    }
                }

                // Add components if provided
                if (args.components && args.components.length > 0 && uuid) {
                    try {
                        await new Promise(resolve => setTimeout(resolve, 100));
                        for (const componentType of args.components) {
                            try {
                                const result = await this.componentTools.execute('add_component', {
                                    nodeUuid: uuid,
                                    componentType: componentType
                                });
                                if (result.success) {
                                    console.log(`Component ${componentType} added successfully`);
                                } else {
                                    console.warn(`Failed to add component ${componentType}:`, result.error);
                                }
                            } catch (err) {
                                console.warn(`Failed to add component ${componentType}:`, err);
                            }
                        }
                    } catch (err) {
                        console.warn('Failed to add components:', err);
                    }
                }

                // Set initial transform if provided
                if (args.initialTransform && uuid) {
                    try {
                        await new Promise(resolve => setTimeout(resolve, 150));
                        await this.setNodeTransform({
                            uuid: uuid,
                            position: args.initialTransform.position,
                            rotation: args.initialTransform.rotation,
                            scale: args.initialTransform.scale
                        });
                        console.log('Initial transform applied successfully');
                    } catch (err) {
                        console.warn('Failed to set initial transform:', err);
                    }
                }

                // Get created node info for verification
                let verificationData: any = null;
                try {
                    const nodeInfo = await this.getNodeInfo(uuid);
                    if (nodeInfo.success) {
                        verificationData = {
                            nodeInfo: nodeInfo.data,
                            creationDetails: {
                                parentUuid: targetParentUuid,
                                nodeType: args.nodeType || 'Node',
                                fromAsset: !!finalAssetUuid,
                                assetUuid: finalAssetUuid,
                                assetPath: args.assetPath,
                                timestamp: new Date().toISOString()
                            }
                        };
                    }
                } catch (err) {
                    console.warn('Failed to get verification data:', err);
                }

                const successMessage = finalAssetUuid
                    ? `Node '${args.name}' instantiated from asset successfully`
                    : `Node '${args.name}' created successfully`;

                resolve({
                    success: true,
                    data: {
                        uuid: uuid,
                        name: args.name,
                        parentUuid: targetParentUuid,
                        nodeType: args.nodeType || 'Node',
                        fromAsset: !!finalAssetUuid,
                        assetUuid: finalAssetUuid,
                        message: successMessage
                    },
                    verificationData: verificationData
                });

            } catch (err: any) {
                resolve({
                    success: false,
                    error: `Failed to create node: ${err.message}`
                });
            }
        });
    }

    private async getNodeInfo(uuid: string): Promise<ToolResponse> {
        return new Promise((resolve) => {
            Editor.Message.request('scene', 'query-node', uuid).then((nodeData: any) => {
                if (!nodeData) {
                    resolve({
                        success: false,
                        error: 'Node not found or invalid response'
                    });
                    return;
                }

                const components = (nodeData.__comps__ || []).map((comp: any) => ({
                    type: comp.__type__ || comp.cid || comp.type || 'Unknown',
                    enabled: comp.enabled !== undefined ? comp.enabled : true
                }));

                // Auto-detect 2D node: has UITransform component
                const is2D = components.some((c: any) => c.type === 'cc.UITransform');
                const pos = nodeData.position?.value || { x: 0, y: 0, z: 0 };
                const rot = nodeData.rotation?.value || { x: 0, y: 0, z: 0 };
                const scl = nodeData.scale?.value || { x: 1, y: 1, z: 1 };

                const info: any = {
                    uuid: nodeData.uuid?.value || uuid,
                    name: nodeData.name?.value || 'Unknown',
                    active: nodeData.active?.value !== undefined ? nodeData.active.value : true,
                    position: is2D ? { x: pos.x, y: pos.y } : pos,
                    rotation: is2D ? (rot.z || 0) : rot,
                    scale: is2D ? { x: scl.x, y: scl.y } : scl,
                    parent: nodeData.parent?.value?.uuid || null,
                    children: nodeData.children || [],
                    components,
                    layer: nodeData.layer?.value || 1073741824,
                    is2D
                };

                // Only include mobility for 3D nodes
                if (!is2D) {
                    info.mobility = nodeData.mobility?.value || 0;
                }

                resolve({ success: true, data: info });
            }).catch((err: Error) => {
                resolve({ success: false, error: err.message });
            });
        });
    }

    private async findNodes(pattern: string, exactMatch = false): Promise<ToolResponse> {
        const result = await this.getAllNodes();
        if (!result.success) return result;
        const needle = pattern.toLowerCase();
        const matches = result.data.nodes.filter((node: any) =>
            exactMatch ? node.name === pattern : node.name.toLowerCase().includes(needle));
        return { success: true, data: matches.map(({ uuid, name, path }: any) => ({ uuid, name, path })) };
    }

    private async findNodeByName(name: string): Promise<ToolResponse> {
        const result = await this.findNodes(name, true);
        if (!result.success) return result;
        return result.data.length > 0
            ? { success: true, data: result.data[0] }
            : { success: false, error: 'Node not found: ' + name };
    }

    private async getAllNodes(): Promise<ToolResponse> {
        try {
            const tree = await Editor.Message.request('scene', 'query-node-tree');
            if (!tree) return { success: false, error: 'No active scene.' };
            const nodes: any[] = [];
            // Creator returns child dumps without parent pointers. Build paths during descent.
            const visit = (node: any, parent: string) => {
                const name = String(node.name?.value ?? node.name ?? '');
                const path = parent ? parent + '/' + name : name;
                nodes.push({ uuid: node.uuid?.value ?? node.uuid, name, type: node.type, active: node.active, path });
                for (const child of node.children || []) visit(child, path);
            };
            for (const root of Array.isArray(tree) ? tree : [tree]) visit(root, '');
            return { success: true, data: { totalNodes: nodes.length, nodes } };
        } catch (err: any) {
            return { success: false, error: err.message };
        }
    }

    private async setNodeProperties(uuid: string, args: any): Promise<ToolResponse> {
        return new Promise(async (resolve) => {
            const { name, active, layer, mobility, position, rotation, scale, customProperties } = args;
            const updatePromises: Promise<any>[] = [];
            const updates: string[] = [];
            const warnings: string[] = [];

            try {
                // Get node info to determine 2D/3D
                let is2DNode = false;
                let nodeInfo: any = null;

                if (position || rotation || scale) {
                    const nodeInfoResponse = await this.getNodeInfo(uuid);
                    if (!nodeInfoResponse.success || !nodeInfoResponse.data) {
                        resolve({ success: false, error: 'Failed to get node information' });
                        return;
                    }
                    nodeInfo = nodeInfoResponse.data;
                    is2DNode = this.is2DNode(nodeInfo);
                }

                // Handle general properties
                if (name !== undefined) {
                    updatePromises.push(
                        Editor.Message.request('scene', 'set-property', {
                            uuid: uuid,
                            path: 'name',
                            dump: { value: name }
                        })
                    );
                    updates.push('name');
                }

                if (active !== undefined) {
                    updatePromises.push(
                        Editor.Message.request('scene', 'set-property', {
                            uuid: uuid,
                            path: 'active',
                            dump: { value: active }
                        })
                    );
                    updates.push('active');
                }

                if (layer !== undefined) {
                    updatePromises.push(
                        Editor.Message.request('scene', 'set-property', {
                            uuid: uuid,
                            path: 'layer',
                            dump: { value: layer }
                        })
                    );
                    updates.push('layer');
                }

                if (mobility !== undefined) {
                    updatePromises.push(
                        Editor.Message.request('scene', 'set-property', {
                            uuid: uuid,
                            path: 'mobility',
                            dump: { value: mobility }
                        })
                    );
                    updates.push('mobility');
                }

                // Handle transform properties (type annotation required for 3.7 compat)
                if (position) {
                    const normalizedPosition = this.normalizeTransformValue(position, 'position', is2DNode);
                    if (normalizedPosition.warning) {
                        warnings.push(normalizedPosition.warning);
                    }

                    updatePromises.push(
                        Editor.Message.request('scene', 'set-property', {
                            uuid: uuid,
                            path: 'position',
                            dump: { type: 'cc.Vec3', value: normalizedPosition.value }
                        })
                    );
                    updates.push('position');
                }

                if (rotation) {
                    const normalizedRotation = this.normalizeTransformValue(rotation, 'rotation', is2DNode);
                    if (normalizedRotation.warning) {
                        warnings.push(normalizedRotation.warning);
                    }

                    updatePromises.push(
                        Editor.Message.request('scene', 'set-property', {
                            uuid: uuid,
                            path: 'rotation',
                            dump: { type: 'cc.Vec3', value: normalizedRotation.value }
                        })
                    );
                    updates.push('rotation');
                }

                if (scale) {
                    const normalizedScale = this.normalizeTransformValue(scale, 'scale', is2DNode);
                    if (normalizedScale.warning) {
                        warnings.push(normalizedScale.warning);
                    }

                    updatePromises.push(
                        Editor.Message.request('scene', 'set-property', {
                            uuid: uuid,
                            path: 'scale',
                            dump: { type: 'cc.Vec3', value: normalizedScale.value }
                        })
                    );
                    updates.push('scale');
                }

                // Handle custom properties
                if (customProperties && typeof customProperties === 'object') {
                    for (const [property, value] of Object.entries(customProperties)) {
                        updatePromises.push(
                            Editor.Message.request('scene', 'set-property', {
                                uuid: uuid,
                                path: property,
                                dump: { value: value as any }
                            })
                        );
                        updates.push(property);
                    }
                }

                if (updatePromises.length === 0) {
                    resolve({
                        success: false,
                        error: 'No properties provided to update'
                    });
                    return;
                }

                // Execute all updates
                await Promise.all(updatePromises);

                resolve({
                    success: true,
                    message: `✅ Updated ${updates.length} properties`,
                    data: {
                        nodeUuid: uuid,
                        updatedProperties: updates,
                        warnings: warnings.length > 0 ? warnings : undefined
                    }
                });

            } catch (err: any) {
                resolve({
                    success: false,
                    error: `Failed to set node properties: ${err.message}`
                });
            }
        });
    }

    private async setNodeTransform(args: any): Promise<ToolResponse> {
        return new Promise(async (resolve) => {
            const { uuid, position, rotation, scale } = args;
            const updatePromises: Promise<any>[] = [];
            const updates: string[] = [];
            const warnings: string[] = [];

            try {
                // Get node info to determine 2D/3D
                const nodeInfoResponse = await this.getNodeInfo(uuid);
                if (!nodeInfoResponse.success || !nodeInfoResponse.data) {
                    resolve({ success: false, error: 'Failed to get node information' });
                    return;
                }

                const nodeInfo = nodeInfoResponse.data;
                const is2DNode = this.is2DNode(nodeInfo);

                if (position) {
                    const normalizedPosition = this.normalizeTransformValue(position, 'position', is2DNode);
                    if (normalizedPosition.warning) {
                        warnings.push(normalizedPosition.warning);
                    }

                    updatePromises.push(
                        Editor.Message.request('scene', 'set-property', {
                            uuid: uuid,
                            path: 'position',
                            dump: { type: 'cc.Vec3', value: normalizedPosition.value }
                        })
                    );
                    updates.push('position');
                }

                if (rotation) {
                    const normalizedRotation = this.normalizeTransformValue(rotation, 'rotation', is2DNode);
                    if (normalizedRotation.warning) {
                        warnings.push(normalizedRotation.warning);
                    }

                    updatePromises.push(
                        Editor.Message.request('scene', 'set-property', {
                            uuid: uuid,
                            path: 'rotation',
                            dump: { type: 'cc.Vec3', value: normalizedRotation.value }
                        })
                    );
                    updates.push('rotation');
                }

                if (scale) {
                    const normalizedScale = this.normalizeTransformValue(scale, 'scale', is2DNode);
                    if (normalizedScale.warning) {
                        warnings.push(normalizedScale.warning);
                    }

                    updatePromises.push(
                        Editor.Message.request('scene', 'set-property', {
                            uuid: uuid,
                            path: 'scale',
                            dump: { type: 'cc.Vec3', value: normalizedScale.value }
                        })
                    );
                    updates.push('scale');
                }

                if (updatePromises.length === 0) {
                    resolve({ success: false, error: 'No transform properties specified' });
                    return;
                }

                await Promise.all(updatePromises);

                const response: any = {
                    success: true,
                    message: `✅ Transform updated: ${updates.join(', ')} ${is2DNode ? '(2D)' : '(3D)'}`,
                    data: {
                        nodeUuid: uuid,
                        nodeType: is2DNode ? '2D' : '3D',
                        appliedChanges: updates
                    }
                };

                if (warnings.length > 0) {
                    response.warning = warnings.join('; ');
                }

                resolve(response);

            } catch (err: any) {
                resolve({
                    success: false,
                    error: `Failed to update transform: ${err.message}`
                });
            }
        });
    }

    private is2DNode(nodeInfo: any): boolean {
        // Fast path: if getNodeInfo already set is2D
        if (nodeInfo.is2D !== undefined) return nodeInfo.is2D;

        const components = nodeInfo.components || [];

        // Check for 2D components (UITransform is the most reliable indicator)
        const has2DComponents = components.some((comp: any) =>
            comp.type && (
                comp.type.includes('cc.UITransform') ||
                comp.type.includes('cc.Sprite') ||
                comp.type.includes('cc.Label') ||
                comp.type.includes('cc.Button') ||
                comp.type.includes('cc.Layout') ||
                comp.type.includes('cc.Widget') ||
                comp.type.includes('cc.Mask') ||
                comp.type.includes('cc.Graphics')
            )
        );

        if (has2DComponents) {
            return true;
        }

        // Check for 3D components
        const has3DComponents = components.some((comp: any) =>
            comp.type && (
                comp.type.includes('cc.MeshRenderer') ||
                comp.type.includes('cc.Camera') ||
                comp.type.includes('cc.Light') ||
                comp.type.includes('cc.DirectionalLight') ||
                comp.type.includes('cc.PointLight') ||
                comp.type.includes('cc.SpotLight')
            )
        );

        if (has3DComponents) {
            return false;
        }

        // Default heuristic
        const position = nodeInfo.position;
        if (position && Math.abs(position.z) < 0.001) {
            return true;
        }

        return false;
    }

    private normalizeTransformValue(value: any, type: 'position' | 'rotation' | 'scale', is2D: boolean): { value: any, warning?: string } {
        // Accept number for 2D rotation (e.g. rotation: 45)
        if (type === 'rotation' && typeof value === 'number') {
            return { value: { x: 0, y: 0, z: value } };
        }
        const result = { ...value };
        let warning: string | undefined;

        if (is2D) {
            switch (type) {
                case 'position':
                    if (value.z !== undefined && Math.abs(value.z) > 0.001) {
                        warning = `2D node: z position (${value.z}) ignored, set to 0`;
                        result.z = 0;
                    } else if (value.z === undefined) {
                        result.z = 0;
                    }
                    break;

                case 'rotation':
                    if ((value.x !== undefined && Math.abs(value.x) > 0.001) ||
                        (value.y !== undefined && Math.abs(value.y) > 0.001)) {
                        warning = `2D node: x,y rotations ignored, only z rotation applied`;
                        result.x = 0;
                        result.y = 0;
                    } else {
                        result.x = result.x || 0;
                        result.y = result.y || 0;
                    }
                    result.z = result.z || 0;
                    break;

                case 'scale':
                    if (value.z === undefined) {
                        result.z = 1;
                    }
                    break;
            }
        } else {
            // 3D node
            result.x = result.x !== undefined ? result.x : (type === 'scale' ? 1 : 0);
            result.y = result.y !== undefined ? result.y : (type === 'scale' ? 1 : 0);
            result.z = result.z !== undefined ? result.z : (type === 'scale' ? 1 : 0);
        }

        return { value: result, warning };
    }

    private async deleteNode(uuid: string): Promise<ToolResponse> {
        return new Promise((resolve) => {
            Editor.Message.request('scene', 'remove-node', { uuid: uuid }).then(() => {
                resolve({
                    success: true,
                    message: '✅ Node deleted'
                });
            }).catch((err: Error) => {
                resolve({ success: false, error: err.message });
            });
        });
    }

    private async moveNode(nodeUuid: string, newParentUuid: string, siblingIndex: number = -1): Promise<ToolResponse> {
        return new Promise(async (resolve) => {
            try {
                // Detect same-parent reorder scenario
                let currentParentUuid: string | null = null;
                try {
                    const dump = await Editor.Message.request('scene', 'query-node', nodeUuid);
                    // 同上：parent 是 {value:{uuid}} 包装引用。此处误当字符串会让
                    // isSameParentReorder 永远为 false，同父重排白白走一遍 set-parent。
                    const parentRef: any = dump && dump.parent;
                    currentParentUuid = parentRef?.value?.uuid || parentRef?.uuid
                        || (typeof parentRef === 'string' ? parentRef : null);
                } catch (_) { /* ignore */ }

                const isSameParentReorder = currentParentUuid && currentParentUuid === newParentUuid && siblingIndex >= 0;

                if (isSameParentReorder) {
                    // Same-parent reorder: skip set-parent, just set sibling index
                    const reorderOk = await this.setSiblingIndex(nodeUuid, siblingIndex);
                    if (reorderOk) {
                        resolve({
                            success: true,
                            message: `✅ Node reordered to sibling index ${siblingIndex}`
                        });
                    } else {
                        resolve({
                            success: false,
                            error: `Reorder failed: could not set sibling index ${siblingIndex}. Cocos Editor API does not support setSiblingIndex directly. Workaround: move the node to a temp parent first, then move back with the desired index.`
                        });
                    }
                    return;
                }

                // Normal cross-parent move
                MCPLogger.info('NodeTools', `moveNode: moving ${nodeUuid} to parent ${newParentUuid}`);
                await Editor.Message.request('scene', 'set-parent', {
                    parent: newParentUuid,
                    uuids: [nodeUuid],
                    keepWorldTransform: false
                });

                // Verify reparenting with retry logic
                const maxRetries = 2;
                const retryDelays = [100, 200];
                let verified = false;
                let actualParent: string | null = null;

                for (let attempt = 0; attempt <= maxRetries; attempt++) {
                    await reparentDelay(attempt === 0 ? 100 : retryDelays[attempt - 1]);
                    try {
                        const verifyDump = await Editor.Message.request('scene', 'query-node', nodeUuid);
                        // query-node returns parent as a wrapped reference {value:{uuid}}, NOT a plain
                        // string — reading verifyDump.parent directly yields an object, so the compare
                        // below always failed and the move was wrongly reported as unverified (the actual
                        // reparent had succeeded). Extract the uuid like queryNode() does (see ~L794).
                        actualParent = verifyDump?.parent?.value?.uuid || verifyDump?.parent?.uuid || null;
                        if (actualParent === newParentUuid) {
                            verified = true;
                            MCPLogger.info('NodeTools', `moveNode: parent verified on attempt ${attempt + 1}`);
                            break;
                        }
                        MCPLogger.warn('NodeTools', `moveNode: parent mismatch on attempt ${attempt + 1} — expected ${newParentUuid}, got ${actualParent}`);
                        if (attempt < maxRetries) {
                            // Retry set-parent
                            MCPLogger.info('NodeTools', `moveNode: retrying set-parent (attempt ${attempt + 2})`);
                            await Editor.Message.request('scene', 'set-parent', {
                                parent: newParentUuid,
                                uuids: [nodeUuid],
                                keepWorldTransform: false
                            });
                        }
                    } catch (verifyErr: any) {
                        MCPLogger.warn('NodeTools', `moveNode: verification query failed: ${verifyErr.message}`);
                    }
                }

                if (!verified) {
                    console.log(`[NodeTools] moveNode: reparent verification FAILED after ${maxRetries + 1} attempts. Expected parent: ${newParentUuid}, actual: ${actualParent}`);
                    resolve({
                        success: false,
                        error: `Reparent verification failed after ${maxRetries + 1} attempts. Expected parent: ${newParentUuid}, actual: ${actualParent}. The node may still be under its original parent.`
                    });
                    return;
                }

                // Apply sibling index if specified
                if (siblingIndex >= 0) {
                    await this.setSiblingIndex(nodeUuid, siblingIndex);
                }

                resolve({
                    success: true,
                    message: `✅ Node moved${siblingIndex >= 0 ? ` to index ${siblingIndex}` : ''}`,
                    data: { verified: true, parentUuid: newParentUuid }
                });
            } catch (err: any) {
                console.log(`[NodeTools] moveNode error: ${err.message}`);
                resolve({ success: false, error: err.message });
            }
        });
    }

    /**
     * Try to set a node's sibling index using multiple strategies.
     * Returns true if any strategy succeeded.
     */
    private async setSiblingIndex(nodeUuid: string, siblingIndex: number): Promise<boolean> {
        // 三个策略都可能"调用成功但没生效"——尤其 set-property 写 _siblingIndex，
        // 编辑器会照常返回、不抛异常，顺序却纹丝不动（实测 reorder 报成功但没排序）。
        // 所以每次写完都回读校验，确认真的生效才算成功。

        // Strategy 1: 场景脚本（唯一真正可靠的方式——能拿到引擎 Node 实例调原生
        // setSiblingIndex）。注意 name 必须是插件包名，不是方法名。
        try {
            await Editor.Message.request('scene', 'execute-scene-script', {
                name: 'cocos-mcp-server',
                method: 'setSiblingIndex',
                args: [nodeUuid, siblingIndex]
            });
            if (await this.verifySiblingIndex(nodeUuid, siblingIndex)) return true;
        } catch (_) { /* ignore */ }

        // Strategy 2: set-property on _siblingIndex（内部字段，多数版本上写了不生效，
        // 但不抛异常——所以必须靠下面的回读校验才能识破）
        try {
            await Editor.Message.request('scene', 'set-property', {
                uuid: nodeUuid,
                path: '_siblingIndex',
                dump: { type: 'Number', value: siblingIndex }
            });
            if (await this.verifySiblingIndex(nodeUuid, siblingIndex)) return true;
        } catch (_) { /* ignore */ }

        // Strategy 3: execute-component-method（对 Node 通常无效，Node 不是组件，
        // 保留仅作兜底）
        try {
            await Editor.Message.request('scene', 'execute-component-method', {
                uuid: nodeUuid,
                name: 'cc.Node',
                method: 'setSiblingIndex',
                args: [siblingIndex]
            });
            if (await this.verifySiblingIndex(nodeUuid, siblingIndex)) return true;
        } catch (_) { /* ignore */ }

        return false;
    }

    /**
     * 回读父节点的 children 顺序，确认目标节点确实排到了指定位置。
     * siblingIndex 为负或越界时按"末尾"处理，与引擎行为一致。
     */
    private async verifySiblingIndex(nodeUuid: string, expectedIndex: number): Promise<boolean> {
        try {
            await new Promise(r => setTimeout(r, 60));
            const dump: any = await Editor.Message.request('scene', 'query-node', nodeUuid);
            const parentRef: any = dump && dump.parent;
            const parentUuid = parentRef?.value?.uuid || parentRef?.uuid
                || (typeof parentRef === 'string' ? parentRef : null);
            if (!parentUuid) return false;

            const parentDump: any = await Editor.Message.request('scene', 'query-node', parentUuid);
            const children: any[] = parentDump?.children?.value || parentDump?.children || [];
            const uuids = children.map((c: any) => c?.value?.uuid || c?.uuid || c).filter(Boolean);
            if (!uuids.length) return false;

            const actual = uuids.indexOf(nodeUuid);
            if (actual < 0) return false;
            const target = (expectedIndex < 0 || expectedIndex >= uuids.length)
                ? uuids.length - 1
                : expectedIndex;
            return actual === target;
        } catch (_) {
            return false;
        }
    }

    private async duplicateNode(uuid: string, _includeChildren: boolean = true): Promise<ToolResponse> {
        return new Promise((resolve) => {
            Editor.Message.request('scene', 'duplicate-node', uuid).then((result: any) => {
                resolve({
                    success: true,
                    data: {
                        newUuid: result.uuid,
                        message: '✅ Node duplicated'
                    }
                });
            }).catch((err: Error) => {
                resolve({ success: false, error: err.message });
            });
        });
    }

    private async detectNodeType(uuid: string): Promise<ToolResponse> {
        return new Promise(async (resolve) => {
            try {
                const nodeInfoResponse = await this.getNodeInfo(uuid);
                if (!nodeInfoResponse.success || !nodeInfoResponse.data) {
                    resolve({ success: false, error: 'Failed to get node information' });
                    return;
                }

                const nodeInfo = nodeInfoResponse.data;
                const is2D = this.is2DNode(nodeInfo);
                const components = nodeInfo.components || [];

                const detectionReasons: string[] = [];

                // Check for 2D components
                const twoDComponents = components.filter((comp: any) =>
                    comp.type && (
                        comp.type.includes('cc.Sprite') ||
                        comp.type.includes('cc.Label') ||
                        comp.type.includes('cc.Button') ||
                        comp.type.includes('cc.Layout') ||
                        comp.type.includes('cc.Widget') ||
                        comp.type.includes('cc.Mask') ||
                        comp.type.includes('cc.Graphics')
                    )
                );

                // Check for 3D components
                const threeDComponents = components.filter((comp: any) =>
                    comp.type && (
                        comp.type.includes('cc.MeshRenderer') ||
                        comp.type.includes('cc.Camera') ||
                        comp.type.includes('cc.Light') ||
                        comp.type.includes('cc.DirectionalLight') ||
                        comp.type.includes('cc.PointLight') ||
                        comp.type.includes('cc.SpotLight')
                    )
                );

                if (twoDComponents.length > 0) {
                    detectionReasons.push(`Has 2D components: ${twoDComponents.map((c: any) => c.type).join(', ')}`);
                }

                if (threeDComponents.length > 0) {
                    detectionReasons.push(`Has 3D components: ${threeDComponents.map((c: any) => c.type).join(', ')}`);
                }

                const position = nodeInfo.position;
                if (position && Math.abs(position.z) < 0.001) {
                    detectionReasons.push('Z position is ~0 (likely 2D)');
                } else if (position && Math.abs(position.z) > 0.001) {
                    detectionReasons.push(`Z position is ${position.z} (likely 3D)`);
                }

                if (detectionReasons.length === 0) {
                    detectionReasons.push('No specific indicators found, defaulting based on heuristics');
                }

                resolve({
                    success: true,
                    data: {
                        nodeUuid: uuid,
                        nodeName: nodeInfo.name,
                        nodeType: is2D ? '2D' : '3D',
                        detectionReasons: detectionReasons,
                        components: components.map((comp: any) => ({
                            type: comp.type,
                            category: this.getComponentCategory(comp.type)
                        })),
                        position: nodeInfo.position,
                        transformConstraints: {
                            position: is2D ? 'x, y only (z ignored)' : 'x, y, z all used',
                            rotation: is2D ? 'z only (x, y ignored)' : 'x, y, z all used',
                            scale: is2D ? 'x, y main, z typically 1' : 'x, y, z all used'
                        }
                    }
                });

            } catch (err: any) {
                resolve({
                    success: false,
                    error: `Failed to detect node type: ${err.message}`
                });
            }
        });
    }

    private getComponentCategory(componentType: string): string {
        if (!componentType) return 'unknown';

        if (componentType.includes('cc.Sprite') || componentType.includes('cc.Label') ||
            componentType.includes('cc.Button') || componentType.includes('cc.Layout') ||
            componentType.includes('cc.Widget') || componentType.includes('cc.Mask') ||
            componentType.includes('cc.Graphics')) {
            return '2D';
        }

        if (componentType.includes('cc.MeshRenderer') || componentType.includes('cc.Camera') ||
            componentType.includes('cc.Light') || componentType.includes('cc.DirectionalLight') ||
            componentType.includes('cc.PointLight') || componentType.includes('cc.SpotLight')) {
            return '3D';
        }

        return 'generic';
    }

    private async getNodeTree(rootUuid?: string, maxDepth: number = 10): Promise<ToolResponse> {
        try {
            // 使用官方的 query-node-tree API
            const nodeTree = await Editor.Message.request('scene', 'query-node-tree', rootUuid);

            if (!nodeTree || typeof nodeTree !== 'object') {
                return { success: false, error: `Node not found or invalid UUID: "${rootUuid || 'scene root'}"` };
            }

            // 递归处理节点树，限制深度
            const processNode = (node: any, currentDepth: number = 0): any => {
                if (!node || typeof node !== 'object') return null;

                if (currentDepth >= maxDepth) {
                    return {
                        uuid: node.uuid || '',
                        name: node.name || '',
                        active: node.active,
                        type: node.type || 'cc.Node',
                        children: node.children ? [`... ${node.children.length} children (max depth reached)`] : [],
                        truncated: true,
                        childCount: node.children ? node.children.length : 0
                    };
                }

                const processedNode = {
                    uuid: node.uuid || '',
                    name: node.name || '',
                    active: node.active,
                    type: node.type || 'cc.Node',
                    isScene: node.isScene || false,
                    prefab: node.prefab || 0,
                    components: node.components ? node.components.map((comp: any) => ({
                        type: comp.type,
                        value: comp.value,
                        extends: comp.extends || []
                    })) : [],
                    childCount: node.children ? node.children.length : 0,
                    children: [] as any[]
                };

                if (node.children && node.children.length > 0) {
                    processedNode.children = node.children
                        .map((child: any) => processNode(child, currentDepth + 1))
                        .filter((child: any) => child !== null);
                }

                return processedNode;
            };

            const processedTree = processNode(nodeTree, 0);

            return {
                success: true,
                message: `✅ Node tree retrieved (root: ${nodeTree.name || 'scene'})`,
                data: {
                    tree: processedTree,
                    rootUuid: rootUuid || 'scene',
                    maxDepth: maxDepth,
                    nodeCount: this.countTreeNodes(processedTree)
                }
            };
        } catch (error: any) {
            return {
                success: false,
                error: `Failed to get node tree: ${error.message}`
            };
        }
    }

    private countTreeNodes(node: any): number {
        let count = 1; // 当前节点
        if (node.children && Array.isArray(node.children)) {
            for (const child of node.children) {
                if (typeof child === 'object' && !child.truncated) {
                    count += this.countTreeNodes(child);
                }
            }
        }
        return count;
    }

    // New methods from scene-advanced-tools.ts
    private async copyNode(uuids: string | string[]): Promise<ToolResponse> {
        return new Promise((resolve) => {
            // Validate parameters
            if (!uuids) {
                resolve({
                    success: false,
                    error: 'Node UUID(s) are required'
                });
                return;
            }

            const nodeUuids = Array.isArray(uuids) ? uuids : [uuids];

            // Validate each UUID
            for (const uuid of nodeUuids) {
                if (!uuid || typeof uuid !== 'string' || uuid.trim().length === 0) {
                    resolve({
                        success: false,
                        error: 'All UUIDs must be non-empty strings'
                    });
                    return;
                }
            }

            const trimmedUuids = nodeUuids.map(uuid => uuid.trim());
            const inputUuids = Array.isArray(uuids) ? trimmedUuids : trimmedUuids[0];

            Editor.Message.request('scene', 'copy-node', inputUuids).then((result: string | string[]) => {
                resolve({
                    success: true,
                    message: `✅ ${Array.isArray(result) ? result.length : 1} node(s) copied to clipboard`,
                    data: {
                        originalUuids: trimmedUuids,
                        copiedUuids: result,
                        action: 'copy',
                        nodeCount: Array.isArray(result) ? result.length : 1
                    }
                });
            }).catch((err: Error) => {
                resolve({
                    success: false,
                    error: `Failed to copy node(s): ${err.message}`
                });
            });
        });
    }

    private async pasteNode(target: string, uuids: string | string[], keepWorldTransform: boolean = false): Promise<ToolResponse> {
        return new Promise((resolve) => {
            // Validate parameters
            if (!target || typeof target !== 'string' || target.trim().length === 0) {
                resolve({
                    success: false,
                    error: 'Target parent UUID is required and must be a non-empty string'
                });
                return;
            }

            if (!uuids) {
                resolve({
                    success: false,
                    error: 'Node UUID(s) to paste are required'
                });
                return;
            }

            const nodeUuids = Array.isArray(uuids) ? uuids : [uuids];

            // Validate each UUID
            for (const uuid of nodeUuids) {
                if (!uuid || typeof uuid !== 'string' || uuid.trim().length === 0) {
                    resolve({
                        success: false,
                        error: 'All UUIDs must be non-empty strings'
                    });
                    return;
                }
            }

            const trimmedTarget = target.trim();
            const trimmedUuids = nodeUuids.map(uuid => uuid.trim());
            const inputUuids = Array.isArray(uuids) ? trimmedUuids : trimmedUuids[0];

            Editor.Message.request('scene', 'paste-node', {
                target: trimmedTarget,
                uuids: inputUuids,
                keepWorldTransform
            }).then((result: string | string[]) => {
                resolve({
                    success: true,
                    message: `✅ ${Array.isArray(result) ? result.length : 1} node(s) pasted successfully`,
                    data: {
                        targetParent: trimmedTarget,
                        originalUuids: trimmedUuids,
                        newUuids: result,
                        keepWorldTransform,
                        action: 'paste',
                        nodeCount: Array.isArray(result) ? result.length : 1
                    }
                });
            }).catch((err: Error) => {
                resolve({
                    success: false,
                    error: `Failed to paste node(s): ${err.message}`
                });
            });
        });
    }

    private async cutNode(uuids: string | string[]): Promise<ToolResponse> {
        return new Promise((resolve) => {
            // Validate parameters
            if (!uuids) {
                resolve({
                    success: false,
                    error: 'Node UUID(s) are required'
                });
                return;
            }

            const nodeUuids = Array.isArray(uuids) ? uuids : [uuids];

            // Validate each UUID
            for (const uuid of nodeUuids) {
                if (!uuid || typeof uuid !== 'string' || uuid.trim().length === 0) {
                    resolve({
                        success: false,
                        error: 'All UUIDs must be non-empty strings'
                    });
                    return;
                }
            }

            const trimmedUuids = nodeUuids.map(uuid => uuid.trim());
            const inputUuids = Array.isArray(uuids) ? trimmedUuids : trimmedUuids[0];

            Editor.Message.request('scene', 'cut-node', inputUuids).then((result: any) => {
                resolve({
                    success: true,
                    message: `✅ ${Array.isArray(result) ? result.length : 1} node(s) cut to clipboard`,
                    data: {
                        originalUuids: trimmedUuids,
                        cutUuids: result,
                        action: 'cut',
                        nodeCount: Array.isArray(result) ? result.length : 1,
                        note: 'Nodes are copied to clipboard and marked for move operation'
                    }
                });
            }).catch((err: Error) => {
                resolve({
                    success: false,
                    error: `Failed to cut node(s): ${err.message}`
                });
            });
        });
    }

    private async resetNodeProperty(uuid: string, path: string): Promise<ToolResponse> {
        return new Promise((resolve) => {
            // Validate parameters
            if (!uuid || typeof uuid !== 'string' || uuid.trim().length === 0) {
                resolve({
                    success: false,
                    error: 'Node UUID is required and must be a non-empty string'
                });
                return;
            }

            if (!path || typeof path !== 'string' || path.trim().length === 0) {
                resolve({
                    success: false,
                    error: 'Property path is required and must be a non-empty string'
                });
                return;
            }

            const trimmedUuid = uuid.trim();
            const trimmedPath = path.trim();

            Editor.Message.request('scene', 'reset-property', {
                uuid: trimmedUuid,
                path: trimmedPath,
                dump: { value: null }
            }).then(() => {
                resolve({
                    success: true,
                    message: `✅ Property '${trimmedPath}' reset to default value`,
                    data: {
                        uuid: trimmedUuid,
                        path: trimmedPath,
                        action: 'reset_property'
                    }
                });
            }).catch((err: Error) => {
                resolve({
                    success: false,
                    error: `Failed to reset property '${trimmedPath}': ${err.message}`
                });
            });
        });
    }

    private async resetNodeTransform(uuid: string): Promise<ToolResponse> {
        return new Promise((resolve) => {
            if (!uuid || typeof uuid !== 'string' || uuid.trim().length === 0) {
                resolve({
                    success: false,
                    error: 'Node UUID is required and must be a non-empty string'
                });
                return;
            }

            const trimmedUuid = uuid.trim();

            Editor.Message.request('scene', 'reset-node', { uuid: trimmedUuid }).then(() => {
                resolve({
                    success: true,
                    message: '✅ Node transform reset to default values',
                    data: {
                        uuid: trimmedUuid,
                        action: 'reset_transform',
                        resetProperties: ['position', 'rotation', 'scale']
                    }
                });
            }).catch((err: Error) => {
                resolve({
                    success: false,
                    error: `Failed to reset node transform: ${err.message}`
                });
            });
        });
    }

    private async resetComponent(uuid: string): Promise<ToolResponse> {
        return new Promise((resolve) => {
            if (!uuid || typeof uuid !== 'string' || uuid.trim().length === 0) {
                resolve({
                    success: false,
                    error: 'Component UUID is required and must be a non-empty string'
                });
                return;
            }

            const trimmedUuid = uuid.trim();

            Editor.Message.request('scene', 'reset-component', { uuid: trimmedUuid }).then(() => {
                resolve({
                    success: true,
                    message: '✅ Component reset to default values',
                    data: {
                        uuid: trimmedUuid,
                        action: 'reset_component'
                    }
                });
            }).catch((err: Error) => {
                resolve({
                    success: false,
                    error: `Failed to reset component: ${err.message}`
                });
            });
        });
    }

    private async moveArrayElement(uuid: string, path: string, target: number, offset: number): Promise<ToolResponse> {
        return new Promise((resolve) => {
            // Validate parameters
            if (!uuid || typeof uuid !== 'string' || uuid.trim().length === 0) {
                resolve({
                    success: false,
                    error: 'Node UUID is required and must be a non-empty string'
                });
                return;
            }

            if (!path || typeof path !== 'string' || path.trim().length === 0) {
                resolve({
                    success: false,
                    error: 'Array path is required and must be a non-empty string'
                });
                return;
            }

            if (typeof target !== 'number' || target < 0 || !Number.isInteger(target)) {
                resolve({
                    success: false,
                    error: 'Target index must be a non-negative integer'
                });
                return;
            }

            if (typeof offset !== 'number' || !Number.isInteger(offset) || offset === 0) {
                resolve({
                    success: false,
                    error: 'Offset must be a non-zero integer'
                });
                return;
            }

            const trimmedUuid = uuid.trim();
            const trimmedPath = path.trim();

            Editor.Message.request('scene', 'move-array-element', {
                uuid: trimmedUuid,
                path: trimmedPath,
                target,
                offset
            }).then(() => {
                resolve({
                    success: true,
                    message: `✅ Array element moved from index ${target} by ${offset} positions`,
                    data: {
                        uuid: trimmedUuid,
                        path: trimmedPath,
                        target,
                        offset,
                        newIndex: target + offset,
                        action: 'move_element'
                    }
                });
            }).catch((err: Error) => {
                resolve({
                    success: false,
                    error: `Failed to move array element: ${err.message}`
                });
            });
        });
    }

    private async removeArrayElement(uuid: string, path: string, index: number): Promise<ToolResponse> {
        return new Promise((resolve) => {
            // Validate parameters
            if (!uuid || typeof uuid !== 'string' || uuid.trim().length === 0) {
                resolve({
                    success: false,
                    error: 'Node UUID is required and must be a non-empty string'
                });
                return;
            }

            if (!path || typeof path !== 'string' || path.trim().length === 0) {
                resolve({
                    success: false,
                    error: 'Array path is required and must be a non-empty string'
                });
                return;
            }

            if (typeof index !== 'number' || index < 0 || !Number.isInteger(index)) {
                resolve({
                    success: false,
                    error: 'Index must be a non-negative integer'
                });
                return;
            }

            const trimmedUuid = uuid.trim();
            const trimmedPath = path.trim();

            Editor.Message.request('scene', 'remove-array-element', {
                uuid: trimmedUuid,
                path: trimmedPath,
                index
            }).then(() => {
                resolve({
                    success: true,
                    message: `✅ Array element at index ${index} removed successfully`,
                    data: {
                        uuid: trimmedUuid,
                        path: trimmedPath,
                        index,
                        action: 'remove_element'
                    }
                });
            }).catch((err: Error) => {
                resolve({
                    success: false,
                    error: `Failed to remove array element at index ${index}: ${err.message}`
                });
            });
        });
    }

    // New script management handler
    private async handleNodeScriptManagement(args: any): Promise<ToolResponse> {
        const { action, nodeUuid, scriptPath, scriptCid } = args;

        switch (action) {
            case 'attach':
                if (!scriptPath) {
                    return { success: false, error: 'scriptPath required for attach action' };
                }
                return await this.attachScriptToNode(nodeUuid, scriptPath);
            case 'remove':
                if (!scriptCid) {
                    return { success: false, error: 'scriptCid required for remove action' };
                }
                return await this.removeScriptFromNode(nodeUuid, scriptCid);
            default:
                return { success: false, error: `Unknown script management action: ${action}` };
        }
    }

    private async attachScriptToNode(nodeUuid: string, scriptPath: string): Promise<ToolResponse> {
        try {
            // A file name need not match @ccclass. Resolve the asset to a compiled class first.
            const scriptUuid = await Editor.Message.request('asset-db', 'query-uuid', scriptPath);
            if (!scriptUuid) return { success: false, error: 'Script asset not found. Check scriptPath.' };
            let registered: { name: string; cid: string } | undefined;
            for (let i = 0; i < 10; i++) {
                const entries = await queryComponentsList();
                if (Array.isArray(entries)) {
                    registered = entries.find(entry => entry.assetUuid === scriptUuid && entry.cid && entry.name);
                }
                if (registered) break;
                await new Promise(resolve => setTimeout(resolve, 250));
            }
            if (!registered) {
                return { success: false, error: 'No compiled component for this asset. Check @ccclass and compilation errors, then retry.' };
            }
            const { name: scriptName, cid } = registered;
            const inspect = async () => {
                const result = await this.componentTools.execute('component_query', { action: 'list', nodeUuid });
                if (!result.success || !Array.isArray(result.data?.components)) throw new Error('Cannot read node components.');
                return result.data.components.find((c: any) => c.type === cid || c.type === scriptName);
            };
            let script = await inspect();
            const alreadyExists = !!script;
            if (!script) {
                const created = await Editor.Message.request('scene', 'create-component', { uuid: nodeUuid, component: cid });
                if (created === false) return { success: false, error: 'Creator rejected the script component.' };
                for (let i = 0; i < 10 && !script; i++) {
                    await new Promise(resolve => setTimeout(resolve, 100));
                    script = await inspect();
                }
                if (!script) return { success: false, error: 'Could not verify the requested compiled script on this node.' };
            }
            const props = await this.queryScriptAssignableProperties(nodeUuid, script.type);
            return {
                success: true,
                message: (alreadyExists ? 'Script already attached: ' : 'Attached script: ') + scriptName,
                data: {
                    nodeUuid, scriptName, scriptPath, alreadyExists, componentId: cid, componentType: script.type,
                    ...(props && { assignableProperties: props.assignableProperties, instruction: props.instruction }),
                }
            };
        } catch (err: any) {
            return { success: false, error: err.message };
        }
    }

    /**
     * Query a script component's assignable properties (node refs, spriteFrame, prefab, asset, component).
     * Returns a summary for inclusion in mount_script response to guide AI.
     */
    private async queryScriptAssignableProperties(
        nodeUuid: string,
        componentType: string
    ): Promise<{ assignableProperties: any[]; instruction: string } | null> {
        try {
            const infoResult = await this.componentTools.execute('component_query', {
                action: 'info',
                nodeUuid,
                componentType
            });
            if (!infoResult.success || !infoResult.data?.properties) return null;

            const props = infoResult.data.properties;
            const assignable: any[] = [];

            // Identify properties that are node/component/asset references
            const ASSIGNABLE_TYPE_PATTERNS = [
                'cc.Node', 'cc.SpriteFrame', 'cc.Prefab', 'cc.AudioClip',
                'cc.Font', 'cc.TTFFont', 'cc.BitmapFont', 'cc.Material',
                'cc.Texture2D', 'cc.JsonAsset', 'cc.TextAsset',
                'cc.AnimationClip', 'cc.ParticleAsset', 'cc.Asset',
                'cc.Label', 'cc.Sprite', 'cc.Button', 'cc.ScrollView',
                'cc.ProgressBar', 'cc.Toggle', 'cc.EditBox', 'cc.Slider',
                'cc.RichText', 'cc.Camera', 'cc.Animation',
                'cc.UITransform', 'cc.Widget', 'cc.Layout'
            ];

            for (const [key, val] of Object.entries(props)) {
                if (key.startsWith('_') || key === 'node' || key === 'enabled' || key === '__type__') continue;
                const prop = val as any;
                // Check dump format: { value, type, ... }
                const propType = prop?.type || prop?.extends || '';
                const propValue = prop?.value;

                // Check for node/component/asset references
                const isAssignable = ASSIGNABLE_TYPE_PATTERNS.some(t => propType === t || propType.includes(t))
                    || (propType === 'Object' && propValue !== undefined && (propValue === null || (typeof propValue === 'object' && propValue?.__type__)))
                    || (typeof propValue === 'object' && propValue !== null && propValue.__type__ && ASSIGNABLE_TYPE_PATTERNS.some(t => propValue.__type__ === t));

                // Also check for arrays of nodes/assets
                const isArrayOfAssignable = Array.isArray(propValue) || (propType && propType.startsWith('['));

                if (isAssignable || isArrayOfAssignable) {
                    const isEmpty = propValue === null || propValue === undefined
                        || (typeof propValue === 'object' && propValue?.uuid === '')
                        || (Array.isArray(propValue) && propValue.length === 0);
                    assignable.push({
                        name: key,
                        type: propType || 'unknown',
                        currentlyEmpty: isEmpty
                    });
                }
            }

            if (assignable.length === 0) return null;

            const propList = assignable.map(p => `  - "${p.name}" (${p.type})${p.currentlyEmpty ? ' [NEEDS ASSIGNMENT]' : ''}`).join('\n');
            const instruction = `IMPORTANT: This script has ${assignable.length} assignable propert${assignable.length === 1 ? 'y' : 'ies'} that should be set via MCP:\n${propList}\n` +
                `Use cocos_component tool (action:"set_property") with componentType:"${componentType}" to assign these properties. ` +
                `For node references: use propertyType:"node" with the target node's UUID. ` +
                `For spriteFrame: use propertyType:"spriteFrame" with image path like "db://assets/textures/xxx.png". ` +
                `For prefab: use propertyType:"prefab" with "db://assets/prefabs/xxx.prefab". ` +
                `Do NOT write runtime code (find/getChildByName) to assign these — use MCP set_property instead.`;

            return { assignableProperties: assignable, instruction };
        } catch {
            return null;
        }
    }

    // Script removal implementation
    private async removeScriptFromNode(nodeUuid: string, scriptCid: string): Promise<ToolResponse> {
        return new Promise(async (resolve) => {
            try {
                // Use ComponentTools to remove the script component
                const removeResult = await this.componentTools.execute('component_manage', {
                    action: 'remove',
                    nodeUuid: nodeUuid,
                    componentType: scriptCid
                });

                if (removeResult.success) {
                    resolve({
                        success: true,
                        message: `✅ Script component removed successfully from node`,
                        data: {
                            nodeUuid: nodeUuid,
                            removedComponentId: scriptCid
                        }
                    });
                } else {
                    resolve({
                        success: false,
                        error: `Failed to remove script component: ${removeResult.error}`
                    });
                }

            } catch (err: any) {
                resolve({
                    success: false,
                    error: `Error removing script component: ${err.message}`
                });
            }
        });
    }
}
