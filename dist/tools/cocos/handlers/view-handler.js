"use strict";
/**
 * View Handler — cocos_view
 * Merges SceneViewTools(5) + ReferenceImageTools(4) = 9 tools into 1.
 * Delegates to existing tool instances.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.ViewHandler = void 0;
const scene_view_tools_1 = require("../../scene-view-tools");
const reference_image_tools_1 = require("../../reference-image-tools");
const param_validator_1 = require("../utils/param-validator");
const ACTION_PARAMS = {
    // Gizmo
    gizmo_tool: { required: ['tool'], enums: { tool: ['position', 'rotation', 'scale', 'rect', 'move', 'rotate', 'translate', 'resize'] } },
    gizmo_tool_query: {},
    gizmo_pivot: { required: ['pivot'], enums: { pivot: ['center', 'pivot'] } },
    gizmo_pivot_query: {},
    gizmo_coordinate: { required: ['coordinate'], enums: { coordinate: ['local', 'global'] } },
    gizmo_coordinate_query: {},
    gizmo_view_mode: {},
    // Mode
    mode_2d_3d: { required: ['is2D'] },
    mode_query: {},
    grid_set: { required: ['visible'] },
    grid_query: {},
    // Icon
    icon_3d_mode: { required: ['mode'] },
    icon_3d_query: {},
    icon_size: { required: ['size'] },
    icon_size_query: {},
    // Camera
    camera_focus: { optional: ['nodes'] },
    camera_align_view: {},
    camera_align_node: { optional: ['nodes'] },
    // Status
    status: {},
    reset_view: {},
    // Reference images
    ref_add: { optional: ['imagePath', 'imageUrl'] },
    ref_remove: { required: ['imageId'] },
    ref_switch: { required: ['index'] },
    ref_clear: {},
    ref_config: {},
    ref_current: {},
    ref_list: {},
    ref_position: { required: ['x', 'y'] },
    ref_scale: { required: ['scaleValue'] },
    ref_opacity: { required: ['opacity'] },
    ref_data: { required: ['data'] },
    ref_refresh: {}
};
class ViewHandler {
    constructor() {
        this.sceneViewTools = new scene_view_tools_1.SceneViewTools();
        this.referenceImageTools = new reference_image_tools_1.ReferenceImageTools();
    }
    getToolDefinition() {
        return {
            name: 'view',
            description: 'Viewport control — gizmo tools, 2D/3D mode, camera focus/align, reference images.\nCommon: gizmo_tool, camera_focus, camera_align_view (sync camera→view), camera_align_node (sync view→node).\nExample: {action:"camera_focus", nodes:["Player"]} or {action:"camera_align_node", nodes:["Camera"]}',
            inputSchema: {
                type: 'object',
                properties: {
                    action: {
                        type: 'string',
                        enum: [
                            // Gizmo
                            'gizmo_tool', 'gizmo_tool_query', 'gizmo_pivot', 'gizmo_pivot_query',
                            'gizmo_coordinate', 'gizmo_coordinate_query', 'gizmo_view_mode',
                            // Mode
                            'mode_2d_3d', 'mode_query', 'grid_set', 'grid_query',
                            // Icon
                            'icon_3d_mode', 'icon_3d_query', 'icon_size', 'icon_size_query',
                            // Camera
                            'camera_focus', 'camera_align_view', 'camera_align_node',
                            // Status
                            'status', 'reset_view',
                            // Reference images
                            'ref_add', 'ref_remove', 'ref_switch', 'ref_clear',
                            'ref_config', 'ref_current', 'ref_list',
                            'ref_position', 'ref_scale', 'ref_opacity', 'ref_data',
                            'ref_refresh'
                        ],
                        description: 'View action to perform'
                    },
                    // Gizmo params
                    tool: { type: 'string', description: 'Gizmo tool: position, rotation, scale, rect' },
                    pivot: { type: 'string', description: 'Gizmo pivot: center, pivot' },
                    coordinate: { type: 'string', description: 'Coordinate system: local, global' },
                    // Mode params
                    is2D: { type: 'boolean', description: 'Set 2D mode (true) or 3D mode (false)' },
                    visible: { type: 'boolean', description: 'Grid visibility' },
                    // Icon params
                    mode: { type: 'boolean', description: 'True for 3D icons, false for 2D' },
                    size: { type: 'number', description: 'Icon gizmo size' },
                    // Camera params
                    nodes: { type: 'array', items: { type: 'string' }, description: 'Node UUIDs/names for camera_focus' },
                    // Reference image params
                    imagePath: { type: 'string', description: 'Local image path for ref_add' },
                    imageUrl: { type: 'string', description: 'Image URL for ref_add' },
                    imageId: { type: 'string', description: 'Reference image ID' },
                    index: { type: 'number', description: 'Image index for ref_switch' },
                    x: { type: 'number', description: 'X position for ref_position' },
                    y: { type: 'number', description: 'Y position for ref_position' },
                    scaleValue: { type: 'number', description: 'Scale value for ref_scale' },
                    opacity: { type: 'number', description: 'Opacity 0-1 for ref_opacity' },
                    data: { type: 'object', description: 'Reference image field {key, value}. Use x, y, sx, sy or opacity (0-1).' }
                },
                required: ['action']
            }
        };
    }
    async execute(args) {
        var _a, _b, _c, _d;
        const validationError = (0, param_validator_1.validateArgs)(args, 'view', ACTION_PARAMS);
        if (validationError)
            return validationError;
        const { action } = args;
        switch (action) {
            // --- Gizmo ---
            case 'gizmo_tool': {
                // Auto-correct common gizmo tool name aliases
                const GIZMO_ALIASES = { move: 'position', rotate: 'rotation', translate: 'position', resize: 'rect' };
                const toolName = GIZMO_ALIASES[args.tool] || args.tool;
                return this.sceneViewTools.execute('scene_view_gizmo_management', { action: 'change_tool', toolName });
            }
            case 'gizmo_tool_query':
                return this.sceneViewTools.execute('scene_view_gizmo_management', { action: 'query_tool' });
            case 'gizmo_pivot':
                return this.sceneViewTools.execute('scene_view_gizmo_management', { action: 'change_pivot', pivotName: args.pivot });
            case 'gizmo_pivot_query':
                return this.sceneViewTools.execute('scene_view_gizmo_management', { action: 'query_pivot' });
            case 'gizmo_coordinate':
                return this.sceneViewTools.execute('scene_view_gizmo_management', { action: 'change_coordinate', coordinateType: args.coordinate });
            case 'gizmo_coordinate_query':
                return this.sceneViewTools.execute('scene_view_gizmo_management', { action: 'query_coordinate' });
            case 'gizmo_view_mode':
                return this.sceneViewTools.execute('scene_view_gizmo_management', { action: 'query_view_mode' });
            // --- Mode ---
            case 'mode_2d_3d':
                return this.sceneViewTools.execute('scene_view_mode_control', { action: 'change_2d_3d', is2D: args.is2D });
            case 'mode_query':
                return this.sceneViewTools.execute('scene_view_mode_control', { action: 'query_2d_3d' });
            case 'grid_set':
                return this.sceneViewTools.execute('scene_view_mode_control', { action: 'set_grid', gridVisible: args.visible });
            case 'grid_query':
                return this.sceneViewTools.execute('scene_view_mode_control', { action: 'query_grid' });
            // --- Icon Gizmo ---
            case 'icon_3d_mode':
                return this.sceneViewTools.execute('scene_view_icon_gizmo', { action: 'set_3d_mode', is3D: args.mode });
            case 'icon_3d_query':
                return this.sceneViewTools.execute('scene_view_icon_gizmo', { action: 'query_3d_mode' });
            case 'icon_size':
                return this.sceneViewTools.execute('scene_view_icon_gizmo', { action: 'set_size', size: args.size });
            case 'icon_size_query':
                return this.sceneViewTools.execute('scene_view_icon_gizmo', { action: 'query_size' });
            // --- Camera ---
            case 'camera_focus':
                return this.sceneViewTools.execute('scene_view_camera_control', { action: 'focus_on_nodes', nodes: args.nodes });
            case 'camera_align_view':
                return this.sceneViewTools.execute('scene_view_camera_control', { action: 'align_camera_with_view' });
            case 'camera_align_node':
                return this.sceneViewTools.execute('scene_view_camera_control', { action: 'align_view_with_node', nodes: args.nodes });
            // --- Status ---
            case 'status':
                return this.sceneViewTools.execute('scene_view_status_management', { action: 'get_status' });
            case 'reset_view':
                return this.sceneViewTools.execute('scene_view_status_management', { action: 'reset_view' });
            // --- Reference Images ---
            case 'ref_add':
                const paths = [];
                if (args.imagePath)
                    paths.push(args.imagePath);
                if (args.imageUrl)
                    paths.push(args.imageUrl);
                return this.referenceImageTools.execute('reference_image_management', { action: 'add', paths });
            case 'ref_remove':
                return this.referenceImageTools.execute('reference_image_management', { action: 'remove', removePaths: args.imageId ? [args.imageId] : [] });
            case 'ref_switch': {
                let path = args.imagePath;
                if (args.index !== undefined) {
                    const list = await this.referenceImageTools.execute('reference_image_query', { action: 'list_all' });
                    if (!list.success)
                        return list;
                    path = (_d = (_c = (_b = (_a = list.data) === null || _a === void 0 ? void 0 : _a.config) === null || _b === void 0 ? void 0 : _b.images) === null || _c === void 0 ? void 0 : _c[args.index]) === null || _d === void 0 ? void 0 : _d.path;
                }
                if (!path)
                    return { success: false, error: 'Reference image path or valid zero-based index required.' };
                return this.referenceImageTools.execute('reference_image_management', { action: 'switch', path });
            }
            case 'ref_clear':
                return this.referenceImageTools.execute('reference_image_management', { action: 'clear_all' });
            case 'ref_config':
                return this.referenceImageTools.execute('reference_image_query', { action: 'get_config' });
            case 'ref_current':
                return this.referenceImageTools.execute('reference_image_query', { action: 'get_current' });
            case 'ref_list':
                return this.referenceImageTools.execute('reference_image_query', { action: 'list_all' });
            case 'ref_position':
                return this.referenceImageTools.execute('reference_image_transform', { action: 'set_position', x: args.x, y: args.y });
            case 'ref_scale':
                return this.referenceImageTools.execute('reference_image_transform', { action: 'set_scale', sx: args.scaleValue, sy: args.scaleValue });
            case 'ref_opacity':
            case 'ref_data': {
                const { key, value } = action === 'ref_opacity' ? { key: 'opacity', value: args.opacity } : args.data || {};
                if (!['x', 'y', 'sx', 'sy', 'opacity'].includes(key) || !Number.isFinite(value)) {
                    return { success: false, error: 'Expected {key: x/y/sx/sy/opacity, value: number}.' };
                }
                if (key === 'opacity') {
                    if (value < 0 || value > 1)
                        return { success: false, error: 'Opacity must be between 0 and 1.' };
                    // Creator stores reference-image opacity as a percentage.
                    return this.referenceImageTools.execute('reference_image_transform', { action: 'set_opacity', opacity: value * 100 });
                }
                return this.referenceImageTools.execute('reference_image_transform', { action: 'set_data', key, value });
            }
            case 'ref_refresh':
                return this.referenceImageTools.execute('reference_image_display', { action: 'refresh' });
            default:
                return { success: false, error: `Unknown view action: ${action}`, instruction: (0, param_validator_1.guideHint)('view') };
        }
    }
}
exports.ViewHandler = ViewHandler;
