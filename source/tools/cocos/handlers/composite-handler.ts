/**
 * Composite Handler — cocos_composite
 * High-level operations that combine multiple atomic steps into one call.
 * Uses snapshot/snapshot-abort for atomicity.
 */

import { ToolResponse } from '../../../types';
import { safeResolveNode, safeResolveNodeFull } from '../utils/node-resolver';
import { NodeTools } from '../../node-tools';
import { ComponentTools } from '../../component-tools';
import { sleep } from '../utils/async-utils';
import { resolveBuiltinSpriteFrame, DEFAULT_SPRITE_FRAME_UUID, resolveImageToSpriteFrame } from '../utils/smart-defaults';
import { createFromBuiltinPrefab } from '../utils/prefab-factory';
import { isBuiltinPrefabType, getAvailablePrefabTypes } from '../utils/builtin-prefab-loader';
import { MCPLogger } from '../utils/mcp-logger';
import { validateArgs, ActionDef, guideHint } from '../utils/param-validator';
import { getViewportContext } from '../utils/viewport-context';
import { NodeTreeCache } from '../utils/node-tree-cache';

const ACTION_PARAMS: Record<string, ActionDef> = {
    create_button: { optional: ['parent', 'name', 'text', 'fontSize', 'size', 'position', 'color', 'spriteFrame', 'clickEvent'] },
    create_label: { optional: ['parent', 'name', 'text', 'fontSize', 'size', 'position'] },
    create_image: { optional: ['parent', 'name', 'size', 'position', 'spriteFrame'] },
    mount_and_bind: { required: ['node', 'scriptPath'], optional: ['bindings'] },
    setup_widget: {
        required: ['node', 'align'],
        optional: ['margin'],
        enums: { align: ['full', 'top', 'bottom', 'left', 'right', 'center', 'top-left', 'top-right', 'bottom-left', 'bottom-right', 'stretch-horizontal', 'stretch-vertical'] }
    },
    batch: { optional: ['parent', 'count', 'template', 'source', 'namePrefix'] },
    batch_create_button: { required: ['buttons'], optional: ['parent'] },
    batch_create_label: { required: ['labels'], optional: ['parent'] },
    batch_create_image: { required: ['images'], optional: ['parent'] },
    create_ui: { required: ['type'], optional: ['parent', 'name', 'position', 'size', 'spriteFrame', 'text', 'fontSize', 'color'] }
};

function extractUuid(result: any): string {
    if (Array.isArray(result)) return result[0];
    if (typeof result === 'object' && result !== null) {
        const uuid = result.uuid || result.id || result.value;
        if (uuid) return uuid;
    }
    return result;
}

export class CompositeHandler {
    getToolDefinition() {
        return {
            name: 'composite',
            description: 'One-call UI creation — create complete Button/Label/Image, mount script with bindings.\nActions: create_button, create_label, create_image, mount_and_bind, setup_widget, batch, batch_create_button, batch_create_label, batch_create_image.\nNote: mount_and_bind mounts script AND binds properties in one call (NOT node.mount_script which only mounts). create_button supports optional clickEvent to bind click handler in one call.\nBatch hint: 3+ buttons → batch_create_button, 3+ labels → batch_create_label, 3+ images → batch_create_image.\nExample: {action:"mount_and_bind", node:"Hero", scriptPath:"db://assets/scripts/Game.ts", bindings:{...}}',
            inputSchema: {
                type: 'object',
                properties: {
                    action: {
                        type: 'string',
                        enum: ['create_button', 'create_label', 'create_image', 'create_ui', 'mount_and_bind', 'setup_widget', 'batch', 'batch_create_button', 'batch_create_label', 'batch_create_image'],
                        description: 'Composite action to perform. create_ui creates any built-in UI control from engine prefab template.'
                    },
                    parent: { type: 'string', description: 'Parent node, e.g. "Canvas" or UUID' },
                    name: { type: 'string', description: 'Node name, e.g. "StartButton"' },
                    node: { type: 'string', description: 'Target node for mount_and_bind/setup_widget' },
                    // UI properties
                    text: { type: 'string', description: 'Label text content, e.g. "Start Game"' },
                    fontSize: { type: 'number', description: 'Font size, default 28' },
                    size: { type: 'object', description: 'Size: {width, height}' },
                    position: { type: 'object', description: 'Position: {x, y}' },
                    color: { description: 'Color: "#FF0000" or {r,g,b,a}' },
                    spriteFrame: { type: 'string', description: 'Sprite frame path or "default"' },
                    type: { type: 'string', description: 'Built-in UI type for create_ui: Button, Label, Sprite, EditBox, ScrollView, PageView, Slider, ProgressBar, Toggle, ToggleContainer, RichText, Graphics, Mask, Layout, Widget, ParticleSystem2D, VideoPlayer, WebView, TiledMap' },
                    // create_button clickEvent
                    clickEvent: {
                        type: 'object',
                        description: 'Optional click event for create_button: {target, componentName, handler, customEventData?}',
                        properties: {
                            target: { type: 'string', description: 'Target node with callback, e.g. "Canvas/Controller"' },
                            componentName: { type: 'string', description: 'Component or script name on target' },
                            handler: { type: 'string', description: 'Callback method name, e.g. "onStartGame"' },
                            customEventData: { type: 'string', description: 'Custom data passed to handler' }
                        },
                        required: ['target', 'componentName', 'handler']
                    },
                    // mount_and_bind
                    scriptPath: { type: 'string', description: 'Script path, e.g. "db://assets/scripts/UI.ts"' },
                    bindings: { type: 'object', description: 'Property bindings: {"prop": "NodeName"}' },
                    // setup_widget
                    align: {
                        type: 'string',
                        enum: ['full', 'top', 'bottom', 'left', 'right', 'center', 'top-left', 'top-right', 'bottom-left', 'bottom-right', 'stretch-horizontal', 'stretch-vertical'],
                        description: 'Widget preset: full, top, center, stretch-horizontal...'
                    },
                    margin: { type: 'object', description: 'Widget margins: {top, bottom, left, right}' },
                    // batch
                    count: { type: 'number', description: 'Number of items to create in batch' },
                    template: { type: 'object', description: 'Template for batch: {type, text, ...}' },
                    source: { type: 'string', description: 'Source node to clone in batch' },
                    namePrefix: { type: 'string', description: 'Name prefix for batch items' },
                    // batch_create_button / batch_create_label / batch_create_image
                    buttons: {
                        type: 'array',
                        description: 'Array of button definitions for batch_create_button: [{name, text?, fontSize?, size?, spriteFrame?, color?, clickEvent?, position?}]',
                        items: { type: 'object' }
                    },
                    labels: {
                        type: 'array',
                        description: 'Array of label definitions for batch_create_label: [{name, text, fontSize?, color?, position?}]',
                        items: { type: 'object' }
                    },
                    images: {
                        type: 'array',
                        description: 'Array of image definitions for batch_create_image: [{name, spriteFrame, size?, position?}]',
                        items: { type: 'object' }
                    }
                },
                required: ['action']
            }
        };
    }

