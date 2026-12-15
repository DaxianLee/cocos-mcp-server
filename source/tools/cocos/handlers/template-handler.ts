/**
 * Template Handler — cocos_template
 * Pre-built UI structure templates that delegate to BuilderHandler for creation.
 * Templates use NodeDef format so all builder features apply automatically:
 * UIRenderer conflict detection, default sprite, postBuildActions, etc.
 */

import { ToolResponse } from '../../../types';
import { validateArgs, ActionDef, guideHint } from '../utils/param-validator';
import { BuilderHandler, NodeDef } from './builder-handler';
import { getProjectContext } from '../utils/project-context';

const ACTION_PARAMS: Record<string, ActionDef> = {
    list: {},
    apply: { required: ['template'], optional: ['parent', 'name'], enums: { template: ['dialog', 'scroll_list', 'nav_bar', 'settings_page'] } }
};

interface TemplateDefinition {
    name: string;
    description: string;
    tree: NodeDef;
}

// --- Template Definitions (NodeDef format) ---

const TEMPLATES: Record<string, TemplateDefinition> = {
    dialog: {
        name: 'Dialog',
        description: 'Modal dialog with semi-transparent background, panel, title, content area, and action buttons',
        tree: {
            name: 'DialogRoot',
            size: { width: 960, height: 640 },
            components: ['cc.Widget'],
            props: {
                'cc.Widget': { top: 0, bottom: 0, left: 0, right: 0, isAlignTop: true, isAlignBottom: true, isAlignLeft: true, isAlignRight: true }
            },
            children: [
                {
                    name: 'Background',
                    size: { width: 960, height: 640 },
                    components: ['cc.Sprite', 'cc.Widget'],
                    color: '#00000099',
                    props: {
                        'cc.Widget': { top: 0, bottom: 0, left: 0, right: 0, isAlignTop: true, isAlignBottom: true, isAlignLeft: true, isAlignRight: true }
                    }
                },
                {
                    name: 'Panel',
                    size: { width: 500, height: 360 },
                    components: ['cc.Sprite'],
                    props: {
                        'cc.Sprite': { spriteFrame: 'panel' }
                    },
                    children: [
                        {
                            name: 'Title',
                            position: { y: 130 },
                            size: { width: 400, height: 50 },
                            components: ['cc.Label'],
                            props: {
                                'cc.Label': { string: 'Dialog Title', fontSize: 32, isBold: true, horizontalAlign: 1, overflow: 1 }
                            }
                        },
                        {
                            name: 'Content',
                            position: { y: 20 },
                            size: { width: 420, height: 150 },
                            components: ['cc.Label'],
                            props: {
                                'cc.Label': { string: 'Content text here', fontSize: 24, horizontalAlign: 1, verticalAlign: 1, overflow: 2 }
                            }
                        },
                        {
                            name: 'ButtonGroup',
                            position: { y: -130 },
                            size: { width: 360, height: 60 },
                            components: ['cc.Layout'],
                            props: {
                                'cc.Layout': { type: 1, spacingX: 20, resizeMode: 0 }
                            },
                            children: [
                                {
                                    name: 'CancelBtn',
                                    size: { width: 160, height: 50 },
                                    components: ['cc.Sprite', 'cc.Button'],
                                    props: {
                                        'cc.Sprite': { spriteFrame: 'button' },
                                        'cc.Button': { transition: 3 }
                                    },
                                    children: [
                                        {
                                            name: 'Label',
                                            size: { width: 160, height: 50 },
                                            components: ['cc.Label'],
                                            props: {
                                                'cc.Label': { string: 'Cancel', fontSize: 24, horizontalAlign: 1, verticalAlign: 1, overflow: 1 }
                                            }
                                        }
                                    ]
                                },
                                {
                                    name: 'ConfirmBtn',
                                    size: { width: 160, height: 50 },
                                    components: ['cc.Sprite', 'cc.Button'],
                                    props: {
                                        'cc.Sprite': { spriteFrame: 'button' },
                                        'cc.Button': { transition: 3 }
                                    },
                                    children: [
                                        {
                                            name: 'Label',
                                            size: { width: 160, height: 50 },
                                            components: ['cc.Label'],
                                            props: {
                                                'cc.Label': { string: 'Confirm', fontSize: 24, horizontalAlign: 1, verticalAlign: 1, overflow: 1 }
                                            }
                                        }
                                    ]
                                }
                            ]
                        }
                    ]
                }
            ]
        }
    },

    scroll_list: {
        name: 'ScrollList',
        description: 'Scrollable vertical list with content container, view mask, and scrollbar',
        tree: {
            name: 'ScrollView',
            size: { width: 400, height: 500 },
            components: ['cc.Sprite', 'cc.ScrollView'],
            props: {
                'cc.Sprite': { spriteFrame: 'panel' },
                'cc.ScrollView': { horizontal: false, vertical: true, bounceDuration: 0.23 }
            },
            children: [
                {
                    name: 'view',
                    size: { width: 400, height: 500 },
                    components: ['cc.Mask', 'cc.Widget'],
                    props: {
                        'cc.Widget': { top: 0, bottom: 0, left: 0, right: 0, isAlignTop: true, isAlignBottom: true, isAlignLeft: true, isAlignRight: true }
                    },
                    children: [
                        {
                            name: 'content',
                            size: { width: 400, height: 500 },
                            anchor: { x: 0.5, y: 1 },
                            position: { y: 250 },
                            components: ['cc.Layout'],
                            props: {
                                'cc.Layout': { type: 2, spacingY: 5, resizeMode: 1, paddingTop: 5, paddingBottom: 5 }
                            }
                        }
                    ]
                },
                {
                    name: 'scrollBar',
                    position: { x: 195 },
                    size: { width: 20, height: 500 },
                    anchor: { x: 1, y: 0.5 },
                    children: [
                        {
                            name: 'bar',
                            size: { width: 20, height: 100 },
                            components: ['cc.Sprite'],
                            props: {
                                'cc.Sprite': { spriteFrame: 'scrollbar' }
                            }
                        }
                    ]
                }
            ]
        }
    },

    nav_bar: {
        name: 'NavBar',
        description: 'Navigation bar with back button and centered title, stretched to screen width',
        tree: {
            name: 'NavBar',
            size: { width: 960, height: 80 },
            components: ['cc.Sprite', 'cc.Widget'],
            props: {
                'cc.Sprite': { spriteFrame: 'panel' },
                'cc.Widget': { top: 0, left: 0, right: 0, isAlignTop: true, isAlignLeft: true, isAlignRight: true }
            },
            children: [
                {
                    name: 'BackBtn',
                    position: { x: -420 },
                    size: { width: 60, height: 50 },
                    components: ['cc.Sprite', 'cc.Button'],
                    props: {
                        'cc.Sprite': { spriteFrame: 'button' },
                        'cc.Button': { transition: 3 }
                    },
                    children: [
                        {
                            name: 'Label',
                            size: { width: 60, height: 50 },
                            components: ['cc.Label'],
                            props: {
                                'cc.Label': { string: '<', fontSize: 28, horizontalAlign: 1, verticalAlign: 1, overflow: 1 }
                            }
                        }
                    ]
                },
                {
                    name: 'Title',
                    size: { width: 400, height: 50 },
                    components: ['cc.Label'],
                    props: {
                        'cc.Label': { string: 'Page Title', fontSize: 32, horizontalAlign: 1, verticalAlign: 1, overflow: 1 }
                    }
                }
            ]
        }
    },

    settings_page: {
        name: 'SettingsPage',
        description: 'Settings page with header and vertically stacked option rows',
        tree: {
            name: 'SettingsPage',
            size: { width: 600, height: 700 },
            components: ['cc.Widget'],
            props: {
                'cc.Widget': { top: 0, bottom: 0, left: 0, right: 0, isAlignTop: true, isAlignBottom: true, isAlignLeft: true, isAlignRight: true }
            },
            children: [
                {
                    name: 'Header',
                    position: { y: 300 },
                    size: { width: 500, height: 60 },
                    components: ['cc.Label'],
                    props: {
                        'cc.Label': { string: 'Settings', fontSize: 36, isBold: true, horizontalAlign: 1, verticalAlign: 1, overflow: 1 }
                    }
                },
                {
                    name: 'Options',
                    position: { y: 50 },
                    size: { width: 500, height: 400 },
                    components: ['cc.Layout'],
                    props: {
                        'cc.Layout': { type: 2, spacingY: 10, resizeMode: 1, paddingTop: 10, paddingBottom: 10 }
                    },
                    children: [
                        {
                            name: 'Option1',
                            size: { width: 500, height: 60 },
                            components: ['cc.Sprite'],
                            props: { 'cc.Sprite': { spriteFrame: 'panel' } },
                            children: [
                                {
                                    name: 'Label',
                                    size: { width: 460, height: 50 },
                                    components: ['cc.Label'],
                                    props: {
                                        'cc.Label': { string: 'Option 1', fontSize: 24, horizontalAlign: 0, verticalAlign: 1, overflow: 1 }
                                    }
                                }
                            ]
                        },
                        {
                            name: 'Option2',
                            size: { width: 500, height: 60 },
                            components: ['cc.Sprite'],
                            props: { 'cc.Sprite': { spriteFrame: 'panel' } },
                            children: [
                                {
                                    name: 'Label',
                                    size: { width: 460, height: 50 },
                                    components: ['cc.Label'],
                                    props: {
                                        'cc.Label': { string: 'Option 2', fontSize: 24, horizontalAlign: 0, verticalAlign: 1, overflow: 1 }
                                    }
                                }
                            ]
                        },
                        {
                            name: 'Option3',
                            size: { width: 500, height: 60 },
                            components: ['cc.Sprite'],
                            props: { 'cc.Sprite': { spriteFrame: 'panel' } },
                            children: [
                                {
                                    name: 'Label',
                                    size: { width: 460, height: 50 },
                                    components: ['cc.Label'],
                                    props: {
                                        'cc.Label': { string: 'Option 3', fontSize: 24, horizontalAlign: 0, verticalAlign: 1, overflow: 1 }
                                    }
                                }
                            ]
                        }
                    ]
                }
            ]
        }
    }
};

