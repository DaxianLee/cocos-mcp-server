/**
 * Scene Handler — cocos_scene
 * Merges all SceneTools (5 tools) into a single intent-level tool.
 * Delegates to existing SceneTools instance to avoid code duplication.
 */

import { ToolResponse } from '../../../types';
import { SceneTools } from '../../scene-tools';
import { validateArgs, ActionDef, guideHint } from '../utils/param-validator';
import { queryEditorMode } from '../utils/editor-mode';

declare const Editor: any;

const ACTION_PARAMS: Record<string, ActionDef> = {
    get_info: {},
    list: {},
    open: { required: ['scenePath'] },
    save: {},
    create: { required: ['sceneName', 'savePath'] },
    close: {},
    hierarchy: { optional: ['includeComponents'] },
    is_ready: {},
    is_dirty: {},
    snapshot: {},
    snapshot_abort: {},
    undo_begin: { optional: ['nodeUuid'] },
    undo_end: { required: ['undoId'] },
    undo_cancel: { required: ['undoId'] },
    execute_method: { required: ['uuid', 'name'], optional: ['args'] },
    execute_script: { required: ['name', 'method'], optional: ['args'] },
    soft_reload: {},
    list_classes: { optional: ['extends'] },
    list_components: {},
    check_script: { required: ['className'] },
    find_nodes_by_asset: { required: ['assetUuid'] },
    restore_prefab: { required: ['nodeUuid', 'assetUuid'] },
    query_mode: {},
    validate_scene: {}
};

export class SceneHandler {
    private sceneTools: SceneTools;

    constructor() {
        this.sceneTools = new SceneTools();
    }

    getToolDefinition() {
        return {
            name: 'scene',
            description: 'Scene management — open/save/create scenes, get hierarchy, undo, detect mode, list_components, validate_scene.\nCommon: hierarchy, get_info, open, save, create, validate_scene, list_components.\nNote: validate_scene checks broken refs IN this tool (NOT cocos_validate). list_components lists all available component types.\nExample: {action:"hierarchy"} or {action:"validate_scene"}',
            inputSchema: {
                type: 'object',
                properties: {
                    action: {
                        type: 'string',
                        enum: [
                            'get_info', 'list', 'open', 'save', 'create', 'close',
                            'hierarchy', 'is_ready', 'is_dirty',
                            'snapshot', 'snapshot_abort',
                            'undo_begin', 'undo_end', 'undo_cancel',
                            'execute_method', 'execute_script',
                            'soft_reload', 'list_classes', 'list_components',
                            'check_script', 'find_nodes_by_asset', 'restore_prefab',
                            'query_mode', 'validate_scene'
                        ],
                        description: 'Scene action to perform'
                    },
                    scenePath: { type: 'string', description: 'Scene path, e.g. "db://assets/scenes/Game.scene"' },
                    sceneName: { type: 'string', description: 'New scene name, e.g. "Level2"' },
                    savePath: { type: 'string', description: 'Save path, e.g. "db://assets/scenes/"' },
                    includeComponents: { type: 'boolean', description: 'Include component details in hierarchy output', default: false },
                    uuid: { type: 'string', description: 'Component UUID for execute_method' },
                    name: { type: 'string', description: 'Method or plugin name for execute_method/execute_script' },
                    method: { type: 'string', description: 'Script method for execute_script' },
                    args: { type: 'array', items: { type: 'string' }, description: 'Arguments for method execution', default: [] },
                    nodeUuid: { type: 'string', description: 'Node UUID for undo_begin or restore_prefab' },
                    undoId: { type: 'string', description: 'Undo ID for undo_end/undo_cancel' },
                    assetUuid: { type: 'string', description: 'Asset UUID for find_nodes_by_asset' },
                    extends: { type: 'string', description: 'Base class filter for list_classes' },
                    className: { type: 'string', description: 'Class name for check_script' }
                },
                required: ['action']
            }
        };
    }