    async execute(args: any): Promise<ToolResponse> {
        const validationError = validateArgs(args, 'composite', ACTION_PARAMS);
        if (validationError) return validationError;

        const { action } = args;
        MCPLogger.info('CompositeHandler', `execute: action=${action}`);

        try {
            await Editor.Message.request('scene', 'snapshot');

            let result: ToolResponse;
            switch (action) {
                case 'create_button':
                    result = await this.createButton(args);
                    break;
                case 'create_label':
                    result = await this.createLabel(args);
                    break;
                case 'create_image':
                    result = await this.createImage(args);
                    break;
                case 'create_ui':
                    result = await this.createUI(args);
                    break;
                case 'mount_and_bind':
                    result = await this.mountAndBind(args);
                    break;
                case 'setup_widget':
                    result = await this.setupWidget(args);
                    break;
                case 'batch':
                    result = await this.batchCreate(args);
                    break;
                case 'batch_create_button':
                    result = await this.batchCreateButton(args);
                    break;
                case 'batch_create_label':
                    result = await this.batchCreateLabel(args);
                    break;
                case 'batch_create_image':
                    result = await this.batchCreateImage(args);
                    break;
                default:
                    await Editor.Message.request('scene', 'snapshot-abort');
                    return { success: false, error: `Unknown composite action: ${action}`, instruction: guideHint('composite') };
            }

            if (!result.success) {
                try { await Editor.Message.request('scene', 'snapshot-abort'); } catch {}
            }
            return result;
        } catch (err: any) {
            try { await Editor.Message.request('scene', 'snapshot-abort'); } catch {}
            return { success: false, error: `Composite operation failed: ${err.message}`, instruction: guideHint('composite', action) };
        }
    }

    private async createButton(args: any): Promise<ToolResponse> {
        const parentResult = await this.resolveParent(args.parent || 'Canvas');
        if (typeof parentResult !== 'string') return parentResult;

        const btnName = args.name || 'Button';
        const size = args.size || { width: 200, height: 60 };

        // Factory: instantiate built-in Button prefab (Button + Sprite + Label child, all pre-configured)
        const prefabResult = await createFromBuiltinPrefab('Button', parentResult, btnName);
        if ('error' in prefabResult) return { success: false, error: prefabResult.error };

        const btnUuid = prefabResult.uuid;
        const labelUuid = prefabResult.childUuids['Label'] || '';

        // Apply user overrides (only what was explicitly specified)
        if (args.position) {
            await Editor.Message.request('scene', 'set-property', {
                uuid: btnUuid, path: 'position',
                dump: { type: 'cc.Vec3', value: { x: args.position.x || 0, y: args.position.y || 0, z: 0 } }
            });
        }
        await this.setContentSize(btnUuid, 0, size.width, size.height);

        const spriteWarnings: string[] = [];
        if (args.spriteFrame) {
            const sfResult = await this.resolveSpriteFrame(args.spriteFrame);
            if (sfResult.warning) spriteWarnings.push(sfResult.warning);
            // Find Sprite component index dynamically
            const sprIdx = this.findCompIndex(await Editor.Message.request('scene', 'query-node', btnUuid), 'cc.Sprite');
            if (sprIdx >= 0) {
                await Editor.Message.request('scene', 'set-property', {
                    uuid: btnUuid, path: `__comps__.${sprIdx}.sizeMode`, dump: { value: 0 }
                });
                await Editor.Message.request('scene', 'set-property', {
                    uuid: btnUuid, path: `__comps__.${sprIdx}.spriteFrame`,
                    dump: { type: 'cc.SpriteFrame', value: { uuid: sfResult.uuid } }
                });
                await Editor.Message.request('scene', 'set-property', {
                    uuid: btnUuid, path: `__comps__.${sprIdx}.sizeMode`, dump: { value: 0 }
                });
                await this.setContentSize(btnUuid, 0, size.width, size.height);
            }
        }

        if (args.text && labelUuid) {
            const labelDump = await Editor.Message.request('scene', 'query-node', labelUuid);
            const lblIdx = this.findCompIndex(labelDump, 'cc.Label');
            if (lblIdx >= 0) {
                await Editor.Message.request('scene', 'set-property', {
                    uuid: labelUuid, path: `__comps__.${lblIdx}.string`, dump: { value: args.text }
                });
            }
        }
        if (args.fontSize && labelUuid) {
            const labelDump = await Editor.Message.request('scene', 'query-node', labelUuid);
            const lblIdx = this.findCompIndex(labelDump, 'cc.Label');
            if (lblIdx >= 0) {
                await Editor.Message.request('scene', 'set-property', {
                    uuid: labelUuid, path: `__comps__.${lblIdx}.fontSize`, dump: { value: args.fontSize }
                });
            }
        }

        if (args.color) {
            const nodeData = await Editor.Message.request('scene', 'query-node', btnUuid);
            const sprIdx = this.findCompIndex(nodeData, 'cc.Sprite');
            if (sprIdx >= 0) {
                await Editor.Message.request('scene', 'set-property', {
                    uuid: btnUuid, path: `__comps__.${sprIdx}.color`,
                    dump: { type: 'cc.Color', value: this.parseColor(args.color) }
                });
            }
        }

        // Click event binding (preserved from original)
        let clickEventResult: any = undefined;
        if (args.clickEvent) {
            try {
                const ce = args.clickEvent;
                const targetResult = await safeResolveNode(ce.target, 'clickEvent.target');
                if (typeof targetResult === 'string') {
                    const componentTools = new ComponentTools();
                    let resolvedComponentName = ce.componentName;
                    if (resolvedComponentName && !resolvedComponentName.startsWith('cc.')) {
                        const targetComps = await componentTools.execute('component_query', { action: 'list', nodeUuid: targetResult });
                        if (targetComps.success && targetComps.data?.components) {
                            const classMatches = targetComps.data.components.filter((c: any) => {
                                if (c.type?.startsWith('cc.')) return false;
                                const nameVal = c.properties?.name?.value || '';
                                const match = nameVal.match(/<([^>]+)>/);
                                return match && match[1] === resolvedComponentName;
                            });
                            if (classMatches.length === 1) resolvedComponentName = classMatches[0].type;
                        }
                    }
                    const ceResult = await componentTools.execute('configure_click_event', {
                        nodeUuid: btnUuid, operation: 'add', targetNodeUuid: targetResult,
                        componentName: resolvedComponentName, handlerName: ce.handler,
                        customEventData: ce.customEventData, eventComponentType: 'cc.Button', eventsPropertyName: 'clickEvents'
                    });
                    clickEventResult = { success: ceResult.success, data: ceResult.data, error: ceResult.error };
                } else {
                    clickEventResult = { success: false, error: (targetResult as ToolResponse).error || 'Failed to resolve click event target node' };
                }
            } catch (err: any) {
                clickEventResult = { success: false, error: `Click event binding failed: ${err.message}` };
            }
        }

        const viewport = await getViewportContext();
        return {
            success: true,
            data: {
                button: { uuid: btnUuid, name: btnName, size },
                label: { uuid: labelUuid, text: args.text || '', fontSize: args.fontSize || 20 },
                verified: true,
                components: prefabResult.components,
                viewport,
                warnings: spriteWarnings.length > 0 ? spriteWarnings : undefined,
                clickEvent: clickEventResult
            },
            message: `Button "${btnName}" created with Label child. Size: ${size.width}x${size.height}. [${viewport.coordinateHint}]`,
            instruction: clickEventResult?.success ? 'Button created with click event bound.' :
                args.clickEvent ? `Button created but click event binding failed: ${clickEventResult?.error}` :
                'Next: Configure click event with cocos_component(action:"click_event")'
        };
    }