// --- Deep clone helper ---

function deepClone<T>(obj: T): T {
    return JSON.parse(JSON.stringify(obj));
}

// --- Resolution scaling ---
// Templates are authored at 960x640 base. Scale size/position/fontSize to actual design resolution.

const BASE_WIDTH = 960;
const BASE_HEIGHT = 640;

function scaleNodeTree(node: NodeDef, sx: number, sy: number): void {
    if (node.size) {
        if (node.size.width) node.size.width = Math.round(node.size.width * sx);
        if (node.size.height) node.size.height = Math.round(node.size.height * sy);
    }
    if (node.position) {
        if (node.position.x) node.position.x = Math.round(node.position.x * sx);
        if (node.position.y) node.position.y = Math.round(node.position.y * sy);
    }
    // Font size: scale by min(sx, sy) to keep text proportional
    if (node.props?.['cc.Label']) {
        const label = node.props['cc.Label'];
        const fontScale = Math.min(sx, sy);
        if (label.fontSize) {
            label.fontSize = Math.round(label.fontSize * fontScale);
        }
        if (label.lineHeight) {
            label.lineHeight = Math.round(label.lineHeight * fontScale);
        }
    }
    if (node.children) {
        for (const child of node.children) {
            scaleNodeTree(child, sx, sy);
        }
    }
}

