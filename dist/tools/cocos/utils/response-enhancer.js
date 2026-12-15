"use strict";
/**
 * Response enhancer — adds spatial context and next-step suggestions to tool responses.
 * Enriches mutation responses with information to help AI clients make better decisions.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.enhanceNodeResponse = enhanceNodeResponse;
exports.addSuggestions = addSuggestions;
/**
 * Enhance a node creation/modification response with spatial context.
 */
function enhanceNodeResponse(response, context) {
    if (!response.success || !context)
        return response;
    const enhanced = Object.assign({}, response);
    if (!enhanced.data)
        enhanced.data = {};
    if (context.parentPath) {
        enhanced.data.parentPath = context.parentPath;
    }
    if (context.isUINode !== undefined) {
        enhanced.data.isUIContext = context.isUINode;
    }
    if (context.components) {
        enhanced.data.components = context.components;
    }
    return enhanced;
}
/**
 * Add next-step suggestions based on the operation performed.
 */
function addSuggestions(response, operation) {
    if (!response.success)
        return response;
    const suggestions = {
        'create_node': 'Next: Add components with cocos_component(action:"add") or set position with cocos_node(action:"modify")',
        'add_component': 'Next: Set properties with cocos_component(action:"set_property")',
        'instantiate_prefab': 'Next: Modify position with cocos_node(action:"modify") or check components with cocos_component(action:"list")',
        'create_button': 'Next: Configure click event with cocos_component(action:"click_event") or set label text',
    };
    const suggestion = suggestions[operation];
    if (suggestion) {
        const enhanced = Object.assign({}, response);
        enhanced.instruction = suggestion;
        return enhanced;
    }
    return response;
}