    private async createLabel(args: any): Promise<ToolResponse> {
        const parentResult = await this.resolveParent(args.parent || 'Canvas');
        if (typeof parentResult !== 'string') return parentResult;

        const nodeName = args.name || 'Label';
        const fontSize = args.fontSize || 24;

        // Factory: instantiate built-in Label prefab
        const prefabResult = await createFromBuiltinPrefab('Label', parentResult, nodeName);
        if ('error' in prefabResult) return { success: false, error: prefabResult.error };

        const nodeUuid = prefabResult.uuid;
        const nodeData = await Editor.Message.request('scene', 'query-node', nodeUuid);
        const lblIdx = this.findCompIndex(nodeData, 'cc.Label');

        if (lblIdx >= 0) {
            if (args.text) {
                await Editor.Message.request('scene', 'set-property', {
                    uuid: nodeUuid, path: `__comps__.${lblIdx}.string`, dump: { value: args.text }
                });
            }
            await Editor.Message.request('scene', 'set-property', {
                uuid: nodeUuid, path: `__comps__.${lblIdx}.fontSize`, dump: { value: fontSize }
            });
        }

        if (args.size) await this.setContentSize(nodeUuid, 0, args.size.width, args.size.height);
        if (args.position) {
            await Editor.Message.request('scene', 'set-property', {
                uuid: nodeUuid, path: 'position',
                dump: { type: 'cc.Vec3', value: { x: args.position.x || 0, y: args.position.y || 0, z: 0 } }
            });
        }

        const viewport = await getViewportContext();
        return {
            success: true,
            data: { uuid: nodeUuid, name: nodeName, text: args.text || '', fontSize, verified: true, components: prefabResult.components, viewport },
            message: `Label "${nodeName}" created. [${viewport.coordinateHint}]`
        };
    }

    private async createImage(args: any): Promise<ToolResponse> {
        const parentResult = await this.resolveParent(args.parent || 'Canvas');
        if (typeof parentResult !== 'string') return parentResult;

        const nodeName = args.name || 'Image';
        const size = args.size || { width: 100, height: 100 };

        // Factory: instantiate built-in Sprite prefab
        const prefabResult = await createFromBuiltinPrefab('Sprite', parentResult, nodeName);
        if ('error' in prefabResult) return { success: false, error: prefabResult.error };

        const nodeUuid = prefabResult.uuid;
        const nodeData = await Editor.Message.request('scene', 'query-node', nodeUuid);
        const sprIdx = this.findCompIndex(nodeData, 'cc.Sprite');

        const imgSpriteWarnings: string[] = [];
        if (sprIdx >= 0) {
            // sizeMode=CUSTOM to allow explicit sizing
            await Editor.Message.request('scene', 'set-property', {
                uuid: nodeUuid, path: `__comps__.${sprIdx}.sizeMode`, dump: { value: 0 }
            });
            if (args.spriteFrame) {
                const sfResult = await this.resolveSpriteFrame(args.spriteFrame);
                if (sfResult.warning) imgSpriteWarnings.push(sfResult.warning);
                await Editor.Message.request('scene', 'set-property', {
                    uuid: nodeUuid, path: `__comps__.${sprIdx}.spriteFrame`,
                    dump: { type: 'cc.SpriteFrame', value: { uuid: sfResult.uuid } }
                });
                // Re-enforce sizeMode after spriteFrame (engine may reset)
                await Editor.Message.request('scene', 'set-property', {
                    uuid: nodeUuid, path: `__comps__.${sprIdx}.sizeMode`, dump: { value: 0 }
                });
            }
        }

        await this.setContentSize(nodeUuid, 0, size.width, size.height);
        if (args.position) {
            await Editor.Message.request('scene', 'set-property', {
                uuid: nodeUuid, path: 'position',
                dump: { type: 'cc.Vec3', value: { x: args.position.x || 0, y: args.position.y || 0, z: 0 } }
            });
        }

        const viewport = await getViewportContext();
        return {
            success: true,
            data: {
                uuid: nodeUuid, name: nodeName, size, verified: true,
                components: prefabResult.components, viewport,
                warnings: imgSpriteWarnings.length > 0 ? imgSpriteWarnings : undefined
            },
            message: `Image "${nodeName}" created with sprite frame. [${viewport.coordinateHint}]`
        };
    }