    async execute(args: any): Promise<ToolResponse> {
        const validationError = validateArgs(args, 'scene', ACTION_PARAMS);
        if (validationError) return validationError;

        const { action } = args;

        // Map new action names to the existing SceneTools methods
        switch (action) {
            // Scene management actions → delegate to scene_management
            case 'get_info':
                return this.sceneTools.execute('scene_management', { action: 'get_current' });
            case 'list':
                return this.sceneTools.execute('scene_management', { action: 'get_list' });
            case 'open':
                return this.sceneTools.execute('scene_management', { action: 'open', scenePath: args.scenePath });
            case 'save':
                return this.sceneTools.execute('scene_management', { action: 'save' });
            case 'create':
                return this.sceneTools.execute('scene_management', { action: 'create', sceneName: args.sceneName, savePath: args.savePath });
            case 'close':
                return this.sceneTools.execute('scene_management', { action: 'close' });

            // Hierarchy
            case 'hierarchy':
                return this.sceneTools.execute('scene_hierarchy', { includeComponents: args.includeComponents });

            // State management
            case 'snapshot':
                return this.sceneTools.execute('scene_state_management', { action: 'create_snapshot' });
            case 'snapshot_abort':
                return this.sceneTools.execute('scene_state_management', { action: 'abort_snapshot' });
            case 'undo_begin':
                return this.sceneTools.execute('scene_state_management', { action: 'begin_undo', nodeUuid: args.nodeUuid });
            case 'undo_end':
                return this.sceneTools.execute('scene_state_management', { action: 'end_undo', undoId: args.undoId });
            case 'undo_cancel':
                return this.sceneTools.execute('scene_state_management', { action: 'cancel_undo', undoId: args.undoId });
            case 'soft_reload':
                return this.sceneTools.execute('scene_state_management', { action: 'soft_reload' });

            // Execution control
            case 'execute_method':
                return this.sceneTools.execute('scene_execution_control', {
                    action: 'execute_component_method', uuid: args.uuid, name: args.name, args: args.args
                });
            case 'execute_script':
                return this.sceneTools.execute('scene_execution_control', {
                    action: 'execute_scene_script', name: args.name, method: args.method, args: args.args
                });
            case 'restore_prefab':
                return this.sceneTools.execute('scene_execution_control', {
                    action: 'restore_prefab', nodeUuid: args.nodeUuid, assetUuid: args.assetUuid
                });

            // Query system
            case 'is_ready':
                return this.sceneTools.execute('scene_query_system', { action: 'check_ready' });
            case 'is_dirty':
                return this.sceneTools.execute('scene_query_system', { action: 'check_dirty' });
            case 'list_classes':
                return this.sceneTools.execute('scene_query_system', { action: 'list_classes', extends: args.extends });
            case 'list_components':
                return this.sceneTools.execute('scene_query_system', { action: 'list_components' });
            case 'check_script':
                return this.sceneTools.execute('scene_query_system', { action: 'check_script', className: args.className });
            case 'find_nodes_by_asset':
                return this.sceneTools.execute('scene_query_system', { action: 'find_nodes_by_asset', assetUuid: args.assetUuid });

            case 'query_mode': {
                const modeInfo = await queryEditorMode();
                return {
                    success: true,
                    data: { mode: modeInfo.mode, currentRoot: modeInfo.currentRoot }
                };
            }

            case 'validate_scene':
                return await this.validateScene();

            default:
                return { success: false, error: `Unknown scene action: ${action}`, instruction: guideHint('scene') };
        }
    }

    private async validateScene(): Promise<ToolResponse> {
        try {
            // Get current scene hierarchy
            const tree = await Editor.Message.request('scene', 'query-node-tree');
            if (!tree) {
                return { success: false, error: 'No scene is currently open.' };
            }

            const brokenRefs: { nodeName: string; nodeUuid: string; assetUuid: string }[] = [];
            const assetUuids = this.extractAssetUuids(tree);

            // Validate each referenced asset UUID
            for (const ref of assetUuids) {
                try {
                    const info = await Editor.Message.request('asset-db', 'query-asset-info', ref.assetUuid);
                    if (!info) {
                        brokenRefs.push(ref);
                    }
                } catch {
                    brokenRefs.push(ref);
                }
            }

            return {
                success: true,
                data: {
                    totalAssetRefs: assetUuids.length,
                    brokenRefs,
                    brokenCount: brokenRefs.length,
                    isValid: brokenRefs.length === 0,
                    message: brokenRefs.length === 0
                        ? 'Scene is valid — no broken asset references found.'
                        : `Found ${brokenRefs.length} broken asset reference(s). These nodes reference assets that no longer exist.`
                }
            };
        } catch (err: any) {
            return { success: false, error: `Failed to validate scene: ${err.message}` };
        }
    }

    private extractAssetUuids(node: any, results: { nodeName: string; nodeUuid: string; assetUuid: string }[] = []): { nodeName: string; nodeUuid: string; assetUuid: string }[] {
        // Check components for asset references
        if (node.__comps__) {
            for (const comp of node.__comps__) {
                // Look for uuid-like values in component properties
                for (const key of Object.keys(comp)) {
                    const val = comp[key];
                    if (val && typeof val === 'object' && val.__uuid__) {
                        results.push({
                            nodeName: node.name || 'Unknown',
                            nodeUuid: node.uuid,
                            assetUuid: val.__uuid__
                        });
                    }
                }
            }
        }

        // Recurse into children
        if (node.children) {
            for (const child of node.children) {
                this.extractAssetUuids(child, results);
            }
        }

        return results;
    }
}