// --- Handler ---

export class TemplateHandler {
    private builder = new BuilderHandler();

    getToolDefinition() {
        return {
            name: 'template',
            description: 'UI templates — apply pre-built structures (dialog, scroll_list, nav_bar, settings_page).\nNote: Use this (NOT composite/builder) when user wants a standard UI pattern. Use list to show available templates.\nActions: list, apply.\nExample: {action:"list"} or {action:"apply", template:"dialog", parent:"Canvas"}',
            inputSchema: {
                type: 'object',
                properties: {
                    action: {
                        type: 'string',
                        enum: ['list', 'apply'],
                        description: 'Template action: list or apply'
                    },
                    template: {
                        type: 'string',
                        enum: ['dialog', 'scroll_list', 'nav_bar', 'settings_page'],
                        description: 'Template name: dialog, scroll_list, nav_bar, settings_page'
                    },
                    parent: { type: 'string', description: 'Parent node, e.g. "Canvas". Default: Canvas' },
                    name: { type: 'string', description: 'Root node name override' }
                },
                required: ['action']
            }
        };
    }

    async execute(args: any): Promise<ToolResponse> {
        const validationError = validateArgs(args, 'template', ACTION_PARAMS);
        if (validationError) return validationError;

        const { action } = args;

        switch (action) {
            case 'list':
                return this.listTemplates();
            case 'apply':
                return await this.applyTemplate(args);
            default:
                return { success: false, error: `Unknown template action: ${action}`, instruction: guideHint('template') };
        }
    }

    private listTemplates(): ToolResponse {
        const templates = Object.entries(TEMPLATES).map(([key, def]) => ({
            id: key,
            name: def.name,
            description: def.description
        }));

        return {
            success: true,
            data: { templates },
            message: `Available templates: ${templates.map(t => t.id).join(', ')}`
        };
    }

    private async applyTemplate(args: any): Promise<ToolResponse> {
        if (!args.template) return { success: false, error: 'template name is required for apply action', instruction: guideHint('template', 'apply') };

        const templateDef = TEMPLATES[args.template];
        if (!templateDef) {
            return { success: false, error: `Template "${args.template}" not found. Available: ${Object.keys(TEMPLATES).join(', ')}`, instruction: guideHint('template', 'apply') };
        }

        // Deep clone the tree so we don't mutate the template definition
        const tree = deepClone(templateDef.tree);

        // Scale template sizes to actual design resolution
        const ctx = await getProjectContext();
        const dr = ctx.designResolution;
        const sx = dr.width / BASE_WIDTH;
        const sy = dr.height / BASE_HEIGHT;
        if (sx !== 1 || sy !== 1) {
            scaleNodeTree(tree, sx, sy);
        }

        // Apply name override to root node
        if (args.name) {
            tree.name = args.name;
        }

        // Delegate to BuilderHandler
        return this.builder.execute({
            action: 'build',
            parent: args.parent || 'Canvas',
            tree
        });
    }
}
