"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.viewGuide = void 0;
exports.viewGuide = {
    desc: 'Scene view controls: gizmo, 2D/3D mode, grid, icons, camera, reference images',
    actions: {
        // Gizmo
        gizmo_tool: {
            desc: 'Set active gizmo tool',
            params: {
                tool: { type: 'string', req: true, desc: 'Tool name', enum: ['position', 'rotation', 'scale', 'rect'] }
            },
            example: { input: { action: 'gizmo_tool', tool: 'position' } }
        },
        gizmo_tool_query: {
            desc: 'Get current active gizmo tool',
            returns: 'Current tool name',
            example: { input: { action: 'gizmo_tool_query' } }
        },
        gizmo_pivot: {
            desc: 'Set gizmo pivot mode',
            params: {
                pivot: { type: 'string', req: true, desc: 'Pivot mode', enum: ['center', 'pivot'] }
            },
            example: { input: { action: 'gizmo_pivot', pivot: 'center' } }
        },
        gizmo_pivot_query: {
            desc: 'Get current gizmo pivot mode',
            returns: 'Current pivot mode',
            example: { input: { action: 'gizmo_pivot_query' } }
        },
        gizmo_coordinate: {
            desc: 'Set gizmo coordinate system',
            params: {
                coordinate: { type: 'string', req: true, desc: 'Coordinate system', enum: ['local', 'global'] }
            },
            example: { input: { action: 'gizmo_coordinate', coordinate: 'local' } }
        },
        gizmo_coordinate_query: {
            desc: 'Get current coordinate system',
            returns: 'Current coordinate system',
            example: { input: { action: 'gizmo_coordinate_query' } }
        },
        gizmo_view_mode: {
            desc: 'Get current gizmo view mode info',
            returns: 'View mode details',
            example: { input: { action: 'gizmo_view_mode' } }
        },
        // Mode
        mode_2d_3d: {
            desc: 'Switch between 2D and 3D editor mode',
            params: {
                is2D: { type: 'boolean', req: true, desc: 'true=2D mode, false=3D mode' }
            },
            example: { input: { action: 'mode_2d_3d', is2D: true } }
        },
        mode_query: {
            desc: 'Get current 2D/3D mode',
            returns: 'Current mode state',
            example: { input: { action: 'mode_query' } }
        },
        grid_set: {
            desc: 'Show/hide scene grid',
            params: {
                visible: { type: 'boolean', req: true, desc: 'Grid visibility' }
            },
            example: { input: { action: 'grid_set', visible: true } }
        },
        grid_query: {
            desc: 'Get grid visibility state',
            returns: 'Boolean visible state',
            example: { input: { action: 'grid_query' } }
        },
        // Icon
        icon_3d_mode: {
            desc: 'Set 3D icon gizmo display mode',
            params: {
                mode: { type: 'boolean', req: true, desc: 'True for 3D icons, false for 2D' }
            },
            example: { input: { action: 'icon_3d_mode', mode: true } }
        },
        icon_3d_query: {
            desc: 'Get current 3D icon mode',
            returns: 'Current icon mode',
            example: { input: { action: 'icon_3d_query' } }
        },
        icon_size: {
            desc: 'Set icon gizmo size',
            params: {
                size: { type: 'number', req: true, desc: 'Icon size value' }
            },
            example: { input: { action: 'icon_size', size: 32 } }
        },
        icon_size_query: {
            desc: 'Get current icon size',
            returns: 'Current size value',
            example: { input: { action: 'icon_size_query' } }
        },
        // Camera
        camera_focus: {
            desc: 'Focus camera on node(s)',
            params: {
                nodes: { type: 'array', desc: 'Node UUIDs to focus on (default: current selection)' }
            },
            example: { input: { action: 'camera_focus', nodes: ['uuid-1'] } }
        },
        camera_align_view: {
            desc: 'Align selected node to current camera view',
            example: { input: { action: 'camera_align_view' } }
        },
        camera_align_node: {
            desc: 'Align camera to selected node view',
            params: {
                nodes: { type: 'array', desc: 'Node UUIDs' }
            },
            example: { input: { action: 'camera_align_node', nodes: ['uuid-1'] } }
        },
        // Status
        status: {
            desc: 'Get scene view status (mode, grid, gizmo state)',
            returns: 'Full scene view status',
            example: { input: { action: 'status' } }
        },
        reset_view: {
            desc: 'Reset scene view to default',
            example: { input: { action: 'reset_view' } }
        },
        // Reference images
        ref_add: {
            desc: 'Add reference image to scene view',
            params: {
                imagePath: { type: 'string', desc: 'Local image path (e.g. "db://assets/ref/design.png")' },
                imageUrl: { type: 'string', desc: 'Image URL (alternative to imagePath)' }
            },
            notes: ['Provide either imagePath or imageUrl, not both'],
            example: { input: { action: 'ref_add', imagePath: 'db://assets/ref/mockup.png' } }
        },
        ref_remove: {
            desc: 'Remove a reference image',
            params: {
                imageId: { type: 'string', req: true, desc: 'Reference image ID' }
            },
            example: { input: { action: 'ref_remove', imageId: 'ref-123' } }
        },
        ref_switch: {
            desc: 'Switch active reference image by index',
            params: {
                index: { type: 'number', req: true, desc: 'Image index (0-based)' }
            },
            example: { input: { action: 'ref_switch', index: 0 } }
        },
        ref_clear: {
            desc: 'Remove all reference images',
            example: { input: { action: 'ref_clear' } }
        },
        ref_config: {
            desc: 'Get reference image configuration',
            returns: 'Current ref image config',
            example: { input: { action: 'ref_config' } }
        },
        ref_current: {
            desc: 'Get current active reference image info',
            returns: 'Active image details',
            example: { input: { action: 'ref_current' } }
        },
        ref_list: {
            desc: 'List all reference images',
            returns: 'Array of reference images',
            example: { input: { action: 'ref_list' } }
        },
        ref_position: {
            desc: 'Set reference image position',
            params: {
                x: { type: 'number', req: true, desc: 'X position' },
                y: { type: 'number', req: true, desc: 'Y position' }
            },
            example: { input: { action: 'ref_position', x: 0, y: 0 } }
        },
        ref_scale: {
            desc: 'Set reference image scale',
            params: {
                scaleValue: { type: 'number', req: true, desc: 'Scale value (1.0 = original)' }
            },
            example: { input: { action: 'ref_scale', scaleValue: 0.5 } }
        },
        ref_opacity: {
            desc: 'Set reference image opacity',
            params: {
                opacity: { type: 'number', req: true, desc: 'Opacity value (0-1)' }
            },
            example: { input: { action: 'ref_opacity', opacity: 0.5 } }
        },
        ref_data: {
            desc: 'Set raw reference image data',
            params: {
                data: { type: 'object', req: true, desc: 'One field {key, value}. Choose x, y, sx, sy or opacity (0-1).' }
            },
            example: { input: { action: 'ref_data', data: { key: 'x', value: 20 } } }
        },
        ref_refresh: {
            desc: 'Refresh reference image display',
            example: { input: { action: 'ref_refresh' } }
        }
    }
};
