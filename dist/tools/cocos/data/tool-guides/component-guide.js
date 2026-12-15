"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.componentGuide = void 0;
exports.componentGuide = {
    desc: 'Manage node components: add, remove, query, set properties, click events',
    actions: {
        add: {
            desc: 'Add component(s) to a node',
            params: {
                node: { type: 'string', req: true, desc: 'Target node: UUID, path, or name' },
                componentType: { type: 'string|array', req: true, desc: 'Component type(s) e.g. "cc.Sprite" or ["cc.Sprite","cc.Button"]' }
            },
            returns: 'Added component info',
            examples: [
                { title: 'Add single component', input: { action: 'add', node: 'Canvas/Player', componentType: 'cc.Sprite' } },
                { title: 'Add multiple components', input: { action: 'add', node: 'Canvas/Player', componentType: ['cc.Sprite', 'cc.Button', 'cc.Widget'] } }
            ]
        },
        remove: {
            desc: 'Remove component from a node',
            params: {
                node: { type: 'string', req: true, desc: 'Target node: UUID, path, or name' },
                componentType: { type: 'string', req: true, desc: 'Use exact CID from list action (e.g. "1abnc...")' }
            },
            notes: ['Use list action first to get exact CID for removal'],
            example: { input: { action: 'remove', node: 'Canvas/Player', componentType: '1abnc...' } },
            see: ['component.list']
        },
        list: {
            desc: 'List all components on a node',
            params: {
                node: { type: 'string', req: true, desc: 'Target node: UUID, path, or name' }
            },
            returns: 'Array of {type, cid, properties}',
            example: { input: { action: 'list', node: 'Canvas/Player' } }
        },
        info: {
            desc: 'Get detailed component info (properties and values)',
            params: {
                node: { type: 'string', req: true, desc: 'Target node: UUID, path, or name' },
                componentType: { type: 'string', desc: 'Filter by type (e.g. "cc.Label"). Omit for all.' }
            },
            returns: 'Component properties with current values',
            example: { input: { action: 'info', node: 'Canvas/Score', componentType: 'cc.Label' } }
        },
        set_property: {
            desc: 'Set component property. Two modes: single (property+value) or batch (properties object). Type auto-detected if propertyType omitted.',
            params: {
                node: { type: 'string', req: true, desc: 'Target node: UUID, path, or name' },
                componentType: { type: 'string', req: true, desc: 'e.g. "cc.Label", "cc.Sprite", or script CID' },
                property: { type: 'string', desc: 'Property name (single mode)' },
                propertyType: { type: 'string', desc: 'Type hint (auto-detected if omitted)', enum: ['string', 'number', 'boolean', 'integer', 'float', 'color', 'vec2', 'vec3', 'size', 'node', 'component', 'spriteFrame', 'prefab', 'asset', 'nodeArray', 'componentArray', 'colorArray', 'numberArray', 'stringArray'] },
                value: { type: 'any', desc: 'Value to set (single mode). Format depends on propertyType.' },
                properties: { type: 'object', desc: 'Batch mode: {"prop": {"type":"<type>","value":<val>}}' }
            },
            notes: [
                'Single mode: property+value. Batch mode: properties object. Do NOT mix.',
                'Color: "#FF0000"/"#FF0000FF" or {r,g,b,a}(0-255). Vec3: {x,y,z}. Vec2: {x,y}. Size: {width,height}.',
                '--- SMART REFERENCE RESOLUTION ---',
                'For node/component/nodeArray/componentArray references: pass node NAME, PATH, or UUID as value. Examples: "ScoreLabel", "Canvas/HUD/Score", "<uuid>".',
                'Auto-resolves names using nearby-first strategy: child nodes > sibling nodes > global. Handles same-name ambiguity automatically.',
                'Component refs: auto-detects required component type from property metadata (e.g. scoreLabel needs cc.Label) and finds it on the target node.',
                'componentArray: pass array of node names/paths/UUIDs. Each node is resolved, matching component auto-found.',
                'WORKFLOW: mount_script > check assignableProperties > set_property for each. No need to manually look up UUIDs — just use node names!',
                'For spriteFrame: pass "db://assets/textures/xxx.png" — auto-resolved to SpriteFrame sub-asset UUID.',
                'propertyType is auto-detected from component dump if omitted. Explicit propertyType still supported for edge cases.',
                '⚠ SPRITE SIZE WARNING: Setting spriteFrame on cc.Sprite may auto-resize the node to the sprite\'s original dimensions. Response includes sizeChangeInfo (sizeBefore, sizeAfter, sizeChanged). If size changed and you need a specific size, follow up with set_property on cc.UITransform.contentSize.'
            ],
            examples: [
                // ── Primitives ──
                {
                    title: 'String: set label text',
                    input: { action: 'set_property', node: 'Canvas/Score', componentType: 'cc.Label', property: 'string', value: 'Score: 100' }
                },
                {
                    title: 'Number: set font size',
                    input: { action: 'set_property', node: 'Canvas/Score', componentType: 'cc.Label', property: 'fontSize', value: 32 }
                },
                {
                    title: 'Boolean: set bold',
                    input: { action: 'set_property', node: 'Canvas/Score', componentType: 'cc.Label', property: 'isBold', value: true }
                },
                {
                    title: 'Enum (number): set Label overflow (0=NONE 1=CLAMP 2=SHRINK 3=RESIZE_HEIGHT)',
                    input: { action: 'set_property', node: 'Canvas/Score', componentType: 'cc.Label', property: 'overflow', value: 2 }
                },
                // ── Color ──
                {
                    title: 'Color (hex string): set red color',
                    input: { action: 'set_property', node: 'Canvas/Title', componentType: 'cc.Label', property: 'color', propertyType: 'color', value: '#FF0000' }
                },
                {
                    title: 'Color (hex+alpha): semi-transparent blue',
                    input: { action: 'set_property', node: 'Canvas/Title', componentType: 'cc.Label', property: 'color', propertyType: 'color', value: '#0000FF80' }
                },
                {
                    title: 'Color (RGBA object): custom color',
                    input: { action: 'set_property', node: 'Canvas/Title', componentType: 'cc.Label', property: 'color', propertyType: 'color', value: { r: 255, g: 128, b: 0, a: 200 } }
                },
                {
                    title: 'Color: set Button normalColor',
                    input: { action: 'set_property', node: 'Canvas/Btn', componentType: 'cc.Button', property: 'normalColor', propertyType: 'color', value: '#3498DB' }
                },
                // ── Vectors & Size ──
                {
                    title: 'Vec2: set UITransform anchorPoint',
                    input: { action: 'set_property', node: 'Canvas/Panel', componentType: 'cc.UITransform', property: 'anchorPoint', propertyType: 'vec2', value: { x: 0, y: 1 } }
                },
                {
                    title: 'Vec3: set particle startColor (if applicable)',
                    input: { action: 'set_property', node: 'Canvas/Effect', componentType: 'cc.ParticleSystem2D', property: 'sourcePos', propertyType: 'vec2', value: { x: 100, y: 50 } }
                },
                {
                    title: 'Size: set UITransform contentSize (width x height)',
                    input: { action: 'set_property', node: 'Canvas/Panel', componentType: 'cc.UITransform', property: 'contentSize', propertyType: 'size', value: { width: 400, height: 300 } }
                },
                // ── Node Reference (smart resolution: name/path/UUID) ──
                {
                    title: 'Node ref: set Button target (by node name)',
                    input: { action: 'set_property', node: 'Canvas/MyButton', componentType: 'cc.Button', property: 'target', propertyType: 'node', value: 'MyButton' },
                    output: 'Value can be node name, path, or UUID. Auto-resolved.'
                },
                {
                    title: 'Node ref: set ScrollView content (by path)',
                    input: { action: 'set_property', node: 'Canvas/Scroll', componentType: 'cc.ScrollView', property: 'content', propertyType: 'node', value: 'Canvas/Scroll/view/content' }
                },
                {
                    title: 'Node ref: custom script node reference (by name)',
                    input: { action: 'set_property', node: 'Canvas/Game', componentType: 'GameController', property: 'playerNode', value: 'Player' },
                    output: 'propertyType auto-detected as "node" from component metadata.'
                },
                // ── Component Reference (smart resolution + auto-detect component type) ──
                {
                    title: 'Component ref: bind Label by node name (auto-detect component)',
                    input: { action: 'set_property', node: 'Canvas/HUD', componentType: 'HUDController', property: 'scoreLabel', value: 'ScoreLabel' },
                    output: 'Auto: resolves "ScoreLabel" -> finds cc.Label on that node -> sets reference. No need to specify propertyType or UUID.'
                },
                // ── Asset References ──
                {
                    title: 'SpriteFrame: set Sprite image',
                    input: { action: 'set_property', node: 'Canvas/Icon', componentType: 'cc.Sprite', property: 'spriteFrame', propertyType: 'spriteFrame', value: '<spriteframe-uuid>' },
                    output: 'Use asset.query_uuid to get UUID from path like "db://assets/textures/icon/spriteFrame".'
                },
                {
                    title: 'Prefab: set script prefab reference',
                    input: { action: 'set_property', node: 'Canvas/Spawner', componentType: 'EnemySpawner', property: 'enemyPrefab', propertyType: 'prefab', value: '<prefab-uuid>' },
                    output: 'Use asset.query_uuid with "db://assets/prefabs/Enemy.prefab" to get UUID.'
                },
                {
                    title: 'Asset: set custom font asset',
                    input: { action: 'set_property', node: 'Canvas/Title', componentType: 'cc.Label', property: 'font', propertyType: 'asset', value: '<font-uuid>' },
                    output: 'For font/material/texture/audio assets, use "asset" type with asset UUID.'
                },
                // ── Array Types (smart resolution for node/component arrays) ──
                {
                    title: 'Node array: pass node names (auto-resolved)',
                    input: { action: 'set_property', node: 'Canvas/Game', componentType: 'GameManager', property: 'spawnPoints', propertyType: 'nodeArray', value: ['SpawnA', 'SpawnB', 'SpawnC'] },
                    output: 'Each name auto-resolved to UUID.'
                },
                {
                    title: 'Component array: bind Label array by node names',
                    input: { action: 'set_property', node: 'Canvas/HUD', componentType: 'HUDController', property: 'labels', propertyType: 'componentArray', value: ['ScoreLabel', 'NameLabel', 'LevelLabel'] },
                    output: 'Each name resolved, cc.Label auto-found on each node.'
                },
                {
                    title: 'Color array: set gradient colors',
                    input: { action: 'set_property', node: 'Canvas/Effect', componentType: 'GradientEffect', property: 'colors', propertyType: 'colorArray', value: [{ r: 255, g: 0, b: 0 }, { r: 0, g: 255, b: 0 }, { r: 0, g: 0, b: 255 }] },
                    output: 'Array of {r,g,b,a} objects. Alpha defaults to 255 if omitted.'
                },
                {
                    title: 'Number array: set waypoint distances',
                    input: { action: 'set_property', node: 'Canvas/Path', componentType: 'PathFollower', property: 'distances', propertyType: 'numberArray', value: [0, 100, 250, 400] }
                },
                {
                    title: 'String array: set tags',
                    input: { action: 'set_property', node: 'Canvas/Player', componentType: 'TagManager', property: 'tags', propertyType: 'stringArray', value: ['enemy', 'boss', 'flying'] }
                },
                // ── Batch Mode ──
                {
                    title: 'Batch: set multiple Label properties at once',
                    input: {
                        action: 'set_property', node: 'Canvas/Score', componentType: 'cc.Label',
                        properties: {
                            string: { type: 'string', value: 'Score: 999' },
                            fontSize: { type: 'number', value: 36 },
                            isBold: { type: 'boolean', value: true },
                            color: { type: 'color', value: '#FFD700' }
                        }
                    }
                },
                {
                    title: 'Batch: configure Button transition colors',
                    input: {
                        action: 'set_property', node: 'Canvas/StartBtn', componentType: 'cc.Button',
                        properties: {
                            transition: { type: 'number', value: 1 },
                            normalColor: { type: 'color', value: { r: 50, g: 150, b: 255, a: 255 } },
                            pressedColor: { type: 'color', value: { r: 30, g: 100, b: 200, a: 255 } },
                            hoverColor: { type: 'color', value: '#FFFFFF' },
                            duration: { type: 'number', value: 0.2 }
                        }
                    },
                    output: 'transition: 0=NONE 1=COLOR 2=SPRITE 3=SCALE'
                },
                {
                    title: 'Batch: set UITransform size and anchor',
                    input: {
                        action: 'set_property', node: 'Canvas/Dialog', componentType: 'cc.UITransform',
                        properties: {
                            contentSize: { type: 'size', value: { width: 600, height: 400 } },
                            anchorPoint: { type: 'vec2', value: { x: 0.5, y: 0.5 } }
                        }
                    }
                },
                {
                    title: 'Batch: configure custom script with mixed types',
                    input: {
                        action: 'set_property', node: 'Canvas/Game', componentType: 'GameController',
                        properties: {
                            maxHP: { type: 'number', value: 100 },
                            playerName: { type: 'string', value: 'Hero' },
                            isInvincible: { type: 'boolean', value: false },
                            spawnPoint: { type: 'node', value: '<node-uuid>' },
                            bulletPrefab: { type: 'prefab', value: '<prefab-uuid>' },
                            bgm: { type: 'asset', value: '<audio-clip-uuid>' }
                        }
                    },
                    output: 'Script properties support all types. Use component.info to inspect available properties.'
                }
            ],
            see: ['component.info', 'knowledge.component_properties', 'asset.query_uuid', 'node.info']
        },
        available_types: {
            desc: 'List available component types by category',
            params: {
                category: { type: 'string', desc: 'Filter category', enum: ['all', 'renderer', 'ui', 'physics', 'animation', 'audio'], default: 'all' }
            },
            returns: 'Array of available component types',
            example: { input: { action: 'available_types', category: 'ui' } }
        },
        click_event: {
            desc: 'Manage Button click event handlers',
            params: {
                node: { type: 'string', req: true, desc: 'Button node: UUID, path, or name' },
                operation: { type: 'string', desc: 'Event operation', enum: ['add', 'modify', 'remove', 'clear'], default: 'add' },
                targetNode: { type: 'string', desc: 'Node with callback component (UUID/path/name)' },
                componentName: { type: 'string', desc: 'Component type or script class name (e.g. "TestController")' },
                handlerName: { type: 'string', desc: 'Callback method name on the component' },
                customEventData: { type: 'string', desc: 'Custom string data passed to handler at runtime' },
                eventIndex: { type: 'number', desc: 'Event index for remove/modify operation' }
            },
            notes: [
                'add: targetNode+componentName+handlerName required',
                'remove: eventIndex required. clear: removes all events.',
                'modify: eventIndex + fields to change'
            ],
            examples: [
                {
                    title: 'Add click event: call script method',
                    input: { action: 'click_event', node: 'Canvas/StartBtn', operation: 'add', targetNode: 'Canvas', componentName: 'GameController', handlerName: 'onStartGame' }
                },
                {
                    title: 'Add click event with custom data',
                    input: { action: 'click_event', node: 'Canvas/ShopItem', operation: 'add', targetNode: 'Canvas/Shop', componentName: 'ShopManager', handlerName: 'onBuyItem', customEventData: 'sword_01' }
                },
                {
                    title: 'Modify existing event handler',
                    input: { action: 'click_event', node: 'Canvas/Btn', operation: 'modify', eventIndex: 0, handlerName: 'onNewHandler' }
                },
                {
                    title: 'Remove specific event by index',
                    input: { action: 'click_event', node: 'Canvas/Btn', operation: 'remove', eventIndex: 0 }
                },
                {
                    title: 'Clear all click events',
                    input: { action: 'click_event', node: 'Canvas/Btn', operation: 'clear' }
                }
            ]
        },
        batch_click_event: {
            desc: 'Bind click events on multiple buttons in one call. Use when binding 3+ button events.',
            params: {
                events: {
                    type: 'array', req: true,
                    desc: 'Array of click event bindings. Each: {node(required), target(required), componentName(required), handler(required), customEventData?(optional)}'
                }
            },
            returns: 'Array of results for each event binding',
            notes: [
                'Preferred over multiple click_event calls',
                'Each entry binds one click event on the specified button node',
                'If a node is not found, that entry fails but others still succeed'
            ],
            example: {
                input: {
                    action: 'batch_click_event',
                    events: [
                        { node: 'Canvas/StartBtn', target: 'Canvas', componentName: 'GameController', handler: 'onStartGame' },
                        { node: 'Canvas/SettingsBtn', target: 'Canvas', componentName: 'GameController', handler: 'onOpenSettings' },
                        { node: 'Canvas/ShopBtn', target: 'Canvas', componentName: 'GameController', handler: 'onOpenShop' },
                        { node: 'Canvas/QuitBtn', target: 'Canvas', componentName: 'GameController', handler: 'onQuitGame' }
                    ]
                }
            }
        }
    }
};
