"use strict";
/**
 * Component Handler — cocos_component
 * Merges ComponentTools (4 tools) into a single intent-level tool.
 * Adds smart features: node path resolution, auto type inference.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.ComponentHandler = void 0;
const component_tools_1 = require("../../component-tools");
const node_resolver_1 = require("../utils/node-resolver");
const param_validator_1 = require("../utils/param-validator");
const ACTION_PARAMS = {
    add: { required: ['node', 'componentType'] },
    remove: { required: ['node', 'componentType'] },
    list: { required: ['node'] },
    info: { required: ['node'], optional: ['componentType'] },
    set_property: { required: ['node', 'componentType'], optional: ['property', 'propertyType', 'value', 'properties'] },
    available_types: { optional: ['category'], enums: { category: ['all', 'renderer', 'ui', 'physics', 'animation', 'audio'] } },
    click_event: { required: ['node'], optional: ['operation', 'targetNode', 'componentName', 'handlerName', 'customEventData', 'eventIndex', 'eventType'], enums: { operation: ['add', 'modify', 'remove', 'clear'], eventType: ['click', 'slide', 'toggle'] } },
    batch_click_event: { required: ['events'], optional: [] }
};
class ComponentHandler {
    constructor() {
        this.componentTools = new component_tools_1.ComponentTools();
    }
    getToolDefinition() {
        return {
            name: 'component',
            description: '⚡ BATCH: When binding 3+ click events, use "batch_click_event" instead of calling "click_event" repeatedly.\nComponent management — add/remove/configure components on nodes.\nActions: add, remove, list, info, set_property, available_types, click_event, batch_click_event.\nNote: use "info" to view component properties (NOT get_properties). To remove scripts, use cocos_node(action:"remove_script"). "batch_click_event" binds click events on multiple buttons in one call.\nExample: {action:"info", node:"Canvas/Btn", componentType:"cc.Button"}',
            inputSchema: {
                type: 'object',
                properties: {
                    action: {
                        type: 'string',
                        enum: ['add', 'remove', 'list', 'info', 'set_property', 'available_types', 'click_event', 'batch_click_event'],
                        description: 'Component action to perform'
                    },
                    node: { type: 'string', description: 'Node: UUID, path, or name. e.g. "Canvas/Button"' },
                    componentType: {
                        type: ['string', 'array'],
                        items: { type: 'string' },
                        description: 'Component type, e.g. "cc.Sprite", "cc.Label"'
                    },
                    // set_property params
                    property: { type: 'string', description: 'Property name, e.g. "string", "fontSize"' },
                    propertyType: {
                        type: 'string',
                        description: 'Property type (auto-detected). e.g. "string", "number", "color", "node"',
                        enum: ['string', 'number', 'boolean', 'integer', 'float', 'color', 'vec2', 'vec3', 'size', 'node', 'component', 'spriteFrame', 'prefab', 'asset', 'nodeArray', 'componentArray', 'colorArray', 'numberArray', 'stringArray']
                    },
                    value: { description: 'Value for set_property. Node refs: pass name/path/UUID' },
                    properties: {
                        type: 'object',
                        description: 'Batch props: {"propName": {"type":"string","value":"Hi"}}'
                    },
                    // click_event params
                    operation: { type: 'string', enum: ['add', 'modify', 'remove', 'clear'], description: 'Click event op: add, modify, remove, clear' },
                    targetNode: { type: 'string', description: 'Target node with callback, e.g. "Canvas/Controller"' },
                    componentName: { type: 'string', description: 'Component or script name, e.g. "cc.Button"' },
                    handlerName: { type: 'string', description: 'Callback method name, e.g. "onStartClick"' },
                    customEventData: { type: 'string', description: 'Custom data passed to handler at runtime' },
                    eventIndex: { type: 'number', description: 'Event index for remove operation' },
                    eventType: { type: 'string', enum: ['click', 'slide', 'toggle'], description: 'Event type: click (Button), slide (Slider), toggle (Toggle). Auto-detected if not specified.' },
                    // available_types filter
                    category: { type: 'string', enum: ['all', 'renderer', 'ui', 'physics', 'animation', 'audio'], description: 'Type filter: all, renderer, ui, physics, animation, audio' },
                    // batch_click_event params
                    events: {
                        type: 'array',
                        description: 'Array of click event bindings for batch_click_event. Each: {node, target, componentName, handler, customEventData?}',
                        items: {
                            type: 'object',
                            properties: {
                                node: { type: 'string', description: 'Button node: UUID, path, or name' },
                                target: { type: 'string', description: 'Target node with callback' },
                                componentName: { type: 'string', description: 'Component or script name on target' },
                                handler: { type: 'string', description: 'Callback method name' },
                                customEventData: { type: 'string', description: 'Custom data passed to handler' }
                            },
                            required: ['node', 'target', 'componentName', 'handler']
                        }
                    }
                },
                required: ['action']
            }
        };
    }
    async execute(args) {
        var _a, _b;
        // Auto-correct common parameter aliases
        if (args.component && !args.componentType)
            args.componentType = args.component;
        if (args.componentName && !args.componentType && args.action !== 'click_event')
            args.componentType = args.componentName;
        if (args.nodePath && !args.node)
            args.node = args.nodePath;
        // click_event parameter aliases (Issue #4)
        if (args.target && !args.targetNode)
            args.targetNode = args.target;
        if (args.handler && !args.handlerName)
            args.handlerName = args.handler;
        const validationError = (0, param_validator_1.validateArgs)(args, 'component', ACTION_PARAMS);
        if (validationError)
            return validationError;
        const { action } = args;
        // Resolve node UUID from path/name if provided
        let nodeUuid = args.nodeUuid;
        if (args.node) {
            const result = await (0, node_resolver_1.safeResolveNode)(args.node);
            if (typeof result !== 'string')
                return result;
            nodeUuid = result;
        }
        switch (action) {
            case 'add':
                if (!nodeUuid)
                    return { success: false, error: 'Node is required for add action. Provide node UUID, path, or name.', instruction: (0, param_validator_1.guideHint)('component', 'add') };
                return this.componentTools.execute('component_manage', {
                    action: 'add',
                    nodeUuid,
                    componentType: args.componentType
                });
            case 'remove':
                if (!nodeUuid)
                    return { success: false, error: 'Node is required for remove action.', instruction: (0, param_validator_1.guideHint)('component', 'remove') };
                return this.componentTools.execute('component_manage', {
                    action: 'remove',
                    nodeUuid,
                    componentType: args.componentType
                });
            case 'list':
                if (!nodeUuid)
                    return { success: false, error: 'Node is required for list action.', instruction: (0, param_validator_1.guideHint)('component', 'list') };
                return this.componentTools.execute('component_query', {
                    action: 'list',
                    nodeUuid
                });
            case 'info':
                if (!nodeUuid)
                    return { success: false, error: 'Node is required for info action.', instruction: (0, param_validator_1.guideHint)('component', 'info') };
                return this.componentTools.execute('component_query', {
                    action: 'info',
                    nodeUuid,
                    componentType: args.componentType
                });
            case 'available_types':
                return this.componentTools.execute('component_query', {
                    action: 'available_types',
                    category: args.category
                });
            case 'set_property':
                if (!nodeUuid)
                    return { success: false, error: 'Node is required for set_property action.', instruction: (0, param_validator_1.guideHint)('component', 'set_property') };
                return this.componentTools.execute('set_component_property', {
                    nodeUuid,
                    componentType: args.componentType,
                    property: args.property,
                    propertyType: args.propertyType,
                    value: args.value,
                    properties: args.properties
                });
            case 'click_event':
                if (!nodeUuid)
                    return { success: false, error: 'Node is required for click_event action.', instruction: (0, param_validator_1.guideHint)('component', 'click_event') };
                // Resolve targetNode (UUID, path, or name) to UUID
                let targetNodeUuid = args.targetNodeUuid; // backward compat
                if (args.targetNode) {
                    const targetResult = await (0, node_resolver_1.safeResolveNode)(args.targetNode, 'targetNode');
                    if (typeof targetResult !== 'string')
                        return targetResult;
                    targetNodeUuid = targetResult;
                }
                // Resolve componentName: support human-readable class name (e.g. "TestController")
                // in addition to raw CID (e.g. "ab01cES1HBOLa1TA4RXTsFS")
                let resolvedComponentName = args.componentName;
                if (resolvedComponentName && targetNodeUuid && !resolvedComponentName.startsWith('cc.')) {
                    const targetComps = await this.componentTools.execute('component_query', {
                        action: 'list', nodeUuid: targetNodeUuid
                    });
                    if (targetComps.success && ((_a = targetComps.data) === null || _a === void 0 ? void 0 : _a.components)) {
                        // Check if componentName already matches a CID directly
                        const directMatch = targetComps.data.components.find((c) => c.type === resolvedComponentName);
                        if (!directMatch) {
                            // Try matching by class name from "name" property pattern: "NodeName<ClassName>"
                            const classMatches = targetComps.data.components.filter((c) => {
                                var _a, _b, _c;
                                if ((_a = c.type) === null || _a === void 0 ? void 0 : _a.startsWith('cc.'))
                                    return false;
                                const nameVal = ((_c = (_b = c.properties) === null || _b === void 0 ? void 0 : _b.name) === null || _c === void 0 ? void 0 : _c.value) || '';
                                const match = nameVal.match(/<([^>]+)>/);
                                return match && match[1] === resolvedComponentName;
                            });
                            if (classMatches.length === 1) {
                                resolvedComponentName = classMatches[0].type; // Use the CID
                            }
                            else if (classMatches.length > 1) {
                                // Ambiguous: multiple scripts with the same class name
                                const candidateList = classMatches
                                    .map((c, i) => `  ${i + 1}. CID: "${c.type}"  uuid: "${c.uuid}"`)
                                    .join('\n');
                                return {
                                    success: false,
                                    error: `Ambiguous componentName: "${args.componentName}" matches ${classMatches.length} script components on this node.\nCandidates:\n${candidateList}\n\nPlease use the exact CID to disambiguate.`
                                };
                            }
                            // If no match found, let it pass through — configureClickEvent will give the error
                        }
                    }
                }
                // Auto-detect event component type if not specified
                // Supports: cc.Button (clickEvents), cc.Slider (slideEvents), cc.Toggle (checkEvents)
                let eventComponentType = 'cc.Button';
                let eventsPropertyName = 'clickEvents';
                if (args.eventType === 'slide') {
                    eventComponentType = 'cc.Slider';
                    eventsPropertyName = 'slideEvents';
                }
                else if (args.eventType === 'toggle') {
                    eventComponentType = 'cc.Toggle';
                    eventsPropertyName = 'checkEvents';
                }
                else if (!args.eventType || args.eventType === 'click') {
                    // Auto-detect: check which event component exists on the node
                    const compsResult = await this.componentTools.execute('component_query', { action: 'list', nodeUuid });
                    if (compsResult.success && ((_b = compsResult.data) === null || _b === void 0 ? void 0 : _b.components)) {
                        const compTypes = compsResult.data.components.map((c) => c.type);
                        if (!compTypes.includes('cc.Button')) {
                            if (compTypes.includes('cc.Slider')) {
                                eventComponentType = 'cc.Slider';
                                eventsPropertyName = 'slideEvents';
                            }
                            else if (compTypes.includes('cc.Toggle')) {
                                eventComponentType = 'cc.Toggle';
                                eventsPropertyName = 'checkEvents';
                            }
                        }
                    }
                }
                return this.componentTools.execute('configure_click_event', {
                    nodeUuid,
                    operation: args.operation || 'add',
                    targetNodeUuid,
                    componentName: resolvedComponentName,
                    handlerName: args.handlerName,
                    customEventData: args.customEventData,
                    eventIndex: args.eventIndex,
                    eventComponentType,
                    eventsPropertyName
                });
            case 'batch_click_event':
                return await this.handleBatchClickEvent(args);
            default:
                return { success: false, error: `Unknown component action: ${action}`, instruction: (0, param_validator_1.guideHint)('component') };
        }
    }
    async handleBatchClickEvent(args) {
        const events = args.events;
        if (!Array.isArray(events) || events.length === 0) {
            return { success: false, error: 'events must be a non-empty array of click event bindings.', instruction: (0, param_validator_1.guideHint)('component', 'batch_click_event') };
        }
        const results = [];
        const failed = [];
        let bound = 0;
        for (const evt of events) {
            const nodeId = evt.node;
            if (!nodeId) {
                failed.push({ node: '(missing)', error: 'Each event must have a "node" field' });
                continue;
            }
            try {
                // Delegate to the existing execute logic with click_event action
                const clickArgs = {
                    action: 'click_event',
                    node: nodeId,
                    operation: 'add',
                    targetNode: evt.target,
                    componentName: evt.componentName,
                    handlerName: evt.handler,
                    customEventData: evt.customEventData
                };
                const result = await this.execute(clickArgs);
                if (result.success) {
                    bound++;
                    results.push({ node: nodeId, success: true, data: result.data });
                }
                else {
                    failed.push({ node: nodeId, error: result.error || 'Click event binding failed' });
                }
            }
            catch (err) {
                failed.push({ node: nodeId, error: err.message });
            }
        }
        return {
            success: bound > 0 || failed.length === 0,
            data: { bound, failed, results },
            message: `Batch click event: ${bound} bound, ${failed.length} failed out of ${events.length} total.`
        };
    }
}
exports.ComponentHandler = ComponentHandler;
