"use strict";
/**
 * CocosTools — Main entry point for the unified cocos tool system.
 * Implements ToolExecutor and registers under category 'cocos'.
 * Routes cocos_scene, cocos_node, etc. to their respective handlers.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.CocosTools = void 0;
const scene_handler_1 = require("./handlers/scene-handler");
const node_handler_1 = require("./handlers/node-handler");
const component_handler_1 = require("./handlers/component-handler");
const prefab_handler_1 = require("./handlers/prefab-handler");
const asset_handler_1 = require("./handlers/asset-handler");
const editor_handler_1 = require("./handlers/editor-handler");
const view_handler_1 = require("./handlers/view-handler");
const composite_handler_1 = require("./handlers/composite-handler");
const knowledge_handler_1 = require("./handlers/knowledge-handler");
const validate_handler_1 = require("./handlers/validate-handler");
const template_handler_1 = require("./handlers/template-handler");
const capture_handler_1 = require("./handlers/capture-handler");
const builder_handler_1 = require("./handlers/builder-handler");
const animation_handler_1 = require("./handlers/animation-handler");
const spine_handler_1 = require("./handlers/spine-handler");
const font_handler_1 = require("./handlers/font-handler");
class CocosTools {
    constructor() {
        this.handlers = {};
        // Phase 1: Scene
        this.handlers.scene = new scene_handler_1.SceneHandler();
        // Phase 2: Core
        this.handlers.node = new node_handler_1.NodeHandler();
        this.handlers.component = new component_handler_1.ComponentHandler();
        this.handlers.prefab = new prefab_handler_1.PrefabHandler();
        this.handlers.asset = new asset_handler_1.AssetHandler();
        // Phase 3: Editor & View
        this.handlers.editor = new editor_handler_1.EditorHandler();
        this.handlers.view = new view_handler_1.ViewHandler();
        // Phase 4: New tools
        this.handlers.composite = new composite_handler_1.CompositeHandler();
        this.handlers.knowledge = new knowledge_handler_1.KnowledgeHandler();
        this.handlers.validate = new validate_handler_1.ValidateHandler();
        this.handlers.template = new template_handler_1.TemplateHandler();
        this.handlers.capture = new capture_handler_1.CaptureHandler();
        this.handlers.builder = new builder_handler_1.BuilderHandler();
        // Phase 5: Animation
        this.handlers.animation = new animation_handler_1.AnimationHandler();
        // Phase 6: Spine & Font
        this.handlers.spine = new spine_handler_1.SpineHandler();
        this.handlers.label = new font_handler_1.FontHandler();
    }
    getTools() {
        const tools = [];
        for (const [key, handler] of Object.entries(this.handlers)) {
            try {
                const def = handler.getToolDefinition();
                tools.push({
                    name: def.name,
                    description: def.description,
                    inputSchema: def.inputSchema
                });
            }
            catch (e) {
                console.error(`[CocosTools] Failed to get tool definition for "${key}":`, e.message);
            }
        }
        console.log(`[CocosTools] getTools() returned ${tools.length} tools: ${tools.map(t => t.name).join(', ')}`);
        return tools;
    }
    async execute(toolName, args) {
        const handler = this.handlers[toolName];
        if (!handler) {
            return { success: false, error: `Unknown cocos tool: ${toolName}. Available: ${Object.keys(this.handlers).join(', ')}` };
        }
        return handler.execute(args);
    }
}
exports.CocosTools = CocosTools;
