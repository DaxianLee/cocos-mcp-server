"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PrefabTools = void 0;
const promises_1 = require("fs/promises");
const editor_mode_1 = require("./cocos/utils/editor-mode");
class PrefabTools {
    constructor() {
        // 保存进入预制体编辑模式前的场景UUID，用于退出时恢复
        this._savedSceneUuid = null;
        this._savedSceneUrl = null;
        this._editingPrefabPath = null;
    }
    getTools() {
        return [
            // 1. Browse prefabs - Query and information
            {
                name: 'prefab_browse',
                description: 'PREFAB BROWSER: Query and analyze prefab files in your project. WORKFLOW: Use "list" to discover all prefabs → "info" to get detailed prefab data → "validate" to check file integrity. Essential for prefab management and debugging. Common use: finding prefabs before instantiation.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        action: {
                            type: 'string',
                            enum: ['list', 'info', 'validate'],
                            description: 'Browse operation: "list" = get all prefabs in folder (optional folder parameter) | "info" = get detailed prefab data (requires prefabPath) | "validate" = check prefab file integrity (requires prefabPath)'
                        },
                        folder: {
                            type: 'string',
                            description: 'Search directory for prefabs (list action). Default: "db://assets" searches entire project. Examples: "db://assets/prefabs" for main prefabs, "db://assets/ui" for UI prefabs. Use specific folders for focused searches.',
                            default: 'db://assets'
                        },
                        prefabPath: {
                            type: 'string',
                            description: 'Prefab file path (REQUIRED for info/validate actions). Must be valid Cocos asset path ending in .prefab. Examples: "db://assets/prefabs/Player.prefab", "db://assets/ui/MenuPanel.prefab". Get paths from list action first.'
                        }
                    },
                    required: ['action']
                }
            },
            // 2. Prefab lifecycle - Create, duplicate, delete
            {
                name: 'prefab_lifecycle',
                description: 'PREFAB LIFECYCLE: Create prefabs from existing nodes or delete prefab files. WORKFLOW: For create → select source node → specify name and save path → creates reusable prefab. For delete → specify prefab path → removes file permanently. Use with caution for delete operations.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        action: {
                            type: 'string',
                            enum: ['create', 'delete'],
                            description: 'Lifecycle operation: "create" = convert scene node into reusable prefab (requires nodeUuid+prefabName+savePath) | "delete" = permanently remove prefab file (requires prefabPath - WARNING: irreversible)'
                        },
                        nodeUuid: {
                            type: 'string',
                            description: 'Source node UUID for prefab creation (REQUIRED for create action). Use node_query to find target node UUID first. The node and all its children will be converted into a prefab. Format: "12345678-abcd-1234-5678-123456789abc"'
                        },
                        prefabName: {
                            type: 'string',
                            description: 'New prefab name (REQUIRED for create action). Choose descriptive names without .prefab extension. Examples: "PlayerCharacter", "UIButton", "EnemyTank". System adds .prefab extension automatically.'
                        },
                        savePath: {
                            type: 'string',
                            description: 'Destination path for new prefab (REQUIRED for create action). Must include .prefab extension. Examples: "db://assets/prefabs/Player.prefab", "db://assets/ui/CustomButton.prefab". Ensure parent folder exists.'
                        },
                        prefabPath: {
                            type: 'string',
                            description: 'Prefab file to delete (REQUIRED for delete action). WARNING: This permanently removes the prefab file. Examples: "db://assets/prefabs/OldPlayer.prefab". Use prefab_browse list to find exact paths first.'
                        }
                    },
                    required: ['action']
                }
            },
            // 3. Scene prefab instances - Instantiate, unlink, apply, revert
            {
                name: 'prefab_instance',
                description: 'PREFAB INSTANCES: Manage prefab instances in the scene. WORKFLOW: "instantiate" to create instances → modify as needed → "apply" to save changes back to prefab OR "unlink" to break connection OR "revert" to restore original. Critical for prefab-based development.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        action: {
                            type: 'string',
                            enum: ['instantiate', 'unlink', 'apply', 'revert'],
                            description: 'Instance operation: "instantiate" = create prefab instance in scene (requires prefabPath+parentUuid) | "unlink" = break prefab connection, make independent (requires nodeUuid) | "apply" = save instance changes to prefab (requires nodeUuid) | "revert" = restore to prefab state (requires nodeUuid)'
                        },
                        prefabPath: {
                            type: 'string',
                            description: 'Prefab file path (REQUIRED for instantiate action). Must be valid .prefab file. Examples: "db://assets/prefabs/Player.prefab", "db://assets/ui/MenuPanel.prefab". Use prefab_browse to find available prefabs.'
                        },
                        parentUuid: {
                            type: 'string',
                            description: 'Parent node UUID for new instance (REQUIRED for instantiate action). Use node_query to find parent node first. The prefab instance will be created as a child of this node. Format: "12345678-abcd-1234-5678-123456789abc"'
                        },
                        position: {
                            type: 'object',
                            properties: { x: { type: 'number' }, y: { type: 'number' }, z: { type: 'number' } },
                            description: 'Starting position for new instance (instantiate action). Sets initial transform after creation. Example: {"x": 100, "y": 200, "z": 0}. Optional - defaults to prefab\'s original position if omitted.'
                        },
                        nodeUuid: {
                            type: 'string',
                            description: 'Prefab instance node UUID (REQUIRED for unlink/apply/revert actions). Must be a node that was created from a prefab. Use node_query to find prefab instance nodes. Format: "12345678-abcd-1234-5678-123456789abc"'
                        }
                    },
                    required: ['action']
                }
            },
            // 4. Prefab edit mode - IMPORTANT: Complete workflow for editing prefabs
            {
                name: 'prefab_edit',
                description: 'PREFAB EDIT WORKFLOW: Edit prefab content in dedicated editing mode. CRITICAL WORKFLOW: 1) "enter" edit mode (switches to prefab scene) → 2) make modifications using other tools → 3) "save" changes → 4) "exit" back to main scene. IMPORTANT: Always save before exit to persist changes.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        action: {
                            type: 'string',
                            enum: ['enter', 'save', 'exit', 'test'],
                            description: 'Edit operation: "enter" = start editing prefab in dedicated scene (requires prefabPath) | "save" = persist current changes to prefab file | "exit" = return to main scene (REMEMBER to save first) | "test" = create test instance to verify changes (requires parentUuid)'
                        },
                        prefabPath: {
                            type: 'string',
                            description: 'Prefab file path (REQUIRED for enter/save/exit actions). Must be valid .prefab file. Examples: "db://assets/prefabs/Player.prefab". For enter: opens prefab for editing. For save/exit: specifies which prefab to save/close.'
                        },
                        parentUuid: {
                            type: 'string',
                            description: 'Parent node for test instance (test action only). Use node_query to find parent UUID. Creates temporary instance to verify prefab changes work correctly. Format: "12345678-abcd-1234-5678-123456789abc"'
                        }
                    },
                    required: ['action', 'prefabPath']
                }
            }
        ];
    }
    async execute(toolName, args) {
        switch (toolName) {
            case 'prefab_browse':
                return await this.handlePrefabBrowse(args);
            case 'prefab_lifecycle':
                return await this.handlePrefabLifecycle(args);
            case 'prefab_instance':
                return await this.handlePrefabInstance(args);
            case 'prefab_edit':
                return await this.handlePrefabEdit(args);
            default:
                throw new Error(`Unknown tool: ${toolName}`);
        }
    }
    async getPrefabList(folder = 'db://assets') {
        return new Promise((resolve) => {
            const pattern = folder.endsWith('/') ?
                `${folder}**/*.prefab` : `${folder}/**/*.prefab`;
            Editor.Message.request('asset-db', 'query-assets', {
                pattern: pattern
            }).then((results) => {
                const prefabs = results.map(asset => ({
                    name: asset.name,
                    path: asset.url,
                    uuid: asset.uuid,
                    folder: asset.url.substring(0, asset.url.lastIndexOf('/'))
                }));
                resolve({ success: true, data: prefabs });
            }).catch((err) => {
                resolve({ success: false, error: err.message });
            });
        });
    }
    async instantiatePrefab(args) {
        return new Promise(async (resolve) => {
            try {
                // 获取预制体资源信息
                const assetInfo = await Editor.Message.request('asset-db', 'query-asset-info', args.prefabPath);
                if (!assetInfo) {
                    throw new Error('预制体未找到');
                }
                // 记录撤销操作
                await this.recordUndoOperation('instantiate-prefab', args.parentUuid || 'scene');
                // 使用编辑器标准流程
                const result = await this.instantiatePrefabStandard(args, assetInfo);
                if (result.success) {
                    // 实例化预制体不需要刷新全部资源
                    resolve(result);
                    return;
                }
                // 回退方法
                console.log('标准方法失败，使用简化方법...');
                const fallbackResult = await this.instantiatePrefabSimple(args, assetInfo);
                // 实例化预制体不需要刷新全部资源
                resolve(fallbackResult);
            }
            catch (err) {
                resolve({
                    success: false,
                    error: `预制体实例化失败: ${err.message}`,
                    instruction: '请检查预制体路径是否正确，确保预制体文件格式正确'
                });
            }
        });
    }
    async createPrefabWithAssetDB(nodeUuid, savePath, prefabName, includeChildren, includeComponents) {
        try {
            const nodeData = await this.getNodeData(nodeUuid);
            if (!nodeData) {
                return { success: false, error: '无法获取节点数据' };
            }
            // Serialize the complete prefab before AssetDB imports it and assigns its UUID.
            const content = await this.createStandardPrefabContent(nodeData, prefabName, includeChildren, includeComponents);
            const assetInfo = await Editor.Message.request('asset-db', 'create-asset', savePath, JSON.stringify(content, null, 2), {
                overwrite: true,
                rename: false
            });
            if (!(assetInfo === null || assetInfo === void 0 ? void 0 : assetInfo.uuid)) {
                return { success: false, error: '无法获取引擎分配的预制体UUID' };
            }
            return {
                success: true,
                data: {
                    prefabUuid: assetInfo.uuid,
                    prefabPath: savePath,
                    nodeUuid,
                    prefabName,
                    convertedToPrefabInstance: false,
                    convertResult: { success: false, error: '原始节点保留在场景中，未替换为预制体实例' },
                    message: '预制体已创建，原始节点保持不变'
                }
            };
        }
        catch (error) {
            return { success: false, error: `创建预制体失败: ${error}` };
        }
    }
    async createPrefab(args) {
        return new Promise(async (resolve) => {
            try {
                // 支持 prefabPath 和 savePath 两种参数名
                const pathParam = args.prefabPath || args.savePath;
                if (!pathParam) {
                    resolve({
                        success: false,
                        error: '缺少预制体路径参数。请提供 prefabPath 或 savePath。'
                    });
                    return;
                }
                const prefabName = args.prefabName || 'NewPrefab';
                const fullPath = pathParam.endsWith('.prefab') ?
                    pathParam : `${pathParam}/${prefabName}.prefab`;
                // 如果目标路径已存在同名预制体，先静默删除以避免编辑器弹出覆盖确认对话框
                try {
                    const existingAsset = await Editor.Message.request('asset-db', 'query-asset-info', fullPath);
                    if (existingAsset && existingAsset.uuid) {
                        await Editor.Message.request('asset-db', 'delete-asset', fullPath);
                        await new Promise(r => setTimeout(r, 300)); // 等待文件系统同步
                    }
                }
                catch (_a) {
                    // 不存在则忽略
                }
                // 记录撤销操作
                await this.recordUndoOperation('create-prefab', args.nodeUuid);
                // 优先使用 scene.create-prefab 原生 API（最可靠，引擎自行序列化）
                console.log('使用 scene.create-prefab 原生 API...');
                const sceneResult = await this.createPrefabWithSceneNative(args.nodeUuid, fullPath, prefabName);
                if (sceneResult.success) {
                    await this.refreshAssets(fullPath);
                    resolve(sceneResult);
                    return;
                }
                console.log('原生 API 失败，回退到 asset-db 方法:', sceneResult.error);
                // 回退：使用 asset-db 方法创建预制体
                console.log('使用 asset-db 方法创建预制体...');
                const assetDbResult = await this.createPrefabWithAssetDB(args.nodeUuid, fullPath, prefabName, true, // includeChildren
                true // includeComponents
                );
                if (assetDbResult.success) {
                    await this.refreshAssets(fullPath);
                    resolve(assetDbResult);
                    return;
                }
                // 最后使用自定义实现
                console.log('asset-db方法失败，使用自定义实现...');
                const customResult = await this.createPrefabCustom(args.nodeUuid, fullPath, prefabName);
                if (customResult.success) {
                    await this.refreshAssets(fullPath);
                }
                resolve(customResult);
            }
            catch (error) {
                resolve({
                    success: false,
                    error: `创建预制体时发生错误: ${error}`
                });
            }
        });
    }
    /**
     * Create prefab using native scene.create-prefab API (most reliable).
     * Does NOT patch the prefab afterward — trusts the engine serialization completely.
     */
    async createPrefabWithSceneNative(nodeUuid, prefabPath, prefabName) {
        var _a;
        try {
            // Ensure directory exists (silently)
            const dirPath = prefabPath.substring(0, prefabPath.lastIndexOf('/'));
            try {
                await Editor.Message.request('asset-db', 'create-asset', dirPath, null, { overwrite: true, rename: false });
            }
            catch ( /* already exists */_b) { /* already exists */ }
            // Delete existing prefab to avoid overwrite confirmation dialog
            try {
                const existing = await Editor.Message.request('asset-db', 'query-asset-info', prefabPath);
                if (existing && existing.uuid) {
                    await Editor.Message.request('asset-db', 'delete-asset', prefabPath);
                    await new Promise(r => setTimeout(r, 300));
                }
            }
            catch ( /* doesn't exist, ok */_c) { /* doesn't exist, ok */ }
            // Use native API.
            // 3.8.x 的声明是 createPrefab(uuid: string, url: string) —— 位置参数。
            // 之前传的是 { nodeUuid, url } 对象，引擎收不到参数，什么也不做并返回
            // undefined，于是每次都判失败、回落到手搓序列化路径。
            let result = await Editor.Message.request('scene', 'create-prefab', nodeUuid, prefabPath);
            if (result === undefined || result === null) {
                // 个别版本可能仍接受对象形式，再试一次再放弃。
                try {
                    result = await Editor.Message.request('scene', 'create-prefab', {
                        nodeUuid: nodeUuid,
                        url: prefabPath
                    });
                }
                catch ( /* 交给下面的资产校验判定 */_d) { /* 交给下面的资产校验判定 */ }
            }
            // Verify. asset-db 的导入是异步的，固定等 500ms 再查一次，索引稍慢就会
            // 查不到 → 误判原生 API 失败 → 回落到手搓序列化路径。备胎因此变成了常态，
            // 而手搓路径的保真度远不如引擎自己序列化。这里改成轮询重试。
            let assetInfo = null;
            const deadline = Date.now() + 8000;
            let waited = 0;
            while (Date.now() < deadline) {
                await new Promise(r => setTimeout(r, 250));
                waited += 250;
                try {
                    assetInfo = await Editor.Message.request('asset-db', 'query-asset-info', prefabPath);
                }
                catch (_e) {
                    assetInfo = null;
                }
                if (assetInfo && assetInfo.uuid)
                    break;
            }
            if (assetInfo && assetInfo.uuid) {
                if (waited > 500) {
                    console.log(`[Prefab] scene.create-prefab 资产在 ${waited}ms 后才可查询`
                        + `（旧逻辑固定等 500ms，会在此误判失败并回落到手搓路径）`);
                }
                return {
                    success: true,
                    message: `✅ Prefab created: ${prefabName}`,
                    data: {
                        prefabPath,
                        prefabName,
                        prefabUuid: assetInfo.uuid,
                        nodeUuid,
                        method: 'scene-native'
                    }
                };
            }
            return {
                success: false,
                error: `scene.create-prefab returned (${(_a = JSON.stringify(result)) === null || _a === void 0 ? void 0 : _a.slice(0, 120)}) `
                    + `but asset not found at ${prefabPath} after ${waited}ms`
            };
        }
        catch (err) {
            return { success: false, error: `scene.create-prefab failed: ${err.message}` };
        }
    }
    // 记录撤销操作 - 暂时禁用，因为API不存在
    async recordUndoOperation(operation, nodeUuid) {
        try {
            // 暂时注释掉不存在的API调用
            // await Editor.Message.request('scene', 'undo.record', {
            //     operation: operation,
            //     nodeUuid: nodeUuid,
            //     timestamp: Date.now()
            // });
            console.log(`撤销记录跳过 (API不存在): ${operation} for ${nodeUuid}`);
        }
        catch (error) {
            console.log(`撤销记录保存失败: ${error}`);
            // 不阻断主流程
        }
    }
    // 刷新资源 - 优化版本，避免不必要的全局刷新
    async refreshAssets(assetPath) {
        try {
            if (assetPath) {
                // 刷新特定资源
                await Editor.Message.request('asset-db', 'refresh-asset', assetPath);
            }
            else {
                // 避免全局刷新，只刷新资源目录
                console.log('跳过全局资源刷新，避免编辑器重新加载');
                // 如果确实需要刷新，可以手动调用：
                // await Editor.Message.request('asset-db', 'refresh');
            }
        }
        catch (error) {
            console.log(`资源刷新失败: ${error}`);
            // 不阻断主流程
        }
    }
    // 使用编辑器标准流程实例化预制体
    async instantiatePrefabStandard(args, assetInfo) {
        return new Promise(async (resolve) => {
            try {
                const parentUuid = args.parentUuid || 'ae46a3bb-5483-43dc-8152-8c5e42a0a9aa'; // 默认场景根节点
                // 1. 开始记录
                await Editor.Message.request('scene', 'begin-recording', [parentUuid]);
                // 2. 创建节点（使用assetUuid参数）
                const createNodeOptions = {
                    parent: parentUuid,
                    assetUuid: assetInfo.uuid,
                    name: args.name || assetInfo.name || 'PrefabInstance',
                    type: 'cc.Prefab'
                };
                const nodeUuid = await Editor.Message.request('scene', 'create-node', createNodeOptions);
                const uuid = Array.isArray(nodeUuid) ? nodeUuid[0] : nodeUuid;
                // 3. 如果有位置参数，调整节点位置
                if (args.position) {
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: uuid,
                        path: 'position',
                        dump: { value: args.position }
                    });
                }
                // 4. 如果需要调整在父节点中的顺序
                if (args.siblingIndex !== undefined && args.siblingIndex >= 0) {
                    await Editor.Message.request('scene', 'move-array-element', {
                        uuid: parentUuid,
                        path: 'children',
                        target: args.siblingIndex,
                        offset: 0
                    });
                }
                // 5. 结束记录
                await Editor.Message.request('scene', 'end-recording', [`instantiate-${Date.now()}`]);
                resolve({
                    success: true,
                    data: {
                        nodeUuid: uuid,
                        prefabPath: args.prefabPath,
                        parentUuid: parentUuid,
                        position: args.position,
                        message: '预制体实例化成功（使用编辑器标准流程）'
                    }
                });
            }
            catch (error) {
                console.log('编辑器标准流程失败:', error);
                resolve({
                    success: false,
                    error: `编辑器标准流程失败: ${error}`
                });
            }
        });
    }
    // 简化的实例化方法
    async instantiatePrefabSimple(args, assetInfo) {
        return new Promise(async (resolve) => {
            try {
                // 使用简化的 create-node API
                const createNodeOptions = {
                    assetUuid: assetInfo.uuid
                };
                // 设置父节点
                if (args.parentUuid) {
                    createNodeOptions.parent = args.parentUuid;
                }
                // 设置节点名称
                if (args.name) {
                    createNodeOptions.name = args.name;
                }
                else if (assetInfo.name) {
                    createNodeOptions.name = assetInfo.name;
                }
                // 设置初始属性（如位置）
                if (args.position) {
                    createNodeOptions.dump = {
                        position: {
                            value: args.position
                        }
                    };
                }
                // 创建节点
                const nodeUuid = await Editor.Message.request('scene', 'create-node', createNodeOptions);
                const uuid = Array.isArray(nodeUuid) ? nodeUuid[0] : nodeUuid;
                resolve({
                    success: true,
                    data: {
                        nodeUuid: uuid,
                        prefabPath: args.prefabPath,
                        parentUuid: args.parentUuid,
                        position: args.position,
                        message: '预制体实例化成功（使用简化方法）'
                    }
                });
            }
            catch (error) {
                resolve({
                    success: false,
                    error: `简化方法失败: ${error}`
                });
            }
        });
    }
    // 1. Prefab browse handler
    async handlePrefabBrowse(args) {
        try {
            const { action } = args;
            switch (action) {
                case 'list':
                    return await this.getPrefabList(args.folder);
                case 'info':
                    if (!args.prefabPath) {
                        return { success: false, error: 'prefabPath required for info action' };
                    }
                    return await this.getPrefabInfo(args.prefabPath);
                case 'validate':
                    if (!args.prefabPath) {
                        return { success: false, error: 'prefabPath required for validate action' };
                    }
                    return await this.validatePrefab(args.prefabPath);
                default:
                    return { success: false, error: `Unsupported browse action: ${action}` };
            }
        }
        catch (error) {
            return { success: false, error: `Browse operation failed: ${error}` };
        }
    }
    // 2. Prefab lifecycle handler
    async handlePrefabLifecycle(args) {
        var _a;
        try {
            const { action } = args;
            switch (action) {
                case 'create':
                    if (!args.nodeUuid || !args.prefabName || !args.savePath) {
                        return { success: false, error: 'nodeUuid, prefabName, savePath required for create' };
                    }
                    const createResult = await this.createPrefab({
                        nodeUuid: args.nodeUuid,
                        prefabName: args.prefabName,
                        savePath: args.savePath
                    });
                    if (createResult.success) {
                        return {
                            success: true,
                            data: {
                                prefabPath: ((_a = createResult.data) === null || _a === void 0 ? void 0 : _a.prefabPath) || args.savePath,
                                message: '✅ Prefab created'
                            }
                        };
                    }
                    return createResult;
                case 'delete':
                    if (!args.prefabPath) {
                        return { success: false, error: 'prefabPath required for delete' };
                    }
                    try {
                        await Editor.Message.request('asset-db', 'delete-asset', args.prefabPath);
                        await this.refreshAssets();
                        return {
                            success: true,
                            data: { message: '✅ Prefab deleted' }
                        };
                    }
                    catch (error) {
                        return { success: false, error: `Delete failed: ${error}` };
                    }
                default:
                    return { success: false, error: `Unsupported lifecycle action: ${action}` };
            }
        }
        catch (error) {
            return { success: false, error: `Lifecycle operation failed: ${error}` };
        }
    }
    // 3. Prefab instance handler
    async handlePrefabInstance(args) {
        try {
            const { action } = args;
            switch (action) {
                case 'instantiate':
                    if (!args.prefabPath) {
                        return { success: false, error: 'prefabPath required for instantiate' };
                    }
                    const instantiateResult = await this.instantiatePrefab({
                        prefabPath: args.prefabPath,
                        parentUuid: args.parentUuid,
                        position: args.position
                    });
                    if (instantiateResult.success) {
                        return {
                            success: true,
                            data: {
                                nodeUuid: instantiateResult.data.nodeUuid,
                                message: '✅ Prefab instantiated'
                            }
                        };
                    }
                    return instantiateResult;
                case 'unlink':
                    if (!args.nodeUuid) {
                        return { success: false, error: 'nodeUuid required for unlink' };
                    }
                    const unlinkResult = await this.unlinkPrefab(args.nodeUuid);
                    if (unlinkResult.success) {
                        const unlinkData = unlinkResult.data || {};
                        return {
                            success: true,
                            data: {
                                message: '✅ Prefab unlinked',
                                verified: unlinkData.verified,
                                isPrefabInstance: unlinkData.isPrefabInstance
                            }
                        };
                    }
                    return unlinkResult;
                case 'apply':
                    if (!args.nodeUuid) {
                        return { success: false, error: 'nodeUuid required for apply' };
                    }
                    const applyResult = await this.applyPrefab(args.nodeUuid);
                    if (applyResult.success) {
                        const applyData = applyResult.data || {};
                        return {
                            success: true,
                            data: {
                                message: '✅ Changes applied to prefab',
                                verified: applyData.verified,
                                applyResult: applyData.applyResult,
                                prefabPath: applyData.prefabPath
                            }
                        };
                    }
                    return applyResult;
                case 'revert':
                    if (!args.nodeUuid) {
                        return { success: false, error: 'nodeUuid required for revert' };
                    }
                    return await this.revertPrefab(args.nodeUuid);
                default:
                    return { success: false, error: `Unsupported instance action: ${action}` };
            }
        }
        catch (error) {
            return { success: false, error: `Instance operation failed: ${error}` };
        }
    }
    // 4. Prefab edit workflow handler
    async handlePrefabEdit(args) {
        try {
            // Auto-fill prefabPath from _editingPrefabPath when not provided (for save/exit)
            if (!args.prefabPath && this._editingPrefabPath && (args.action === 'save' || args.action === 'exit')) {
                args.prefabPath = this._editingPrefabPath;
            }
            const { action, prefabPath } = args;
            switch (action) {
                case 'enter':
                    const enterResult = await this.enterPrefabEditMode(prefabPath);
                    if (enterResult.success) {
                        const enterData = enterResult.data || {};
                        return {
                            success: true,
                            data: {
                                status: 'editing',
                                prefabPath: prefabPath,
                                message: '✅ Entered prefab edit mode',
                                reminder: '⚠️  IMPORTANT: After making changes, you MUST call save action, then exit action to return to scene',
                                verified: enterData.verified,
                                currentMode: enterData.currentMode,
                                currentRoot: enterData.currentRoot
                            }
                        };
                    }
                    return enterResult;
                case 'save':
                    const saveResult = await this.savePrefabDirect(prefabPath);
                    if (saveResult.success) {
                        const saveData = saveResult.data || {};
                        return {
                            success: true,
                            data: {
                                status: 'saved',
                                prefabPath: prefabPath,
                                message: '✅ Prefab saved',
                                reminder: '⚠️  IMPORTANT: You MUST call exit action now to return to scene view',
                                verified: saveData.verified
                            }
                        };
                    }
                    return saveResult;
                case 'exit':
                    const exitResult = await this.exitPrefabEditMode();
                    if (exitResult.success) {
                        const exitData = exitResult.data || {};
                        return {
                            success: true,
                            data: {
                                status: 'scene',
                                message: '✅ Returned to scene view',
                                note: 'Prefab editing complete',
                                verified: exitData.verified,
                                currentMode: exitData.currentMode,
                                currentRoot: exitData.currentRoot
                            }
                        };
                    }
                    return exitResult;
                case 'test':
                    return await this.testPrefabChanges(prefabPath, args.parentUuid);
                default:
                    return { success: false, error: `Unsupported edit action: ${action}` };
            }
        }
        catch (error) {
            return { success: false, error: `Prefab edit failed: ${error}` };
        }
    }
    async createPrefabCustom(nodeUuid, prefabPath, prefabName) {
        return new Promise(async (resolve) => {
            try {
                // 1. 获取源节点的完整数据
                const nodeData = await this.getNodeData(nodeUuid);
                if (!nodeData) {
                    resolve({
                        success: false,
                        error: `无法找到节点: ${nodeUuid}`
                    });
                    return;
                }
                // 2. 生成预制体UUID
                const prefabUuid = this.generateUUID();
                // 3. 基于官方格式创建预制体数据结构
                console.log('=== 开始创建预制体 ===');
                const prefabJsonData = await this.createStandardPrefabContent(nodeData, prefabName, true, true);
                // 4. 创建标准meta文件数据
                const standardMetaData = this.createStandardMetaData(prefabName, prefabUuid);
                // 5. 保存预制体和meta文件
                const saveResult = await this.savePrefabWithMeta(prefabPath, prefabJsonData, standardMetaData);
                if (saveResult.success) {
                    resolve({
                        success: true,
                        data: {
                            prefabUuid: prefabUuid,
                            prefabPath: prefabPath,
                            nodeUuid: nodeUuid,
                            prefabName: prefabName,
                            convertedToPrefabInstance: false,
                            message: '预制体已创建，原始节点保持不变'
                        }
                    });
                }
                else {
                    resolve({
                        success: false,
                        error: saveResult.error || '保存预制体文件失败'
                    });
                }
            }
            catch (error) {
                resolve({
                    success: false,
                    error: `创建预制体时发生错误: ${error}`
                });
            }
        });
    }
    async getNodeData(nodeUuid) {
        return new Promise(async (resolve) => {
            try {
                // 首先获取基本节点信息
                const nodeInfo = await Editor.Message.request('scene', 'query-node', nodeUuid);
                if (!nodeInfo) {
                    resolve(null);
                    return;
                }
                console.log(`获取节点 ${nodeUuid} 的基本信息成功`);
                // 使用query-node-tree获取包含子节点的完整结构
                const nodeTree = await this.getNodeWithChildren(nodeUuid);
                if (nodeTree) {
                    console.log(`获取节点 ${nodeUuid} 的完整树结构成功`);
                    resolve(nodeTree);
                }
                else {
                    resolve(nodeInfo);
                }
            }
            catch (error) {
                console.warn(`获取节点数据失败 ${nodeUuid}:`, error);
                resolve(null);
            }
        });
    }
    // 使用query-node-tree获取包含子节点的完整节点结构
    async getNodeWithChildren(nodeUuid) {
        try {
            // 获取整个场景树
            const tree = await Editor.Message.request('scene', 'query-node-tree');
            if (!tree) {
                return null;
            }
            // 在树中查找指定的节点
            const targetNode = this.findNodeInTree(tree, nodeUuid);
            if (targetNode) {
                console.log(`在场景树中找到节点 ${nodeUuid}，子节点数量: ${targetNode.children ? targetNode.children.length : 0}`);
                // 增强节点树，获取每个节点的正确组件信息
                const enhancedTree = await this.enhanceTreeWithMCPComponents(targetNode);
                return enhancedTree;
            }
            return null;
        }
        catch (error) {
            console.warn(`获取节点树结构失败 ${nodeUuid}:`, error);
            return null;
        }
    }
    // 在节点树中递归查找指定UUID的节点
    findNodeInTree(node, targetUuid) {
        var _a;
        if (!node)
            return null;
        // 检查当前节点
        if (node.uuid === targetUuid || ((_a = node.value) === null || _a === void 0 ? void 0 : _a.uuid) === targetUuid) {
            return node;
        }
        // 递归检查子节点
        if (node.children && Array.isArray(node.children)) {
            for (const child of node.children) {
                const found = this.findNodeInTree(child, targetUuid);
                if (found) {
                    return found;
                }
            }
        }
        return null;
    }
    /**
     * 使用 Editor.Message.request 增强节点树，获取正确的组件信息
     */
    async enhanceTreeWithMCPComponents(node) {
        if (!node || !node.uuid) {
            return node;
        }
        try {
            // 使用 query-node 获取节点完整 dump（包含组件属性值）
            const nodeData = await Editor.Message.request('scene', 'query-node', node.uuid);
            if (nodeData) {
                // 保存节点的 transform 等属性（从 dump 中获取实际值）
                if (nodeData.position)
                    node.position = nodeData.position;
                if (nodeData.rotation)
                    node.rotation = nodeData.rotation;
                if (nodeData.scale)
                    node.scale = nodeData.scale;
                if (nodeData.active !== undefined)
                    node.active = nodeData.active;
                if (nodeData._layer !== undefined)
                    node.layer = nodeData._layer;
                // 获取完整的组件数据（含属性值）
                if (nodeData.__comps__ && Array.isArray(nodeData.__comps__)) {
                    node.components = nodeData.__comps__.map((comp) => {
                        const type = comp.__type__ || comp.cid || comp.type || 'unknown';
                        // 从 Cocos dump 格式提取属性的实际值
                        // dump 格式: comp.value._propName = { name, value, type, ... }
                        // 需要提取: comp.value._propName.value → properties._propName
                        const properties = {};
                        if (comp.value && typeof comp.value === 'object') {
                            for (const [key, val] of Object.entries(comp.value)) {
                                if (key === 'uuid' || key === 'node' || key === '__type__' || key === '__scriptAsset')
                                    continue;
                                // 保留完整的 dump 描述符 { name, value, type, ... }
                                // processComponentProperty 需要 .type 来识别资源引用类型（如 cc.SpriteFrame）
                                // getPropVal 已有 descriptor 解包逻辑，不受影响
                                properties[key] = val;
                            }
                        }
                        // ...comp 必须在前:它自带的 type 对自定义脚本是类名(如 "LocaleLabel"),
                        // 放在后面会把上面算出的 CID 覆盖掉,prefab 里就成了类名,引擎加载不到。
                        return Object.assign(Object.assign({}, comp), { type, properties });
                    });
                    console.log(`节点 ${node.uuid} 获取到 ${node.components.length} 个组件（含属性值）`);
                }
            }
        }
        catch (error) {
            console.warn(`获取节点 ${node.uuid} 的组件信息失败:`, error);
        }
        // 递归处理子节点
        if (node.children && Array.isArray(node.children)) {
            for (let i = 0; i < node.children.length; i++) {
                node.children[i] = await this.enhanceTreeWithMCPComponents(node.children[i]);
            }
        }
        return node;
    }
    // 验证节点数据是否有效
    isValidNodeData(nodeData) {
        if (!nodeData)
            return false;
        if (typeof nodeData !== 'object')
            return false;
        // 检查基本属性 - 适配query-node-tree的数据格式
        return nodeData.hasOwnProperty('uuid') ||
            nodeData.hasOwnProperty('name') ||
            nodeData.hasOwnProperty('__type__') ||
            (nodeData.value && (nodeData.value.hasOwnProperty('uuid') ||
                nodeData.value.hasOwnProperty('name') ||
                nodeData.value.hasOwnProperty('__type__')));
    }
    // 获取需要处理的子节点数据
    getChildrenToProcess(nodeData) {
        const children = [];
        // 方法1: 直接从children数组获取（从query-node-tree返回的数据）
        if (nodeData.children && Array.isArray(nodeData.children)) {
            for (const child of nodeData.children) {
                // query-node-tree返回的子节点通常已经是完整的数据结构
                if (this.isValidNodeData(child)) {
                    children.push(child);
                }
            }
        }
        else {
            console.log('节点没有子节点或children数组为空');
        }
        return children;
    }
    generateUUID() {
        // 生成符合Cocos Creator格式的UUID
        const chars = '0123456789abcdef';
        let uuid = '';
        for (let i = 0; i < 32; i++) {
            if (i === 8 || i === 12 || i === 16 || i === 20) {
                uuid += '-';
            }
            uuid += chars[Math.floor(Math.random() * chars.length)];
        }
        return uuid;
    }
    generateFileId() {
        // 生成文件ID（简化版本）
        const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789+/';
        let fileId = '';
        for (let i = 0; i < 22; i++) {
            fileId += chars[Math.floor(Math.random() * chars.length)];
        }
        return fileId;
    }
    async revertPrefab(nodeUuid) {
        return new Promise(async (resolve) => {
            try {
                // 先获取节点信息以确定预制体资源UUID
                const nodeInfo = await Editor.Message.request('scene', 'query-node', nodeUuid);
                if (!nodeInfo || !nodeInfo.__prefab__) {
                    resolve({
                        success: false,
                        error: 'Node is not a prefab instance'
                    });
                    return;
                }
                const prefabAssetUuid = nodeInfo.__prefab__.uuid;
                // 使用正确的API: restore-prefab (必须 await)
                await Editor.Message.request('scene', 'restore-prefab', nodeUuid, prefabAssetUuid);
                // 等待编辑器处理还原
                await new Promise(resolve => setTimeout(resolve, 300));
                // 验证还原结果
                let verified = false;
                let revertedNodeInfo = null;
                try {
                    revertedNodeInfo = await Editor.Message.request('scene', 'query-node', nodeUuid);
                    // 如果能查到节点，说明还原操作至少执行了
                    verified = !!revertedNodeInfo;
                }
                catch (verifyErr) {
                    console.warn('验证还原结果失败:', verifyErr);
                }
                const nodeName = revertedNodeInfo === null || revertedNodeInfo === void 0 ? void 0 : revertedNodeInfo.name;
                const nodeNameStr = typeof nodeName === 'object' && nodeName !== null ? nodeName.value : (nodeName || null);
                resolve({
                    success: true,
                    data: {
                        message: verified ? 'Prefab reverted successfully' : 'Prefab revert requested but could not verify result',
                        nodeUuid: nodeUuid,
                        prefabAssetUuid,
                        verified,
                        nodeName: nodeNameStr
                    }
                });
            }
            catch (error) {
                resolve({ success: false, error: `Failed to get node info: ${error}` });
            }
        });
    }
    async getPrefabInfo(prefabPath) {
        return new Promise((resolve) => {
            Editor.Message.request('asset-db', 'query-asset-info', prefabPath).then((assetInfo) => {
                if (!assetInfo) {
                    throw new Error('Prefab not found');
                }
                return Editor.Message.request('asset-db', 'query-asset-meta', assetInfo.uuid);
            }).then((metaInfo) => {
                const info = {
                    name: metaInfo.name,
                    uuid: metaInfo.uuid,
                    path: prefabPath,
                    folder: prefabPath.substring(0, prefabPath.lastIndexOf('/')),
                    createTime: metaInfo.createTime,
                    modifyTime: metaInfo.modifyTime,
                    dependencies: metaInfo.depends || []
                };
                resolve({ success: true, data: info });
            }).catch((err) => {
                resolve({ success: false, error: err.message });
            });
        });
    }
    async validatePrefab(prefabPath) {
        return new Promise((resolve) => {
            try {
                // 读取预制体文件内容
                Editor.Message.request('asset-db', 'query-asset-info', prefabPath).then((assetInfo) => {
                    if (!assetInfo) {
                        resolve({
                            success: false,
                            error: '预制体文件不存在'
                        });
                        return;
                    }
                    // 获取预制体文件的磁盘路径
                    Editor.Message.request('asset-db', 'query-path', prefabPath).then((diskPath) => {
                        if (!diskPath) {
                            resolve({
                                success: false,
                                error: 'Cannot get prefab disk path'
                            });
                            return;
                        }
                        // 使用Node.js fs读取文件
                        const fs = require('fs');
                        try {
                            const content = fs.readFileSync(diskPath, 'utf8');
                            const prefabData = JSON.parse(content);
                            const validationResult = this.validatePrefabFormat(prefabData);
                            resolve({
                                success: true,
                                data: {
                                    isValid: validationResult.isValid,
                                    issues: validationResult.issues,
                                    nodeCount: validationResult.nodeCount,
                                    componentCount: validationResult.componentCount,
                                    message: validationResult.isValid ? '预制体格式有效' : '预制体格式存在问题'
                                }
                            });
                        }
                        catch (parseError) {
                            resolve({
                                success: false,
                                error: '预制体文件格式错误，无法解析JSON'
                            });
                        }
                    }).catch((error) => {
                        resolve({
                            success: false,
                            error: `读取预制体文件失败: ${error.message}`
                        });
                    });
                }).catch((error) => {
                    resolve({
                        success: false,
                        error: `查询预制体信息失败: ${error.message}`
                    });
                });
            }
            catch (error) {
                resolve({
                    success: false,
                    error: `验证预制体时发生错误: ${error}`
                });
            }
        });
    }
    validatePrefabFormat(prefabData) {
        const issues = [];
        let nodeCount = 0;
        let componentCount = 0;
        // 检查基本结构
        if (!Array.isArray(prefabData)) {
            issues.push('预制体数据必须是数组格式');
            return { isValid: false, issues, nodeCount, componentCount };
        }
        if (prefabData.length === 0) {
            issues.push('预制体数据为空');
            return { isValid: false, issues, nodeCount, componentCount };
        }
        // 检查第一个元素是否为预制体资产
        const firstElement = prefabData[0];
        if (!firstElement || firstElement.__type__ !== 'cc.Prefab') {
            issues.push('第一个元素必须是cc.Prefab类型');
        }
        // 统计节点和组件
        prefabData.forEach((item) => {
            if (item.__type__ === 'cc.Node') {
                nodeCount++;
            }
            else if (item.__type__ && item.__type__.includes('cc.')) {
                componentCount++;
            }
        });
        // 检查必要的字段
        if (nodeCount === 0) {
            issues.push('预制体必须包含至少一个节点');
        }
        return {
            isValid: issues.length === 0,
            issues,
            nodeCount,
            componentCount
        };
    }
    /**
     * 创建符合 Cocos Creator 标准的预制体内容
     * 完整实现递归节点树处理，匹配引擎标准格式
     */
    async createStandardPrefabContent(nodeData, prefabName, includeChildren, includeComponents) {
        console.log('开始创建引擎标准预制体内容...');
        const prefabData = [];
        let currentId = 0;
        // 1. 创建预制体资产对象 (index 0)
        const prefabAsset = {
            "__type__": "cc.Prefab",
            "_name": prefabName || "", // 确保预制体名称不为空
            "_objFlags": 0,
            "__editorExtras__": {},
            "_native": "",
            "data": {
                "__id__": 1
            },
            "optimizationPolicy": 0,
            "persistent": false
        };
        prefabData.push(prefabAsset);
        currentId++;
        // 2. 递归创建完整的节点树结构
        const context = {
            prefabData,
            currentId: currentId + 1, // 根节点占用索引1，子节点从索引2开始
            prefabAssetIndex: 0,
            nodeFileIds: new Map(), // 存储节点ID到fileId的映射
            nodeUuidToIndex: new Map(), // 存储节点UUID到索引的映射
            componentUuidToIndex: new Map(),
            pendingComponents: []
        };
        // 创建根节点和整个节点树 - 注意：根节点的父节点应该是null，不是预制体对象
        await this.createCompleteNodeTree(nodeData, null, 1, context, includeChildren, includeComponents, prefabName);
        // All nodes and components must be indexed before resolving references between them.
        for (const { data, nodeIndex, index, prefabInfoIndex } of context.pendingComponents) {
            const component = this.createComponentObject(data, nodeIndex, context);
            component.__prefab = { "__id__": prefabInfoIndex };
            prefabData[index] = component;
        }
        // 验证并修复数组：确保无 null/undefined 条目（防止引擎反序列化时报 _name undefined）
        const validatedData = this.validateAndCompactPrefabData(prefabData);
        // 二次校验：压缩修复后仍可能残留"悬空引用"（__id__ 指向的槽位不存在）。
        // 这类损坏不会在这里报错，而是要等 Cocos 编辑器导入 .prefab 时才崩溃在 "_name" 上，
        // 届时已经是一个写入磁盘、难以定位根因的坏文件了。这里直接失败，逼上层走下一个回退方案。
        this.assertPrefabDataIntegrity(validatedData);
        console.log(`预制体内容创建完成，总共 ${validatedData.length} 个对象`);
        console.log('节点fileId映射:', Array.from(context.nodeFileIds.entries()));
        return validatedData;
    }
    /**
     * 校验预制体数据数组里所有 {"__id__": N} 引用都指向一个存在且非空的槽位。
     * 发现悬空引用直接抛错，让调用方（asset-db / custom 回退路径）捕获后返回明确的失败，
     * 而不是把一个会导致 "Cannot read properties of undefined (reading '_name')" 的坏 .prefab 写入磁盘。
     */
    assertPrefabDataIntegrity(prefabData) {
        const checkRefs = (obj, path) => {
            if (!obj || typeof obj !== 'object')
                return;
            if (Array.isArray(obj)) {
                obj.forEach((item, i) => checkRefs(item, `${path}[${i}]`));
                return;
            }
            for (const key of Object.keys(obj)) {
                const val = obj[key];
                if (val && typeof val === 'object') {
                    if ('__id__' in val && typeof val.__id__ === 'number') {
                        if (val.__id__ < 0 || val.__id__ >= prefabData.length || prefabData[val.__id__] == null) {
                            throw new Error(`预制体数据存在悬空引用: ${path}.${key} -> __id__:${val.__id__}（数组长度 ${prefabData.length}）`);
                        }
                    }
                    else {
                        checkRefs(val, `${path}.${key}`);
                    }
                }
            }
        };
        prefabData.forEach((obj, i) => checkRefs(obj, `data[${i}]`));
    }
    /**
     * 验证并修复预制体数据数组：
     * - 移除 null/undefined 条目（稀疏数组空洞）
     * - 重新映射所有 __id__ 引用以匹配新索引
     * 防止引擎反序列化时因 null 条目报 "Cannot read properties of undefined (reading '_name')"
     */
    validateAndCompactPrefabData(prefabData) {
        // 检查是否有 null/undefined 条目
        let hasNulls = false;
        for (let i = 0; i < prefabData.length; i++) {
            if (prefabData[i] == null) {
                hasNulls = true;
                console.warn(`[Prefab] 数据数组索引 ${i} 为 null/undefined，将进行修复`);
                break;
            }
        }
        if (!hasNulls) {
            return prefabData; // 数组完整，无需修复
        }
        // 构建旧索引 → 新索引的映射
        const indexMap = new Map();
        const compacted = [];
        for (let oldIdx = 0; oldIdx < prefabData.length; oldIdx++) {
            if (prefabData[oldIdx] != null) {
                indexMap.set(oldIdx, compacted.length);
                compacted.push(prefabData[oldIdx]);
            }
        }
        // 深度遍历所有对象，重新映射 __id__ 引用
        const remapRefs = (obj) => {
            if (!obj || typeof obj !== 'object')
                return;
            if (Array.isArray(obj)) {
                for (const item of obj)
                    remapRefs(item);
                return;
            }
            for (const key of Object.keys(obj)) {
                const val = obj[key];
                if (val && typeof val === 'object') {
                    if ('__id__' in val && typeof val.__id__ === 'number') {
                        const newIdx = indexMap.get(val.__id__);
                        if (newIdx !== undefined) {
                            val.__id__ = newIdx;
                        }
                        else {
                            console.warn(`[Prefab] __id__ 引用 ${val.__id__} 无法映射，保持原值`);
                        }
                    }
                    else {
                        remapRefs(val);
                    }
                }
            }
        };
        for (const obj of compacted) {
            remapRefs(obj);
        }
        console.log(`[Prefab] 数组修复完成: ${prefabData.length} → ${compacted.length} 个对象`);
        return compacted;
    }
    /**
     * 递归创建完整的节点树，包括所有子节点和对应的PrefabInfo
     */
    async createCompleteNodeTree(nodeData, parentNodeIndex, nodeIndex, context, includeChildren, includeComponents, nodeName) {
        const { prefabData } = context;
        // 创建节点对象
        const node = this.createEngineStandardNode(nodeData, parentNodeIndex, nodeName);
        // 确保节点在指定的索引位置
        while (prefabData.length <= nodeIndex) {
            prefabData.push(null);
        }
        console.log(`设置节点到索引 ${nodeIndex}: ${node._name}, _parent:`, node._parent, `_children count: ${node._children.length}`);
        prefabData[nodeIndex] = node;
        // 为当前节点生成fileId并记录UUID到索引的映射
        const nodeUuid = this.extractNodeUuid(nodeData);
        const fileId = nodeUuid || this.generateFileId();
        context.nodeFileIds.set(nodeIndex.toString(), fileId);
        // 记录节点UUID到索引的映射
        if (nodeUuid) {
            context.nodeUuidToIndex.set(nodeUuid, nodeIndex);
            console.log(`记录节点UUID映射: ${nodeUuid} -> ${nodeIndex}`);
        }
        // 先处理子节点（保持与手动创建的索引顺序一致）
        const childrenToProcess = this.getChildrenToProcess(nodeData);
        if (includeChildren && childrenToProcess.length > 0) {
            console.log(`处理节点 ${node._name} 的 ${childrenToProcess.length} 个子节点`);
            // 为每个子节点分配索引
            const childIndices = [];
            console.log(`准备为 ${childrenToProcess.length} 个子节点分配索引，当前ID: ${context.currentId}`);
            for (let i = 0; i < childrenToProcess.length; i++) {
                console.log(`处理第 ${i + 1} 个子节点，当前currentId: ${context.currentId}`);
                const childIndex = context.currentId++;
                childIndices.push(childIndex);
                node._children.push({ "__id__": childIndex });
                console.log(`✅ 添加子节点引用到 ${node._name}: {__id__: ${childIndex}}`);
            }
            console.log(`✅ 节点 ${node._name} 最终的子节点数组:`, node._children);
            // 递归创建子节点
            for (let i = 0; i < childrenToProcess.length; i++) {
                const childData = childrenToProcess[i];
                const childIndex = childIndices[i];
                await this.createCompleteNodeTree(childData, nodeIndex, childIndex, context, includeChildren, includeComponents, childData.name || `Child${i + 1}`);
            }
        }
        // 然后处理组件
        if (includeComponents && nodeData.components && Array.isArray(nodeData.components)) {
            const componentIndices = [];
            for (const component of nodeData.components) {
                const componentIndex = context.currentId++;
                componentIndices.push(componentIndex);
                node._components.push({ "__id__": componentIndex });
                // 记录组件UUID到索引的映射
                const componentUuid = this.extractComponentUuid(component);
                if (componentUuid) {
                    context.componentUuidToIndex.set(componentUuid, componentIndex);
                    console.log(`记录组件UUID映射: ${componentUuid} -> ${componentIndex}`);
                }
                else {
                    // 取不到 uuid 就无法建立映射，该组件上的所有引用最终都会被判成"外部引用"
                    // 而写成 null —— 这正是组件引用批量丢失的根因，必须叫出来。
                    console.warn(`[Prefab] 无法提取组件 uuid（type=${component === null || component === void 0 ? void 0 : component.type}），`
                        + `指向该组件的引用将全部丢失`);
                }
                // 为组件创建 CompPrefabInfo
                const compPrefabInfoIndex = context.currentId++;
                while (prefabData.length <= compPrefabInfoIndex) {
                    prefabData.push(null);
                }
                prefabData[compPrefabInfoIndex] = {
                    "__type__": "cc.CompPrefabInfo",
                    "fileId": this.generateFileId()
                };
                context.pendingComponents.push({
                    data: component, nodeIndex, index: componentIndex, prefabInfoIndex: compPrefabInfoIndex
                });
            }
            console.log(`✅ 节点 ${node._name} 添加了 ${componentIndices.length} 个组件`);
        }
        // 为当前节点创建PrefabInfo
        const prefabInfoIndex = context.currentId++;
        node._prefab = { "__id__": prefabInfoIndex };
        const prefabInfo = {
            "__type__": "cc.PrefabInfo",
            "root": { "__id__": 1 },
            "asset": { "__id__": context.prefabAssetIndex },
            "fileId": fileId,
            "instance": null,
            "targetOverrides": null,
            "nestedPrefabInstanceRoots": null
        };
        while (prefabData.length <= prefabInfoIndex) {
            prefabData.push(null);
        }
        prefabData[prefabInfoIndex] = prefabInfo;
        context.currentId = prefabInfoIndex + 1;
    }
    /**
     * 将UUID转换为Cocos Creator的压缩格式
     * 基于真实Cocos Creator编辑器的压缩算法实现
     * 前5个hex字符保持不变，剩余27个字符压缩成18个字符
     */
    uuidToCompressedId(uuid) {
        const BASE64_KEYS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';
        // 移除连字符并转为小写
        const cleanUuid = uuid.replace(/-/g, '').toLowerCase();
        // 确保UUID有效
        if (cleanUuid.length !== 32) {
            return uuid; // 如果不是有效的UUID，返回原始值
        }
        // Cocos Creator的压缩算法：前5个字符保持不变，剩余27个字符压缩成18个字符
        let result = cleanUuid.substring(0, 5);
        // 剩余27个字符需要压缩成18个字符
        const remainder = cleanUuid.substring(5);
        // 每3个hex字符压缩成2个字符
        for (let i = 0; i < remainder.length; i += 3) {
            const hex1 = remainder[i] || '0';
            const hex2 = remainder[i + 1] || '0';
            const hex3 = remainder[i + 2] || '0';
            // 将3个hex字符(12位)转换为2个base64字符
            const value = parseInt(hex1 + hex2 + hex3, 16);
            // 12位分成两个6位
            const high6 = (value >> 6) & 63;
            const low6 = value & 63;
            result += BASE64_KEYS[high6] + BASE64_KEYS[low6];
        }
        return result;
    }
    /**
     * 创建组件对象
     */
    createComponentObject(componentData, nodeIndex, context) {
        var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q, _r, _s, _t, _u, _v, _w, _x, _y, _z, _0, _1, _2, _3;
        // __type__ 优先:自定义脚本组件的 __type__ 才是引擎认的 CID,
        // 而 type 可能是显示用的类名。顺序反了会写出加载不到的组件。
        let componentType = componentData.__type__ || componentData.cid || componentData.type || 'cc.Component';
        const enabled = componentData.enabled !== undefined ? componentData.enabled : true;
        // console.log(`创建组件对象 - 原始类型: ${componentType}`);
        // 处理脚本组件 - MCP接口已经返回正确的压缩UUID格式
        if (componentType && !componentType.startsWith('cc.')) {
            console.log(`使用脚本组件压缩UUID类型: ${componentType}`);
        }
        // 基础组件结构
        const component = {
            "__type__": componentType,
            "_name": "",
            "_objFlags": 0,
            "__editorExtras__": {},
            "node": { "__id__": nodeIndex },
            "_enabled": enabled
        };
        // 提前设置 __prefab 属性占位符，后续会被正确设置
        component.__prefab = null;
        // Helper: extract property value from multiple possible formats
        // Cocos dump format: comp.value._propName = { name, value, type, ... }
        // Enhanced format: comp.properties._propName = <extracted value>
        const getPropVal = (key, defaultVal) => {
            const p = componentData.properties;
            const v = componentData.value;
            // 1. Try enhanced properties (already extracted values)
            if ((p === null || p === void 0 ? void 0 : p[key]) !== undefined && (p === null || p === void 0 ? void 0 : p[key]) !== null) {
                const pv = p[key];
                // If it's a dump descriptor { name, value, type }, extract .value
                if (pv && typeof pv === 'object' && 'value' in pv && 'name' in pv)
                    return pv.value;
                return pv;
            }
            // 2. Try raw Cocos dump value (comp.value._propName.value)
            if ((v === null || v === void 0 ? void 0 : v[key]) !== undefined && (v === null || v === void 0 ? void 0 : v[key]) !== null) {
                const vv = v[key];
                if (vv && typeof vv === 'object' && 'value' in vv)
                    return vv.value;
                return vv;
            }
            return defaultVal;
        };
        // 根据组件类型添加特定属性
        if (componentType === 'cc.UITransform') {
            const contentSize = getPropVal('_contentSize') || getPropVal('contentSize') || { width: 100, height: 100 };
            const anchorPoint = getPropVal('_anchorPoint') || getPropVal('anchorPoint') || { x: 0.5, y: 0.5 };
            component._contentSize = {
                "__type__": "cc.Size",
                "width": (_c = (_a = contentSize.width) !== null && _a !== void 0 ? _a : (_b = contentSize.value) === null || _b === void 0 ? void 0 : _b.width) !== null && _c !== void 0 ? _c : 100,
                "height": (_f = (_d = contentSize.height) !== null && _d !== void 0 ? _d : (_e = contentSize.value) === null || _e === void 0 ? void 0 : _e.height) !== null && _f !== void 0 ? _f : 100
            };
            component._anchorPoint = {
                "__type__": "cc.Vec2",
                "x": (_j = (_g = anchorPoint.x) !== null && _g !== void 0 ? _g : (_h = anchorPoint.value) === null || _h === void 0 ? void 0 : _h.x) !== null && _j !== void 0 ? _j : 0.5,
                "y": (_m = (_k = anchorPoint.y) !== null && _k !== void 0 ? _k : (_l = anchorPoint.value) === null || _l === void 0 ? void 0 : _l.y) !== null && _m !== void 0 ? _m : 0.5
            };
        }
        else if (componentType === 'cc.Sprite') {
            // 处理Sprite组件的spriteFrame引用
            const spriteFrameProp = ((_o = componentData.properties) === null || _o === void 0 ? void 0 : _o._spriteFrame) || ((_p = componentData.properties) === null || _p === void 0 ? void 0 : _p.spriteFrame);
            if (spriteFrameProp) {
                component._spriteFrame = this.processComponentProperty(spriteFrameProp, context);
            }
            else {
                component._spriteFrame = null;
            }
            component._customMaterial = null;
            component._srcBlendFactor = getPropVal('_srcBlendFactor', 2);
            component._dstBlendFactor = getPropVal('_dstBlendFactor', 4);
            const color = getPropVal('_color');
            component._color = color
                ? { "__type__": "cc.Color", "r": (_q = color.r) !== null && _q !== void 0 ? _q : 255, "g": (_r = color.g) !== null && _r !== void 0 ? _r : 255, "b": (_s = color.b) !== null && _s !== void 0 ? _s : 255, "a": (_t = color.a) !== null && _t !== void 0 ? _t : 255 }
                : { "__type__": "cc.Color", "r": 255, "g": 255, "b": 255, "a": 255 };
            component._type = getPropVal('_type', 0);
            component._fillType = getPropVal('_fillType', 0);
            component._sizeMode = getPropVal('_sizeMode', 1);
            component._fillCenter = { "__type__": "cc.Vec2", "x": 0, "y": 0 };
            component._fillStart = getPropVal('_fillStart', 0);
            component._fillRange = getPropVal('_fillRange', 0);
            component._isTrimmedMode = getPropVal('_isTrimmedMode', true);
            component._useGrayscale = getPropVal('_useGrayscale', false);
            component._atlas = null;
            component._id = "";
        }
        else if (componentType === 'cc.Button') {
            component._interactable = true;
            component._transition = 3;
            component._normalColor = { "__type__": "cc.Color", "r": 255, "g": 255, "b": 255, "a": 255 };
            component._hoverColor = { "__type__": "cc.Color", "r": 211, "g": 211, "b": 211, "a": 255 };
            component._pressedColor = { "__type__": "cc.Color", "r": 255, "g": 255, "b": 255, "a": 255 };
            component._disabledColor = { "__type__": "cc.Color", "r": 124, "g": 124, "b": 124, "a": 255 };
            component._normalSprite = null;
            component._hoverSprite = null;
            component._pressedSprite = null;
            component._disabledSprite = null;
            component._duration = 0.1;
            component._zoomScale = 1.2;
            // 处理Button的target引用
            const targetProp = ((_u = componentData.properties) === null || _u === void 0 ? void 0 : _u._target) || ((_v = componentData.properties) === null || _v === void 0 ? void 0 : _v.target);
            if (targetProp) {
                component._target = this.processComponentProperty(targetProp, context);
            }
            else {
                component._target = { "__id__": nodeIndex }; // 默认指向自身节点
            }
            const clickEvents = (_1 = (_z = (_x = (_w = componentData.properties) === null || _w === void 0 ? void 0 : _w.clickEvents) !== null && _x !== void 0 ? _x : (_y = componentData.value) === null || _y === void 0 ? void 0 : _y.clickEvents) !== null && _z !== void 0 ? _z : (_0 = componentData.properties) === null || _0 === void 0 ? void 0 : _0._clickEvents) !== null && _1 !== void 0 ? _1 : (_2 = componentData.value) === null || _2 === void 0 ? void 0 : _2._clickEvents;
            component.clickEvents = (_3 = this.processComponentProperty(clickEvents, context)) !== null && _3 !== void 0 ? _3 : [];
            component._id = "";
        }
        else if (componentType === 'cc.Label') {
            component._string = getPropVal('_string', 'Label');
            component._horizontalAlign = getPropVal('_horizontalAlign', 1);
            component._verticalAlign = getPropVal('_verticalAlign', 1);
            component._actualFontSize = getPropVal('_actualFontSize', 20);
            component._fontSize = getPropVal('_fontSize', 20);
            component._fontFamily = getPropVal('_fontFamily', 'Arial');
            component._lineHeight = getPropVal('_lineHeight', 25);
            component._overflow = getPropVal('_overflow', 0);
            component._enableWrapText = getPropVal('_enableWrapText', true);
            component._font = null;
            component._isSystemFontUsed = getPropVal('_isSystemFontUsed', true);
            component._spacingX = getPropVal('_spacingX', 0);
            component._isItalic = getPropVal('_isItalic', false);
            component._isBold = getPropVal('_isBold', false);
            component._isUnderline = getPropVal('_isUnderline', false);
            component._underlineHeight = getPropVal('_underlineHeight', 2);
            component._cacheMode = getPropVal('_cacheMode', 0);
            component._id = "";
        }
        else if (componentData.properties) {
            // 处理所有组件的属性（包括内置组件和自定义脚本组件）
            for (const [key, value] of Object.entries(componentData.properties)) {
                if (key === 'node' || key === 'enabled' || key === '__type__' ||
                    key === 'uuid' || key === 'name' || key === '__scriptAsset' || key === '_objFlags') {
                    continue; // 跳过这些特殊属性，包括_objFlags
                }
                // 对于以下划线开头的属性，需要特殊处理
                if (key.startsWith('_')) {
                    // 确保属性名保持原样（包括下划线）
                    const propValue = this.processComponentProperty(value, context);
                    if (propValue !== undefined) {
                        component[key] = propValue;
                    }
                }
                else {
                    // 非下划线开头的属性正常处理
                    const propValue = this.processComponentProperty(value, context);
                    if (propValue !== undefined) {
                        component[key] = propValue;
                    }
                }
            }
        }
        // 确保 _id 在最后位置
        const _id = component._id || "";
        delete component._id;
        component._id = _id;
        return component;
    }
    /**
     * 处理组件属性值，确保格式与手动创建的预制体一致
     */
    processComponentProperty(propData, context) {
        var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l;
        if (!propData || typeof propData !== 'object') {
            return propData;
        }
        const value = propData.value;
        const type = propData.type;
        // 处理null值
        if (value === null || value === undefined) {
            return null;
        }
        if (Array.isArray(value)) {
            const element = propData.elementTypeData;
            const elementType = (element === null || element === void 0 ? void 0 : element.type) || type;
            return value.map(item => this.processComponentProperty(item && typeof item === 'object' && 'value' in item
                ? Object.assign(Object.assign(Object.assign({}, element), { type: elementType }), item) : Object.assign(Object.assign({}, element), { type: elementType, value: item }), context));
        }
        if (type === 'cc.ClickEvent') {
            return {
                "__type__": type,
                target: this.processComponentProperty(value.target, context),
                component: (_b = (_a = value.component) === null || _a === void 0 ? void 0 : _a.value) !== null && _b !== void 0 ? _b : '',
                _componentId: (_d = (_c = value._componentId) === null || _c === void 0 ? void 0 : _c.value) !== null && _d !== void 0 ? _d : '',
                handler: (_f = (_e = value.handler) === null || _e === void 0 ? void 0 : _e.value) !== null && _f !== void 0 ? _f : '',
                customEventData: (_h = (_g = value.customEventData) === null || _g === void 0 ? void 0 : _g.value) !== null && _h !== void 0 ? _h : ''
            };
        }
        // 处理空UUID对象，转换为null
        if (value && typeof value === 'object' && value.uuid === '') {
            return null;
        }
        // 处理节点引用
        if ((value === null || value === void 0 ? void 0 : value.uuid) && (type === 'cc.Node' || ((_j = propData.extends) === null || _j === void 0 ? void 0 : _j.includes('cc.Node')))) {
            // 在预制体中，节点引用需要转换为 __id__ 形式
            if ((context === null || context === void 0 ? void 0 : context.nodeUuidToIndex) && context.nodeUuidToIndex.has(value.uuid)) {
                // 内部引用：转换为__id__格式
                return {
                    "__id__": context.nodeUuidToIndex.get(value.uuid)
                };
            }
            // 外部引用：设置为null，因为外部节点不属于预制体结构
            console.warn(`Node reference UUID ${value.uuid} not found in prefab context, setting to null (external reference)`);
            return null;
        }
        // 处理资源引用（预制体、纹理、精灵帧等）
        // dump 里资源引用的 value 有时是字符串形式的 uuid,而不是 { uuid } 对象。
        // 只认对象形式的话,字符串会一路落到末尾的 `return value`,被当普通字符串写进
        // prefab —— 引用失效,编辑器里就是一片粉色缺失贴图。
        const assetUuid = typeof value === 'string' ? value : (value && typeof value === 'object' ? value.uuid : undefined);
        if (assetUuid && assetUuid.startsWith('db://')) {
            // 走到这里说明上游没把路径解析成 uuid。写进去必然是坏引用,直接置空并告警,
            // 让问题在控制台暴露,而不是变成一个打不开的 prefab。
            console.warn(`[Prefab] asset property still holds a db:// path (${assetUuid}); `
                + `it was not resolved to a UUID upstream — writing null instead of a broken reference`);
            return null;
        }
        if (assetUuid && (((_k = propData.extends) === null || _k === void 0 ? void 0 : _k.includes('cc.Asset')) ||
            type === 'cc.Prefab' ||
            type === 'cc.Texture2D' ||
            type === 'cc.SpriteFrame' ||
            type === 'cc.Material' ||
            type === 'cc.AnimationClip' ||
            type === 'cc.AudioClip' ||
            type === 'cc.Font' ||
            type === 'cc.Asset')) {
            // 对于预制体引用，保持原始UUID格式
            const uuidToUse = type === 'cc.Prefab' ? assetUuid : this.uuidToCompressedId(assetUuid);
            return {
                "__uuid__": uuidToUse,
                "__expectedType__": type
            };
        }
        // 处理组件引用（包括具体的组件类型如cc.Label, cc.Button等）
        if ((value === null || value === void 0 ? void 0 : value.uuid) && (((_l = propData.extends) === null || _l === void 0 ? void 0 : _l.includes('cc.Component')) || type === 'cc.Component' ||
            type === 'cc.Label' || type === 'cc.Button' || type === 'cc.Sprite' ||
            type === 'cc.UITransform' || type === 'cc.RigidBody2D' ||
            type === 'cc.BoxCollider2D' || type === 'cc.Animation' ||
            type === 'cc.AudioSource' || ((type === null || type === void 0 ? void 0 : type.startsWith('cc.')) && !type.includes('@')))) {
            // 在预制体中，组件引用也需要转换为 __id__ 形式
            if ((context === null || context === void 0 ? void 0 : context.componentUuidToIndex) && context.componentUuidToIndex.has(value.uuid)) {
                // 内部引用：转换为__id__格式
                return {
                    "__id__": context.componentUuidToIndex.get(value.uuid)
                };
            }
            // 外部引用：设置为null，因为外部组件不属于预制体结构
            console.warn(`Component reference ${type} UUID ${value.uuid} not found in prefab context, setting to null (external reference)`);
            return null;
        }
        // 处理复杂类型，添加__type__标记
        if (value && typeof value === 'object') {
            if (type === 'cc.Color') {
                return {
                    "__type__": "cc.Color",
                    "r": Math.min(255, Math.max(0, Number(value.r) || 0)),
                    "g": Math.min(255, Math.max(0, Number(value.g) || 0)),
                    "b": Math.min(255, Math.max(0, Number(value.b) || 0)),
                    "a": value.a !== undefined ? Math.min(255, Math.max(0, Number(value.a))) : 255
                };
            }
            else if (type === 'cc.Vec3') {
                return {
                    "__type__": "cc.Vec3",
                    "x": Number(value.x) || 0,
                    "y": Number(value.y) || 0,
                    "z": Number(value.z) || 0
                };
            }
            else if (type === 'cc.Vec2') {
                return {
                    "__type__": "cc.Vec2",
                    "x": Number(value.x) || 0,
                    "y": Number(value.y) || 0
                };
            }
            else if (type === 'cc.Size') {
                return {
                    "__type__": "cc.Size",
                    "width": Number(value.width) || 0,
                    "height": Number(value.height) || 0
                };
            }
            else if (type === 'cc.Quat') {
                return {
                    "__type__": "cc.Quat",
                    "x": Number(value.x) || 0,
                    "y": Number(value.y) || 0,
                    "z": Number(value.z) || 0,
                    "w": value.w !== undefined ? Number(value.w) : 1
                };
            }
        }
        // 其他复杂对象类型，保持原样但确保有__type__标记
        if (value && typeof value === 'object' && type && type.startsWith('cc.')) {
            return Object.assign({ "__type__": type }, value);
        }
        return value;
    }
    /**
     * 创建符合引擎标准的节点对象
     */
    createEngineStandardNode(nodeData, parentNodeIndex, nodeName) {
        // 调试：打印原始节点数据（已注释）
        var _a, _b, _c, _d, _e, _f, _g, _h;
        // 提取节点的基本属性
        const getValue = (prop) => {
            if ((prop === null || prop === void 0 ? void 0 : prop.value) !== undefined)
                return prop.value;
            if (prop !== undefined)
                return prop;
            return null;
        };
        const position = getValue(nodeData.position) || getValue((_a = nodeData.value) === null || _a === void 0 ? void 0 : _a.position) || { x: 0, y: 0, z: 0 };
        const rotation = getValue(nodeData.rotation) || getValue((_b = nodeData.value) === null || _b === void 0 ? void 0 : _b.rotation) || { x: 0, y: 0, z: 0, w: 1 };
        const scale = getValue(nodeData.scale) || getValue((_c = nodeData.value) === null || _c === void 0 ? void 0 : _c.scale) || { x: 1, y: 1, z: 1 };
        const active = (_f = (_d = getValue(nodeData.active)) !== null && _d !== void 0 ? _d : getValue((_e = nodeData.value) === null || _e === void 0 ? void 0 : _e.active)) !== null && _f !== void 0 ? _f : true;
        const name = nodeName || getValue(nodeData.name) || getValue((_g = nodeData.value) === null || _g === void 0 ? void 0 : _g.name) || 'Node';
        const layer = getValue(nodeData.layer) || getValue((_h = nodeData.value) === null || _h === void 0 ? void 0 : _h.layer) || 1073741824;
        // 调试输出
        console.log(`创建节点: ${name}, parentNodeIndex: ${parentNodeIndex}`);
        const parentRef = parentNodeIndex !== null ? { "__id__": parentNodeIndex } : null;
        console.log(`节点 ${name} 的父节点引用:`, parentRef);
        return {
            "__type__": "cc.Node",
            "_name": name,
            "_objFlags": 0,
            "__editorExtras__": {},
            "_parent": parentRef,
            "_children": [], // 子节点引用将在递归过程中动态添加
            "_active": active,
            "_components": [], // 组件引用将在处理组件时动态添加
            "_prefab": { "__id__": 0 }, // 临时值，后续会被正确设置
            "_lpos": {
                "__type__": "cc.Vec3",
                "x": position.x,
                "y": position.y,
                "z": position.z
            },
            "_lrot": {
                "__type__": "cc.Quat",
                "x": rotation.x,
                "y": rotation.y,
                "z": rotation.z,
                "w": rotation.w
            },
            "_lscale": {
                "__type__": "cc.Vec3",
                "x": scale.x,
                "y": scale.y,
                "z": scale.z
            },
            "_mobility": 0,
            "_layer": layer,
            "_euler": {
                "__type__": "cc.Vec3",
                "x": 0,
                "y": 0,
                "z": 0
            },
            "_id": ""
        };
    }
    /**
     * 从组件对象里取出组件自身的 uuid。
     *
     * Cocos 3.x 的 __comps__ dump 中，uuid 不是裸字符串而是描述符
     * { name:'uuid', value:'<真实uuid>', type:... }，直接读 component.value.uuid
     * 拿到的是对象，塞进 Map 当键就变成 [object Object]，之后用字符串 uuid 查永远
     * 落空，所有指向组件的引用都会被当成外部引用写成 null。
     * 这里与 extractNodeUuid 一样逐个形状尝试，并强制结果必须是非空字符串。
     */
    extractComponentUuid(component) {
        var _a, _b, _c, _d, _e, _f, _g;
        if (!component)
            return null;
        const candidates = [
            component.uuid,
            (_b = (_a = component.value) === null || _a === void 0 ? void 0 : _a.uuid) === null || _b === void 0 ? void 0 : _b.value, // 3.x dump 描述符
            (_c = component.value) === null || _c === void 0 ? void 0 : _c.uuid,
            (_d = component.uuid) === null || _d === void 0 ? void 0 : _d.value,
            (_f = (_e = component.properties) === null || _e === void 0 ? void 0 : _e.uuid) === null || _f === void 0 ? void 0 : _f.value,
            (_g = component.properties) === null || _g === void 0 ? void 0 : _g.uuid,
        ];
        for (const candidate of candidates) {
            if (typeof candidate === 'string' && candidate.length > 0) {
                return candidate;
            }
        }
        return null;
    }
    /**
     * 从节点数据中提取UUID
     */
    extractNodeUuid(nodeData) {
        var _a, _b, _c;
        if (!nodeData)
            return null;
        // 尝试多种方式获取UUID
        const sources = [
            nodeData.uuid,
            (_a = nodeData.value) === null || _a === void 0 ? void 0 : _a.uuid,
            nodeData.__uuid__,
            (_b = nodeData.value) === null || _b === void 0 ? void 0 : _b.__uuid__,
            nodeData.id,
            (_c = nodeData.value) === null || _c === void 0 ? void 0 : _c.id
        ];
        for (const source of sources) {
            if (typeof source === 'string' && source.length > 0) {
                return source;
            }
        }
        return null;
    }
    createStandardMetaData(prefabName, prefabUuid) {
        return {
            "ver": "1.1.50",
            "importer": "prefab",
            "imported": true,
            "uuid": prefabUuid,
            "files": [
                ".json"
            ],
            "subMetas": {},
            "userData": {
                "syncNodeName": prefabName
            }
        };
    }
    async savePrefabWithMeta(prefabPath, prefabData, metaData) {
        try {
            const prefabContent = JSON.stringify(prefabData, null, 2);
            const metaContent = JSON.stringify(metaData, null, 2);
            // 确保路径以.prefab结尾
            const finalPrefabPath = prefabPath.endsWith('.prefab') ? prefabPath : `${prefabPath}.prefab`;
            // 使用asset-db API创建预制体文件（编辑器会自动生成默认 .meta 文件）
            await new Promise((resolve, reject) => {
                Editor.Message.request('asset-db', 'create-asset', finalPrefabPath, prefabContent, { overwrite: true, rename: false }).then(() => {
                    resolve(true);
                }).catch((error) => {
                    reject(error);
                });
            });
            // 使用 save-asset-meta 更新 meta 文件（不要通过 create-asset 创建 .meta）
            try {
                await Editor.Message.request('asset-db', 'save-asset-meta', finalPrefabPath, metaContent);
                console.log('Meta文件更新成功');
            }
            catch (metaError) {
                console.warn('Meta文件更新失败（编辑器已自动创建默认meta）:', metaError.message || metaError);
            }
            console.log(`=== 预制体保存完成 ===`);
            console.log(`预制体数组总长度: ${prefabData.length}`);
            return { success: true };
        }
        catch (error) {
            console.error('保存预制体文件时出错:', error);
            return { success: false, error: error.message };
        }
    }
    // 解除预制体链接，将预制体实例转换为普通节点
    async unlinkPrefab(nodeUuid) {
        var _a, _b;
        const before = await Editor.Message.request('scene', 'query-node', nodeUuid);
        if (!((_a = before === null || before === void 0 ? void 0 : before.__prefab__) === null || _a === void 0 ? void 0 : _a.uuid))
            return { success: false, error: 'Expected a linked prefab instance.' };
        // These are positional arguments. Never edit the serialized prefab metadata by hand.
        await Editor.Message.request('scene', 'unlink-prefab', nodeUuid, false);
        const after = await Editor.Message.request('scene', 'query-node', nodeUuid);
        if (!after || ((_b = after.__prefab__) === null || _b === void 0 ? void 0 : _b.uuid)) {
            return { success: false, error: 'Creator did not unlink the prefab instance.' };
        }
        return { success: true, data: { nodeUuid, verified: true, isPrefabInstance: false } };
    }
    async applyPrefab(nodeUuid) {
        var _a;
        const node = await Editor.Message.request('scene', 'query-node', nodeUuid);
        const assetUuid = (_a = node === null || node === void 0 ? void 0 : node.__prefab__) === null || _a === void 0 ? void 0 : _a.uuid;
        if (!assetUuid)
            return { success: false, error: 'Expected a linked prefab instance.' };
        const prefabPath = await Editor.Message.request('asset-db', 'query-url', assetUuid);
        const diskPath = await Editor.Message.request('asset-db', 'query-path', assetUuid);
        if (!diskPath || !prefabPath)
            return { success: false, error: 'Prefab asset not found.' };
        // Creator 3.8 can complete the write without returning true through the message bridge.
        // Verify the asset itself before reporting a successful apply in that case.
        const before = await (0, promises_1.readFile)(diskPath);
        const result = await Editor.Message.request('scene', 'apply-prefab', nodeUuid);
        if (result !== true) {
            let changed = false;
            for (let attempt = 0; attempt < 5; attempt++) {
                const after = await (0, promises_1.readFile)(diskPath);
                if (after.length && !after.equals(before)) {
                    changed = true;
                    break;
                }
                await new Promise(resolve => setTimeout(resolve, 100));
            }
            if (!changed)
                return { success: false, error: 'No prefab changes were saved. Check the instance overrides.' };
        }
        return { success: true, data: { nodeUuid, applyResult: true, prefabPath, verified: true } };
    }
    // 进入预制体编辑模式 - 简化：让编辑器内部处理 staging/unstaging
    // 日志分析: open-asset → 内部触发 send('scene','open-scene',prefabUuid) → scene:close
    //           → hierarchy.staging(sceneUuid) → scene:ready → hierarchy.unstaging
    // 不需要手动调用 staging/unstaging，open-asset 会自动触发完整流程
    async enterPrefabEditMode(prefabPath) {
        return new Promise(async (resolve) => {
            try {
                this._editingPrefabPath = prefabPath;
                // 1. 查询预制体资源信息
                const assetInfo = await Editor.Message.request('asset-db', 'query-asset-info', prefabPath);
                if (!assetInfo) {
                    resolve({ success: false, error: '预制体资源不存在' });
                    return;
                }
                const prefabUuid = assetInfo.uuid;
                console.log(`预制体 UUID: ${prefabUuid}`);
                // 2. 保存当前场景信息（用于退出时恢复）
                try {
                    const sceneInfo = await Editor.Message.request('scene', 'query-current-scene');
                    this._savedSceneUuid = (sceneInfo === null || sceneInfo === void 0 ? void 0 : sceneInfo.uuid) || sceneInfo || null;
                    if (this._savedSceneUuid) {
                        // 查询场景的资源路径以便退出时使用
                        try {
                            const sceneAssetInfo = await Editor.Message.request('asset-db', 'query-asset-info', this._savedSceneUuid);
                            this._savedSceneUrl = (sceneAssetInfo === null || sceneAssetInfo === void 0 ? void 0 : sceneAssetInfo.url) || null;
                            console.log(`已保存场景信息 UUID: ${this._savedSceneUuid}, URL: ${this._savedSceneUrl}`);
                        }
                        catch (e) {
                            console.log('查询场景资源路径失败:', e);
                        }
                    }
                }
                catch (e) {
                    console.log('查询当前场景失败:', e);
                }
                // 3. 打开预制体资源 — 编辑器会自动处理完整的进入流程
                // 包括 scene:close → hierarchy.staging → scene:ready → hierarchy.unstaging
                try {
                    await Editor.Message.request('asset-db', 'open-asset', prefabPath);
                    console.log('open-asset 请求完成');
                }
                catch (openError) {
                    console.log('open-asset 失败:', openError);
                }
                // 4. 等待编辑器完成完整的切换流程
                // 日志显示从 open-asset 到 scene:ready 大约需要 16ms，但通过插件调用可能更慢
                await new Promise(resolve => setTimeout(resolve, 1500));
                // 5. 验证是否真的进入了预制体编辑模式
                const modeInfo = await (0, editor_mode_1.queryEditorMode)();
                const verified = modeInfo.mode === 'prefab-edit';
                resolve({
                    success: true,
                    data: {
                        prefabPath: prefabPath,
                        prefabUuid: prefabUuid,
                        message: verified
                            ? '已进入预制体编辑模式'
                            : '预制体编辑模式请求已发送，但验证显示未进入预制体模式',
                        currentMode: modeInfo.mode,
                        verified,
                        currentRoot: modeInfo.currentRoot,
                        savedSceneUuid: this._savedSceneUuid,
                        editSession: {
                            prefabPath: prefabPath,
                            prefabUuid: prefabUuid,
                            startTime: Date.now()
                        }
                    }
                });
            }
            catch (error) {
                console.error('进入预制体编辑模式失败:', error);
                resolve({
                    success: false,
                    error: `进入预制体编辑模式失败: ${error.message || error}`
                });
            }
        });
    }
    // 保存预制体 - 基于编辑器日志中的 save-asset 调用
    async savePrefabDirect(prefabPath) {
        return new Promise(async (resolve) => {
            try {
                // 1. 查询预制体资源信息
                const assetInfo = await Editor.Message.request('asset-db', 'query-asset-info', prefabPath);
                if (!assetInfo) {
                    resolve({
                        success: false,
                        error: '预制体资源不存在'
                    });
                    return;
                }
                const prefabUuid = assetInfo.uuid;
                console.log(`预制体 UUID: ${prefabUuid}`);
                // 2. 调用 scene.save-scene 保存当前编辑状态 (基于日志)
                // 这会将当前场景的编辑状态保存到内存中
                try {
                    await Editor.Message.request('scene', 'save-scene');
                    console.log('场景状态已保存到内存');
                }
                catch (saveSceneError) {
                    console.log('保存场景状态失败:', saveSceneError);
                }
                // 4. 基于编辑器日志，直接触发保存操作
                // 在预制体编辑模式下，scene.save-scene 会自动处理预制体内容的保存
                // 不需要手动调用 asset-db.save-asset，编辑器会自动处理
                // 5. 等待编辑器处理资源变化
                await new Promise(resolve => setTimeout(resolve, 500));
                // 6. 检查 dirty 状态验证保存是否生效
                let verified = false;
                try {
                    const isDirty = await Editor.Message.request('scene', 'query-dirty');
                    // 保存成功后 dirty 应为 false
                    verified = !isDirty;
                }
                catch (dirtyErr) {
                    console.log('查询dirty状态失败:', dirtyErr);
                }
                resolve({
                    success: true,
                    data: {
                        prefabPath: prefabPath,
                        prefabUuid: prefabUuid,
                        message: verified
                            ? '预制体保存成功'
                            : '预制体保存请求已发送，但场景仍标记为dirty',
                        verified,
                        timestamp: Date.now()
                    }
                });
            }
            catch (error) {
                console.error('保存预制体失败:', error);
                resolve({
                    success: false,
                    error: `保存预制体失败: ${error.message || error}`
                });
            }
        });
    }
    // 退出预制体编辑模式 - 通过打开原始场景来退出
    // 策略: 用 open-asset 打开原始场景文件 → 编辑器内部自动处理退出流程
    // 备选: 用 send('scene','open-scene', sceneUuid) 直接切换场景
    async exitPrefabEditMode() {
        return new Promise(async (resolve) => {
            try {
                console.log(`开始退出预制体编辑模式`);
                this._editingPrefabPath = null;
                // 1. 获取原始场景的路径/UUID
                let sceneUrl = this._savedSceneUrl;
                let sceneUuid = this._savedSceneUuid;
                // 如果没有保存的场景信息，尝试搜索项目中的场景文件
                if (!sceneUrl && !sceneUuid) {
                    console.log('没有保存的场景信息，尝试搜索项目场景...');
                    try {
                        // 使用 asset-db 的 query-assets 搜索场景文件
                        const result = await Editor.Message.request('asset-db', 'query-assets', {
                            pattern: 'db://assets/**/*.scene'
                        });
                        if (result && Array.isArray(result) && result.length > 0) {
                            sceneUrl = result[0].url || result[0].path;
                            sceneUuid = result[0].uuid;
                            console.log(`找到场景: ${sceneUrl} (${sceneUuid})`);
                        }
                    }
                    catch (queryError) {
                        console.log('query-assets 搜索场景失败:', queryError);
                    }
                }
                // 如果还是没找到，尝试用 glob 查找
                if (!sceneUrl && !sceneUuid) {
                    try {
                        const globResult = await Editor.Message.request('asset-db', 'query-url', 'db://assets');
                        console.log('asset-db root:', globResult);
                    }
                    catch (e) {
                        console.log('glob 查找失败:', e);
                    }
                }
                if (!sceneUrl && !sceneUuid) {
                    resolve({
                        success: false,
                        error: '无法找到原始场景文件。请先使用 edit_enter 进入预制体编辑模式（这会保存场景信息），或手动提供场景路径。'
                    });
                    return;
                }
                console.log(`将要打开场景: URL=${sceneUrl}, UUID=${sceneUuid}`);
                // 2. 方案A: 使用 send('scene', 'open-scene', sceneUuid)
                // 日志显示进入时用的是 send (fire-and-forget)，不是 request
                // 退出时也应该用类似方式
                let openSuccess = false;
                if (sceneUuid) {
                    try {
                        // 使用 send 而不是 request — 这是编辑器内部使用的方式
                        Editor.Message.send('scene', 'open-scene', sceneUuid);
                        console.log(`send('scene', 'open-scene', '${sceneUuid}') 已发送`);
                        openSuccess = true;
                    }
                    catch (sendError) {
                        console.log('send open-scene 失败:', sendError);
                    }
                }
                // 2b. 方案B (备选): 使用 open-asset 打开场景文件
                if (!openSuccess && sceneUrl) {
                    try {
                        await Editor.Message.request('asset-db', 'open-asset', sceneUrl);
                        console.log(`open-asset('${sceneUrl}') 已完成`);
                        openSuccess = true;
                    }
                    catch (openError) {
                        console.log('open-asset 失败:', openError);
                    }
                }
                if (!openSuccess) {
                    resolve({
                        success: false,
                        error: '打开场景失败，所有方式均未成功'
                    });
                    return;
                }
                // 3. 等待编辑器完成场景切换
                // 日志显示退出流程需要约 15ms 完成，但通过插件调用可能更慢
                await new Promise(resolve => setTimeout(resolve, 2000));
                // 4. 清除保存的场景信息
                this._savedSceneUuid = null;
                this._savedSceneUrl = null;
                // 5. 验证是否真的切换到场景模式
                const modeInfo = await (0, editor_mode_1.queryEditorMode)();
                const verified = modeInfo.mode === 'scene';
                resolve({
                    success: true,
                    data: {
                        message: verified
                            ? '已退出预制体编辑模式并切换到场景'
                            : '退出请求已发送，但验证显示仍在预制体模式',
                        previousMode: 'prefab-edit',
                        currentMode: modeInfo.mode,
                        verified,
                        currentRoot: modeInfo.currentRoot,
                        sceneUuid: sceneUuid,
                        sceneUrl: sceneUrl,
                        timestamp: Date.now()
                    }
                });
            }
            catch (error) {
                console.error('退出预制体编辑模式失败:', error);
                resolve({
                    success: false,
                    error: `退出预制体编辑模式失败: ${error.message || error}`
                });
            }
        });
    }
    // 测试预制体修改 - 实例化预制体验证修改是否成功
    async testPrefabChanges(prefabPath, parentUuid) {
        return new Promise(async (resolve) => {
            try {
                // 1. 首先确保我们在场景模式
                try {
                    await this.exitPrefabEditMode();
                    console.log('已确保在场景模式');
                }
                catch (exitError) {
                    console.log('切换到场景模式时出错:', exitError);
                }
                // 2. 获取场景根节点作为父节点（如果没有指定parentUuid）
                let targetParentUuid = parentUuid;
                if (!targetParentUuid) {
                    try {
                        const nodeTree = await Editor.Message.request('scene', 'query-node-tree');
                        if (nodeTree && nodeTree.children && nodeTree.children.length > 0) {
                            // 使用Canvas节点作为父节点
                            const canvasNode = nodeTree.children.find((child) => child.name && (child.name.includes('Canvas') || (child.__comps__ && child.__comps__.some((comp) => comp.__type__ === 'cc.Canvas'))));
                            if (canvasNode) {
                                targetParentUuid = canvasNode.uuid.value;
                                console.log(`找到Canvas节点作为父节点: ${targetParentUuid}`);
                            }
                            else {
                                targetParentUuid = nodeTree.uuid.value; // 使用场景根节点
                                console.log(`使用场景根节点作为父节点: ${targetParentUuid}`);
                            }
                        }
                    }
                    catch (treeError) {
                        console.log('获取节点树失败:', treeError);
                    }
                }
                // 3. 实例化预制体到场景中
                console.log(`实例化预制体到节点: ${targetParentUuid}`);
                const instantiateResult = await this.instantiatePrefab({
                    prefabPath: prefabPath,
                    parentUuid: targetParentUuid,
                    position: { x: 0, y: 0, z: 0 }
                });
                if (!instantiateResult.success) {
                    resolve({
                        success: false,
                        error: `实例化预制体失败: ${instantiateResult.error}`
                    });
                    return;
                }
                const instanceNodeUuid = instantiateResult.data.nodeUuid;
                console.log(`预制体实例化成功，节点UUID: ${instanceNodeUuid}`);
                // 4. 等待实例化完成
                await new Promise(resolve => setTimeout(resolve, 1000));
                // 5. 查询实例化后的节点信息，验证修改
                try {
                    await Editor.Message.request('scene', 'query-node', instanceNodeUuid);
                    resolve({
                        success: true,
                        data: {
                            message: '✅ Test completed - prefab instantiated successfully',
                            instanceNodeUuid: instanceNodeUuid,
                            prefabPath: prefabPath,
                            note: 'Check editor Hierarchy panel to verify changes'
                        }
                    });
                }
                catch (queryError) {
                    resolve({
                        success: true,
                        data: {
                            prefabPath: prefabPath,
                            instanceNodeUuid: instanceNodeUuid,
                            parentUuid: targetParentUuid,
                            message: '预制体实例化成功，但查询详细信息失败',
                            note: '请手动检查编辑器中的预制体实例'
                        }
                    });
                }
            }
            catch (error) {
                console.error('测试预制体修改失败:', error);
                resolve({
                    success: false,
                    error: `测试预制体修改失败: ${error.message || error}`
                });
            }
        });
    }
}
exports.PrefabTools = PrefabTools;
