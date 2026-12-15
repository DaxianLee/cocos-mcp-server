/**
 * CocosTools — Main entry point for the unified cocos tool system.
 * Implements ToolExecutor and registers under category 'cocos'.
 * Routes cocos_scene, cocos_node, etc. to their respective handlers.
 */

import { ToolDefinition, ToolResponse, ToolExecutor } from '../../types';
import { SceneHandler } from './handlers/scene-handler';
import { NodeHandler } from './handlers/node-handler';
import { ComponentHandler } from './handlers/component-handler';
import { PrefabHandler } from './handlers/prefab-handler';
import { AssetHandler } from './handlers/asset-handler';
import { EditorHandler } from './handlers/editor-handler';
import { ViewHandler } from './handlers/view-handler';
import { CompositeHandler } from './handlers/composite-handler';
import { KnowledgeHandler } from './handlers/knowledge-handler';
import { ValidateHandler } from './handlers/validate-handler';
import { TemplateHandler } from './handlers/template-handler';
import { CaptureHandler } from './handlers/capture-handler';
import { BuilderHandler } from './handlers/builder-handler';
import { AnimationHandler } from './handlers/animation-handler';
import { SpineHandler } from './handlers/spine-handler';
import { FontHandler } from './handlers/font-handler';

export class CocosTools implements ToolExecutor {
    private handlers: Record<string, { getToolDefinition: () => any; execute: (args: any) => Promise<ToolResponse> }> = {};

    constructor() {
        // Phase 1: Scene
        this.handlers.scene = new SceneHandler();
        // Phase 2: Core
        this.handlers.node = new NodeHandler();
        this.handlers.component = new ComponentHandler();
        this.handlers.prefab = new PrefabHandler();
        this.handlers.asset = new AssetHandler();
        // Phase 3: Editor & View
        this.handlers.editor = new EditorHandler();
        this.handlers.view = new ViewHandler();
        // Phase 4: New tools
        this.handlers.composite = new CompositeHandler();
        this.handlers.knowledge = new KnowledgeHandler();
        this.handlers.validate = new ValidateHandler();
        this.handlers.template = new TemplateHandler();
        this.handlers.capture = new CaptureHandler();
        this.handlers.builder = new BuilderHandler();
        // Phase 5: Animation
        this.handlers.animation = new AnimationHandler();
        // Phase 6: Spine & Font
        this.handlers.spine = new SpineHandler();
        this.handlers.label = new FontHandler();

    }

    getTools(): ToolDefinition[] {
        const tools: ToolDefinition[] = [];
        for (const [key, handler] of Object.entries(this.handlers)) {
            try {
                const def = handler.getToolDefinition();
                tools.push({
                    name: def.name,
                    description: def.description,
                    inputSchema: def.inputSchema
                });
            } catch (e: any) {
                console.error(`[CocosTools] Failed to get tool definition for "${key}":`, e.message);
            }
        }
        console.log(`[CocosTools] getTools() returned ${tools.length} tools: ${tools.map(t => t.name).join(', ')}`);
        return tools;
    }

    async execute(toolName: string, args: any): Promise<ToolResponse> {
        const handler = this.handlers[toolName];
        if (!handler) {
            return { success: false, error: `Unknown cocos tool: ${toolName}. Available: ${Object.keys(this.handlers).join(', ')}` };
        }


        return handler.execute(args);
    }
}
