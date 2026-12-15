"use strict";
/**
 * Prefab Handler — cocos_prefab
 * Merges PrefabTools (4 tools) into a single intent-level tool.
 * Delegates to existing PrefabTools instance.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.PrefabHandler = void 0;
const prefab_tools_1 = require("../../prefab-tools");
const node_resolver_1 = require("../utils/node-resolver");
const param_validator_1 = require("../utils/param-validator");
const ACTION_PARAMS = {
    list: { optional: ['folder'] },
    info: { required: ['prefabPath'] },
    validate: { required: ['prefabPath'] },
    create: { optional: ['nodeUuid', 'node', 'prefabName', 'savePath'] },
    delete: { required: ['prefabPath'] },
    instantiate: { required: ['prefabPath'], optional: ['parentUuid', 'parent', 'position'] },
    unlink: { optional: ['nodeUuid', 'node'] },
    apply: { optional: ['nodeUuid', 'node'] },
    revert: { optional: ['nodeUuid', 'node'] },
    edit_enter: { required: ['prefabPath'] },
    edit_save: { optional: ['prefabPath'] },
    edit_exit: { optional: ['prefabPath'] },
    edit_test: { required: ['prefabPath'], optional: ['parentUuid', 'parent'] }
};
class PrefabHandler {
    constructor() {
        this.prefabTools = new prefab_tools_1.PrefabTools();
    }
    getToolDefinition() {
        return {
            name: 'prefab',
            description: 'Prefab management — list/info/delete/create/instantiate/edit prefabs, apply/revert changes.\nAll prefab operations (including delete) belong here, NOT cocos_asset.\nCommon: instantiate, create, delete, apply, edit_enter, edit_save, edit_exit.\nExample: {action:"instantiate", prefabPath:"db://assets/prefabs/Enemy.prefab", parent:"Canvas"}',
            inputSchema: {
                type: 'object',
                properties: {
                    action: {
                        type: 'string',
                        enum: [
                            'list', 'info', 'validate',
                            'create', 'delete',
                            'instantiate', 'unlink', 'apply', 'revert',
                            'edit_enter', 'edit_save', 'edit_exit', 'edit_test'
                        ],
                        description: 'Prefab action to perform'
                    },
                    prefabPath: { type: 'string', description: 'Prefab path, e.g. "db://assets/prefabs/Button.prefab"' },
                    folder: { type: 'string', description: 'Folder for list, e.g. "db://assets/prefabs"' },
                    node: { type: 'string', description: 'Target node: UUID, path, or name' },
                    nodeUuid: { type: 'string', description: 'Node UUID for create/unlink/apply/revert' },
                    prefabName: { type: 'string', description: 'Prefab name for create, e.g. "MyButton"' },
                    savePath: { type: 'string', description: 'Save path for create, e.g. "db://assets/prefabs/"' },
                    parent: { type: 'string', description: 'Parent node, e.g. "Canvas" or UUID' },
                    parentUuid: { type: 'string', description: 'Parent UUID for instantiate/edit_test' },
                    position: { type: 'object', description: 'Initial position: {x, y, z}' }
                },
                required: ['action']
            }
        };
    }
    async execute(args) {
        const validationError = (0, param_validator_1.validateArgs)(args, 'prefab', ACTION_PARAMS);
        if (validationError)
            return validationError;
        const { action } = args;
        switch (action) {
            // Browse
            case 'list':
                return this.prefabTools.execute('prefab_browse', { action: 'list', folder: args.folder });
            case 'info':
                return this.prefabTools.execute('prefab_browse', { action: 'info', prefabPath: args.prefabPath });
            case 'validate':
                return this.prefabTools.execute('prefab_browse', { action: 'validate', prefabPath: args.prefabPath });
            // Lifecycle
            case 'create': {
                const nodeResult = await this.resolveNodeParam(args, 'node', 'create');
                if (typeof nodeResult !== 'string')
                    return nodeResult;
                return this.prefabTools.execute('prefab_lifecycle', {
                    action: 'create',
                    nodeUuid: nodeResult,
                    prefabName: args.prefabName,
                    savePath: args.savePath
                });
            }
            case 'delete':
                return this.prefabTools.execute('prefab_lifecycle', { action: 'delete', prefabPath: args.prefabPath });
            // Instance
            case 'instantiate': {
                const parentResult = await this.resolveNodeParam(args, 'parent', 'instantiate');
                if (typeof parentResult !== 'string')
                    return parentResult;
                return this.prefabTools.execute('prefab_instance', {
                    action: 'instantiate',
                    prefabPath: args.prefabPath,
                    parentUuid: parentResult,
                    position: args.position
                });
            }
            case 'unlink': {
                const nodeResult = await this.resolveNodeParam(args, 'node', 'unlink');
                if (typeof nodeResult !== 'string')
                    return nodeResult;
                return this.prefabTools.execute('prefab_instance', { action: 'unlink', nodeUuid: nodeResult });
            }
            case 'apply': {
                const nodeResult = await this.resolveNodeParam(args, 'node', 'apply');
                if (typeof nodeResult !== 'string')
                    return nodeResult;
                return this.prefabTools.execute('prefab_instance', { action: 'apply', nodeUuid: nodeResult });
            }
            case 'revert': {
                const nodeResult = await this.resolveNodeParam(args, 'node', 'revert');
                if (typeof nodeResult !== 'string')
                    return nodeResult;
                return this.prefabTools.execute('prefab_instance', { action: 'revert', nodeUuid: nodeResult });
            }
            // Edit mode
            case 'edit_enter':
                return this.prefabTools.execute('prefab_edit', { action: 'enter', prefabPath: args.prefabPath });
            case 'edit_save':
                return this.prefabTools.execute('prefab_edit', { action: 'save', prefabPath: args.prefabPath });
            case 'edit_exit':
                return this.prefabTools.execute('prefab_edit', { action: 'exit', prefabPath: args.prefabPath });
            case 'edit_test': {
                const parentResult = await this.resolveNodeParam(args, 'parent', 'edit_test');
                if (typeof parentResult !== 'string')
                    return parentResult;
                return this.prefabTools.execute('prefab_edit', {
                    action: 'test',
                    prefabPath: args.prefabPath,
                    parentUuid: parentResult
                });
            }
            default:
                return { success: false, error: `Unknown prefab action: ${action}`, instruction: (0, param_validator_1.guideHint)('prefab') };
        }
    }
    async resolveNodeParam(args, paramLabel, actionName) {
        const uuidParam = paramLabel === 'parent' ? args.parentUuid : args.nodeUuid;
        const nameParam = paramLabel === 'parent' ? args.parent : args.node;
        if (uuidParam)
            return uuidParam;
        if (nameParam)
            return (0, node_resolver_1.safeResolveNode)(nameParam, paramLabel);
        return { success: false, error: `Provide "${paramLabel === 'parent' ? 'parentUuid/parent' : 'nodeUuid/node'}".`, instruction: (0, param_validator_1.guideHint)('prefab', actionName) };
    }
}
exports.PrefabHandler = PrefabHandler;
