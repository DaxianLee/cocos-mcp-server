"use strict";
/**
 * Tool Guide Index — aggregates all guides and provides query functions.
 * Supports 3-level query: index → tool overview → action detail
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.getToolIndex = getToolIndex;
exports.getToolGuide = getToolGuide;
exports.getActionGuide = getActionGuide;
exports.getToolNames = getToolNames;
exports.getActionNames = getActionNames;
const scene_guide_1 = require("./scene-guide");
const node_guide_1 = require("./node-guide");
const component_guide_1 = require("./component-guide");
const prefab_guide_1 = require("./prefab-guide");
const asset_guide_1 = require("./asset-guide");
const editor_guide_1 = require("./editor-guide");
const view_guide_1 = require("./view-guide");
const composite_guide_1 = require("./composite-guide");
const validate_guide_1 = require("./validate-guide");
const template_guide_1 = require("./template-guide");
const capture_guide_1 = require("./capture-guide");
const builder_guide_1 = require("./builder-guide");
const animation_guide_1 = require("./animation-guide");
const ALL_GUIDES = {
    animation: animation_guide_1.animationGuide,
    scene: scene_guide_1.sceneGuide,
    node: node_guide_1.nodeGuide,
    component: component_guide_1.componentGuide,
    prefab: prefab_guide_1.prefabGuide,
    asset: asset_guide_1.assetGuide,
    editor: editor_guide_1.editorGuide,
    view: view_guide_1.viewGuide,
    composite: composite_guide_1.compositeGuide,
    validate: validate_guide_1.validateGuide,
    template: template_guide_1.templateGuide,
    capture: capture_guide_1.captureGuide,
    builder: builder_guide_1.builderGuide,
};
/**
 * Level 1: Return tool index (all tools + action names)
 */
function getToolIndex() {
    const index = {};
    for (const [name, guide] of Object.entries(ALL_GUIDES)) {
        index[name] = {
            desc: guide.desc,
            actions: Object.keys(guide.actions),
        };
    }
    return index;
}
/**
 * Level 2: Return tool overview (all action summaries for one tool)
 */
function getToolGuide(toolName) {
    const guide = ALL_GUIDES[toolName];
    if (!guide)
        return null;
    const actions = {};
    for (const [name, action] of Object.entries(guide.actions)) {
        actions[name] = action.desc;
    }
    return { desc: guide.desc, actions };
}
/**
 * Level 3: Return single action detail
 */
function getActionGuide(toolName, actionName) {
    const guide = ALL_GUIDES[toolName];
    if (!guide)
        return null;
    return guide.actions[actionName] || null;
}
/**
 * Get list of available tool names
 */
function getToolNames() {
    return Object.keys(ALL_GUIDES);
}
/**
 * Get list of action names for a tool
 */
function getActionNames(toolName) {
    const guide = ALL_GUIDES[toolName];
    if (!guide)
        return null;
    return Object.keys(guide.actions);
}
