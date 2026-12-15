"use strict";
var __rest = (this && this.__rest) || function (s, e) {
    var t = {};
    for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p) && e.indexOf(p) < 0)
        t[p] = s[p];
    if (s != null && typeof Object.getOwnPropertySymbols === "function")
        for (var i = 0, p = Object.getOwnPropertySymbols(s); i < p.length; i++) {
            if (e.indexOf(p[i]) < 0 && Object.prototype.propertyIsEnumerable.call(s, p[i]))
                t[p[i]] = s[p[i]];
        }
    return t;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ComponentTools = void 0;
const param_validator_1 = require("./cocos/utils/param-validator");
const smart_defaults_1 = require("./cocos/utils/smart-defaults");
const node_resolver_1 = require("./cocos/utils/node-resolver");
const asset_ref_resolver_1 = require("./cocos/utils/asset-ref-resolver");
const api_adapter_1 = require("../compat/api-adapter");
// UIRenderer subclass types — only one UIRenderer can exist per node (inherited @disallowMultiple from cc.Renderer)
const UI_RENDERER_TYPES = [
    'cc.Sprite', 'cc.Label', 'cc.RichText', 'cc.Graphics',
    'cc.TiledMap', 'cc.Spine', 'cc.DragonBones',
    'cc.ParticleSystem2D', 'cc.MotionStreak', 'cc.UIStaticBatch', 'cc.TiledLayer'
];
// ModelRenderer subclass types — also inherit @disallowMultiple from cc.Renderer
const MODEL_RENDERER_TYPES = [
    'cc.MeshRenderer', 'cc.SpriteRenderer', 'cc.ParticleSystem', 'cc.Line'
];
// All Renderer types (UIRenderer + ModelRenderer) — only ONE Renderer subclass per node
const ALL_RENDERER_TYPES = [...UI_RENDERER_TYPES, ...MODEL_RENDERER_TYPES];
// Components with @disallowMultiple decorator — only ONE instance per node
// Based on Cocos Creator 3.8.x engine source analysis
const DISALLOW_MULTIPLE_TYPES = new Set([
    // 2D Framework
    'cc.UITransform', 'cc.Canvas', 'cc.RenderRoot2D', 'cc.UIComponent',
    'cc.UIOpacity', 'cc.UISkew',
    // Physics
    'cc.RigidBody', 'cc.ConstantForce', 'cc.CharacterController',
    // Misc
    'cc.Sorting', 'cc.Terrain', 'cc.LightProbeGroup',
    // Post-process
    'cc.PostProcess', 'cc.Bloom', 'cc.FXAA', 'cc.HBAO', 'cc.DOF',
    'cc.TAA', 'cc.FSR', 'cc.BlitScreen', 'cc.ColorGrading',
    // All Renderer subclasses (inherited from cc.Renderer which has @disallowMultiple)
    ...ALL_RENDERER_TYPES
]);
// Known component inheritance chains for component-reference matching
// Used when property metadata reports type as "Unknown" with an extends chain
const COMPONENT_PARENTS = {
    'cc.Sprite': ['cc.UIRenderer', 'cc.Renderer', 'cc.Component'],
    'cc.Label': ['cc.UIRenderer', 'cc.Renderer', 'cc.Component'],
    'cc.RichText': ['cc.UIRenderer', 'cc.Renderer', 'cc.Component'],
    'cc.Graphics': ['cc.UIRenderer', 'cc.Renderer', 'cc.Component'],
    'cc.Mask': ['cc.UIRenderer', 'cc.Renderer', 'cc.Component'],
    'cc.TiledMap': ['cc.UIRenderer', 'cc.Renderer', 'cc.Component'],
    'cc.Spine': ['cc.UIRenderer', 'cc.Renderer', 'cc.Component'],
    'cc.DragonBones': ['cc.UIRenderer', 'cc.Renderer', 'cc.Component'],
    'cc.ParticleSystem2D': ['cc.UIRenderer', 'cc.Renderer', 'cc.Component'],
    'cc.UITransform': ['cc.Component'],
    'cc.UIOpacity': ['cc.Component'],
    'cc.Widget': ['cc.Component'],
    'cc.Layout': ['cc.Component'],
    'cc.Button': ['cc.Component'],
    'cc.Toggle': ['cc.Component'],
    'cc.ToggleContainer': ['cc.Component'],
    'cc.ScrollView': ['cc.Component'],
    'cc.ScrollBar': ['cc.Component'],
    'cc.ProgressBar': ['cc.Component'],
    'cc.Slider': ['cc.Component'],
    'cc.EditBox': ['cc.Component'],
    'cc.PageView': ['cc.Component'],
    'cc.Animation': ['cc.Component'],
    'cc.Camera': ['cc.Component'],
    'cc.Canvas': ['cc.Component'],
    'cc.AudioSource': ['cc.Component'],
    'cc.BlockInputEvents': ['cc.Component'],
    'cc.SafeArea': ['cc.Component'],
    'cc.VideoPlayer': ['cc.Component'],
    'cc.SkeletalAnimation': ['cc.Component'],
};
/** Check if compType is, or inherits from, baseType */
function isComponentMatch(compType, baseType) {
    if (compType === baseType)
        return true;
    const parents = COMPONENT_PARENTS[compType];
    return parents ? parents.includes(baseType) : false;
}
class ComponentTools {
    getTools() {
        return [
            {
                name: 'component_manage',
                description: 'COMPONENT MANAGEMENT: Add or remove built-in Cocos Creator components (cc.Sprite, cc.Button, etc.). WORKFLOW: 1) Use node_query to get nodeUuid, 2) Add components with componentType, 3) Use component_query to verify. For custom scripts use node_script_management from node-tools instead.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        action: {
                            type: 'string',
                            enum: ['add', 'remove'],
                            description: 'Component operation: "add" = attach built-in component(s) to node (requires componentType) | "remove" = detach specific component from node (requires exact CID from component_query)'
                        },
                        nodeUuid: {
                            type: 'string',
                            description: 'Target node UUID (REQUIRED). WORKFLOW: Use node_query tool to find node UUID first. Format: "12345678-abcd-1234-5678-123456789abc". Cannot add/remove components without valid node UUID.'
                        },
                        componentType: {
                            type: ['string', 'array'],
                            items: { type: 'string' },
                            description: 'Component type(s) (REQUIRED). ADD: Built-in types like "cc.Sprite", "cc.Button", "cc.Label", "cc.RichText". Can be string or array. REMOVE: Must use exact CID from component_query list (format: "cc.Sprite@12345"). Common types: cc.Sprite (images), cc.Label (text), cc.Button (clickable).'
                        }
                    },
                    required: ['action', 'nodeUuid', 'componentType']
                }
            },
            {
                name: 'component_query',
                description: 'COMPONENT QUERY: Get component information, list all components on node, or get available component types. Use this FIRST to find component CIDs before removing!',
                inputSchema: {
                    type: 'object',
                    properties: {
                        action: {
                            type: 'string',
                            enum: ['list', 'info', 'available_types'],
                            description: 'Action: "list" = get all components on node | "info" = get specific component details | "available_types" = get all available component types'
                        },
                        nodeUuid: {
                            type: 'string',
                            description: 'Node UUID (required for "list" and "info" actions). Get from node tools first!'
                        },
                        componentType: {
                            type: 'string',
                            description: 'Component type to get info for (required for "info" action). Use exact CID from list results.'
                        },
                        category: {
                            type: 'string',
                            enum: ['all', 'renderer', 'ui', 'physics', 'animation', 'audio'],
                            default: 'all',
                            description: 'Component category filter for available_types action'
                        }
                    },
                    required: ['action']
                }
            },
            {
                name: 'set_component_property',
                description: 'COMPONENT PROPERTY SETTER: Set component properties with type validation. Use this to assign node references, spriteFrames, prefabs, and other assets to script public properties — do NOT write runtime code for these assignments. WORKFLOW: 1) After mount_script, check assignableProperties in response, 2) Use this tool with componentType=scriptCID to assign each property, 3) For spriteFrame pass "db://assets/..." path (auto-resolved). SUPPORTS: All built-in and custom script components. propertyType is auto-inferred when not specified.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        nodeUuid: {
                            type: 'string',
                            description: 'Target node UUID (REQUIRED). Get from node_query tool first. Format: "12345678-abcd-1234-5678-123456789abc". Must be valid scene node UUID.'
                        },
                        componentType: {
                            type: 'string',
                            description: 'Component type identifier (REQUIRED). BUILT-IN: "cc.Label", "cc.Sprite", "cc.Button", "cc.UITransform". SCRIPTS: Use compressed UUID format like "3b6be0raOhG54eGN2c5M4cN" (get from component_query). CRITICAL: Use exact type string from component_query list action!'
                        },
                        // 支持单个属性设置的旧格式（向后兼容）
                        property: {
                            type: 'string',
                            description: 'Property name for single property setting. Examples: "string" (Label text), "fontSize" (Label size), "spriteFrame" (Sprite image), "color" (visual color), "player" (script node reference). Check component_query for available properties.'
                        },
                        propertyType: {
                            type: 'string',
                            description: 'Property data type (OPTIONAL - auto-detected from component dump if omitted). Specify explicitly for best accuracy. Common types: string, number, boolean, color, vec2, vec3, size, node, spriteFrame.',
                            enum: [
                                'string', 'number', 'boolean', 'integer', 'float',
                                'color', 'vec2', 'vec3', 'size',
                                'node', 'component', 'spriteFrame', 'prefab', 'asset',
                                'nodeArray', 'componentArray', 'colorArray', 'numberArray', 'stringArray'
                            ]
                        },
                        value: {
                            description: 'Property value. For node/component/nodeArray/componentArray references: pass node name, path (e.g. "Canvas/Score"), or UUID — auto-resolved. For component refs: auto-finds matching component on the target node. STRING: "Hello World", NUMBER: 42, COLOR: "#FF0000" or {r,g,b,a}.'
                        },
                        // 新的批量属性设置格式
                        properties: {
                            type: 'object',
                            description: 'BATCH PROPERTY SETTING: Set multiple properties simultaneously for efficiency. Each property MUST specify exact type and value. CRITICAL: Property names must match exactly (case-sensitive), types must be accurate. Use component_query to inspect property types first!\n\n' +
                                '📝 FORMAT:\n' +
                                '{\n' +
                                '  "propertyName": {"type": "exactPropertyType", "value": actualValue}\n' +
                                '}\n\n' +
                                '🎯 EXAMPLES BY TYPE:\n' +
                                '• TEXT: {"string": {"type": "string", "value": "Hello World"}}\n' +
                                '• NUMBERS: {"fontSize": {"type": "number", "value": 28}}\n' +
                                '• COLORS: {"color": {"type": "color", "value": {"r":255,"g":100,"b":50,"a":255}}}\n' +
                                '• BOOLEANS: {"isBold": {"type": "boolean", "value": true}}\n' +
                                '• VECTORS: {"anchorPoint": {"type": "vec2", "value": {"x":0.5,"y":1.0}}}\n' +
                                '• SIZES: {"contentSize": {"type": "size", "value": {"width":200,"height":80}}}\n' +
                                '• NODE REFS: {"player": {"type": "node", "value": "node-uuid-here"}}\n' +
                                '• ASSETS: {"bulletPrefab": {"type": "prefab", "value": "prefab-uuid-here"}}\n' +
                                '• SPRITES: {"spriteFrame": {"type": "spriteFrame", "value": "sprite-uuid-here"}}\n\n' +
                                '⚠️ IMPORTANT: 1) PREFER db:// paths over UUIDs for asset references (e.g. "db://assets/textures/icon.png"). 2) If using UUID, get it from asset_query first — NEVER guess! 3) Use component_query to inspect exact property types - type mismatches will cause failures!',
                            additionalProperties: {
                                type: 'object',
                                properties: {
                                    type: {
                                        type: 'string',
                                        enum: [
                                            'string', 'number', 'boolean', 'integer', 'float',
                                            'color', 'vec2', 'vec3', 'size',
                                            'node', 'component', 'spriteFrame', 'prefab', 'asset',
                                            'nodeArray', 'componentArray', 'colorArray', 'numberArray', 'stringArray'
                                        ]
                                    },
                                    value: {}
                                },
                                required: ['type', 'value']
                            }
                        }
                    },
                    required: ['nodeUuid', 'componentType']
                }
            },
            {
                name: 'configure_click_event',
                description: 'Configure or remove click events for Button components. Supports adding new events, removing specific events, or clearing all events.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        nodeUuid: {
                            type: 'string',
                            description: 'Target node UUID that has a Button component'
                        },
                        operation: {
                            type: 'string',
                            enum: ['add', 'modify', 'remove', 'clear'],
                            description: 'Operation type: "add" to add new event, "modify" to modify existing event, "remove" to remove specific event by index, "clear" to remove all events',
                            default: 'add'
                        },
                        targetNodeUuid: {
                            type: 'string',
                            description: 'Target node UUID that contains the script component with the callback method (required for "add" operation)'
                        },
                        componentName: {
                            type: 'string',
                            description: 'Component type (e.g. "cc.Button") or script CID on target node (required for "add" operation). The handler method must exist on this component.'
                        },
                        handlerName: {
                            type: 'string',
                            description: 'Method name on the specified component to call when button is clicked (required for "add" operation). Can be built-in (e.g. "destroy") or custom script method.'
                        },
                        customEventData: {
                            type: 'string',
                            description: 'Optional custom string data passed to the handler as the second argument at runtime (for "add" operation)'
                        },
                        eventIndex: {
                            type: 'number',
                            description: 'Index of the specific event to remove (0-based, required for "remove" operation)'
                        }
                    },
                    required: ['nodeUuid']
                }
            }
        ];
    }
    async execute(toolName, args) {
        switch (toolName) {
            case 'component_manage':
                return await this.handleComponentManage(args);
            case 'component_query':
                return await this.handleComponentQuery(args);
            case 'set_component_property':
                return await this.setComponentProperties(args);
            case 'configure_click_event':
                return await this.configureClickEvent(args);
            // 向后兼容性支持
            case 'add_component':
                return await this.addComponents(args.nodeUuid, args.componentType);
            case 'remove_component':
                return await this.removeComponent(args.nodeUuid, args.componentType);
            case 'get_components':
                return await this.getComponents(args.nodeUuid);
            case 'get_component_info':
                return await this.getComponentInfo(args.nodeUuid, args.componentType);
            case 'get_available_components':
                return await this.getAvailableComponents(args.category);
            default:
                throw new Error(`Unknown tool: ${toolName}`);
        }
    }
    // 新的整合处理函数
    async handleComponentManage(args) {
        const { action, nodeUuid, componentType } = args;
        switch (action) {
            case 'add':
                return await this.addComponents(nodeUuid, componentType);
            case 'remove':
                return await this.removeComponent(nodeUuid, componentType);
            default:
                return { success: false, error: `Unknown component manage action: ${action}` };
        }
    }
    async handleComponentQuery(args) {
        const { action, nodeUuid, componentType, category } = args;
        switch (action) {
            case 'list':
                return await this.getComponents(nodeUuid);
            case 'info':
                return await this.getComponentInfo(nodeUuid, componentType);
            case 'available_types':
                return await this.getAvailableComponents(category || 'all');
            default:
                return { success: false, error: `Unknown query action: ${action}` };
        }
    }
    /**
     * 获取组件添加成功后的特定提醒信息
     */
    getComponentReminder(componentType) {
        const reminders = {
            'cc.Sprite': 'REMINDER: Set "spriteFrame" property to display the sprite. Use set_component_property to assign a sprite frame asset.',
            'cc.Label': 'REMINDER: Set "string" property to display text content. Example: {"string": {"type": "string", "value": "Hello World"}}',
            'cc.Button': 'REMINDER: Configure click events using configure_click_event tool. Also consider setting "normalColor", "pressedColor" and "transition" properties.',
            'cc.EditBox': 'REMINDER: Set "string" property for placeholder text and configure "backgroundImage" for visual styling.',
            'cc.ProgressBar': 'REMINDER: Set "totalLength" and "progress" properties to make the progress bar functional.',
            'cc.Slider': 'REMINDER: Set "progress" property (0-1 range) and configure "handle" and "background" sprites.',
            'cc.ScrollView': 'REMINDER: Configure "content" node and set "horizontal" or "vertical" scroll directions.',
            'cc.PageView': 'REMINDER: Add child nodes as pages and set "direction" property (horizontal/vertical).',
            'cc.Toggle': 'REMINDER: Set "isChecked" property and configure "checkMark" sprite for visual feedback.',
            'cc.ToggleGroup': 'REMINDER: Assign toggle components to this group and set "allowSwitchOff" if needed.'
        };
        return reminders[componentType] || '';
    }
    async addComponents(nodeUuid, componentTypes) {
        // 将输入标准化为数组
        const typesToAdd = Array.isArray(componentTypes) ? componentTypes : [componentTypes];
        if (typesToAdd.length === 0) {
            return { success: false, error: 'No component types provided' };
        }
        // 如果只有一个组件，使用原有的单个组件添加逻辑
        if (typesToAdd.length === 1) {
            return await this.addComponent(nodeUuid, typesToAdd[0]);
        }
        // 批量添加多个组件
        return await this.addMultipleComponents(nodeUuid, typesToAdd);
    }
    async addMultipleComponents(nodeUuid, componentTypes) {
        const results = [];
        const errors = [];
        let successCount = 0;
        for (const componentType of componentTypes) {
            try {
                const result = await this.addComponent(nodeUuid, componentType);
                results.push({
                    componentType,
                    success: result.success,
                    message: result.message,
                    error: result.error
                });
                if (result.success) {
                    successCount++;
                }
                else {
                    errors.push(`${componentType}: ${result.error}`);
                }
            }
            catch (err) {
                const errorMsg = `${componentType}: ${err.message}`;
                errors.push(errorMsg);
                results.push({
                    componentType,
                    success: false,
                    error: errorMsg
                });
            }
        }
        const totalRequested = componentTypes.length;
        const isFullSuccess = successCount === totalRequested;
        return {
            success: isFullSuccess,
            message: isFullSuccess
                ? `Successfully added all ${successCount} components`
                : `Added ${successCount} of ${totalRequested} components`,
            data: {
                nodeUuid,
                totalRequested,
                totalAdded: successCount,
                results,
                errors: errors.length > 0 ? errors : undefined
            }
        };
    }
    async addComponent(nodeUuid, componentType) {
        return new Promise(async (resolve) => {
            var _a;
            // Query existing components on the node
            const allComponentsInfo = await this.getComponents(nodeUuid);
            const existingComponents = allComponentsInfo.success ? (((_a = allComponentsInfo.data) === null || _a === void 0 ? void 0 : _a.components) || []) : [];
            // Renderer conflict check: only ONE Renderer subclass per node (engine enforces via inherited @disallowMultiple)
            if (ALL_RENDERER_TYPES.includes(componentType)) {
                const existingRenderer = existingComponents.find((comp) => ALL_RENDERER_TYPES.includes(comp.type));
                if (existingRenderer) {
                    if (existingRenderer.type === componentType) {
                        const reminder = this.getComponentReminder(componentType);
                        resolve({
                            success: true,
                            message: `Component '${componentType}' already exists on node (disallowMultiple).${reminder ? ' ' + reminder : ''}`,
                            data: { nodeUuid, componentType, componentVerified: true, existing: true }
                        });
                    }
                    else {
                        resolve({
                            success: false,
                            error: `Cannot add ${componentType}: node already has ${existingRenderer.type} (both are Renderer subclasses, only one allowed per node). Use a child node instead.`
                        });
                    }
                    return;
                }
            }
            // disallowMultiple check: only ONE instance per node for these component types
            else if (DISALLOW_MULTIPLE_TYPES.has(componentType)) {
                const existingComponent = existingComponents.find((comp) => comp.type === componentType);
                if (existingComponent) {
                    const reminder = this.getComponentReminder(componentType);
                    resolve({
                        success: true,
                        message: `Component '${componentType}' already exists on node (disallowMultiple).${reminder ? ' ' + reminder : ''}`,
                        data: { nodeUuid, componentType, componentVerified: true, existing: true }
                    });
                    return;
                }
            }
            // Components that ALLOW multiple instances (cc.Widget, cc.Button, cc.Camera, colliders, etc.)
            // → skip duplicate check, proceed directly with create-component
            // Only create registered types. A component added as a dependency (or MissingScript)
            // does not prove that the requested component was installed.
            let registeredType = componentType;
            let registeredName = componentType;
            if (!/^(cc|sp|dragonBones)\./.test(componentType)) {
                let match;
                for (let i = 0; i < 10 && !match; i++) {
                    try {
                        const registry = await (0, api_adapter_1.queryComponentsList)();
                        if (Array.isArray(registry)) {
                            match = registry.find(entry => entry.cid === componentType || entry.name === componentType)
                                || registry.find(entry => entry.name === 'cc.' + componentType);
                        }
                    }
                    catch ( /* the scene may still be compiling */_b) { /* the scene may still be compiling */ }
                    if (!match)
                        await new Promise(resolve => setTimeout(resolve, 250));
                }
                if (!(match === null || match === void 0 ? void 0 : match.cid)) {
                    resolve({ success: false, error: 'Unknown or uncompiled component: ' + componentType });
                    return;
                }
                registeredType = match.cid;
                registeredName = match.name;
            }
            const matches = (comp) => comp.type === registeredType || comp.type === registeredName;
            const beforeCount = existingComponents.filter(matches).length;
            Editor.Message.request('scene', 'create-component', {
                uuid: nodeUuid,
                component: registeredType
            }).then(async (created) => {
                var _a;
                if (created === false) {
                    resolve({ success: false, error: 'Creator rejected the component.' });
                    return;
                }
                await new Promise(resolve => setTimeout(resolve, 100));
                try {
                    const allComponentsInfo2 = await this.getComponents(nodeUuid);
                    if (allComponentsInfo2.success && ((_a = allComponentsInfo2.data) === null || _a === void 0 ? void 0 : _a.components)) {
                        const addedComponent = allComponentsInfo2.data.components.filter(matches).length > beforeCount;
                        if (addedComponent) {
                            // Auto-setup default SpriteFrame + SLICED for newly added cc.Sprite
                            if (componentType === 'cc.Sprite') {
                                await this.setupDefaultSprite(nodeUuid, allComponentsInfo2.data.components);
                            }
                            const reminder = this.getComponentReminder(componentType);
                            const message = reminder
                                ? `Component '${componentType}' added successfully. ${reminder}`
                                : `Component '${componentType}' added successfully`;
                            resolve({
                                success: true,
                                message: message,
                                data: {
                                    nodeUuid: nodeUuid,
                                    componentType: componentType,
                                    componentVerified: true,
                                    existing: false
                                }
                            });
                        }
                        else {
                            resolve({
                                success: false,
                                error: `Component '${componentType}' was not found on node after addition. Available components: ${allComponentsInfo2.data.components.map((c) => c.type).join(', ')}`
                            });
                        }
                    }
                    else {
                        resolve({
                            success: false,
                            error: `Failed to verify component addition: ${allComponentsInfo2.error || 'Unable to get node components'}`
                        });
                    }
                }
                catch (verifyError) {
                    resolve({
                        success: false,
                        error: `Failed to verify component addition: ${verifyError.message}`
                    });
                }
            }).catch((err) => {
                resolve({ success: false, error: err.message });
            });
        });
    }
    /**
     * Auto-setup default SpriteFrame (SLICED) + sizeMode=CUSTOM for a newly added cc.Sprite.
     */
    async setupDefaultSprite(nodeUuid, components) {
        const DEFAULT_SPRITE_FRAME_UUID = '57520716-48c8-4a19-8acf-41c9f8777fb0@f9941';
        try {
            // Find the Sprite component index
            const spriteIndex = components.findIndex((c) => c.type === 'cc.Sprite');
            if (spriteIndex < 0)
                return;
            // 挂上 spriteFrame 的瞬间引擎会把节点 contentSize 改成该图的原始尺寸
            // （默认图是 40×36），下面的 sizeMode=CUSTOM 只阻止后续自动调整、不会还原，
            // 所以先记下原尺寸，设置完再写回去。
            const sizeBefore = await this.readUITransformSize(nodeUuid);
            // Set spriteFrame = default
            await Editor.Message.request('scene', 'set-property', {
                uuid: nodeUuid,
                path: `__comps__.${spriteIndex}.spriteFrame`,
                dump: { type: 'cc.SpriteFrame', value: { uuid: DEFAULT_SPRITE_FRAME_UUID } }
            });
            // Set type = 1 (SLICED)
            await Editor.Message.request('scene', 'set-property', {
                uuid: nodeUuid,
                path: `__comps__.${spriteIndex}.type`,
                dump: { value: 1 }
            });
            // Set sizeMode = 0 (CUSTOM)
            await Editor.Message.request('scene', 'set-property', {
                uuid: nodeUuid,
                path: `__comps__.${spriteIndex}.sizeMode`,
                dump: { value: 0 }
            });
            // 还原被 spriteFrame 改掉的尺寸。原尺寸为 0 时不还原 —— 那是刚建的空节点，
            // 没有用户意图可保留，让它保持引擎给的尺寸更合理。
            if (sizeBefore && (sizeBefore.width > 0 || sizeBefore.height > 0)) {
                const sizeAfter = await this.readUITransformSize(nodeUuid);
                if (sizeAfter && (sizeAfter.width !== sizeBefore.width || sizeAfter.height !== sizeBefore.height)) {
                    await this.writeUITransformSize(nodeUuid, sizeBefore);
                }
            }
        }
        catch (err) {
            console.warn(`[ComponentTools] setupDefaultSprite failed: ${err.message}`);
        }
    }
    /** 读节点 UITransform 的 contentSize；没有 UITransform 或读不到时返回 null。 */
    async readUITransformSize(nodeUuid) {
        var _a, _b, _c, _d, _e, _f;
        try {
            const dump = await Editor.Message.request('scene', 'query-node', nodeUuid);
            const comps = dump === null || dump === void 0 ? void 0 : dump.__comps__;
            if (!Array.isArray(comps))
                return null;
            for (const comp of comps) {
                const compType = (comp === null || comp === void 0 ? void 0 : comp.__type__) || (comp === null || comp === void 0 ? void 0 : comp.cid) || (comp === null || comp === void 0 ? void 0 : comp.type) || '';
                if (compType !== 'cc.UITransform')
                    continue;
                const v = comp.value || comp;
                const wRaw = (_a = v.width) !== null && _a !== void 0 ? _a : (_c = (_b = v._contentSize) === null || _b === void 0 ? void 0 : _b.value) === null || _c === void 0 ? void 0 : _c.width;
                const hRaw = (_d = v.height) !== null && _d !== void 0 ? _d : (_f = (_e = v._contentSize) === null || _e === void 0 ? void 0 : _e.value) === null || _f === void 0 ? void 0 : _f.height;
                const w = typeof wRaw === 'object' ? wRaw === null || wRaw === void 0 ? void 0 : wRaw.value : wRaw;
                const h = typeof hRaw === 'object' ? hRaw === null || hRaw === void 0 ? void 0 : hRaw.value : hRaw;
                if (w === undefined || h === undefined)
                    return null;
                return { width: Number(w), height: Number(h) };
            }
        }
        catch ( /* 读不到就当没有，调用方会跳过还原 */_h) { /* 读不到就当没有，调用方会跳过还原 */ }
        return null;
    }
    /** 把 contentSize 写回节点的 UITransform。 */
    async writeUITransformSize(nodeUuid, size) {
        try {
            const dump = await Editor.Message.request('scene', 'query-node', nodeUuid);
            const comps = dump === null || dump === void 0 ? void 0 : dump.__comps__;
            if (!Array.isArray(comps))
                return;
            const idx = comps.findIndex((c) => ((c === null || c === void 0 ? void 0 : c.__type__) || (c === null || c === void 0 ? void 0 : c.cid) || (c === null || c === void 0 ? void 0 : c.type) || '') === 'cc.UITransform');
            if (idx < 0)
                return;
            await Editor.Message.request('scene', 'set-property', {
                uuid: nodeUuid,
                path: `__comps__.${idx}.contentSize`,
                dump: { type: 'cc.Size', value: { width: size.width, height: size.height } }
            });
        }
        catch (err) {
            console.warn(`[ComponentTools] writeUITransformSize failed: ${err === null || err === void 0 ? void 0 : err.message}`);
        }
    }
    async removeComponent(nodeUuid, componentType) {
        var _a, _b, _c;
        try {
            // 1. Query node dump to find the component
            const nodeData = await Editor.Message.request('scene', 'query-node', nodeUuid);
            if (!nodeData || !nodeData.__comps__) {
                return { success: false, error: `Failed to query node '${nodeUuid}' or node has no components.` };
            }
            // 2. Find target component and its index
            let targetIndex = -1;
            let targetComp = null;
            for (let i = 0; i < nodeData.__comps__.length; i++) {
                const comp = nodeData.__comps__[i];
                const compType = comp.__type__ || comp.cid || comp.type;
                if (compType === componentType) {
                    targetIndex = i;
                    targetComp = comp;
                    break;
                }
            }
            if (!targetComp) {
                const availableTypes = nodeData.__comps__.map((comp) => comp.__type__ || comp.cid || comp.type || 'Unknown');
                return {
                    success: false,
                    error: `Component '${componentType}' not found on node '${nodeUuid}'. Available: ${availableTypes.join(', ')}. Use component_query list to get exact type identifiers.`
                };
            }
            // 3. Extract component UUID (try multiple paths)
            const compData = targetComp;
            const componentUuid = ((_b = (_a = compData.value) === null || _a === void 0 ? void 0 : _a.uuid) === null || _b === void 0 ? void 0 : _b.value) || ((_c = compData.uuid) === null || _c === void 0 ? void 0 : _c.value)
                || (typeof compData.uuid === 'string' ? compData.uuid : null);
            console.log(`[ComponentTools] Removing '${componentType}' index=${targetIndex} compUuid=${componentUuid} from node '${nodeUuid}'`);
            // 4. Try removal — multiple approaches for version compatibility
            let removed = false;
            // 判定"删掉了没有"不能看该类型是否仍然存在：一个节点上挂着两个同类型组件时，
            // 删掉一个之后另一个还在，就会被判成失败（而实际上已经删了一个）。
            // 改为比较该类型的数量是否下降。
            const countOfType = (dump) => ((dump === null || dump === void 0 ? void 0 : dump.__comps__) || []).filter((c) => (c.__type__ || c.cid || c.type) === componentType).length;
            const beforeCount = countOfType(nodeData);
            // Approach 1: remove-component with component UUID
            if (componentUuid) {
                try {
                    await Editor.Message.request('scene', 'remove-component', { uuid: componentUuid });
                    await new Promise(r => setTimeout(r, 100));
                    const check1 = await Editor.Message.request('scene', 'query-node', nodeUuid);
                    if (countOfType(check1) < beforeCount)
                        removed = true;
                }
                catch (e) {
                    console.log(`[ComponentTools] remove-component {uuid} failed: ${e.message}`);
                }
            }
            // Approach 2: remove-component with node UUID + component type
            if (!removed) {
                try {
                    await Editor.Message.request('scene', 'remove-component', {
                        uuid: nodeUuid,
                        component: componentType
                    });
                    await new Promise(r => setTimeout(r, 100));
                    const check2 = await Editor.Message.request('scene', 'query-node', nodeUuid);
                    if (countOfType(check2) < beforeCount)
                        removed = true;
                }
                catch (e) {
                    console.log(`[ComponentTools] remove-component {uuid,component} failed: ${e.message}`);
                }
            }
            // Approach 3: set-property to null on __comps__ index
            if (!removed && targetIndex >= 0) {
                try {
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: nodeUuid,
                        path: `__comps__.${targetIndex}`,
                        dump: { value: null }
                    });
                    await new Promise(r => setTimeout(r, 100));
                    const check3 = await Editor.Message.request('scene', 'query-node', nodeUuid);
                    if (countOfType(check3) < beforeCount)
                        removed = true;
                }
                catch (e) {
                    console.log(`[ComponentTools] set-property null failed: ${e.message}`);
                }
            }
            if (removed) {
                return {
                    success: true,
                    message: `Component '${componentType}' removed successfully`,
                    data: { nodeUuid, componentType, componentUuid }
                };
            }
            else {
                return {
                    success: false,
                    error: `Component '${componentType}' could not be removed from node '${nodeUuid}'. componentUuid=${componentUuid}, index=${targetIndex}. This may require manual removal in Creator.`
                };
            }
        }
        catch (err) {
            console.error(`[ComponentTools] Remove component error:`, err);
            return { success: false, error: `Failed to remove component: ${err.message}` };
        }
    }
    async getComponents(nodeUuid) {
        return new Promise((resolve) => {
            // 优先尝试直接使用 Editor API 查询节点信息
            Editor.Message.request('scene', 'query-node', nodeUuid).then((nodeData) => {
                if (nodeData && nodeData.__comps__) {
                    const components = nodeData.__comps__.map((comp) => {
                        var _a, _b, _c;
                        return ({
                            type: comp.__type__ || comp.cid || comp.type || 'Unknown',
                            uuid: ((_a = comp.uuid) === null || _a === void 0 ? void 0 : _a.value)
                                || (typeof comp.uuid === 'string' ? comp.uuid : null)
                                || ((_c = (_b = comp.value) === null || _b === void 0 ? void 0 : _b.uuid) === null || _c === void 0 ? void 0 : _c.value)
                                || null,
                            enabled: comp.enabled !== undefined ? comp.enabled : true,
                            properties: this.extractComponentProperties(comp)
                        });
                    });
                    resolve({
                        success: true,
                        data: {
                            nodeUuid: nodeUuid,
                            components: components
                        }
                    });
                }
                else {
                    resolve({ success: false, error: 'Node not found or no components data' });
                }
            }).catch((err) => {
                // 备用方案：使用场景脚本
                const options = {
                    name: 'cocos-mcp-server',
                    method: 'getNodeInfo',
                    args: [nodeUuid]
                };
                Editor.Message.request('scene', 'execute-scene-script', options).then((result) => {
                    if (result.success) {
                        resolve({
                            success: true,
                            data: result.data.components
                        });
                    }
                    else {
                        resolve(result);
                    }
                }).catch((err2) => {
                    resolve({ success: false, error: `Direct API failed: ${err.message}, Scene script failed: ${err2.message}` });
                });
            });
        });
    }
    async getComponentInfo(nodeUuid, componentType) {
        return new Promise((resolve) => {
            // 优先尝试直接使用 Editor API 查询节点信息
            Editor.Message.request('scene', 'query-node', nodeUuid).then((nodeData) => {
                if (nodeData && nodeData.__comps__) {
                    const component = nodeData.__comps__.find((comp) => {
                        const compType = comp.__type__ || comp.cid || comp.type;
                        return compType === componentType;
                    });
                    if (component) {
                        resolve({
                            success: true,
                            data: {
                                nodeUuid: nodeUuid,
                                componentType: componentType,
                                enabled: component.enabled !== undefined ? component.enabled : true,
                                properties: this.extractComponentProperties(component)
                            }
                        });
                    }
                    else {
                        resolve({ success: false, error: `Component '${componentType}' not found on node` });
                    }
                }
                else {
                    resolve({ success: false, error: 'Node not found or no components data' });
                }
            }).catch((err) => {
                // 备用方案：使用场景脚本
                const options = {
                    name: 'cocos-mcp-server',
                    method: 'getNodeInfo',
                    args: [nodeUuid]
                };
                Editor.Message.request('scene', 'execute-scene-script', options).then((result) => {
                    if (result.success && result.data.components) {
                        const component = result.data.components.find((comp) => comp.type === componentType);
                        if (component) {
                            resolve({
                                success: true,
                                data: Object.assign({ nodeUuid: nodeUuid, componentType: componentType }, component)
                            });
                        }
                        else {
                            resolve({ success: false, error: `Component '${componentType}' not found on node` });
                        }
                    }
                    else {
                        resolve({ success: false, error: result.error || 'Failed to get component info' });
                    }
                }).catch((err2) => {
                    resolve({ success: false, error: `Direct API failed: ${err.message}, Scene script failed: ${err2.message}` });
                });
            });
        });
    }
    extractComponentProperties(component) {
        console.log(`[extractComponentProperties] Processing component:`, Object.keys(component));
        // 检查组件是否有 value 属性，这通常包含实际的组件属性
        if (component.value && typeof component.value === 'object') {
            return component.value; // 直接返回 value 对象，它包含所有组件属性
        }
        // 备用方案：从组件对象中直接提取属性
        const properties = {};
        const excludeKeys = ['__type__', 'enabled', 'node', '_id', '__scriptAsset', 'uuid', 'name', '_name', '_objFlags', '_enabled', 'type', 'readonly', 'visible', 'cid', 'editor', 'extends'];
        for (const key in component) {
            if (!excludeKeys.includes(key) && !key.startsWith('_')) {
                console.log(`[extractComponentProperties] Found direct property '${key}':`, typeof component[key]);
                properties[key] = component[key];
            }
        }
        console.log(`[extractComponentProperties] Final extracted properties:`, Object.keys(properties));
        return properties;
    }
    async setComponentProperties(args) {
        // 检查是单个属性设置还是批量属性设置
        if (args.properties) {
            // 批量属性设置
            return await this.setMultipleComponentProperties(args);
        }
        else if (args.property && args.value !== undefined) {
            // 单个属性设置（propertyType可选，不传时自动推断）
            return await this.setComponentProperty(args);
        }
        else {
            return {
                success: false,
                error: 'Invalid parameters. Use either single property format (property, propertyType, value) or batch format (properties). PropertyType is REQUIRED for single property setting!',
                instruction: (0, param_validator_1.guideHint)('component', 'set_property')
            };
        }
    }
    async setMultipleComponentProperties(args) {
        const { nodeUuid, componentType, properties } = args;
        if (!properties || typeof properties !== 'object') {
            return {
                success: false,
                error: 'Properties parameter must be an object with property definitions. Format: {"propName": {"type":"<type>","value":<val>}}',
                instruction: (0, param_validator_1.guideHint)('component', 'set_property')
            };
        }
        const results = [];
        const errors = [];
        let successCount = 0;
        const propertyNames = Object.keys(properties);
        for (const propertyName of propertyNames) {
            const propertyDef = properties[propertyName];
            if (!propertyDef.type || propertyDef.value === undefined) {
                const error = `Property '${propertyName}' must have 'type' and 'value' fields. Example: {"${propertyName}": {"type":"string","value":"xxx"}}`;
                errors.push(error);
                results.push({
                    property: propertyName,
                    success: false,
                    error
                });
                continue;
            }
            try {
                const result = await this.setComponentProperty({
                    nodeUuid,
                    componentType,
                    property: propertyName,
                    propertyType: propertyDef.type,
                    value: propertyDef.value
                });
                results.push({
                    property: propertyName,
                    success: result.success,
                    message: result.message,
                    error: result.error
                });
                if (result.success) {
                    successCount++;
                }
                else {
                    errors.push(`${propertyName}: ${result.error}`);
                }
            }
            catch (err) {
                const errorMsg = `${propertyName}: ${err.message}`;
                errors.push(errorMsg);
                results.push({
                    property: propertyName,
                    success: false,
                    error: errorMsg
                });
            }
        }
        const totalRequested = propertyNames.length;
        const isFullSuccess = successCount === totalRequested;
        return {
            success: isFullSuccess,
            message: isFullSuccess
                ? `Successfully set all ${successCount} properties`
                : `Set ${successCount} of ${totalRequested} properties`,
            data: {
                nodeUuid,
                componentType,
                totalRequested,
                totalSet: successCount,
                results,
                errors: errors.length > 0 ? errors : undefined
            }
        };
    }
    async setComponentProperty(args) {
        const { nodeUuid, componentType, property, propertyType, value } = args;
        return new Promise(async (resolve) => {
            var _a, _b, _c, _d, _e, _f, _h, _j, _k, _l, _m, _o, _q, _r, _s, _t, _u, _w, _x, _y, _z, _0;
            try {
                // Step 0: 检测是否为节点属性，如果是则重定向到对应的节点方法
                const nodeRedirectResult = await this.checkAndRedirectNodeProperties(args);
                if (nodeRedirectResult) {
                    resolve(nodeRedirectResult);
                    return;
                }
                // Step 1: 获取组件信息，使用与getComponents相同的方法
                const componentsResponse = await this.getComponents(nodeUuid);
                if (!componentsResponse.success || !componentsResponse.data) {
                    resolve({
                        success: false,
                        error: `Failed to get components for node '${nodeUuid}': ${componentsResponse.error}`,
                        instruction: `Please verify that node UUID '${nodeUuid}' is correct. Use get_all_nodes or find_node_by_name to get the correct node UUID.`
                    });
                    return;
                }
                const allComponents = componentsResponse.data.components;
                // Step 2: 查找目标组件
                let targetComponent = null;
                const availableTypes = [];
                for (let i = 0; i < allComponents.length; i++) {
                    const comp = allComponents[i];
                    availableTypes.push(comp.type);
                    if (comp.type === componentType) {
                        targetComponent = comp;
                        break;
                    }
                }
                if (!targetComponent) {
                    // 提供更详细的错误信息和建议
                    const suggestion = this.generateComponentSuggestion(componentType, availableTypes, property);
                    resolve({
                        success: false,
                        error: `Component '${componentType}' not found on node. Available components: ${availableTypes.join(', ')}`,
                        instruction: `${suggestion} ${(0, param_validator_1.guideHint)('component', 'set_property')}`
                    });
                    return;
                }
                // Step 3: 自动检测和转换属性值
                let propertyInfo;
                try {
                    console.log(`[ComponentTools] Analyzing property: ${property}`);
                    propertyInfo = this.analyzeProperty(targetComponent, property);
                }
                catch (analyzeError) {
                    console.error(`[ComponentTools] Error in analyzeProperty:`, analyzeError);
                    resolve({
                        success: false,
                        error: `Failed to analyze property '${property}': ${analyzeError.message}`
                    });
                    return;
                }
                if (!propertyInfo.exists) {
                    resolve({
                        success: false,
                        error: `Property '${property}' not found on component '${componentType}'. Available properties: ${propertyInfo.availableProperties.join(', ')}`,
                        instruction: (0, param_validator_1.guideHint)('component', 'set_property')
                    });
                    return;
                }
                // Step 4: 处理属性值和设置
                const originalValue = propertyInfo.originalValue;
                let processedValue;
                // 如果未提供 propertyType，使用 analyzeProperty 推断的类型
                let finalPropertyType = propertyType;
                if (!finalPropertyType) {
                    const inferredType = propertyInfo.type;
                    if (inferredType && inferredType !== 'unknown') {
                        finalPropertyType = inferredType;
                        console.log(`[ComponentTools] Auto-inferred propertyType for '${property}': ${finalPropertyType}`);
                    }
                    else {
                        resolve({
                            success: false,
                            error: `Cannot auto-detect type for property '${property}'. Please specify propertyType parameter. Available types: string, number, boolean, color, vec2, vec3, size, node, component, spriteFrame, prefab, asset, nodeArray, colorArray, numberArray, stringArray.`,
                            instruction: `Use cocos_component(action:"info") to inspect the property type, then specify propertyType. ${(0, param_validator_1.guideHint)('component', 'set_property')}`
                        });
                        return;
                    }
                }
                // 根据明确的propertyType处理属性值
                switch (finalPropertyType) {
                    case 'string':
                        processedValue = String(value);
                        break;
                    case 'number':
                    case 'integer':
                    case 'float':
                        processedValue = Number(value);
                        break;
                    case 'boolean':
                        processedValue = Boolean(value);
                        break;
                    case 'color':
                        if (typeof value === 'string') {
                            // 字符串格式：支持十六进制、颜色名称、rgb()/rgba()
                            processedValue = this.parseColorString(value);
                        }
                        else if (typeof value === 'object' && value !== null) {
                            // 对象格式：验证并转换RGBA值
                            processedValue = {
                                r: Math.min(255, Math.max(0, Number(value.r) || 0)),
                                g: Math.min(255, Math.max(0, Number(value.g) || 0)),
                                b: Math.min(255, Math.max(0, Number(value.b) || 0)),
                                a: value.a !== undefined ? Math.min(255, Math.max(0, Number(value.a))) : 255
                            };
                        }
                        else {
                            throw new Error(`Color value must be an object with r, g, b properties or a hexadecimal string. Expected: {"r":255,"g":0,"b":0,"a":255} or "#FF0000", but received: ${JSON.stringify(value)} (${typeof value})`);
                        }
                        break;
                    case 'vec2': {
                        let v2 = value;
                        if (typeof v2 === 'string') {
                            try {
                                v2 = JSON.parse(v2);
                            }
                            catch (_1) { }
                        }
                        if (typeof v2 === 'object' && v2 !== null && 'x' in v2 && 'y' in v2) {
                            processedValue = {
                                x: Number(v2.x) || 0,
                                y: Number(v2.y) || 0
                            };
                        }
                        else {
                            throw new Error(`Vec2 value must be an object with x, y properties. Expected: {"x":100,"y":50}, but received: ${JSON.stringify(value)} (${typeof value})`);
                        }
                        break;
                    }
                    case 'vec3': {
                        let v3 = value;
                        if (typeof v3 === 'string') {
                            try {
                                v3 = JSON.parse(v3);
                            }
                            catch (_2) { }
                        }
                        if (typeof v3 === 'object' && v3 !== null && 'x' in v3 && 'y' in v3 && 'z' in v3) {
                            processedValue = {
                                x: Number(v3.x) || 0,
                                y: Number(v3.y) || 0,
                                z: Number(v3.z) || 0
                            };
                        }
                        else {
                            throw new Error(`Vec3 value must be an object with x, y, z properties. Expected: {"x":1,"y":2,"z":3}, but received: ${JSON.stringify(value)} (${typeof value})`);
                        }
                        break;
                    }
                    case 'size':
                        // Support string-encoded JSON objects (MCP may stringify objects)
                        let sizeVal = value;
                        if (typeof sizeVal === 'string') {
                            try {
                                sizeVal = JSON.parse(sizeVal);
                            }
                            catch ( /* keep as string, will error below */_3) { /* keep as string, will error below */ }
                        }
                        if (typeof sizeVal === 'object' && sizeVal !== null) {
                            if ('width' in sizeVal && 'height' in sizeVal) {
                                processedValue = {
                                    width: Number(sizeVal.width) || 0,
                                    height: Number(sizeVal.height) || 0
                                };
                            }
                            else {
                                throw new Error(`Size value must be an object with width, height properties. Expected: {"width":100,"height":50}, but received: ${JSON.stringify(sizeVal)}`);
                            }
                        }
                        else {
                            throw new Error(`Size value must be an object with width, height properties. Expected: {"width":100,"height":50}, but received: ${JSON.stringify(value)} (${typeof value})`);
                        }
                        break;
                    case 'node':
                        if (typeof value === 'string') {
                            const resolvedNode = await (0, node_resolver_1.resolveNodeNearby)(value, nodeUuid, 'node reference');
                            if (typeof resolvedNode !== 'string') {
                                resolve(resolvedNode);
                                return;
                            }
                            processedValue = { uuid: resolvedNode };
                        }
                        else {
                            throw new Error('Node ref: pass node name, path, or UUID as string');
                        }
                        break;
                    case 'component':
                        if (typeof value === 'string') {
                            // 组件引用：先解析节点名/路径/UUID，后续会通过节点找到组件的__id__
                            const resolvedComp = await (0, node_resolver_1.resolveNodeNearby)(value, nodeUuid, 'component target node');
                            if (typeof resolvedComp !== 'string') {
                                resolve(resolvedComp);
                                return;
                            }
                            processedValue = resolvedComp;
                        }
                        else {
                            throw new Error('Component ref: pass node name, path, or UUID as string');
                        }
                        break;
                    case 'spriteFrame':
                        if (typeof value === 'string') {
                            // SpriteFrame needs special resolution: image assets return
                            // the ImageAsset UUID, but spriteFrame requires the SpriteFrame
                            // sub-asset UUID (mainUUID@f9941 in Cocos Creator 3.x)
                            const sfUuid = await (0, smart_defaults_1.resolveImageToSpriteFrame)(value);
                            if (!sfUuid) {
                                throw new Error(`Failed to resolve spriteFrame asset: ${value}`);
                            }
                            processedValue = { uuid: sfUuid };
                        }
                        else {
                            throw new Error(`spriteFrame value must be a string (UUID or db:// path)`);
                        }
                        break;
                    case 'prefab':
                    case 'asset':
                        if (typeof value === 'string') {
                            const assetTypeMap = { prefab: 'prefab', asset: 'auto' };
                            const ref = await (0, asset_ref_resolver_1.resolveAssetRef)(value, assetTypeMap[finalPropertyType] || 'auto');
                            if (ref.error)
                                throw new Error(ref.error);
                            processedValue = { uuid: ref.uuid };
                        }
                        else if (Array.isArray(value)) {
                            // Array of asset references (e.g. _clips: ["db://...", "db://..."])
                            // Skip the switch-level processing; let the downstream asset handler at line ~1337 do it
                            processedValue = value;
                        }
                        else {
                            throw new Error(`${finalPropertyType} value must be a string (UUID or db:// path) or an array of strings`);
                        }
                        break;
                    case 'nodeArray':
                        if (Array.isArray(value)) {
                            const nodeArr = [];
                            for (const item of value) {
                                if (typeof item !== 'string')
                                    throw new Error('nodeArray items must be strings (name, path, or UUID)');
                                const r = await (0, node_resolver_1.resolveNodeNearby)(item, nodeUuid, 'nodeArray element');
                                if (typeof r !== 'string') {
                                    resolve(r);
                                    return;
                                }
                                nodeArr.push({ uuid: r });
                            }
                            processedValue = nodeArr;
                        }
                        else {
                            throw new Error('nodeArray must be an array');
                        }
                        break;
                    case 'componentArray':
                        if (Array.isArray(value)) {
                            const compArr = [];
                            for (const item of value) {
                                if (typeof item !== 'string')
                                    throw new Error('componentArray items must be strings (name, path, or UUID)');
                                const r = await (0, node_resolver_1.resolveNodeNearby)(item, nodeUuid, 'componentArray element');
                                if (typeof r !== 'string') {
                                    resolve(r);
                                    return;
                                }
                                compArr.push(r);
                            }
                            processedValue = compArr;
                        }
                        else {
                            throw new Error('componentArray must be an array');
                        }
                        break;
                    case 'colorArray':
                        if (Array.isArray(value)) {
                            processedValue = value.map((item) => {
                                if (typeof item === 'object' && item !== null && 'r' in item) {
                                    return {
                                        r: Math.min(255, Math.max(0, Number(item.r) || 0)),
                                        g: Math.min(255, Math.max(0, Number(item.g) || 0)),
                                        b: Math.min(255, Math.max(0, Number(item.b) || 0)),
                                        a: item.a !== undefined ? Math.min(255, Math.max(0, Number(item.a))) : 255
                                    };
                                }
                                else {
                                    return { r: 255, g: 255, b: 255, a: 255 };
                                }
                            });
                        }
                        else {
                            throw new Error('ColorArray value must be an array');
                        }
                        break;
                    case 'vec2Array':
                        if (Array.isArray(value)) {
                            processedValue = value.map((item) => ({
                                x: Number(item === null || item === void 0 ? void 0 : item.x) || 0,
                                y: Number(item === null || item === void 0 ? void 0 : item.y) || 0
                            }));
                        }
                        else {
                            throw new Error('vec2Array value must be an array of {x, y}');
                        }
                        break;
                    case 'vec3Array':
                        if (Array.isArray(value)) {
                            processedValue = value.map((item) => ({
                                x: Number(item === null || item === void 0 ? void 0 : item.x) || 0,
                                y: Number(item === null || item === void 0 ? void 0 : item.y) || 0,
                                z: Number(item === null || item === void 0 ? void 0 : item.z) || 0
                            }));
                        }
                        else {
                            throw new Error('vec3Array value must be an array of {x, y, z}');
                        }
                        break;
                    case 'numberArray':
                        if (Array.isArray(value)) {
                            processedValue = value.map((item) => Number(item));
                        }
                        else {
                            throw new Error('NumberArray value must be an array');
                        }
                        break;
                    case 'stringArray':
                        if (Array.isArray(value)) {
                            processedValue = value.map((item) => String(item));
                        }
                        else {
                            throw new Error('StringArray value must be an array');
                        }
                        break;
                    default:
                        throw new Error(`Unsupported property type: ${finalPropertyType}`);
                }
                // 用于验证的实际期望值（对于组件引用需要特殊处理）
                let actualExpectedValue = processedValue;
                // Step 5: 获取原始节点数据来构建正确的路径
                const rawNodeData = await Editor.Message.request('scene', 'query-node', nodeUuid);
                if (!rawNodeData || !rawNodeData.__comps__) {
                    resolve({
                        success: false,
                        error: `Failed to get raw node data for property setting`
                    });
                    return;
                }
                // 找到原始组件的索引
                let rawComponentIndex = -1;
                for (let i = 0; i < rawNodeData.__comps__.length; i++) {
                    const comp = rawNodeData.__comps__[i];
                    const compType = comp.__type__ || comp.cid || comp.type || 'Unknown';
                    if (compType === componentType) {
                        rawComponentIndex = i;
                        break;
                    }
                }
                if (rawComponentIndex === -1) {
                    resolve({
                        success: false,
                        error: `Could not find component index for setting property`
                    });
                    return;
                }
                // 构建正确的属性路径
                let propertyPath = `__comps__.${rawComponentIndex}.${property}`;
                // Track UITransform size before/after spriteFrame assignment
                // Cocos engine may auto-resize the node to sprite's original dimensions
                let sizeBeforeSpriteFrame = null;
                const isSpriteFrameProperty = (finalPropertyType === 'spriteFrame' ||
                    (property === 'spriteFrame' && componentType === 'cc.Sprite'));
                if (isSpriteFrameProperty) {
                    try {
                        // Find UITransform component to capture current size
                        for (let i = 0; i < rawNodeData.__comps__.length; i++) {
                            const comp = rawNodeData.__comps__[i];
                            const compType = comp.__type__ || comp.cid || comp.type || '';
                            if (compType === 'cc.UITransform') {
                                const compValue = comp.value || comp;
                                const wProp = compValue.width || ((_b = (_a = compValue._contentSize) === null || _a === void 0 ? void 0 : _a.value) === null || _b === void 0 ? void 0 : _b.width);
                                const hProp = compValue.height || ((_d = (_c = compValue._contentSize) === null || _c === void 0 ? void 0 : _c.value) === null || _d === void 0 ? void 0 : _d.height);
                                const w = typeof wProp === 'object' ? wProp.value : wProp;
                                const h = typeof hProp === 'object' ? hProp.value : hProp;
                                if (w !== undefined && h !== undefined) {
                                    sizeBeforeSpriteFrame = { width: Number(w), height: Number(h) };
                                }
                                break;
                            }
                        }
                    }
                    catch (_4) { }
                }
                // 特殊处理资源类属性
                if (finalPropertyType === 'asset' || finalPropertyType === 'spriteFrame' || finalPropertyType === 'prefab' ||
                    (propertyInfo.type === 'asset' && finalPropertyType === 'string')) {
                    // Determine asset type based on property name
                    const propLower = property.toLowerCase();
                    let assetType = 'cc.SpriteFrame'; // default
                    if (propLower.includes('texture')) {
                        assetType = 'cc.Texture2D';
                    }
                    else if (propLower.includes('material')) {
                        assetType = 'cc.Material';
                    }
                    else if (propLower.includes('font')) {
                        assetType = 'cc.Font';
                    }
                    else if (propLower === '_clips' || propLower === 'clips' || propLower.includes('animationclip') || propLower.includes('animation')) {
                        assetType = 'cc.AnimationClip';
                    }
                    else if (propLower.includes('audioclip') || propLower === 'clip' || propLower === '_clip') {
                        assetType = 'cc.AudioClip';
                    }
                    else if (finalPropertyType === 'prefab') {
                        assetType = 'cc.Prefab';
                    }
                    const assetTypeForResolver = {
                        'cc.SpriteFrame': 'spriteFrame', 'cc.Texture2D': 'texture',
                        'cc.Prefab': 'prefab', 'cc.AudioClip': 'audio',
                        'cc.Material': 'material', 'cc.Font': 'font',
                        'cc.AnimationClip': 'animation',
                    };
                    // Handle array of asset references (e.g. _clips: ["db://...", "db://..."])
                    if (Array.isArray(processedValue)) {
                        const resolvedArray = [];
                        const resolverType = (assetTypeForResolver[assetType] || 'auto');
                        for (let idx = 0; idx < processedValue.length; idx++) {
                            const item = processedValue[idx];
                            if (typeof item === 'string') {
                                const ref = await (0, asset_ref_resolver_1.resolveAssetRef)(item, resolverType);
                                if (ref.error) {
                                    return { success: false, error: `Failed to resolve asset "${item}": ${ref.error}` };
                                }
                                if (!ref.uuid) {
                                    return { success: false, error: `Asset "${item}" resolved but UUID is empty. Try using cocos_asset(action:"query_uuid") to find the correct path.` };
                                }
                                resolvedArray.push({
                                    type: assetType,
                                    value: { uuid: ref.uuid },
                                    name: String(idx)
                                });
                            }
                            else if (item && typeof item === 'object' && item.uuid) {
                                resolvedArray.push({
                                    type: assetType,
                                    value: { uuid: item.uuid },
                                    name: String(idx)
                                });
                            }
                            else {
                                return { success: false, error: `Invalid asset array item at index ${idx}: expected a string (db:// path or UUID) or {uuid: "..."}` };
                            }
                        }
                        await Editor.Message.request('scene', 'set-property', {
                            uuid: nodeUuid,
                            path: propertyPath,
                            dump: {
                                type: assetType,
                                isArray: true,
                                value: resolvedArray
                            }
                        });
                    }
                    else {
                        // Single asset reference
                        if (processedValue && typeof processedValue === 'string') {
                            const ref = await (0, asset_ref_resolver_1.resolveAssetRef)(processedValue, assetTypeForResolver[assetType] || 'auto');
                            if (ref.error) {
                                return { success: false, error: ref.error };
                            }
                            processedValue = ref.uuid;
                        }
                        await Editor.Message.request('scene', 'set-property', {
                            uuid: nodeUuid,
                            path: propertyPath,
                            dump: {
                                value: processedValue,
                                type: assetType
                            }
                        });
                    }
                }
                else if (componentType === 'cc.UITransform' && (property === '_contentSize' || property === 'contentSize')) {
                    // Special handling for UITransform contentSize - set width and height separately
                    // FIXED: Use proper null checking instead of || which treats 0 as falsy
                    const width = value.width !== undefined ? Number(value.width) : 100;
                    const height = value.height !== undefined ? Number(value.height) : 100;
                    // Set width first
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: nodeUuid,
                        path: `__comps__.${rawComponentIndex}.width`,
                        dump: { value: width }
                    });
                    // Then set height
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: nodeUuid,
                        path: `__comps__.${rawComponentIndex}.height`,
                        dump: { value: height }
                    });
                }
                else if (componentType === 'cc.UITransform' && (property === '_anchorPoint' || property === 'anchorPoint')) {
                    // Special handling for UITransform anchorPoint - set anchorX and anchorY separately
                    // FIXED: Use proper null checking instead of || which treats 0 as falsy
                    const anchorX = value.x !== undefined ? Number(value.x) : 0.5;
                    const anchorY = value.y !== undefined ? Number(value.y) : 0.5;
                    // Set anchorX first
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: nodeUuid,
                        path: `__comps__.${rawComponentIndex}.anchorX`,
                        dump: { value: anchorX }
                    });
                    // Then set anchorY
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: nodeUuid,
                        path: `__comps__.${rawComponentIndex}.anchorY`,
                        dump: { value: anchorY }
                    });
                }
                else if (finalPropertyType === 'color' && processedValue && typeof processedValue === 'object') {
                    // 特殊处理颜色属性，确保RGBA值正确
                    // Cocos Creator颜色值范围是0-255
                    const colorValue = {
                        r: Math.min(255, Math.max(0, Number(processedValue.r) || 0)),
                        g: Math.min(255, Math.max(0, Number(processedValue.g) || 0)),
                        b: Math.min(255, Math.max(0, Number(processedValue.b) || 0)),
                        a: processedValue.a !== undefined ? Math.min(255, Math.max(0, Number(processedValue.a))) : 255
                    };
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: nodeUuid,
                        path: propertyPath,
                        dump: {
                            value: colorValue,
                            type: 'cc.Color'
                        }
                    });
                }
                else if (finalPropertyType === 'vec3' && processedValue && typeof processedValue === 'object') {
                    // 特殊处理Vec3属性
                    const vec3Value = {
                        x: Number(processedValue.x) || 0,
                        y: Number(processedValue.y) || 0,
                        z: Number(processedValue.z) || 0
                    };
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: nodeUuid,
                        path: propertyPath,
                        dump: {
                            value: vec3Value,
                            type: 'cc.Vec3'
                        }
                    });
                }
                else if (finalPropertyType === 'vec2' && processedValue && typeof processedValue === 'object') {
                    // 特殊处理Vec2属性
                    const vec2Value = {
                        x: Number(processedValue.x) || 0,
                        y: Number(processedValue.y) || 0
                    };
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: nodeUuid,
                        path: propertyPath,
                        dump: {
                            value: vec2Value,
                            type: 'cc.Vec2'
                        }
                    });
                }
                else if (finalPropertyType === 'size' && processedValue && typeof processedValue === 'object') {
                    // 特殊处理Size属性
                    const sizeValue = {
                        width: Number(processedValue.width) || 0,
                        height: Number(processedValue.height) || 0
                    };
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: nodeUuid,
                        path: propertyPath,
                        dump: {
                            value: sizeValue,
                            type: 'cc.Size'
                        }
                    });
                }
                else if (finalPropertyType === 'node' && processedValue && typeof processedValue === 'object' && 'uuid' in processedValue) {
                    // 节点引用：使用 dump: { type: 'cc.Node', value: { uuid: '...' } }
                    // 与编辑器 Inspector 中手动赋值的格式一致
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: nodeUuid,
                        path: propertyPath,
                        dump: {
                            type: 'cc.Node',
                            value: processedValue
                        }
                    });
                }
                else if (finalPropertyType === 'component' && typeof processedValue === 'string') {
                    // 特殊处理组件引用：通过节点UUID找到组件的__id__
                    const targetNodeUuid = processedValue;
                    console.log(`[ComponentTools] Setting component reference - finding component on node: ${targetNodeUuid}`);
                    // 从当前组件的属性元数据中获取期望的组件类型
                    let expectedComponentType = '';
                    // 获取当前组件的详细信息，包括属性元数据
                    const currentComponentInfo = await this.getComponentInfo(nodeUuid, componentType);
                    if (currentComponentInfo.success && ((_f = (_e = currentComponentInfo.data) === null || _e === void 0 ? void 0 : _e.properties) === null || _f === void 0 ? void 0 : _f[property])) {
                        const propertyMeta = currentComponentInfo.data.properties[property];
                        // 从属性元数据中提取组件类型信息
                        if (propertyMeta && typeof propertyMeta === 'object') {
                            // 检查是否有type字段指示组件类型（跳过 "Unknown" — Cocos 对自定义脚本属性常返回此值）
                            if (propertyMeta.type && propertyMeta.type !== 'Unknown' && propertyMeta.type !== 'unknown') {
                                expectedComponentType = propertyMeta.type;
                            }
                            else if (propertyMeta.ctor) {
                                // 有些属性可能使用ctor字段
                                expectedComponentType = propertyMeta.ctor;
                            }
                            // 如果 type 为 Unknown 或未能确定，从 extends 继承链提取基类类型
                            if (!expectedComponentType && propertyMeta.extends && Array.isArray(propertyMeta.extends)) {
                                // extends 数组从最具体到最通用排列，取第一个有意义的类型
                                for (const extendType of propertyMeta.extends) {
                                    if (extendType.startsWith('cc.') && extendType !== 'cc.Object') {
                                        expectedComponentType = extendType;
                                        break;
                                    }
                                }
                            }
                        }
                    }
                    if (!expectedComponentType) {
                        throw new Error(`Unable to determine required component type for property '${property}' on component '${componentType}'. Property metadata may not contain type information.`);
                    }
                    console.log(`[ComponentTools] Detected required component type: ${expectedComponentType} for property: ${property}`);
                    try {
                        // 获取目标节点的组件信息
                        const targetNodeData = await Editor.Message.request('scene', 'query-node', targetNodeUuid);
                        if (!targetNodeData || !targetNodeData.__comps__) {
                            throw new Error(`Target node ${targetNodeUuid} not found or has no components`);
                        }
                        // 打印目标节点的组件概览
                        console.log(`[ComponentTools] Target node ${targetNodeUuid} has ${targetNodeData.__comps__.length} components:`);
                        targetNodeData.__comps__.forEach((comp, index) => {
                            const sceneId = comp.value && comp.value.uuid && comp.value.uuid.value ? comp.value.uuid.value : 'unknown';
                            console.log(`[ComponentTools] Component ${index}: ${comp.type} (scene_id: ${sceneId})`);
                        });
                        // 查找对应的组件（支持继承匹配：expectedComponentType 可能是基类如 cc.UIRenderer）
                        let targetComponent = null;
                        let componentId = null;
                        let matchedComponentType = ''; // 实际匹配到的组件类型（用于 dump.type）
                        console.log(`[ComponentTools] Searching for component type: ${expectedComponentType} (inheritance-aware)`);
                        for (let i = 0; i < targetNodeData.__comps__.length; i++) {
                            const comp = targetNodeData.__comps__[i];
                            console.log(`[ComponentTools] Checking component ${i}: type=${comp.type}, target=${expectedComponentType}`);
                            // 精确匹配或继承匹配（如 cc.Label 匹配 cc.UIRenderer）
                            if (comp.type === expectedComponentType || isComponentMatch(comp.type, expectedComponentType)) {
                                targetComponent = comp;
                                matchedComponentType = comp.type;
                                console.log(`[ComponentTools] Found matching component at index ${i}: ${comp.type} (expected: ${expectedComponentType})`);
                                // 从组件的value.uuid.value中获取组件在场景中的ID
                                if (comp.value && comp.value.uuid && comp.value.uuid.value) {
                                    componentId = comp.value.uuid.value;
                                }
                                else {
                                    throw new Error(`Unable to extract component ID from component structure`);
                                }
                                break;
                            }
                        }
                        if (!targetComponent) {
                            // 如果没找到，列出可用组件让用户了解，显示场景中的真实ID
                            const availableComponents = targetNodeData.__comps__.map((comp) => {
                                let sceneId = 'unknown';
                                // 从组件的value.uuid.value获取场景ID
                                if (comp.value && comp.value.uuid && comp.value.uuid.value) {
                                    sceneId = comp.value.uuid.value;
                                }
                                return `${comp.type}(scene_id:${sceneId})`;
                            });
                            throw new Error(`Component type '${expectedComponentType}' not found on node ${targetNodeUuid}. Available components: ${availableComponents.join(', ')}`);
                        }
                        console.log(`[ComponentTools] Found component ${matchedComponentType} (expected: ${expectedComponentType}) with scene ID: ${componentId} on node ${targetNodeUuid}`);
                        // 更新期望值为实际的组件ID对象格式，用于后续验证
                        if (componentId) {
                            actualExpectedValue = { uuid: componentId };
                        }
                        // 设置组件引用：使用实际组件类型（如 cc.Label），不是基类（如 cc.UIRenderer）
                        // 与编辑器 Inspector 中手动赋值的格式一致
                        console.log(`[ComponentTools] Setting component ref with type: ${matchedComponentType}, componentId: ${componentId}`);
                        await Editor.Message.request('scene', 'set-property', {
                            uuid: nodeUuid,
                            path: propertyPath,
                            dump: {
                                type: matchedComponentType,
                                value: { uuid: componentId }
                            }
                        });
                    }
                    catch (error) {
                        console.error(`[ComponentTools] Error setting component reference:`, error);
                        throw error;
                    }
                }
                else if (finalPropertyType === 'nodeArray' && Array.isArray(processedValue)) {
                    // 节点数组：需要完整的属性描述符格式（与编辑器 Inspector 一致）
                    // 从属性元数据获取 elementTypeData 作为模板
                    let elemTemplate = {
                        default: null, type: 'cc.Node', readonly: false,
                        visible: true, animatable: true, extends: ['cc.Object']
                    };
                    try {
                        const compInfoForArr = await this.getComponentInfo(nodeUuid, componentType);
                        if (compInfoForArr.success && ((_j = (_h = compInfoForArr.data) === null || _h === void 0 ? void 0 : _h.properties) === null || _j === void 0 ? void 0 : _j[property])) {
                            const metaArr = compInfoForArr.data.properties[property];
                            if (metaArr.elementTypeData) {
                                const _5 = metaArr.elementTypeData, { value: _v, name: _n, path: _p, groups: _g } = _5, rest = __rest(_5, ["value", "name", "path", "groups"]);
                                elemTemplate = Object.assign(Object.assign({}, elemTemplate), rest);
                            }
                        }
                    }
                    catch (_6) { }
                    const nodeArrayDump = processedValue.map((item, idx) => (Object.assign(Object.assign({}, elemTemplate), { value: item, name: String(idx) })));
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: nodeUuid,
                        path: propertyPath,
                        dump: {
                            type: 'cc.Node',
                            isArray: true,
                            value: nodeArrayDump
                        }
                    });
                }
                else if (finalPropertyType === 'componentArray' && Array.isArray(processedValue)) {
                    // 特殊处理组件数组：每个元素是已解析的节点UUID，需要找到对应组件
                    console.log(`[ComponentTools] Setting component array for ${property}`);
                    // 从属性元数据获取期望的组件类型
                    let expectedCompType = '';
                    const compInfo = await this.getComponentInfo(nodeUuid, componentType);
                    if (compInfo.success && ((_l = (_k = compInfo.data) === null || _k === void 0 ? void 0 : _k.properties) === null || _l === void 0 ? void 0 : _l[property])) {
                        const meta = compInfo.data.properties[property];
                        if (meta && typeof meta === 'object') {
                            if (((_m = meta.elementTypeData) === null || _m === void 0 ? void 0 : _m.type) && meta.elementTypeData.type !== 'Unknown')
                                expectedCompType = meta.elementTypeData.type;
                            if (!expectedCompType && meta.type && meta.type !== 'Unknown' && meta.type !== 'Array')
                                expectedCompType = meta.type;
                            if (!expectedCompType && Array.isArray(meta.extends)) {
                                for (const ext of meta.extends) {
                                    if (ext.startsWith('cc.') && ext !== 'cc.Object') {
                                        expectedCompType = ext;
                                        break;
                                    }
                                }
                            }
                        }
                    }
                    // 回退：从属性描述符获取
                    if (!expectedCompType) {
                        try {
                            const rawNodeData2 = await Editor.Message.request('scene', 'query-node', nodeUuid);
                            if (rawNodeData2 === null || rawNodeData2 === void 0 ? void 0 : rawNodeData2.__comps__) {
                                for (let ci = 0; ci < rawNodeData2.__comps__.length; ci++) {
                                    const comp = rawNodeData2.__comps__[ci];
                                    const compType = comp.__type__ || comp.cid || comp.type || '';
                                    if (compType === componentType) {
                                        const desc = this.findPropertyDescriptor(comp, property);
                                        if (desc) {
                                            if ((_o = desc.elementTypeData) === null || _o === void 0 ? void 0 : _o.type)
                                                expectedCompType = desc.elementTypeData.type;
                                            if (!expectedCompType && Array.isArray(desc.value) && desc.value.length > 0 && ((_q = desc.value[0]) === null || _q === void 0 ? void 0 : _q.type)) {
                                                expectedCompType = desc.value[0].type;
                                            }
                                            if (!expectedCompType && ((_r = desc.extends) === null || _r === void 0 ? void 0 : _r.length)) {
                                                for (const ext of desc.extends) {
                                                    if (ext.startsWith('cc.') && ext !== 'cc.Object') {
                                                        expectedCompType = ext;
                                                        break;
                                                    }
                                                }
                                            }
                                        }
                                        break;
                                    }
                                }
                            }
                        }
                        catch (_7) { }
                    }
                    if (!expectedCompType)
                        throw new Error(`Cannot determine component type for array property '${property}'`);
                    console.log(`[ComponentTools] Component array: expected type=${expectedCompType}`);
                    // 从属性元数据获取 elementTypeData 作为模板
                    let compElemTemplate = {
                        default: null, type: expectedCompType, readonly: false,
                        visible: true, animatable: true, extends: ['cc.Component', 'cc.Object']
                    };
                    try {
                        const compInfoForCompArr = await this.getComponentInfo(nodeUuid, componentType);
                        if (compInfoForCompArr.success && ((_t = (_s = compInfoForCompArr.data) === null || _s === void 0 ? void 0 : _s.properties) === null || _t === void 0 ? void 0 : _t[property])) {
                            const metaCompArr = compInfoForCompArr.data.properties[property];
                            if (metaCompArr.elementTypeData) {
                                const _8 = metaCompArr.elementTypeData, { value: _v, name: _n, path: _p, groups: _g } = _8, rest = __rest(_8, ["value", "name", "path", "groups"]);
                                compElemTemplate = Object.assign(Object.assign({}, compElemTemplate), rest);
                            }
                        }
                    }
                    catch (_9) { }
                    const compDumpArr = [];
                    for (const targetUuid of processedValue) {
                        const nd = await Editor.Message.request('scene', 'query-node', targetUuid);
                        if (!(nd === null || nd === void 0 ? void 0 : nd.__comps__))
                            throw new Error(`Node ${targetUuid} not found or has no components`);
                        let found = false;
                        for (const comp of nd.__comps__) {
                            if (comp.type === expectedCompType || isComponentMatch(comp.type, expectedCompType)) {
                                const cid = (_w = (_u = comp.value) === null || _u === void 0 ? void 0 : _u.uuid) === null || _w === void 0 ? void 0 : _w.value;
                                if (!cid)
                                    throw new Error(`Cannot extract component ID from node ${targetUuid}`);
                                compDumpArr.push(Object.assign(Object.assign({}, compElemTemplate), { value: { uuid: cid }, name: String(compDumpArr.length) }));
                                found = true;
                                break;
                            }
                        }
                        if (!found) {
                            const avail = nd.__comps__.map((c) => c.type).join(', ');
                            throw new Error(`'${expectedCompType}' not found on node ${targetUuid}. Available: ${avail}`);
                        }
                    }
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: nodeUuid, path: propertyPath,
                        dump: {
                            type: expectedCompType,
                            isArray: true,
                            value: compDumpArr
                        }
                    });
                    actualExpectedValue = compDumpArr;
                }
                else if (finalPropertyType === 'colorArray' && Array.isArray(processedValue)) {
                    // 特殊处理颜色数组
                    const colorArrayValue = processedValue.map((item) => {
                        if (item && typeof item === 'object' && 'r' in item) {
                            return {
                                r: Math.min(255, Math.max(0, Number(item.r) || 0)),
                                g: Math.min(255, Math.max(0, Number(item.g) || 0)),
                                b: Math.min(255, Math.max(0, Number(item.b) || 0)),
                                a: item.a !== undefined ? Math.min(255, Math.max(0, Number(item.a))) : 255
                            };
                        }
                        else {
                            return { r: 255, g: 255, b: 255, a: 255 };
                        }
                    });
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: nodeUuid,
                        path: propertyPath,
                        dump: {
                            value: colorArrayValue,
                            type: 'cc.Color'
                        }
                    });
                }
                else if ((finalPropertyType === 'vec2Array' || finalPropertyType === 'vec3Array') && Array.isArray(processedValue)) {
                    // 结构体数组（Vec2[]/Vec3[]）：需要 isArray + 元素类型信息
                    const vecType = finalPropertyType === 'vec2Array' ? 'cc.Vec2' : 'cc.Vec3';
                    const vecArrayDump = processedValue.map((item, idx) => ({
                        type: vecType,
                        readonly: false,
                        visible: true,
                        value: item,
                        name: String(idx)
                    }));
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: nodeUuid,
                        path: propertyPath,
                        dump: {
                            type: vecType,
                            isArray: true,
                            value: vecArrayDump
                        }
                    });
                }
                else {
                    // Normal property setting for non-asset properties
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: nodeUuid,
                        path: propertyPath,
                        dump: { value: processedValue }
                    });
                }
                // Step 5: 等待Editor完成更新，然后验证设置结果
                await new Promise(resolve => setTimeout(resolve, 200)); // 等待200ms让Editor完成更新
                const verification = await this.verifyPropertyChange(nodeUuid, componentType, property, originalValue, actualExpectedValue);
                // Detect UITransform size change after spriteFrame assignment
                let sizeChangeInfo = undefined;
                if (isSpriteFrameProperty && sizeBeforeSpriteFrame) {
                    try {
                        const afterNodeData = await Editor.Message.request('scene', 'query-node', nodeUuid);
                        if (afterNodeData === null || afterNodeData === void 0 ? void 0 : afterNodeData.__comps__) {
                            for (let i = 0; i < afterNodeData.__comps__.length; i++) {
                                const comp = afterNodeData.__comps__[i];
                                const compType = comp.__type__ || comp.cid || comp.type || '';
                                if (compType === 'cc.UITransform') {
                                    const compValue = comp.value || comp;
                                    const wProp = compValue.width || ((_y = (_x = compValue._contentSize) === null || _x === void 0 ? void 0 : _x.value) === null || _y === void 0 ? void 0 : _y.width);
                                    const hProp = compValue.height || ((_0 = (_z = compValue._contentSize) === null || _z === void 0 ? void 0 : _z.value) === null || _0 === void 0 ? void 0 : _0.height);
                                    const w = typeof wProp === 'object' ? wProp.value : wProp;
                                    const h = typeof hProp === 'object' ? hProp.value : hProp;
                                    if (w !== undefined && h !== undefined) {
                                        const sizeAfter = { width: Number(w), height: Number(h) };
                                        const changed = sizeAfter.width !== sizeBeforeSpriteFrame.width ||
                                            sizeAfter.height !== sizeBeforeSpriteFrame.height;
                                        sizeChangeInfo = {
                                            sizeBefore: sizeBeforeSpriteFrame,
                                            sizeAfter,
                                            sizeChanged: changed
                                        };
                                    }
                                    break;
                                }
                            }
                        }
                    }
                    catch (_10) { }
                }
                let message = `Successfully set ${componentType}.${property}`;
                if (sizeChangeInfo === null || sizeChangeInfo === void 0 ? void 0 : sizeChangeInfo.sizeChanged) {
                    message += `. ⚠ Node size changed from ${sizeChangeInfo.sizeBefore.width}x${sizeChangeInfo.sizeBefore.height} to ${sizeChangeInfo.sizeAfter.width}x${sizeChangeInfo.sizeAfter.height} (sprite auto-resize). Use cocos_component(action:"set_property", componentType:"cc.UITransform", property:"contentSize", value:{width:W,height:H}, propertyType:"size") to restore desired size.`;
                }
                resolve({
                    success: true,
                    message,
                    data: Object.assign({ nodeUuid,
                        componentType,
                        property, actualValue: verification.actualValue, changeVerified: verification.verified }, (sizeChangeInfo ? { sizeChangeInfo } : {}))
                });
            }
            catch (error) {
                console.error(`[ComponentTools] Error setting property:`, error);
                resolve({
                    success: false,
                    error: `Failed to set property: ${error.message}`,
                    instruction: (0, param_validator_1.guideHint)('component', 'set_property')
                });
            }
        });
    }
    async getAvailableComponents(category = 'all') {
        const componentCategories = {
            renderer: ['cc.Sprite', 'cc.Label', 'cc.RichText', 'cc.Mask', 'cc.Graphics'],
            ui: ['cc.Button', 'cc.Toggle', 'cc.Slider', 'cc.ScrollView', 'cc.EditBox', 'cc.ProgressBar'],
            physics: ['cc.RigidBody2D', 'cc.BoxCollider2D', 'cc.CircleCollider2D', 'cc.PolygonCollider2D'],
            animation: ['cc.Animation', 'cc.AnimationClip', 'cc.SkeletalAnimation'],
            audio: ['cc.AudioSource'],
            layout: ['cc.Layout', 'cc.Widget', 'cc.PageView', 'cc.PageViewIndicator'],
            effects: ['cc.MotionStreak', 'cc.ParticleSystem2D'],
            camera: ['cc.Camera'],
            light: ['cc.Light', 'cc.DirectionalLight', 'cc.PointLight', 'cc.SpotLight']
        };
        let components = [];
        if (category === 'all') {
            for (const cat in componentCategories) {
                components = components.concat(componentCategories[cat]);
            }
        }
        else if (componentCategories[category]) {
            components = componentCategories[category];
        }
        return {
            success: true,
            data: {
                category: category,
                components: components
            }
        };
    }
    /**
     * 从组件数据中查找属性的完整描述对象（包含 type, extends 等元数据）
     */
    findPropertyDescriptor(component, propertyName) {
        // 从 properties 中查找
        if (component.properties && typeof component.properties === 'object') {
            // 检查 properties.value 结构
            if (component.properties.value && typeof component.properties.value === 'object') {
                const prop = component.properties.value[propertyName];
                if (prop && typeof prop === 'object')
                    return prop;
            }
            // 直接从 properties 查找
            const prop = component.properties[propertyName];
            if (prop && typeof prop === 'object')
                return prop;
        }
        // 直接属性
        const directProp = component[propertyName];
        if (directProp && typeof directProp === 'object' && 'type' in directProp)
            return directProp;
        return null;
    }
    isValidPropertyDescriptor(propData) {
        // 检查是否是有效的属性描述对象
        if (typeof propData !== 'object' || propData === null) {
            return false;
        }
        try {
            const keys = Object.keys(propData);
            // 避免遍历简单的数值对象（如 {width: 200, height: 150}）
            const isSimpleValueObject = keys.every(key => {
                const value = propData[key];
                return typeof value === 'number' || typeof value === 'string' || typeof value === 'boolean';
            });
            if (isSimpleValueObject) {
                return false;
            }
            // 检查是否包含属性描述符的特征字段，不使用'in'操作符
            const hasName = keys.includes('name');
            const hasValue = keys.includes('value');
            const hasType = keys.includes('type');
            const hasDisplayName = keys.includes('displayName');
            const hasReadonly = keys.includes('readonly');
            // 必须包含name或value字段，且通常还有type字段
            const hasValidStructure = (hasName || hasValue) && (hasType || hasDisplayName || hasReadonly);
            // 额外检查：如果有default字段且结构复杂，避免深度遍历
            if (keys.includes('default') && propData.default && typeof propData.default === 'object') {
                const defaultKeys = Object.keys(propData.default);
                if (defaultKeys.includes('value') && typeof propData.default.value === 'object') {
                    // 这种情况下，我们只返回顶层属性，不深入遍历default.value
                    return hasValidStructure;
                }
            }
            return hasValidStructure;
        }
        catch (error) {
            console.warn(`[isValidPropertyDescriptor] Error checking property descriptor:`, error);
            return false;
        }
    }
    analyzeProperty(component, propertyName) {
        var _a, _b, _c, _d, _e;
        // 从复杂的组件结构中提取可用属性
        const availableProperties = [];
        let propertyValue = undefined;
        let propertyExists = false;
        // 尝试多种方式查找属性：
        // 1. 直接属性访问
        if (Object.prototype.hasOwnProperty.call(component, propertyName)) {
            propertyValue = component[propertyName];
            propertyExists = true;
        }
        // 2. 从嵌套结构中查找 (如从测试数据看到的复杂结构)
        if (!propertyExists && component.properties && typeof component.properties === 'object') {
            // 首先检查properties.value是否存在（这是我们在getComponents中看到的结构）
            if (component.properties.value && typeof component.properties.value === 'object') {
                const valueObj = component.properties.value;
                for (const [key, propData] of Object.entries(valueObj)) {
                    // 检查propData是否是一个有效的属性描述对象
                    // 确保propData是对象且包含预期的属性结构
                    if (this.isValidPropertyDescriptor(propData)) {
                        const propInfo = propData;
                        availableProperties.push(key);
                        if (key === propertyName) {
                            // 优先使用value属性，如果没有则使用propData本身
                            try {
                                const propKeys = Object.keys(propInfo);
                                propertyValue = propKeys.includes('value') ? propInfo.value : propInfo;
                            }
                            catch (error) {
                                // 如果检查失败，直接使用propInfo
                                propertyValue = propInfo;
                            }
                            propertyExists = true;
                        }
                    }
                }
            }
            else {
                // 备用方案：直接从properties查找
                for (const [key, propData] of Object.entries(component.properties)) {
                    if (this.isValidPropertyDescriptor(propData)) {
                        const propInfo = propData;
                        availableProperties.push(key);
                        if (key === propertyName) {
                            // 优先使用value属性，如果没有则使用propData本身
                            try {
                                const propKeys = Object.keys(propInfo);
                                propertyValue = propKeys.includes('value') ? propInfo.value : propInfo;
                            }
                            catch (error) {
                                // 如果检查失败，直接使用propInfo
                                propertyValue = propInfo;
                            }
                            propertyExists = true;
                        }
                    }
                }
            }
        }
        // 3. 从直接属性中提取简单属性名
        if (availableProperties.length === 0) {
            for (const key of Object.keys(component)) {
                if (!key.startsWith('_') && !['__type__', 'cid', 'node', 'uuid', 'name', 'enabled', 'type', 'readonly', 'visible'].includes(key)) {
                    availableProperties.push(key);
                }
            }
        }
        if (!propertyExists) {
            return {
                exists: false,
                type: 'unknown',
                availableProperties,
                originalValue: undefined
            };
        }
        let type = 'unknown';
        // 优先使用属性元数据中的 type 字段来判断类型
        // 属性描述对象中的 type 字段精确指示了属性的实际类型
        let metadataType = '';
        let metadataExtends = [];
        try {
            // 从属性描述中获取元数据类型
            const propDescriptor = this.findPropertyDescriptor(component, propertyName);
            if (propDescriptor && propDescriptor.type) {
                metadataType = propDescriptor.type;
            }
            if (propDescriptor && propDescriptor.extends && Array.isArray(propDescriptor.extends)) {
                metadataExtends = propDescriptor.extends;
            }
        }
        catch (e) {
            // 忽略元数据查找错误，回退到值检测
        }
        // 已知的组件类型列表（继承自 cc.Component 的类型）
        const knownComponentTypes = [
            'cc.Label', 'cc.Sprite', 'cc.Button', 'cc.Widget', 'cc.Layout',
            'cc.RichText', 'cc.EditBox', 'cc.ScrollView', 'cc.ProgressBar',
            'cc.Toggle', 'cc.Slider', 'cc.ScrollBar', 'cc.PageView',
            'cc.Animation', 'cc.Camera', 'cc.Canvas', 'cc.UITransform',
            'cc.UIOpacity', 'cc.Mask', 'cc.Graphics', 'cc.AudioSource',
            'cc.SkeletalAnimation', 'cc.ParticleSystem2D', 'cc.VideoPlayer',
            'cc.RigidBody2D', 'cc.BoxCollider2D', 'cc.CircleCollider2D',
        ];
        // 已知的资源类型
        const knownAssetTypes = [
            'cc.SpriteFrame', 'cc.Texture2D', 'cc.Material', 'cc.Font',
            'cc.AudioClip', 'cc.Prefab', 'cc.SpriteAtlas', 'cc.Script',
            'cc.JsonAsset', 'cc.TextAsset', 'cc.AnimationClip',
        ];
        // 根据元数据类型映射
        if (metadataType) {
            if (metadataType === 'cc.Node') {
                type = 'node';
            }
            else if (knownComponentTypes.includes(metadataType) ||
                metadataExtends.includes('cc.Component') ||
                metadataExtends.includes('cc.UIRenderer') ||
                metadataExtends.includes('cc.Renderer')) {
                type = 'component';
            }
            else if (knownAssetTypes.includes(metadataType) ||
                metadataExtends.includes('cc.Asset')) {
                // 细分资源类型
                if (metadataType === 'cc.SpriteFrame')
                    type = 'spriteFrame';
                else if (metadataType === 'cc.Prefab')
                    type = 'prefab';
                else
                    type = 'asset';
            }
            else if (metadataType === 'cc.Color') {
                type = 'color';
            }
            else if (metadataType === 'cc.Vec3') {
                type = 'vec3';
            }
            else if (metadataType === 'cc.Vec2') {
                type = 'vec2';
            }
            else if (metadataType === 'cc.Size') {
                type = 'size';
            }
            else if (metadataType === 'Number') {
                type = 'number';
            }
            else if (metadataType === 'String') {
                type = 'string';
            }
            else if (metadataType === 'Boolean') {
                type = 'boolean';
            }
            else if (metadataType === 'Enum') {
                type = 'number'; // enum 作为数值处理
            }
        }
        // Array upgrade: if metadata determined a scalar type but value is array, upgrade to array type
        if (type !== 'unknown' && Array.isArray(propertyValue)) {
            if (type === 'node')
                type = 'nodeArray';
            else if (type === 'component')
                type = 'componentArray';
            else if (type === 'vec2')
                type = 'vec2Array';
            else if (type === 'vec3')
                type = 'vec3Array';
            else if (type === 'color')
                type = 'colorArray';
        }
        // 如果元数据未能确定类型，回退到值推断
        if (type === 'unknown') {
            // 智能类型检测
            if (Array.isArray(propertyValue)) {
                // 优先从元数据判断元素类型
                let elementType = '';
                try {
                    const desc = this.findPropertyDescriptor(component, propertyName);
                    if (desc) {
                        if ((_a = desc.elementTypeData) === null || _a === void 0 ? void 0 : _a.type)
                            elementType = desc.elementTypeData.type;
                        if (!elementType && Array.isArray(desc.value) && desc.value.length > 0 && ((_b = desc.value[0]) === null || _b === void 0 ? void 0 : _b.type)) {
                            elementType = desc.value[0].type;
                        }
                        if (!elementType && ((_c = desc.extends) === null || _c === void 0 ? void 0 : _c.length)) {
                            for (const ext of desc.extends) {
                                if (ext.startsWith('cc.') && ext !== 'cc.Object') {
                                    elementType = ext;
                                    break;
                                }
                            }
                        }
                    }
                }
                catch (_f) { }
                if (elementType === 'cc.Node')
                    type = 'nodeArray';
                else if (elementType && (knownComponentTypes.includes(elementType) || COMPONENT_PARENTS[elementType]
                    || elementType === 'cc.Component' || elementType === 'cc.UIRenderer' || elementType === 'cc.Renderer'))
                    type = 'componentArray';
                else if (elementType === 'cc.Color')
                    type = 'colorArray';
                else if (elementType === 'cc.Vec2')
                    type = 'vec2Array';
                else if (elementType === 'cc.Vec3')
                    type = 'vec3Array';
                else if (elementType === 'Number')
                    type = 'numberArray';
                else if (elementType === 'String')
                    type = 'stringArray';
                else {
                    // 回退: 先检查数组元素结构，再用属性名启发式
                    const firstElem = propertyValue.length > 0 ? ((_e = (_d = propertyValue[0]) === null || _d === void 0 ? void 0 : _d.value) !== null && _e !== void 0 ? _e : propertyValue[0]) : null;
                    if (firstElem && typeof firstElem === 'object') {
                        const ek = Object.keys(firstElem);
                        if (ek.includes('x') && ek.includes('y') && !ek.includes('z'))
                            type = 'vec2Array';
                        else if (ek.includes('x') && ek.includes('y') && ek.includes('z'))
                            type = 'vec3Array';
                        else if (ek.includes('r') && ek.includes('g') && ek.includes('b'))
                            type = 'colorArray';
                    }
                    if (type === 'unknown') {
                        const ln = propertyName.toLowerCase();
                        if (ln.includes('node') || ln.includes('target'))
                            type = 'nodeArray';
                        else if (ln.includes('color'))
                            type = 'colorArray';
                        else if (ln.includes('point') || ln.includes('vert'))
                            type = 'vec2Array';
                        else
                            type = 'array';
                    }
                }
            }
            else if (typeof propertyValue === 'string') {
                if (['spriteFrame', 'texture', 'material', 'font', 'clip', 'prefab'].includes(propertyName.toLowerCase())) {
                    type = 'asset';
                }
                else {
                    type = 'string';
                }
            }
            else if (typeof propertyValue === 'number') {
                type = 'number';
            }
            else if (typeof propertyValue === 'boolean') {
                type = 'boolean';
            }
            else if (propertyValue && typeof propertyValue === 'object') {
                try {
                    const keys = Object.keys(propertyValue);
                    if (keys.includes('r') && keys.includes('g') && keys.includes('b')) {
                        type = 'color';
                    }
                    else if (keys.includes('x') && keys.includes('y')) {
                        type = propertyValue.z !== undefined ? 'vec3' : 'vec2';
                    }
                    else if (keys.includes('width') && keys.includes('height')) {
                        type = 'size';
                    }
                    else if (keys.includes('uuid') || keys.includes('__uuid__')) {
                        if (propertyName.toLowerCase().includes('node') ||
                            propertyName.toLowerCase().includes('target') ||
                            keys.includes('__id__')) {
                            type = 'node';
                        }
                        else {
                            type = 'asset';
                        }
                    }
                    else if (keys.includes('__id__')) {
                        type = 'node';
                    }
                    else {
                        type = 'object';
                    }
                }
                catch (error) {
                    console.warn('[ComponentTools] Invalid property value.');
                    type = 'object';
                }
            }
            else if (propertyValue === null || propertyValue === undefined) {
                if (['spriteFrame', 'texture', 'material', 'font', 'clip', 'prefab'].includes(propertyName.toLowerCase())) {
                    type = 'asset';
                }
                else if (propertyName.toLowerCase().includes('node') ||
                    propertyName.toLowerCase().includes('target')) {
                    type = 'node';
                }
                else if (propertyName.toLowerCase().includes('component')) {
                    type = 'component';
                }
                else {
                    type = 'unknown';
                }
            }
        }
        return {
            exists: true,
            type,
            availableProperties,
            originalValue: propertyValue
        };
    }
    parseColorString(colorStr) {
        const str = colorStr.trim();
        // 只支持十六进制格式 #RRGGBB 或 #RRGGBBAA
        if (str.startsWith('#')) {
            if (str.length === 7) { // #RRGGBB
                const r = parseInt(str.substring(1, 3), 16);
                const g = parseInt(str.substring(3, 5), 16);
                const b = parseInt(str.substring(5, 7), 16);
                return { r, g, b, a: 255 };
            }
            else if (str.length === 9) { // #RRGGBBAA
                const r = parseInt(str.substring(1, 3), 16);
                const g = parseInt(str.substring(3, 5), 16);
                const b = parseInt(str.substring(5, 7), 16);
                const a = parseInt(str.substring(7, 9), 16);
                return { r, g, b, a };
            }
        }
        // 如果不是有效的十六进制格式，返回错误提示
        throw new Error(`Invalid color format: "${colorStr}". Only hexadecimal format is supported (e.g., "#FF0000" or "#FF0000FF")`);
    }
    async verifyPropertyChange(nodeUuid, componentType, property, originalValue, expectedValue) {
        var _a, _b;
        try {
            // 重新获取组件信息进行验证
            const componentInfo = await this.getComponentInfo(nodeUuid, componentType);
            if (componentInfo.success && componentInfo.data) {
                const propertyData = (_a = componentInfo.data.properties) === null || _a === void 0 ? void 0 : _a[property];
                // 从属性数据中提取实际值
                let actualValue = propertyData;
                if (propertyData && typeof propertyData === 'object' && 'value' in propertyData) {
                    actualValue = propertyData.value;
                }
                // 修复验证逻辑：检查实际值是否匹配期望值
                let verified = false;
                if (typeof expectedValue === 'object' && expectedValue !== null && 'uuid' in expectedValue) {
                    // 对于引用类型（节点/组件/资源），比较UUID
                    const actualUuid = actualValue && typeof actualValue === 'object' && 'uuid' in actualValue ? actualValue.uuid : '';
                    const expectedUuid = expectedValue.uuid || '';
                    verified = actualUuid === expectedUuid && expectedUuid !== '';
                    console.log(`  - Expected UUID: "${expectedUuid}"`);
                    console.log(`  - Actual UUID: "${actualUuid}"`);
                    console.log(`  - UUID match: ${actualUuid === expectedUuid}`);
                    console.log(`  - UUID not empty: ${expectedUuid !== ''}`);
                    console.log(`  - Final verified: ${verified}`);
                }
                else {
                    // 对于其他类型，直接比较值
                    if (typeof actualValue === typeof expectedValue) {
                        if (typeof actualValue === 'object' && actualValue !== null && expectedValue !== null) {
                            // 对象类型的深度比较
                            verified = JSON.stringify(actualValue) === JSON.stringify(expectedValue);
                            console.log(`  - Object comparison (JSON): ${verified}`);
                        }
                        else {
                            // 基本类型的直接比较
                            verified = actualValue === expectedValue;
                            console.log(`  - Direct comparison: ${verified}`);
                        }
                    }
                    else {
                        // 类型不匹配时的特殊处理（如数字和字符串）
                        const stringMatch = String(actualValue) === String(expectedValue);
                        const numberMatch = Number(actualValue) === Number(expectedValue);
                        verified = stringMatch || numberMatch;
                        console.log(`  - String match: ${stringMatch}`);
                        console.log(`  - Number match: ${numberMatch}`);
                        console.log(`  - Type mismatch verified: ${verified}`);
                    }
                }
                const result = {
                    verified,
                    actualValue,
                    fullData: {
                        // 只返回修改的属性信息，不返回完整组件数据
                        modifiedProperty: {
                            name: property,
                            before: originalValue,
                            expected: expectedValue,
                            actual: actualValue,
                            verified,
                            propertyMetadata: propertyData // 只包含这个属性的元数据
                        },
                        // 简化的组件信息
                        componentSummary: {
                            nodeUuid,
                            componentType,
                            totalProperties: Object.keys(((_b = componentInfo.data) === null || _b === void 0 ? void 0 : _b.properties) || {}).length
                        }
                    }
                };
                return result;
            }
        }
        catch (error) {
            console.error('[verifyPropertyChange] Verification failed with error:', error);
            console.error('[verifyPropertyChange] Error stack:', error instanceof Error ? error.stack : 'No stack trace');
        }
        return {
            verified: false,
            actualValue: undefined,
            fullData: null
        };
    }
    /**
     * 检测是否为节点属性，如果是则重定向到对应的节点方法
     */
    async checkAndRedirectNodeProperties(args) {
        const { nodeUuid, componentType, property, value } = args;
        // 检测是否为节点基础属性（应该使用 set_node_property）
        const nodeBasicProperties = [
            'name', 'active', 'layer', 'mobility', 'parent', 'children', 'hideFlags'
        ];
        // 检测是否为节点变换属性（应该使用 set_node_transform）
        const nodeTransformProperties = [
            'position', 'rotation', 'scale', 'eulerAngles', 'angle'
        ];
        // Detect attempts to set cc.Node properties (common mistake)
        if (componentType === 'cc.Node' || componentType === 'Node') {
            if (nodeBasicProperties.includes(property)) {
                return {
                    success: false,
                    error: `Property '${property}' is a node basic property, not a component property`,
                    instruction: `Please use set_node_property method to set node properties: set_node_property(uuid="${nodeUuid}", property="${property}", value=${JSON.stringify(value)})`
                };
            }
            else if (nodeTransformProperties.includes(property)) {
                return {
                    success: false,
                    error: `Property '${property}' is a node transform property, not a component property`,
                    instruction: `Please use set_node_transform method to set transform properties: set_node_transform(uuid="${nodeUuid}", ${property}=${JSON.stringify(value)})`
                };
            }
        }
        // Detect common incorrect usage
        if (nodeBasicProperties.includes(property) || nodeTransformProperties.includes(property)) {
            const methodName = nodeTransformProperties.includes(property) ? 'set_node_transform' : 'set_node_property';
            return {
                success: false,
                error: `Property '${property}' is a node property, not a component property`,
                instruction: `Property '${property}' should be set using ${methodName} method, not set_component_property. Please use: ${methodName}(uuid="${nodeUuid}", ${nodeTransformProperties.includes(property) ? property : `property="${property}"`}=${JSON.stringify(value)})`
            };
        }
        return null; // 不是节点属性，继续正常处理
    }
    /**
     * 生成组件建议信息
     */
    generateComponentSuggestion(requestedType, availableTypes, property) {
        // 检查是否存在相似的组件类型
        const similarTypes = availableTypes.filter(type => type.toLowerCase().includes(requestedType.toLowerCase()) ||
            requestedType.toLowerCase().includes(type.toLowerCase()));
        let instruction = '';
        if (similarTypes.length > 0) {
            instruction += `\n\n🔍 Found similar components: ${similarTypes.join(', ')}`;
            instruction += `\n💡 Suggestion: Perhaps you meant to set the '${similarTypes[0]}' component?`;
        }
        // Recommend possible components based on property name
        const propertyToComponentMap = {
            'string': ['cc.Label', 'cc.RichText', 'cc.EditBox'],
            'text': ['cc.Label', 'cc.RichText'],
            'fontSize': ['cc.Label', 'cc.RichText'],
            'spriteFrame': ['cc.Sprite'],
            'color': ['cc.Label', 'cc.Sprite', 'cc.Graphics'],
            'normalColor': ['cc.Button'],
            'pressedColor': ['cc.Button'],
            'target': ['cc.Button'],
            'contentSize': ['cc.UITransform'],
            'anchorPoint': ['cc.UITransform']
        };
        const recommendedComponents = propertyToComponentMap[property] || [];
        const availableRecommended = recommendedComponents.filter(comp => availableTypes.includes(comp));
        if (availableRecommended.length > 0) {
            instruction += `\n\n🎯 Based on property '${property}', recommended components: ${availableRecommended.join(', ')}`;
        }
        // Provide operation suggestions
        instruction += `\n\n📋 Suggested Actions:`;
        instruction += `\n1. Use get_components(nodeUuid="${requestedType.includes('uuid') ? 'YOUR_NODE_UUID' : 'nodeUuid'}") to view all components on the node`;
        instruction += `\n2. If you need to add a component, use add_component(nodeUuid="...", componentType="${requestedType}")`;
        instruction += `\n3. Verify that the component type name is correct (case-sensitive)`;
        return instruction;
    }
    /**
     * 配置按钮点击事件 - 统一接口支持添加、移除和清空操作
     */
    async configureClickEvent(args) {
        return new Promise(async (resolve) => {
            var _a, _b, _c, _d, _e, _f, _h, _j;
            try {
                const { nodeUuid, operation = 'add', targetNodeUuid, componentName, handlerName, customEventData, eventIndex } = args;
                // Support multiple event-bearing components: Button, Slider, Toggle
                const eventComponentType = args.eventComponentType || 'cc.Button';
                const eventsPropertyName = args.eventsPropertyName || 'clickEvents';
                let handlerWarning = null;
                // 重新获取最新的组件状态，确保数据同步
                const refreshedComponents = await this.getComponents(nodeUuid);
                if (!refreshedComponents.success || !((_a = refreshedComponents.data) === null || _a === void 0 ? void 0 : _a.components)) {
                    resolve({ success: false, error: `${eventComponentType} node not found or has no components` });
                    return;
                }
                const buttonComponent = refreshedComponents.data.components.find((comp) => comp.type === eventComponentType);
                if (!buttonComponent) {
                    resolve({ success: false, error: `Node does not have a ${eventComponentType} component. Available: ${refreshedComponents.data.components.map((c) => c.type).join(', ')}` });
                    return;
                }
                // 获取当前的事件数组，确保使用最新数据
                let currentClickEvents = [];
                if (buttonComponent.properties[eventsPropertyName] && buttonComponent.properties[eventsPropertyName].value) {
                    currentClickEvents = Array.isArray(buttonComponent.properties[eventsPropertyName].value)
                        ? buttonComponent.properties[eventsPropertyName].value
                        : [];
                }
                console.log(`Current ${eventsPropertyName} count: ${currentClickEvents.length}, operation: ${operation}`);
                const previousEventCount = currentClickEvents.length;
                let updatedClickEvents = [];
                let message = '';
                switch (operation) {
                    case 'modify':
                        // 修改现有事件
                        if (eventIndex === undefined || eventIndex < 0 || eventIndex >= currentClickEvents.length) {
                            resolve({
                                success: false,
                                error: `Invalid event index ${eventIndex}. Available indices: 0-${currentClickEvents.length - 1}`
                            });
                            return;
                        }
                        // 根据编辑器的行为优化：深拷贝事件数据以避免直接修改引用
                        updatedClickEvents = [...currentClickEvents];
                        // 深拷贝要修改的事件，避免修改原始数据
                        const existingEvent = JSON.parse(JSON.stringify(currentClickEvents[eventIndex]));
                        // 如果要修改目标节点或组件，需要完整验证
                        if (targetNodeUuid !== undefined || componentName !== undefined) {
                            // 确定要验证的节点和组件
                            const nodeToVerify = targetNodeUuid || existingEvent.value.target.value.uuid;
                            const compToVerify = componentName || existingEvent.value._componentId.value;
                            // 1. 首先验证节点是否存在
                            if (targetNodeUuid !== undefined) {
                                const verifyNodeComponents = await this.getComponents(targetNodeUuid);
                                if (!verifyNodeComponents.success || !((_b = verifyNodeComponents.data) === null || _b === void 0 ? void 0 : _b.components)) {
                                    resolve({
                                        success: false,
                                        error: `Target node '${targetNodeUuid}' not found or has no components`
                                    });
                                    return;
                                }
                                // 2. 如果同时要修改组件，验证组件是否存在
                                if (componentName !== undefined) {
                                    const verifyTargetComponent = verifyNodeComponents.data.components.find((comp) => comp.type === componentName ||
                                        (comp.properties && comp.properties._name && comp.properties._name.value === componentName));
                                    if (!verifyTargetComponent) {
                                        resolve({
                                            success: false,
                                            error: `Component '${componentName}' not found on target node. Available components: ${verifyNodeComponents.data.components.map((c) => c.type).join(', ')}`
                                        });
                                        return;
                                    }
                                }
                            }
                            // 3. 验证 handler 方法是否存在
                            // query-component-function-of-node key 是显示名，不是 CID
                            if (handlerName !== undefined && nodeToVerify && compToVerify) {
                                try {
                                    const componentFunctions = await Editor.Message.request('scene', 'query-component-function-of-node', nodeToVerify);
                                    let handlerFound = false;
                                    let availableMethods = [];
                                    // 对于 script CID，需要解析出显示名
                                    let compDisplayLabel = compToVerify;
                                    if (!compToVerify.startsWith('cc.') && nodeToVerify) {
                                        const compList = await this.getComponents(nodeToVerify);
                                        if (compList.success && ((_c = compList.data) === null || _c === void 0 ? void 0 : _c.components)) {
                                            const found = compList.data.components.find((c) => c.type === compToVerify);
                                            if (found) {
                                                const nm = ((_e = (_d = found.properties) === null || _d === void 0 ? void 0 : _d.name) === null || _e === void 0 ? void 0 : _e.value) || '';
                                                const m = nm.match(/<([^>]+)>/);
                                                if (m)
                                                    compDisplayLabel = m[1];
                                            }
                                        }
                                    }
                                    if (componentFunctions && typeof componentFunctions === 'object' && !Array.isArray(componentFunctions)) {
                                        const lookupKeys = [compDisplayLabel, compToVerify];
                                        for (const key of lookupKeys) {
                                            const funcs = componentFunctions[key];
                                            if (funcs && Array.isArray(funcs)) {
                                                availableMethods = funcs;
                                                handlerFound = availableMethods.includes(handlerName);
                                                break;
                                            }
                                        }
                                    }
                                    if (!handlerFound) {
                                        const methodsHint = availableMethods.length > 0
                                            ? `Available methods: [${availableMethods.join(', ')}]`
                                            : `Could not query available methods.`;
                                        handlerWarning = `Handler '${handlerName}' not found in '${compDisplayLabel}'. ${methodsHint}`;
                                    }
                                }
                                catch (err) {
                                    console.error('Failed to verify handler for modify operation:', err);
                                }
                            }
                        }
                        // 更新指定的属性
                        if (targetNodeUuid !== undefined) {
                            existingEvent.value.target.value.uuid = targetNodeUuid;
                        }
                        if (componentName !== undefined) {
                            existingEvent.value._componentId.value = componentName;
                        }
                        if (handlerName !== undefined) {
                            existingEvent.value.handler.value = handlerName;
                        }
                        if (customEventData !== undefined) {
                            existingEvent.value.customEventData.value = customEventData;
                        }
                        // 将修改后的事件放回数组
                        updatedClickEvents[eventIndex] = existingEvent;
                        message = `Click event at index ${eventIndex} modified successfully`;
                        break;
                    case 'add':
                        // Validate required params for add operation
                        if (!targetNodeUuid) {
                            resolve({ success: false, error: 'Missing required parameter "targetNode" for click_event add operation. Specify the node that has the callback handler.' });
                            return;
                        }
                        if (!componentName) {
                            resolve({ success: false, error: 'Missing required parameter "componentName" for click_event add operation. Specify the script/component class name on the target node (e.g. "MainMenuController").' });
                            return;
                        }
                        if (!handlerName) {
                            resolve({ success: false, error: 'Missing required parameter "handlerName" for click_event add operation. Specify the callback method name (e.g. "onStartClick").' });
                            return;
                        }
                        // 验证目标节点和组件是否存在
                        const targetComponents = await this.getComponents(targetNodeUuid);
                        if (!targetComponents.success || !((_f = targetComponents.data) === null || _f === void 0 ? void 0 : _f.components)) {
                            resolve({ success: false, error: 'Target node not found or has no components' });
                            return;
                        }
                        // 支持 built-in 组件类型 (cc.Button) 和脚本 CID
                        const targetComponent = targetComponents.data.components.find((comp) => comp.type === componentName ||
                            (comp.properties && comp.properties._name && comp.properties._name.value === componentName));
                        if (!targetComponent) {
                            resolve({
                                success: false,
                                error: `Component '${componentName}' not found on target node. Available components: ${targetComponents.data.components.map((c) => c.type).join(', ')}`
                            });
                            return;
                        }
                        // 获取组件显示名
                        // built-in: "cc.Button" → displayName = "cc.Button"
                        // script: name 属性格式 "NodeName<ClassName>" → displayName = "ClassName"
                        let componentDisplayName = componentName; // 默认就是传入的名称
                        if (targetComponent && !componentName.startsWith('cc.')) {
                            const compNameVal = ((_j = (_h = targetComponent.properties) === null || _h === void 0 ? void 0 : _h.name) === null || _j === void 0 ? void 0 : _j.value) || '';
                            const nameMatch = compNameVal.match(/<([^>]+)>/);
                            if (nameMatch) {
                                componentDisplayName = nameMatch[1];
                            }
                        }
                        // 验证 handler 方法是否存在于目标组件中
                        // query-component-function-of-node 返回格式:
                        //   { "cc.Button": ["destroy","schedule",...], "TestController": ["schedule",...] }
                        // key 是组件显示名 (built-in: "cc.Button", script: 类名), 不是 CID
                        if (handlerName) {
                            try {
                                const componentFunctions = await Editor.Message.request('scene', 'query-component-function-of-node', targetNodeUuid);
                                let handlerFound = false;
                                let availableMethods = [];
                                if (componentFunctions && typeof componentFunctions === 'object' && !Array.isArray(componentFunctions)) {
                                    // 用 componentDisplayName (如 "TestController"、"cc.Button") 查找
                                    // 同时用 componentName (CID) 作为 fallback
                                    const lookupKeys = [componentDisplayName, componentName];
                                    for (const key of lookupKeys) {
                                        const funcs = componentFunctions[key];
                                        if (funcs && Array.isArray(funcs)) {
                                            availableMethods = funcs;
                                            handlerFound = availableMethods.includes(handlerName);
                                            break;
                                        }
                                    }
                                }
                                if (!handlerFound) {
                                    const methodsHint = availableMethods.length > 0
                                        ? `Available methods in '${componentDisplayName}': [${availableMethods.join(', ')}]`
                                        : `Could not query available methods for '${componentDisplayName}'.`;
                                    handlerWarning = `Handler '${handlerName}' was not found in '${componentDisplayName}'. ${methodsHint}`;
                                }
                            }
                            catch (err) {
                                handlerWarning = `Failed to query component functions: ${err.message}`;
                            }
                        }
                        // 构建符合 Cocos Creator 编辑器格式的点击事件配置
                        // 严格对照编辑器消息日志: path 为 __comps__.{buttonIndex}.clickEvents.{eventIndex}
                        // _componentId 支持 built-in 类型 (cc.Button) 和脚本 CID
                        // component.value 始终为 "" (与编辑器一致)
                        const newEventIndex = currentClickEvents.length;
                        const eventBasePath = `__comps__.${refreshedComponents.data.components.findIndex((comp) => comp.type === eventComponentType)}.${eventsPropertyName}.${newEventIndex}`;
                        const clickEventData = {
                            type: "cc.ClickEvent",
                            value: {
                                target: {
                                    name: "target",
                                    value: { uuid: targetNodeUuid },
                                    default: null,
                                    type: "cc.Node",
                                    readonly: false,
                                    visible: true,
                                    animatable: true,
                                    tooltip: "i18n:ENGINE.button.click_event.target",
                                    displayName: "i18n:ENGINE.classes.cc.ClickEvent.properties.target.displayName",
                                    extends: ["cc.Object"],
                                    path: `${eventBasePath}.target`,
                                    groups: {}
                                },
                                component: {
                                    name: "component",
                                    value: "",
                                    default: "",
                                    type: "String",
                                    readonly: false,
                                    visible: true,
                                    animatable: true,
                                    tooltip: "i18n:ENGINE.button.click_event.component",
                                    displayName: "i18n:ENGINE.classes.cc.ClickEvent.properties.component.displayName",
                                    extends: [],
                                    path: `${eventBasePath}.component`
                                },
                                _componentId: {
                                    name: "_componentId",
                                    value: componentName,
                                    default: "",
                                    type: "String",
                                    readonly: false,
                                    visible: false,
                                    animatable: true,
                                    displayName: "i18n:ENGINE.classes.cc.ClickEvent.properties._componentId.displayName",
                                    tooltip: "i18n:ENGINE.classes.cc.ClickEvent.properties._componentId.tooltip",
                                    extends: [],
                                    path: `${eventBasePath}._componentId`
                                },
                                handler: {
                                    name: "handler",
                                    value: handlerName,
                                    default: "",
                                    type: "String",
                                    readonly: false,
                                    visible: true,
                                    animatable: true,
                                    tooltip: "i18n:ENGINE.button.click_event.handler",
                                    displayName: "i18n:ENGINE.classes.cc.ClickEvent.properties.handler.displayName",
                                    extends: [],
                                    path: `${eventBasePath}.handler`
                                },
                                customEventData: {
                                    name: "customEventData",
                                    value: customEventData || "",
                                    default: "",
                                    type: "String",
                                    readonly: false,
                                    visible: true,
                                    animatable: true,
                                    tooltip: "i18n:ENGINE.button.click_event.customEventData",
                                    displayName: "i18n:ENGINE.classes.cc.ClickEvent.properties.customEventData.displayName",
                                    extends: [],
                                    path: `${eventBasePath}.customEventData`
                                }
                            }
                        };
                        updatedClickEvents = [...currentClickEvents, clickEventData];
                        message = `Click event added: ${componentDisplayName}.${handlerName}()` + (customEventData ? ` with customEventData="${customEventData}"` : '');
                        break;
                    case 'remove':
                        if (eventIndex === undefined || eventIndex < 0 || eventIndex >= currentClickEvents.length) {
                            resolve({
                                success: false,
                                error: `Invalid event index ${eventIndex}. Available indices: 0-${currentClickEvents.length - 1}`
                            });
                            return;
                        }
                        updatedClickEvents = currentClickEvents.filter((_, index) => index !== eventIndex);
                        message = `Click event at index ${eventIndex} removed successfully`;
                        break;
                    case 'clear':
                        updatedClickEvents = [];
                        message = `All click events cleared successfully (removed ${currentClickEvents.length} events)`;
                        break;
                    default:
                        resolve({ success: false, error: `Unknown operation: ${operation}` });
                        return;
                }
                // 使用Editor的set-property消息设置事件
                // 找到事件组件在组件数组中的索引位置
                const buttonIndex = refreshedComponents.data.components.findIndex((comp) => comp.type === eventComponentType);
                if (buttonIndex === -1) {
                    resolve({ success: false, error: `${eventComponentType} component index not found` });
                    return;
                }
                console.log(`Setting ${eventsPropertyName} for ${eventComponentType} at index ${buttonIndex}, operation: ${operation}`);
                console.log(`Previous event count: ${previousEventCount}, New event count: ${updatedClickEvents.length}`);
                // 使用正确的编辑器API格式，根据引擎源码分析的结果
                Editor.Message.request('scene', 'set-property', {
                    uuid: nodeUuid,
                    path: `__comps__.${buttonIndex}.${eventsPropertyName}`,
                    dump: {
                        type: 'cc.ClickEvent',
                        isArray: true,
                        value: updatedClickEvents
                    }
                }).then(async () => {
                    var _a, _b, _c;
                    // 等待一段时间让Editor完成更新
                    await new Promise(resolve => setTimeout(resolve, 300));
                    // 重新获取组件状态以验证修改是否成功
                    const verifyComponents = await this.getComponents(nodeUuid);
                    if (!verifyComponents.success || !((_a = verifyComponents.data) === null || _a === void 0 ? void 0 : _a.components)) {
                        resolve({
                            success: false,
                            error: 'Failed to verify click event changes - cannot retrieve component data'
                        });
                        return;
                    }
                    const verifyButton = verifyComponents.data.components.find((comp) => comp.type === eventComponentType);
                    if (!verifyButton) {
                        resolve({
                            success: false,
                            error: `Failed to verify event changes - ${eventComponentType} component not found`
                        });
                        return;
                    }
                    // 获取更新后的事件数组
                    let verifiedClickEvents = [];
                    if (verifyButton.properties[eventsPropertyName] && verifyButton.properties[eventsPropertyName].value) {
                        verifiedClickEvents = Array.isArray(verifyButton.properties[eventsPropertyName].value)
                            ? verifyButton.properties[eventsPropertyName].value
                            : [];
                    }
                    const verifiedEventCount = verifiedClickEvents.length;
                    console.log(`Verification - Expected event count: ${updatedClickEvents.length}, Actual event count: ${verifiedEventCount}`);
                    // 验证事件数量是否正确
                    let verificationSuccess = false;
                    switch (operation) {
                        case 'add':
                            verificationSuccess = verifiedEventCount === previousEventCount + 1;
                            // 额外验证新增事件的 _componentId 和 handler 是否正确
                            if (verificationSuccess && componentName && handlerName) {
                                const addedEvent = verifiedClickEvents[verifiedEventCount - 1];
                                if (addedEvent === null || addedEvent === void 0 ? void 0 : addedEvent.value) {
                                    const actualCompId = (_b = addedEvent.value._componentId) === null || _b === void 0 ? void 0 : _b.value;
                                    const actualHandler = (_c = addedEvent.value.handler) === null || _c === void 0 ? void 0 : _c.value;
                                    if (actualCompId !== componentName || actualHandler !== handlerName) {
                                        verificationSuccess = false;
                                        console.log(`[configureClickEvent] Add verification content mismatch: componentId=${actualCompId} (expected ${componentName}), handler=${actualHandler} (expected ${handlerName})`);
                                    }
                                }
                            }
                            break;
                        case 'remove':
                            verificationSuccess = verifiedEventCount === previousEventCount - 1;
                            break;
                        case 'clear':
                            verificationSuccess = verifiedEventCount === 0;
                            break;
                        case 'modify':
                            verificationSuccess = verifiedEventCount === previousEventCount;
                            // 对于修改操作，还需要验证具体的修改是否生效
                            if (verificationSuccess && eventIndex !== undefined && verifiedClickEvents[eventIndex]) {
                                const modifiedEvent = verifiedClickEvents[eventIndex];
                                if (targetNodeUuid !== undefined && modifiedEvent.value.target.value.uuid !== targetNodeUuid) {
                                    verificationSuccess = false;
                                    console.log(`Modify verification failed: target UUID mismatch`);
                                }
                                if (componentName !== undefined && modifiedEvent.value._componentId.value !== componentName) {
                                    verificationSuccess = false;
                                    console.log(`Modify verification failed: component name mismatch`);
                                }
                                if (handlerName !== undefined && modifiedEvent.value.handler.value !== handlerName) {
                                    verificationSuccess = false;
                                    console.log(`Modify verification failed: handler name mismatch`);
                                }
                                if (customEventData !== undefined && modifiedEvent.value.customEventData.value !== customEventData) {
                                    verificationSuccess = false;
                                    console.log(`Modify verification failed: custom data mismatch`);
                                }
                            }
                            break;
                    }
                    if (verificationSuccess) {
                        const result = {
                            success: true,
                            message: message + ' (verified)',
                            data: {
                                nodeUuid,
                                operation,
                                previousEventCount: previousEventCount,
                                newEventCount: verifiedEventCount,
                                verified: true,
                                clickEvents: verifiedClickEvents
                            }
                        };
                        if (handlerWarning) {
                            result.data.warning = handlerWarning;
                            result.message += ` WARNING: ${handlerWarning}`;
                        }
                        resolve(result);
                    }
                    else {
                        resolve({
                            success: false,
                            error: `Click event ${operation} operation failed verification. Expected ${updatedClickEvents.length} events, but found ${verifiedEventCount} events.`,
                            data: {
                                nodeUuid,
                                operation,
                                expectedEventCount: updatedClickEvents.length,
                                actualEventCount: verifiedEventCount,
                                previousEventCount: previousEventCount
                            }
                        });
                    }
                }).catch((err) => {
                    resolve({
                        success: false,
                        error: `Editor API error: ${err.message}`
                    });
                });
            }
            catch (err) {
                resolve({
                    success: false,
                    error: `Configuration error: ${err.message}`,
                    instruction: (0, param_validator_1.guideHint)('component', 'click_event')
                });
            }
        });
    }
}
exports.ComponentTools = ComponentTools;