    /**
     * Create any built-in UI control from engine prefab template.
     * This produces the exact same result as right-clicking in the editor → Create → UI → {type}.
     * All internal structure, children, component bindings, and default properties are set by the engine.
     */
    private async createUI(args: any): Promise<ToolResponse> {
        const type = args.type;
        if (!type) {
            return { success: false, error: 'type is required for create_ui', instruction: `Available types: ${getAvailablePrefabTypes().join(', ')}` };
        }

        if (!isBuiltinPrefabType(type)) {
            return { success: false, error: `Unknown UI type "${type}".`, instruction: `Available types: ${getAvailablePrefabTypes().join(', ')}` };
        }

        const parentResult = await this.resolveParent(args.parent || 'Canvas');
        if (typeof parentResult !== 'string') return parentResult;
        const parentUuid = parentResult;

        const result = await createFromBuiltinPrefab(type, parentUuid, args.name);
        if ('error' in result) {
            return { success: false, error: result.error };
        }

        // Apply optional property overrides
        const uiWarnings: string[] = [];
        if (args.position) {
            try {
                await Editor.Message.request('scene', 'set-property', {
                    uuid: result.uuid, path: 'position',
                    dump: { type: 'cc.Vec3', value: { x: args.position.x || 0, y: args.position.y || 0, z: 0 } }
                });
            } catch {}
        }
        if (args.size) {
            try {
                await this.setContentSize(result.uuid, 0, args.size.width, args.size.height);
            } catch {}

            // Auto-adapt children for known composite controls when size is specified
            await this.adaptChildrenToSize(type, result.uuid, result.childUuids, args.size.width, args.size.height, uiWarnings);
        }

        // Apply spriteFrame to the root node's Sprite component (if any)
        if (args.spriteFrame) {
            try {
                const nodeData = await Editor.Message.request('scene', 'query-node', result.uuid);
                const sprIdx = this.findCompIndex(nodeData, 'cc.Sprite');
                if (sprIdx >= 0) {
                    const sfResult = await this.resolveSpriteFrame(args.spriteFrame);
                    if (sfResult.warning) uiWarnings.push(sfResult.warning);
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: result.uuid, path: `__comps__.${sprIdx}.sizeMode`, dump: { value: 0 }
                    });
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: result.uuid, path: `__comps__.${sprIdx}.spriteFrame`,
                        dump: { type: 'cc.SpriteFrame', value: { uuid: sfResult.uuid } }
                    });
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: result.uuid, path: `__comps__.${sprIdx}.sizeMode`, dump: { value: 0 }
                    });
                    if (args.size) await this.setContentSize(result.uuid, 0, args.size.width, args.size.height);
                } else {
                    uiWarnings.push(`spriteFrame ignored: no cc.Sprite component on root node of ${type}`);
                }
            } catch (e: any) {
                uiWarnings.push(`spriteFrame set failed: ${e.message}`);
            }
        }

        // Apply text/fontSize to the Label child or root Label component
        if (args.text !== undefined || args.fontSize !== undefined) {
            // Try root node first, then Label child
            let labelUuid = result.uuid;
            let labelNodeData = await Editor.Message.request('scene', 'query-node', labelUuid);
            let lblIdx = this.findCompIndex(labelNodeData, 'cc.Label');
            if (lblIdx < 0 && result.childUuids['Label']) {
                labelUuid = result.childUuids['Label'];
                labelNodeData = await Editor.Message.request('scene', 'query-node', labelUuid);
                lblIdx = this.findCompIndex(labelNodeData, 'cc.Label');
            }
            if (lblIdx >= 0) {
                try {
                    if (args.text !== undefined) {
                        await Editor.Message.request('scene', 'set-property', {
                            uuid: labelUuid, path: `__comps__.${lblIdx}.string`, dump: { value: args.text }
                        });
                    }
                    if (args.fontSize !== undefined) {
                        await Editor.Message.request('scene', 'set-property', {
                            uuid: labelUuid, path: `__comps__.${lblIdx}.fontSize`, dump: { value: args.fontSize }
                        });
                    }
                } catch (e: any) {
                    uiWarnings.push(`text/fontSize set failed: ${e.message}`);
                }
            } else if (args.text !== undefined) {
                uiWarnings.push(`text ignored: no cc.Label component found on ${type} or its Label child`);
            }
        }

        // Apply color to root node's Sprite component
        if (args.color) {
            try {
                const nodeData = await Editor.Message.request('scene', 'query-node', result.uuid);
                const sprIdx = this.findCompIndex(nodeData, 'cc.Sprite');
                if (sprIdx >= 0) {
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: result.uuid, path: `__comps__.${sprIdx}.color`,
                        dump: { type: 'cc.Color', value: this.parseColor(args.color) }
                    });
                }
            } catch {}
        }

        const viewport = await getViewportContext();
        const childNames = Object.keys(result.childUuids);

        // Build child UUID guidance for AI
        const childUuidHints = Object.entries(result.childUuids)
            .map(([name, uuid]) => `${name}: "${uuid}"`)
            .join(', ');

        return {
            success: true,
            data: {
                uuid: result.uuid,
                name: result.name,
                type,
                components: result.components,
                children: childNames,
                childUuids: result.childUuids,
                viewport,
                warnings: uiWarnings.length > 0 ? uiWarnings : undefined,
            },
            message: `${type} "${result.name}" created from engine prefab template with ${childNames.length} child node(s): [${childNames.join(', ')}]. [${viewport.coordinateHint}]`,
            instruction: childNames.length > 0
                ? `To modify child nodes, use their UUIDs from childUuids: {${childUuidHints}}. Example: cocos_component(action:"set_property", node:"<UUID>", component:"cc.Label", property:"string", value:"text")`
                : `Use cocos_component(action:"set_property") to modify properties. Use cocos_node(action:"info", node:"${result.uuid}") to inspect.`
        };
    }

    private async mountAndBind(args: any): Promise<ToolResponse> {
        const nodeId = args.node;
        if (!nodeId) return { success: false, error: 'Target node is required for mount_and_bind', instruction: guideHint('composite', 'mount_and_bind') };
        if (!args.scriptPath) return { success: false, error: 'scriptPath is required for mount_and_bind', instruction: guideHint('composite', 'mount_and_bind') };

        const resolvedOrError = await safeResolveNodeFull(nodeId);
        if ('success' in resolvedOrError) return resolvedOrError as ToolResponse;
        const resolved = resolvedOrError;

        let assetInfo = await Editor.Message.request('asset-db', 'query-asset-info', args.scriptPath);
        if (!assetInfo) {
            // Auto-refresh asset DB and retry (new .ts files may not be indexed yet)
            try {
                const folder = args.scriptPath.substring(0, args.scriptPath.lastIndexOf('/'));
                await Editor.Message.request('asset-db', 'refresh-asset', folder || 'db://assets');
                await new Promise(r => setTimeout(r, 1500));
                assetInfo = await Editor.Message.request('asset-db', 'query-asset-info', args.scriptPath);
            } catch { /* ignore refresh error */ }
            if (!assetInfo) return { success: false, error: `Script not found: ${args.scriptPath}. If newly created, try cocos_asset(action:"refresh") first.`, instruction: guideHint('composite', 'mount_and_bind') };
        }

        // Resolve the registered class from the asset just as node.mount_script does.
        const mounted = await new NodeTools().execute('node_script_management', {
            action: 'attach', nodeUuid: resolved.uuid, scriptPath: args.scriptPath,
        });
        if (!mounted.success) return mounted;
        const { componentId: scriptCid, scriptName, alreadyExists: alreadyMounted } = mounted.data;
        const nodeData = await Editor.Message.request('scene', 'query-node', resolved.uuid);
        const components = nodeData?.__comps__ || [];
        const compIndex = components.findIndex((comp: any) => {
            const type = comp.__type__ || comp.cid || comp.type;
            return type === scriptCid || type === scriptName;
        });
        if (compIndex < 0) return { success: false, error: 'Requested script unavailable for property binding.' };
        const targetComp = components[compIndex] as any;

        const discoveredProps: Record<string, any> = {};
        const compValue = targetComp.value || targetComp;
        if (compValue && typeof compValue === 'object') {
            for (const [key, prop] of Object.entries(compValue)) {
                if (key.startsWith('_') || ['enabled', 'uuid', 'name', '__type__', 'cid', 'type', 'node'].includes(key)) continue;
                const propData = prop as any;
                if (propData && typeof propData === 'object' && 'type' in propData) {
                    discoveredProps[key] = { type: propData.type, value: propData.value };
                }
            }
        }

        const bindResults: any[] = [];
        if (args.bindings) {
            for (const [propName, rawValue] of Object.entries(args.bindings)) {
                const propInfo = discoveredProps[propName];
                if (!propInfo) {
                    bindResults.push({ prop: propName, success: false, error: 'Property not found on script' });
                    continue;
                }

                try {
                    let convertedValue = rawValue;
                    const isNodeType = propInfo.type === 'cc.Node';
                    const isComponentType = !isNodeType && propInfo.type?.startsWith('cc.') && typeof rawValue === 'string';

                    if ((isNodeType || isComponentType) && typeof rawValue === 'string') {
                        const refResult = await safeResolveNode(rawValue as string, propName);
                        if (typeof refResult !== 'string') {
                            bindResults.push({ prop: propName, success: false, error: (refResult as ToolResponse).error });
                            continue;
                        }

                        if (isNodeType) {
                            convertedValue = { uuid: refResult };
                        } else {
                            // For component types (cc.Label, cc.Sprite, etc.),
                            // resolve the node first, then find the matching component on it
                            const targetNodeData = await Editor.Message.request('scene', 'query-node', refResult) as any;
                            let compUuid = '';
                            if (targetNodeData?.__comps__) {
                                for (const comp of targetNodeData.__comps__) {
                                    const compValue = comp.value || comp;
                                    const compType = comp.type || comp.__type__ || comp.cid || '';
                                    // Match by type name (e.g. "cc.Label") or check the value.name field
                                    if (compType === propInfo.type ||
                                        (compValue?.name?.value && compValue.name.value.includes(`<${propInfo.type.replace('cc.', '')}>`))) {
                                        compUuid = compValue?.uuid?.value || comp.uuid || '';
                                        break;
                                    }
                                }
                            }
                            if (!compUuid) {
                                bindResults.push({ prop: propName, success: false, error: `Component '${propInfo.type}' not found on node '${rawValue}'` });
                                continue;
                            }
                            convertedValue = { uuid: compUuid };
                        }
                    }

                    await Editor.Message.request('scene', 'set-property', {
                        uuid: resolved.uuid,
                        path: `__comps__.${compIndex}.${propName}`,
                        dump: { type: propInfo.type, value: convertedValue as any }
                    });
                    bindResults.push({ prop: propName, success: true, type: propInfo.type });
                } catch (err: any) {
                    bindResults.push({ prop: propName, success: false, error: err.message });
                }
            }
        }

        const unboundProps = Object.entries(discoveredProps)
            .filter(([key]) => !args.bindings || !(key in args.bindings))
            .map(([key, info]) => ({ name: key, type: (info as any).type }));

        return {
            success: true,
            data: {
                node: resolved.name, nodeUuid: resolved.uuid, scriptCid,
                scriptPath: args.scriptPath,
                boundProperties: bindResults, unboundProperties: unboundProps,
                allProperties: discoveredProps
            },
            message: `Script ${alreadyMounted ? 'already on' : 'mounted on'} "${resolved.name}". ${bindResults.filter(r => r.success).length} bound, ${unboundProps.length} unbound.`,
            instruction: unboundProps.length > 0
                ? `Unbound properties: ${unboundProps.map(p => `${p.name}(${p.type})`).join(', ')}`
                : 'All properties bound successfully.'
        };
    }

    private async setupWidget(args: any): Promise<ToolResponse> {
        const nodeId = args.node;
        if (!nodeId) return { success: false, error: 'Target node is required for setup_widget', instruction: guideHint('composite', 'setup_widget') };
        if (!args.align) return { success: false, error: 'align preset is required for setup_widget', instruction: guideHint('composite', 'setup_widget') };

        const resolvedOrError = await safeResolveNodeFull(nodeId);
        if ('success' in resolvedOrError) return resolvedOrError as ToolResponse;
        const resolved = resolvedOrError;

        const WIDGET_PRESETS: Record<string, any> = {
            'full': { isAlignTop: true, isAlignBottom: true, isAlignLeft: true, isAlignRight: true, top: 0, bottom: 0, left: 0, right: 0 },
            'center': { isAlignHorizontalCenter: true, isAlignVerticalCenter: true, horizontalCenter: 0, verticalCenter: 0 },
            'top': { isAlignTop: true, isAlignHorizontalCenter: true, top: 0, horizontalCenter: 0 },
            'bottom': { isAlignBottom: true, isAlignHorizontalCenter: true, bottom: 0, horizontalCenter: 0 },
            'left': { isAlignLeft: true, isAlignVerticalCenter: true, left: 0, verticalCenter: 0 },
            'right': { isAlignRight: true, isAlignVerticalCenter: true, right: 0, verticalCenter: 0 },
            'top-left': { isAlignTop: true, isAlignLeft: true, top: 0, left: 0 },
            'top-right': { isAlignTop: true, isAlignRight: true, top: 0, right: 0 },
            'bottom-left': { isAlignBottom: true, isAlignLeft: true, bottom: 0, left: 0 },
            'bottom-right': { isAlignBottom: true, isAlignRight: true, bottom: 0, right: 0 },
            'stretch-horizontal': { isAlignLeft: true, isAlignRight: true, left: 0, right: 0 },
            'stretch-vertical': { isAlignTop: true, isAlignBottom: true, top: 0, bottom: 0 }
        };

        const preset = WIDGET_PRESETS[args.align];
        if (!preset) return { success: false, error: `Unknown alignment preset: ${args.align}`, instruction: guideHint('composite', 'setup_widget') };

        if (args.margin) {
            if (args.margin.top !== undefined) preset.top = args.margin.top;
            if (args.margin.bottom !== undefined) preset.bottom = args.margin.bottom;
            if (args.margin.left !== undefined) preset.left = args.margin.left;
            if (args.margin.right !== undefined) preset.right = args.margin.right;
        }

        const nodeData = await Editor.Message.request('scene', 'query-node', resolved.uuid);
        let widgetIdx = this.findCompIndex(nodeData, 'cc.Widget');
        if (widgetIdx < 0) {
            // Widget doesn't exist yet — add it. Index = current component count.
            const existingCount = nodeData?.__comps__?.length || 0;
            await Editor.Message.request('scene', 'create-component', { uuid: resolved.uuid, component: 'cc.Widget' });
            await sleep(80);
            // Try query first, fallback to calculated index
            const updatedNode = await Editor.Message.request('scene', 'query-node', resolved.uuid);
            widgetIdx = this.findCompIndex(updatedNode, 'cc.Widget');
            if (widgetIdx < 0) {
                widgetIdx = existingCount; // fallback: new component is appended at end
            }
        }
        if (widgetIdx < 0) return { success: false, error: 'Failed to add Widget component', instruction: guideHint('composite', 'setup_widget') };

        const failedProperties: string[] = [];
        for (const [prop, value] of Object.entries(preset)) {
            try {
                await Editor.Message.request('scene', 'set-property', {
                    uuid: resolved.uuid,
                    path: `__comps__.${widgetIdx}.${prop}`,
                    dump: { value: value as any }
                });
            } catch (err: any) {
                MCPLogger.warn('CompositeHandler', `setupWidget: failed to set ${prop}`);
                failedProperties.push(prop);
            }
        }

        const verified = failedProperties.length === 0;
        return {
            success: true,
            data: { node: resolved.name, align: args.align, preset, verified, failedProperties },
            message: verified
                ? `Widget "${args.align}" applied to "${resolved.name}".`
                : `Widget "${args.align}" applied to "${resolved.name}" with ${failedProperties.length} failed properties: ${failedProperties.join(', ')}.`
        };
    }

    private async batchCreate(args: any): Promise<ToolResponse> {
        const count = args.count || 1;
        if (count < 1 || count > 50) return { success: false, error: 'count must be between 1 and 50', instruction: guideHint('composite', 'batch') };

        const parentResult = await this.resolveParent(args.parent || 'Canvas');
        if (typeof parentResult !== 'string') return parentResult;
        const parentUuid = parentResult;

        const results: any[] = [];
        const prefix = args.namePrefix || 'Item';

        for (let i = 0; i < count; i++) {
            try {
                const name = `${prefix}${i + 1}`;
                const raw = await Editor.Message.request('scene', 'create-node', { parent: parentUuid, name });
                results.push({ uuid: extractUuid(raw), name, success: true });
                NodeTreeCache.invalidate();
                await sleep(20);
            } catch (err: any) {
                results.push({ success: false, error: err.message });
            }
        }

        const successCount = results.filter(r => r.success).length;
        return {
            success: successCount > 0,
            data: { created: results, total: count, succeeded: successCount },
            message: `Created ${successCount}/${count} nodes.`
        };
    }

    // --- Batch UI Creation ---

    private async batchCreateButton(args: any): Promise<ToolResponse> {
        const buttons: any[] = args.buttons;
        if (!Array.isArray(buttons) || buttons.length === 0) {
            return { success: false, error: 'buttons array is required and must not be empty', instruction: guideHint('composite', 'batch_create_button') };
        }
        if (buttons.length > 50) {
            return { success: false, error: 'buttons array must not exceed 50 items', instruction: guideHint('composite', 'batch_create_button') };
        }

        const results: any[] = [];
        let created = 0;
        let failed = 0;

        for (const btn of buttons) {
            try {
                const btnArgs: any = {
                    parent: btn.parent || args.parent || 'Canvas',
                    name: btn.name,
                    text: btn.text,
                    fontSize: btn.fontSize,
                    size: btn.size,
                    spriteFrame: btn.spriteFrame,
                    color: btn.color,
                    clickEvent: btn.clickEvent
                };
                const result = await this.createButton(btnArgs);
                if (result.success) {
                    const entry: any = { name: btn.name, uuid: result.data?.button?.uuid };
                    if (result.data?.warnings) entry.warnings = result.data.warnings;

                    // Set position if provided
                    if (btn.position && entry.uuid) {
                        try {
                            await Editor.Message.request('scene', 'set-property', {
                                uuid: entry.uuid, path: 'position',
                                dump: { type: 'cc.Vec3', value: { x: btn.position.x || 0, y: btn.position.y || 0, z: 0 } }
                            });
                        } catch (posErr: any) {
                            entry.warnings = entry.warnings || [];
                            entry.warnings.push(`Position set failed: ${posErr.message}`);
                        }
                    }

                    results.push(entry);
                    created++;
                } else {
                    results.push({ name: btn.name, error: result.error });
                    failed++;
                }
            } catch (err: any) {
                results.push({ name: btn.name, error: err.message });
                failed++;
            }
        }

        return {
            success: created > 0,
            data: { created, failed, results },
            message: `Batch created ${created}/${buttons.length} buttons.${failed > 0 ? ` ${failed} failed.` : ''}`
        };
    }

    private async batchCreateLabel(args: any): Promise<ToolResponse> {
        const labels: any[] = args.labels;
        if (!Array.isArray(labels) || labels.length === 0) {
            return { success: false, error: 'labels array is required and must not be empty', instruction: guideHint('composite', 'batch_create_label') };
        }
        if (labels.length > 50) {
            return { success: false, error: 'labels array must not exceed 50 items', instruction: guideHint('composite', 'batch_create_label') };
        }

        const results: any[] = [];
        let created = 0;
        let failed = 0;

        for (const lbl of labels) {
            try {
                const lblArgs: any = {
                    parent: lbl.parent || args.parent || 'Canvas',
                    name: lbl.name,
                    text: lbl.text,
                    fontSize: lbl.fontSize,
                    size: lbl.size
                };
                const result = await this.createLabel(lblArgs);
                if (result.success) {
                    const entry: any = { name: lbl.name, uuid: result.data?.uuid };
                    if (result.data?.warnings) entry.warnings = result.data.warnings;

                    // Set position if provided
                    if (lbl.position && entry.uuid) {
                        try {
                            await Editor.Message.request('scene', 'set-property', {
                                uuid: entry.uuid, path: 'position',
                                dump: { type: 'cc.Vec3', value: { x: lbl.position.x || 0, y: lbl.position.y || 0, z: 0 } }
                            });
                        } catch (posErr: any) {
                            entry.warnings = entry.warnings || [];
                            entry.warnings.push(`Position set failed: ${posErr.message}`);
                        }
                    }

                    // Set color if provided
                    if (lbl.color && entry.uuid) {
                        try {
                            const colorValue = this.parseColor(lbl.color);
                            await Editor.Message.request('scene', 'set-property', {
                                uuid: entry.uuid, path: 'color',
                                dump: { type: 'cc.Color', value: colorValue }
                            });
                        } catch (colorErr: any) {
                            entry.warnings = entry.warnings || [];
                            entry.warnings.push(`Color set failed: ${colorErr.message}`);
                        }
                    }

                    results.push(entry);
                    created++;
                } else {
                    results.push({ name: lbl.name, error: result.error });
                    failed++;
                }
            } catch (err: any) {
                results.push({ name: lbl.name, error: err.message });
                failed++;
            }
        }

        return {
            success: created > 0,
            data: { created, failed, results },
            message: `Batch created ${created}/${labels.length} labels.${failed > 0 ? ` ${failed} failed.` : ''}`
        };
    }

    private async batchCreateImage(args: any): Promise<ToolResponse> {
        const images: any[] = args.images;
        if (!Array.isArray(images) || images.length === 0) {
            return { success: false, error: 'images array is required and must not be empty', instruction: guideHint('composite', 'batch_create_image') };
        }
        if (images.length > 50) {
            return { success: false, error: 'images array must not exceed 50 items', instruction: guideHint('composite', 'batch_create_image') };
        }

        const results: any[] = [];
        let created = 0;
        let failed = 0;

        for (const img of images) {
            try {
                const imgArgs: any = {
                    parent: img.parent || args.parent || 'Canvas',
                    name: img.name,
                    size: img.size,
                    spriteFrame: img.spriteFrame
                };
                const result = await this.createImage(imgArgs);
                if (result.success) {
                    const entry: any = { name: img.name, uuid: result.data?.uuid };
                    if (result.data?.warnings) entry.warnings = result.data.warnings;

                    // Set position if provided
                    if (img.position && entry.uuid) {
                        try {
                            await Editor.Message.request('scene', 'set-property', {
                                uuid: entry.uuid, path: 'position',
                                dump: { type: 'cc.Vec3', value: { x: img.position.x || 0, y: img.position.y || 0, z: 0 } }
                            });
                        } catch (posErr: any) {
                            entry.warnings = entry.warnings || [];
                            entry.warnings.push(`Position set failed: ${posErr.message}`);
                        }
                    }

                    results.push(entry);
                    created++;
                } else {
                    results.push({ name: img.name, error: result.error });
                    failed++;
                }
            } catch (err: any) {
                results.push({ name: img.name, error: err.message });
                failed++;
            }
        }

        return {
            success: created > 0,
            data: { created, failed, results },
            message: `Batch created ${created}/${images.length} images.${failed > 0 ? ` ${failed} failed.` : ''}`
        };
    }

    // --- Helpers ---

    /**
     * Auto-adapt child nodes when parent size is explicitly set.
     * Prefab children keep their default sizes — this fixes known controls:
     *   ProgressBar: Bar size + position + totalLength
     *   Slider:      Handle position; track is the root itself
     *   ScrollView:  view/content area
     */
    private async adaptChildrenToSize(
        type: string, rootUuid: string, childUuids: Record<string, string>,
        width: number, height: number, warnings: string[]
    ): Promise<void> {
        try {
            if (type === 'ProgressBar') {
                const barUuid = childUuids['Bar'];
                if (barUuid) {
                    // Bar: match parent height, anchor left, position to left edge
                    await this.setContentSize(barUuid, 0, width, height);
                    // Set anchor (0, 0.5) — left-aligned
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: barUuid, path: '__comps__.0.anchorPoint',
                        dump: { type: 'cc.Vec2', value: { x: 0, y: 0.5 } }
                    });
                    // Position: left edge of parent (parent anchor is 0.5,0.5)
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: barUuid, path: 'position',
                        dump: { type: 'cc.Vec3', value: { x: -width / 2, y: 0, z: 0 } }
                    });
                    // Bar Sprite: sizeMode=CUSTOM, type=SLICED
                    const barDump = await Editor.Message.request('scene', 'query-node', barUuid);
                    const barSprIdx = this.findCompIndex(barDump, 'cc.Sprite');
                    if (barSprIdx >= 0) {
                        await Editor.Message.request('scene', 'set-property', {
                            uuid: barUuid, path: `__comps__.${barSprIdx}.sizeMode`, dump: { value: 0 }
                        });
                        await Editor.Message.request('scene', 'set-property', {
                            uuid: barUuid, path: `__comps__.${barSprIdx}.type`, dump: { value: 1 }
                        });
                    }
                    // ProgressBar component: totalLength = parent width
                    const rootDump = await Editor.Message.request('scene', 'query-node', rootUuid);
                    const pbIdx = this.findCompIndex(rootDump, 'cc.ProgressBar');
                    if (pbIdx >= 0) {
                        await Editor.Message.request('scene', 'set-property', {
                            uuid: rootUuid, path: `__comps__.${pbIdx}.totalLength`, dump: { value: width }
                        });
                    }
                }
            } else if (type === 'ScrollView') {
                // Adapt view child to match parent size
                const viewUuid = childUuids['view'];
                if (viewUuid) {
                    await this.setContentSize(viewUuid, 0, width, height);
                }
            } else if (type === 'EditBox') {
                // Adapt text labels to fit within the box
                const textUuid = childUuids['TEXT_LABEL'];
                const placeholderUuid = childUuids['PLACEHOLDER_LABEL'];
                if (textUuid) await this.setContentSize(textUuid, 0, width - 10, height);
                if (placeholderUuid) await this.setContentSize(placeholderUuid, 0, width - 10, height);
            }
        } catch (e: any) {
            warnings.push(`adaptChildrenToSize(${type}): ${e.message}`);
        }
    }

    /** Set UITransform contentSize by setting width and height separately */
    private async setContentSize(uuid: string, compIndex: number, width: number, height: number): Promise<void> {
        const w = width !== undefined ? Number(width) : 100;
        const h = height !== undefined ? Number(height) : 100;
        await Editor.Message.request('scene', 'set-property', {
            uuid, path: `__comps__.${compIndex}.width`, dump: { value: w }
        });
        await Editor.Message.request('scene', 'set-property', {
            uuid, path: `__comps__.${compIndex}.height`, dump: { value: h }
        });
    }

    private async resolveParent(parentId: string): Promise<string | ToolResponse> {
        return safeResolveNode(parentId, 'parent');
    }

    private findCompIndex(nodeData: any, componentType: string): number {
        if (!nodeData || !nodeData.__comps__) return -1;
        return nodeData.__comps__.findIndex((comp: any) => {
            const type = comp.__type__ || comp.cid || comp.type;
            return type === componentType;
        });
    }

    /** Resolve spriteFrame, returning uuid and optional warning if fallback was used */
    private async resolveSpriteFrame(spriteFrame: string): Promise<{ uuid: string; warning?: string }> {
        if (!spriteFrame || spriteFrame === 'default') return { uuid: DEFAULT_SPRITE_FRAME_UUID };
        // If it's a UI context keyword, resolve built-in
        if (spriteFrame in { button: 1, image: 1, panel: 1, toggle: 1, scrollbar: 1 }) {
            return { uuid: await resolveBuiltinSpriteFrame(spriteFrame) };
        }
        // Use resolveImageToSpriteFrame which correctly adds @f9941 suffix for image assets
        try {
            const sfUuid = await resolveImageToSpriteFrame(spriteFrame);
            if (sfUuid) return { uuid: sfUuid };
            const isAtlasSub = /\.(plist|atlas|labelatlas|fnt)\//i.test(spriteFrame);
            const warning = isAtlasSub
                ? `SpriteFrame NOT FOUND in atlas: "${spriteFrame}" — the atlas exists but has no frame by that name. `
                    + `Frame names are case-sensitive and may or may not carry a file extension; list them with `
                    + `cocos_asset(action:"query_info") on the atlas. Using default placeholder.`
                : `SpriteFrame NOT FOUND: "${spriteFrame}" — asset does not exist in the project. Using default placeholder. Import the asset first, then re-set the spriteFrame.`;
            MCPLogger.info('Composite', warning);
            return { uuid: DEFAULT_SPRITE_FRAME_UUID, warning };
        } catch {
            const warning = `SpriteFrame resolution failed: "${spriteFrame}" — using default placeholder.`;
            MCPLogger.info('Composite', warning);
            return { uuid: DEFAULT_SPRITE_FRAME_UUID, warning };
        }
    }

    private parseColor(color: any): { r: number; g: number; b: number; a: number } {
        if (typeof color === 'string' && color.startsWith('#')) {
            const hex = color.slice(1);
            return {
                r: parseInt(hex.substring(0, 2), 16) || 255,
                g: parseInt(hex.substring(2, 4), 16) || 255,
                b: parseInt(hex.substring(4, 6), 16) || 255,
                a: hex.length === 8 ? parseInt(hex.substring(6, 8), 16) : 255
            };
        }
        if (typeof color === 'object') {
            return { r: color.r || 255, g: color.g || 255, b: color.b || 255, a: color.a !== undefined ? color.a : 255 };
        }
        return { r: 255, g: 255, b: 255, a: 255 };
    }
}
