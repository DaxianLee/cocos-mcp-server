import { ToolDefinition, ToolResponse, ToolExecutor, SceneInfo } from '../types';
import { ensureCanvasAndCamera } from './cocos/utils/scene-setup';
import { queryComponentsList, queryAssets } from '../compat/api-adapter';

export class SceneTools implements ToolExecutor {
    getTools(): ToolDefinition[] {
        return [
            // 1. Scene Management - Basic operations
            {
                name: 'scene_management',
                description: 'SCENE MANAGEMENT: Core scene operations for project workflow. COMMON TASKS: get_current for active scene info, get_list to see all scenes, open to switch scenes, save to persist changes, create for new scenes (auto-creates Camera + Canvas). WORKFLOW: Always save before switching scenes to avoid data loss.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        action: {
                            type: 'string',
                            enum: ['get_current', 'get_list', 'open', 'save', 'create', 'save_as', 'close'],
                            description: 'Scene operation: "get_current" = active scene details | "get_list" = all project scenes | "open" = switch to scene (requires scenePath) | "save" = save current changes | "create" = new scene file (requires sceneName+savePath) | "save_as" = copy scene (requires path) | "close" = close active scene'
                        },
                        // For open action
                        scenePath: {
                            type: 'string',
                            description: 'Scene file path to open (REQUIRED for open action). Use Cocos asset URLs. Examples: "db://assets/scenes/Game.scene", "db://assets/levels/Level1.scene". Get paths from get_list action first.'
                        },
                        // For create action
                        sceneName: {
                            type: 'string',
                            description: 'New scene name (REQUIRED for create action). Use descriptive names without extension. Examples: "MainMenu", "GameLevel1", "Settings". System adds .scene extension automatically.'
                        },
                        savePath: {
                            type: 'string',
                            description: 'Save location for new scene (REQUIRED for create action). Must include .scene extension. Examples: "db://assets/scenes/Tutorial.scene", "db://assets/levels/BossLevel.scene".'
                        },
                        // For save_as action
                        path: {
                            type: 'string',
                            description: 'Destination path for scene copy (REQUIRED for save_as action). Creates duplicate of current scene. Examples: "db://assets/scenes/GameBackup.scene", "db://assets/versions/v1_Game.scene".'
                        }
                    },
                    required: ['action']
                }
            },

            // 2. Scene Hierarchy - Get scene structure
            {
                name: 'scene_hierarchy',
                description: 'SCENE HIERARCHY: Get the complete hierarchy of current scene with optional component information. Use this to inspect scene structure.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        includeComponents: {
                            type: 'boolean',
                            description: 'Show component details in hierarchy output. true = full information including component types and properties (detailed but verbose), false = basic structure only (faster, cleaner output). Recommended: false for overview, true for analysis.',
                            default: false
                        }
                    }
                }
            },

            // 3. Scene Execution Control - Execute scripts and methods
            {
                name: 'scene_execution_control',
                description: 'EXECUTION CONTROL: Execute component methods, scene scripts, or restore prefab instances. Use this for running custom logic and managing prefab synchronization.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        action: {
                            type: 'string',
                            enum: ['execute_component_method', 'execute_scene_script', 'restore_prefab'],
                            description: 'Action: "execute_component_method" = call method on component | "execute_scene_script" = run scene plugin method | "restore_prefab" = sync prefab instance'
                        },
                        // For execute_component_method action
                        uuid: {
                            type: 'string',
                            description: 'Component UUID to execute method on (execute_component_method action only). Get from component tools.'
                        },
                        name: {
                            type: 'string',
                            description: 'Method name to execute. For execute_component_method: component method name. For execute_scene_script: plugin name'
                        },
                        method: {
                            type: 'string',
                            description: 'Script method name to call (execute_scene_script action only)'
                        },
                        args: {
                            type: 'array',
                            items: { type: 'string' },
                            description: 'Arguments to pass to the method. Each element will be passed as a parameter to the method call.',
                            default: []
                        },
                        // For restore_prefab action
                        nodeUuid: {
                            type: 'string',
                            description: 'Prefab instance node UUID (restore_prefab action only). The node that should be synchronized with its prefab.'
                        },
                        assetUuid: {
                            type: 'string',
                            description: 'Prefab asset UUID (restore_prefab action only). The source prefab to restore from.'
                        }
                    },
                    required: ['action']
                }
            },

            // 4. Scene State Management - Snapshots and undo/redo
            {
                name: 'scene_state_management',
                description: 'STATE MANAGEMENT: Create snapshots, manage undo/redo operations, and control scene reload. Use this for version control and state tracking.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        action: {
                            type: 'string',
                            enum: ['create_snapshot', 'abort_snapshot', 'begin_undo', 'end_undo', 'cancel_undo', 'soft_reload'],
                            description: 'Action: "create_snapshot" = save scene state | "abort_snapshot" = cancel snapshot | "begin_undo" = start recording | "end_undo" = finish recording | "cancel_undo" = cancel recording | "soft_reload" = reload scene'
                        },
                        // For undo operations
                        nodeUuid: {
                            type: 'string',
                            description: 'Node UUID to record for undo (begin_undo action only). Changes to this node will be tracked.'
                        },
                        undoId: {
                            type: 'string',
                            description: 'Undo recording ID from begin_undo operation (end_undo/cancel_undo actions only). Used to identify which recording to complete or cancel.'
                        }
                    },
                    required: ['action']
                }
            },

            // 5. Scene Query System - Scene status and information
            {
                name: 'scene_query_system',
                description: 'QUERY SYSTEM: Get scene status, available classes/components, and find nodes by asset usage. Use this for scene inspection and analysis.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        action: {
                            type: 'string',
                            enum: ['check_ready', 'check_dirty', 'list_classes', 'list_components', 'check_script', 'find_nodes_by_asset'],
                            description: 'Action: "check_ready" = is scene ready | "check_dirty" = has unsaved changes | "list_classes" = get registered classes | "list_components" = get available components | "check_script" = verify script exists | "find_nodes_by_asset" = find nodes using asset'
                        },
                        // For list_classes action
                        extends: {
                            type: 'string',
                            description: 'Filter classes that extend this base class (list_classes action only). Example: "cc.Component" shows all component classes'
                        },
                        // For check_script action
                        className: {
                            type: 'string',
                            description: 'Script class name to verify (check_script action only). Example: "PlayerController"'
                        },
                        // For find_nodes_by_asset action
                        assetUuid: {
                            type: 'string',
                            description: 'Asset UUID to search for usage (find_nodes_by_asset action only). Get UUID from asset tools.'
                        }
                    },
                    required: ['action']
                }
            }
        ];
    }

    async execute(toolName: string, args: any): Promise<ToolResponse> {
        switch (toolName) {
            case 'scene_management':
                return await this.handleSceneManagement(args);
            case 'scene_hierarchy':
                return await this.getSceneHierarchy(args.includeComponents);
            case 'scene_execution_control':
                return await this.handleExecutionControl(args);
            case 'scene_state_management':
                return await this.handleStateManagement(args);
            case 'scene_query_system':
                return await this.handleQuerySystem(args);
            default:
                return { success: false, error: 'Unknown tool: ' + toolName };
        }
    }

    private async saveBeforeSwitch(): Promise<void> {
        if (!await Editor.Message.request('scene', 'query-dirty')) return;
        const current = await Editor.Message.request('scene', 'query-current-scene');
        const url = current && (current.startsWith('db://') ? current : await Editor.Message.request('asset-db', 'query-url', current));
        if (!url || !url.endsWith('.scene')) throw new Error('Save the current scene in Creator before switching.');
        const result = await this.saveScene();
        if (!result.success) throw new Error(result.error);
    }

    private async openAndWait(uuid: string): Promise<void> {
        const opened = await Editor.Message.request('scene', 'open-scene', uuid);
        if (opened === false) throw new Error('Creator declined to open the scene.');
        for (let i = 0; i < 40; i++) {
            await new Promise(resolve => setTimeout(resolve, 200));
            if (!await Editor.Message.request('scene', 'query-is-ready')) continue;
            const current = await Editor.Message.request('scene', 'query-current-scene');
            if (current === uuid || (current?.startsWith('db://') && await Editor.Message.request('asset-db', 'query-uuid', current) === uuid)) return;
        }
        throw new Error('Creator did not confirm that the requested scene became active.');
    }

    private async getCurrentScene(): Promise<ToolResponse> {
        return new Promise((resolve) => {
            // 直接使用 query-node-tree 来获取场景信息（这个方法已经验证可用）
            Editor.Message.request('scene', 'query-node-tree').then((tree: any) => {
                if (tree && tree.uuid) {
                    resolve({
                        success: true,
                        data: {
                            name: tree.name || 'Current Scene',
                            uuid: tree.uuid,
                            type: tree.type || 'cc.Scene',
                            active: tree.active !== undefined ? tree.active : true,
                            nodeCount: tree.children ? tree.children.length : 0
                        }
                    });
                } else {
                    resolve({ success: false, error: 'No scene data available' });
                }
            }).catch((err: Error) => {
                // 备用方案：使用场景脚本
                const options = {
                    name: 'cocos-mcp-server',
                    method: 'getCurrentSceneInfo',
                    args: []
                };

                Editor.Message.request('scene', 'execute-scene-script', options).then((result: any) => {
                    resolve(result);
                }).catch((err2: Error) => {
                    resolve({ success: false, error: `Direct API failed: ${err.message}, Scene script failed: ${err2.message}` });
                });
            });
        });
    }

    private async getSceneList(): Promise<ToolResponse> {
        try {
            const results = await queryAssets('db://assets/**/*.scene');
            const scenes: SceneInfo[] = (results || []).map((asset: any) => ({
                name: asset.name,
                path: asset.url,
                uuid: asset.uuid
            }));
            return { success: true, data: scenes };
        } catch (err: any) {
            return { success: false, error: err.message };
        }
    }

    private async openScene(scenePath: string): Promise<ToolResponse> {
        try {
            // Resolve scene UUID
            const uuid = await Editor.Message.request('asset-db', 'query-uuid', scenePath);
            if (!uuid) {
                return { success: false, error: `Scene not found: ${scenePath}` };
            }

            await this.saveBeforeSwitch();
            await this.openAndWait(uuid);
            return { success: true, message: `Scene opened: ${scenePath}` };
        } catch (err: any) {
            return { success: false, error: err.message };
        }
    }

    private async saveScene(): Promise<ToolResponse> {
        try {
            const saved = await Editor.Message.request('scene', 'save-scene');
            if (saved === false) return { success: false, error: 'Creator cancelled or rejected the save.' };
            for (let i = 0; i < 10; i++) {
                if (await Editor.Message.request('scene', 'query-dirty') === false) {
                    return { success: true, message: 'Scene saved successfully' };
                }
                await new Promise(resolve => setTimeout(resolve, 200));
            }
            return { success: false, error: 'Scene still has unsaved changes.' };
        } catch (err: any) {
            return { success: false, error: err.message };
        }
    }

    private async createScene(sceneName: string, savePath: string): Promise<ToolResponse> {
        // 确保路径以.scene结尾
        const fullPath = savePath.endsWith('.scene') ? savePath : `${savePath}/${sceneName}.scene`;

        const sceneGlobals: any = {
            "__type__": "cc.SceneGlobals",
            "ambient": { "__id__": 3 },
            "skybox": { "__id__": 4 },
            "fog": { "__id__": 5 },
            "octree": { "__id__": 6 },
        };

        const sceneObjects: any[] = [
            {
                "__type__": "cc.SceneAsset",
                "_name": sceneName,
                "_objFlags": 0,
                "__editorExtras__": {},
                "_native": "",
                "scene": { "__id__": 1 }
            },
            {
                "__type__": "cc.Scene",
                "_name": sceneName,
                "_objFlags": 0,
                "__editorExtras__": {},
                "_parent": null,
                "_children": [],
                "_active": true,
                "_components": [],
                "_prefab": null,
                "_lpos": { "__type__": "cc.Vec3", "x": 0, "y": 0, "z": 0 },
                "_lrot": { "__type__": "cc.Quat", "x": 0, "y": 0, "z": 0, "w": 1 },
                "_lscale": { "__type__": "cc.Vec3", "x": 1, "y": 1, "z": 1 },
                "_mobility": 0,
                "_layer": 1073741824,
                "_euler": { "__type__": "cc.Vec3", "x": 0, "y": 0, "z": 0 },
                "autoReleaseAssets": false,
                "_globals": { "__id__": 2 },
                "_id": "scene"
            },
            sceneGlobals,
            {
                "__type__": "cc.AmbientInfo",
                "_skyColorHDR": { "__type__": "cc.Vec4", "x": 0.2, "y": 0.5, "z": 0.8, "w": 0.520833 },
                "_skyColor": { "__type__": "cc.Vec4", "x": 0.2, "y": 0.5, "z": 0.8, "w": 0.520833 },
                "_skyIllumHDR": 20000,
                "_skyIllum": 20000,
                "_groundAlbedoHDR": { "__type__": "cc.Vec4", "x": 0.2, "y": 0.2, "z": 0.2, "w": 1 },
                "_groundAlbedo": { "__type__": "cc.Vec4", "x": 0.2, "y": 0.2, "z": 0.2, "w": 1 }
            },
            {
                "__type__": "cc.SkyboxInfo",
                "_envLightingType": 0,
                "_envmapHDR": null,
                "_envmap": null,
                "_envmapLodCount": 0,
                "_diffuseMapHDR": null,
                "_diffuseMap": null,
                "_enabled": false,
                "_useHDR": true,
                "_editableMaterial": null,
                "_reflectionHDR": null,
                "_reflectionMap": null,
                "_rotationAngle": 0
            },
            {
                "__type__": "cc.FogInfo",
                "_type": 0,
                "_fogColor": { "__type__": "cc.Color", "r": 200, "g": 200, "b": 200, "a": 255 },
                "_enabled": false,
                "_fogDensity": 0.3,
                "_fogStart": 0.5,
                "_fogEnd": 300,
                "_fogAtten": 5,
                "_fogTop": 1.5,
                "_fogRange": 1.2,
                "_accurate": false
            },
            {
                "__type__": "cc.OctreeInfo",
                "_enabled": false,
                "_minPos": { "__type__": "cc.Vec3", "x": -1024, "y": -1024, "z": -1024 },
                "_maxPos": { "__type__": "cc.Vec3", "x": 1024, "y": 1024, "z": 1024 },
                "_depth": 8
            }
        ];

        const sceneContent = JSON.stringify(sceneObjects, null, 2);

        try {
            // Step 1: Save current scene first to avoid "Save changes?" dialog
            await this.saveBeforeSwitch();

            // Step 2: Create the scene asset file
            if (await Editor.Message.request('asset-db', 'query-uuid', fullPath)) {
                return { success: false, error: 'Scene already exists. Choose a new savePath.' };
            }
            const result: any = await Editor.Message.request('asset-db', 'create-asset', fullPath, sceneContent, { overwrite: false, rename: false });
            if (!result || !result.uuid) {
                return { success: false, error: 'create-asset returned no result' };
            }

            // Only change the new scene after Creator confirms its identity.
            let autoCreated: string[];
            try {
                await this.openAndWait(result.uuid);
                const setup = await ensureCanvasAndCamera();
                autoCreated = setup.created;
                for (const [uuid, type] of [[setup.cameraUuid, 'cc.Camera'], [setup.canvasUuid, 'cc.Canvas']]) {
                    const node = await Editor.Message.request('scene', 'query-node', uuid);
                    if (!node?.__comps__?.some((c: any) => (c.__type__ || c.cid || c.type) === type)) {
                        throw new Error('Missing required component: ' + type);
                    }
                }
                const saved = await this.saveScene();
                if (!saved.success) throw new Error(saved.error);
            } catch (err: any) {
                return { success: false, error: 'Scene asset created but setup was not confirmed: ' + err.message,
                    data: { uuid: result.uuid, url: result.url || fullPath } };
            }
            return {
                success: true,
                data: {
                    uuid: result.uuid,
                    url: result.url,
                    name: sceneName,
                    message: `Scene '${sceneName}' created and opened successfully.` +
                        (autoCreated.length > 0 ? ` Auto-created: ${autoCreated.join(', ')}.` : '') +
                        ` Scene is now active and saved.`,
                    sceneOpened: true,
                    autoCreated
                }
            };
        } catch (err: any) {
            return { success: false, error: err.message };
        }
    }

    private async getSceneHierarchy(includeComponents: boolean = false): Promise<ToolResponse> {
        return new Promise((resolve) => {
            // 优先尝试使用 Editor API 查询场景节点树
            Editor.Message.request('scene', 'query-node-tree').then((tree: any) => {
                if (tree) {
                    const hierarchy = this.buildHierarchy(tree, includeComponents);
                    resolve({
                        success: true,
                        data: hierarchy
                    });
                } else {
                    resolve({ success: false, error: 'No scene hierarchy available' });
                }
            }).catch((err: Error) => {
                // 备用方案：使用场景脚本
                const options = {
                    name: 'cocos-mcp-server',
                    method: 'getSceneHierarchy',
                    args: [includeComponents]
                };

                Editor.Message.request('scene', 'execute-scene-script', options).then((result: any) => {
                    resolve(result);
                }).catch((err2: Error) => {
                    resolve({ success: false, error: `Direct API failed: ${err.message}, Scene script failed: ${err2.message}` });
                });
            });
        });
    }

    private buildHierarchy(node: any, includeComponents: boolean): any {
        const nodeInfo: any = {
            uuid: node.uuid,
            name: node.name,
            type: node.type,
            active: node.active,
            children: []
        };

        if (includeComponents && node.__comps__) {
            nodeInfo.components = node.__comps__.map((comp: any) => ({
                type: comp.__type__ || 'Unknown',
                enabled: comp.enabled !== undefined ? comp.enabled : true
            }));
        }

        if (node.children) {
            nodeInfo.children = node.children.map((child: any) =>
                this.buildHierarchy(child, includeComponents)
            );
        }

        return nodeInfo;
    }

    private async saveSceneAs(path: string): Promise<ToolResponse> {
        return new Promise((resolve) => {
            // save-as-scene API 不接受路径参数，会弹出对话框让用户选择
            (Editor.Message.request as any)('scene', 'save-as-scene').then(() => {
                resolve({
                    success: true,
                    data: {
                        path: path,
                        message: `Scene save-as dialog opened`
                    }
                });
            }).catch((err: Error) => {
                resolve({ success: false, error: err.message });
            });
        });
    }

    private async closeScene(): Promise<ToolResponse> {
        try {
            await this.saveBeforeSwitch();
            const closed = await Editor.Message.request('scene', 'close-scene');
            if (closed === false) return { success: false, error: 'Creator declined to close the scene.' };
            return { success: true, message: 'Scene closed successfully' };
        } catch (err: any) {
            return { success: false, error: err.message };
        }
    }

    private async executeComponentMethod(uuid: string, name: string, args: any[]): Promise<ToolResponse> {
        return new Promise((resolve) => {
            Editor.Message.request('scene', 'execute-component-method', {
                uuid: uuid,
                name: name,
                args: args
            }).then((result: any) => {
                resolve({
                    success: true,
                    data: result,
                    message: `Component method ${name} executed successfully`
                });
            }).catch((err: Error) => {
                resolve({ success: false, error: err.message });
            });
        });
    }

    private async executeSceneScript(name: string, method: string, args: any[]): Promise<ToolResponse> {
        return new Promise((resolve) => {
            Editor.Message.request('scene', 'execute-scene-script', {
                name: name,
                method: method,
                args: args
            }).then((result: any) => {
                resolve({
                    success: true,
                    data: result,
                    message: `Scene script ${name}.${method} executed successfully`
                });
            }).catch((err: Error) => {
                resolve({ success: false, error: err.message });
            });
        });
    }

    private async restorePrefab(nodeUuid: string, assetUuid: string): Promise<ToolResponse> {
        return new Promise((resolve) => {
            (Editor.Message.request as any)('scene', 'restore-prefab', nodeUuid, assetUuid).then((result: any) => {
                resolve({ success: true, data: result });
            }).catch((err: Error) => {
                resolve({ success: false, error: err.message });
            });
        });
    }

    private async sceneSnapshot(): Promise<ToolResponse> {
        return new Promise((resolve) => {
            Editor.Message.request('scene', 'snapshot').then((result: any) => {
                resolve({
                    success: true,
                    data: result,
                    message: 'Scene snapshot created successfully'
                });
            }).catch((err: Error) => {
                resolve({ success: false, error: err.message });
            });
        });
    }

    private async sceneSnapshotAbort(): Promise<ToolResponse> {
        return new Promise((resolve) => {
            Editor.Message.request('scene', 'snapshot-abort').then(() => {
                resolve({ success: true, message: 'Scene snapshot aborted' });
            }).catch((err: Error) => {
                resolve({ success: false, error: err.message });
            });
        });
    }

    private async beginUndoRecording(nodeUuid: string): Promise<ToolResponse> {
        return new Promise((resolve) => {
            Editor.Message.request('scene', 'begin-recording', nodeUuid).then((undoId: string) => {
                resolve({
                    success: true,
                    data: { undoId, nodeUuid },
                    message: `Undo recording started for node ${nodeUuid}`
                });
            }).catch((err: Error) => {
                resolve({ success: false, error: err.message });
            });
        });
    }

    private async endUndoRecording(undoId: string): Promise<ToolResponse> {
        return new Promise((resolve) => {
            Editor.Message.request('scene', 'end-recording', undoId).then(() => {
                resolve({
                    success: true,
                    data: { undoId },
                    message: 'Undo recording ended successfully'
                });
            }).catch((err: Error) => {
                resolve({ success: false, error: err.message });
            });
        });
    }

    private async cancelUndoRecording(undoId: string): Promise<ToolResponse> {
        return new Promise((resolve) => {
            Editor.Message.request('scene', 'cancel-recording', undoId).then(() => {
                resolve({
                    success: true,
                    data: { undoId },
                    message: 'Undo recording cancelled successfully'
                });
            }).catch((err: Error) => {
                resolve({ success: false, error: err.message });
            });
        });
    }

    private async softReloadScene(): Promise<ToolResponse> {
        return new Promise((resolve) => {
            Editor.Message.request('scene', 'soft-reload').then(() => {
                resolve({ success: true, message: 'Scene soft reloaded successfully' });
            }).catch((err: Error) => {
                resolve({ success: false, error: err.message });
            });
        });
    }

    private async querySceneReady(): Promise<ToolResponse> {
        return new Promise((resolve) => {
            Editor.Message.request('scene', 'query-is-ready').then((result: any) => {
                resolve({ success: true, data: { isReady: result }, message: `Scene ready status: ${result}` });
            }).catch((err: Error) => {
                resolve({ success: false, error: err.message });
            });
        });
    }

    private async querySceneDirty(): Promise<ToolResponse> {
        return new Promise((resolve) => {
            Editor.Message.request('scene', 'query-dirty').then((result: any) => {
                resolve({ success: true, data: { isDirty: result }, message: `Scene dirty status: ${result}` });
            }).catch((err: Error) => {
                resolve({ success: false, error: err.message });
            });
        });
    }

    private async querySceneClasses(extendsClass: string | undefined): Promise<ToolResponse> {
        try {
            const result = await queryComponentsList();
            if (!Array.isArray(result)) {
                return { success: true, data: { classes: [], total: 0 }, message: 'No classes found' };
            }

            let classes = result;

            // Engine built-in prefixes
            const ENGINE_PREFIXES = ['cc.', 'sp.', 'dragonBones.'];
            const isEngine = (cid: string) => ENGINE_PREFIXES.some(p => cid.startsWith(p));

                if (extendsClass === 'cc.Component' || extendsClass === 'user' || extendsClass === 'custom') {
                    // Return only user/custom scripts (non-engine, non-hidden)
                    classes = result.filter((cls: any) => {
                        const cid = cls.cid || cls.name || '';
                        const path = cls.path || '';
                        return !isEngine(cid) && !path.startsWith('hidden:');
                    });
                } else if (extendsClass) {
                    // Filter by specific base class or name pattern
                    classes = result.filter((cls: any) => {
                        const cid = cls.cid || '';
                        const name = cls.name || '';
                        const path = cls.path || '';
                        return cid.includes(extendsClass) || name.includes(extendsClass) || path.includes(extendsClass);
                    });
                }

                // Enrich with classification
                const enriched = classes.map((cls: any) => ({
                    name: cls.name || cls.cid || '',
                    cid: cls.cid || '',
                    path: cls.path || '',
                    isEngine: isEngine(cls.cid || ''),
                }));

            return {
                    success: true,
                    data: {
                        classes: enriched,
                        total: enriched.length,
                        engineClasses: result.filter((c: any) => isEngine(c.cid || '')).length,
                        userScripts: result.filter((c: any) => !isEngine(c.cid || '') && !(c.path || '').startsWith('hidden:')).length,
                    },
                    message: `Found ${enriched.length} classes${extendsClass ? ` (filter: ${extendsClass})` : ''} — ${result.length} total registered`
                };
        } catch (err: any) {
            return { success: false, error: err.message };
        }
    }

    private async querySceneComponents(): Promise<ToolResponse> {
        try {
            const result = await queryComponentsList();
            return {
                success: true,
                data: { components: result, total: Array.isArray(result) ? result.length : 0 },
                message: `Found ${Array.isArray(result) ? result.length : 0} components in scene`
            };
        } catch (err: any) {
            return { success: false, error: err.message };
        }
    }

    private async queryComponentHasScript(className: string): Promise<ToolResponse> {
        return new Promise((resolve) => {
            Editor.Message.request('scene', 'query-component-has-script', className).then((result: any) => {
                resolve({
                    success: true,
                    data: { hasScript: result, className },
                    message: `Script ${className} ${result ? 'exists' : 'does not exist'} in component list`
                });
            }).catch((err: Error) => {
                resolve({ success: false, error: err.message });
            });
        });
    }

    private async queryNodesByAssetUuid(assetUuid: string): Promise<ToolResponse> {
        return new Promise((resolve) => {
            Editor.Message.request('scene', 'query-nodes-by-asset-uuid', assetUuid).then((result: any) => {
                resolve({
                    success: true,
                    data: { nodeUuids: result, assetUuid, count: result.length },
                    message: `Found ${result.length} nodes using asset ${assetUuid}`
                });
            }).catch((err: Error) => {
                resolve({ success: false, error: err.message });
            });
        });
    }

    // New handler methods
    private async handleSceneManagement(args: any): Promise<ToolResponse> {
        const { action } = args;

        switch (action) {
            case 'get_current':
                return await this.getCurrentScene();
            case 'get_list':
                return await this.getSceneList();
            case 'open':
                return await this.openScene(args.scenePath);
            case 'save':
                return await this.saveScene();
            case 'create':
                return await this.createScene(args.sceneName, args.savePath);
            case 'save_as':
                return await this.saveSceneAs(args.path);
            case 'close':
                return await this.closeScene();
            default:
                return { success: false, error: `Unknown scene management action: ${action}` };
        }
    }

    private async handleExecutionControl(args: any): Promise<ToolResponse> {
        const { action } = args;

        switch (action) {
            case 'execute_component_method':
                return await this.executeComponentMethod(args.uuid, args.name, args.args);
            case 'execute_scene_script':
                return await this.executeSceneScript(args.name, args.method, args.args);
            case 'restore_prefab':
                return await this.restorePrefab(args.nodeUuid, args.assetUuid);
            default:
                return { success: false, error: `Unknown execution control action: ${action}` };
        }
    }

    private async handleStateManagement(args: any): Promise<ToolResponse> {
        const { action } = args;

        switch (action) {
            case 'create_snapshot':
                return await this.sceneSnapshot();
            case 'abort_snapshot':
                return await this.sceneSnapshotAbort();
            case 'begin_undo':
                return await this.beginUndoRecording(args.nodeUuid);
            case 'end_undo':
                return await this.endUndoRecording(args.undoId);
            case 'cancel_undo':
                return await this.cancelUndoRecording(args.undoId);
            case 'soft_reload':
                return await this.softReloadScene();
            default:
                return { success: false, error: `Unknown state management action: ${action}` };
        }
    }

    private async handleQuerySystem(args: any): Promise<ToolResponse> {
        const { action } = args;

        switch (action) {
            case 'check_ready':
                return await this.querySceneReady();
            case 'check_dirty':
                return await this.querySceneDirty();
            case 'list_classes':
                return await this.querySceneClasses(args.extends);
            case 'list_components':
                return await this.querySceneComponents();
            case 'check_script':
                return await this.queryComponentHasScript(args.className);
            case 'find_nodes_by_asset':
                return await this.queryNodesByAssetUuid(args.assetUuid);
            default:
                return { success: false, error: `Unknown query system action: ${action}` };
        }
    }
}
