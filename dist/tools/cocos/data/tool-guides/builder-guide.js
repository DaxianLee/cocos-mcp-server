"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.builderGuide = void 0;
exports.builderGuide = {
    desc: 'One-call scene builder: pass a JSON node tree to recursively create complete hierarchies with components and properties',
    actions: {
        build: {
            desc: 'Build a complete node tree from a JSON definition. Creates nodes, adds components, sets properties recursively in one call.',
            params: {
                parent: { type: 'string', desc: 'Parent node: UUID, path, or name (default: "Canvas")' },
                tree: {
                    type: 'object', req: true,
                    desc: 'Node tree JSON. Each node object has: name(required), position({x,y}), size({width,height}), color("#hex" or {r,g,b,a}), anchor({x,y}), scale(number or {x,y}), rotation(number), opacity(0-255), active(bool), components(string[]), props({componentType:{prop:value}}), children(node[])'
                },
                clean: { type: 'boolean', desc: 'Remove all children of parent before building (default: false)' }
            },
            returns: '{ rootUuid, rootName, totalCreated, nodes: [{name,uuid,path,depth,components?}], errors[], warnings[], postBuildActions?[] }',
            notes: [
                '--- JSON NODE FORMAT ---',
                'Required: "name" (string) — node name',
                'PREFAB SHORTCUT: "type" (string) — set to a built-in UI type (Button, Label, Sprite, EditBox, ScrollView, PageView, Slider, ProgressBar, Toggle, ToggleContainer, RichText, Graphics, Mask, Layout, Widget, ParticleSystem2D, VideoPlayer, WebView, TiledMap) to create a complete control from engine prefab template. When using "type", you do NOT need "components" — the prefab handles everything. Children matching prefab children (e.g. "Label" in Button) have props applied to existing nodes instead of creating new ones.',
                'Shortcuts (node-level): position({x,y,z?}), size({width,height}), color("#hex"|{r,g,b,a}), anchor({x,y}), scale(number|{x,y}), rotation(number, Z-axis degrees), opacity(0-255, auto-adds UIOpacity), active(bool)',
                'Components: string array like ["cc.Sprite","cc.Button"]. Do NOT include "cc.UITransform" — engine auto-creates it. Not needed when using "type".',
                'Props: grouped by component type. Example: { "cc.Label": { "string": "Hello", "fontSize": 28 } }',
                'Children: array of nested node objects (same format recursively)',
                '--- PROPERTY VALUE FORMATS ---',
                'Number/String/Boolean: write directly — "fontSize": 28, "string": "Hello", "enabled": true',
                'Color: "#FF0000" or "#FF0000FF" (with alpha) or {r:255, g:0, b:0, a:255}',
                'Asset reference: "db://assets/textures/icon/spriteFrame" — auto-resolved to UUID',
                'SpriteFrame shortcuts: "default", "button", "panel", "image", "toggle", "scrollbar"',
                'Enum values: use numbers — sizeMode: 0(CUSTOM)/1(TRIMMED)/2(RAW), horizontalAlign: 0(LEFT)/1(CENTER)/2(RIGHT), verticalAlign: 0(TOP)/1(CENTER)/2(BOTTOM), overflow: 0(NONE)/1(CLAMP)/2(SHRINK)/3(RESIZE_HEIGHT), transition(Button): 0(NONE)/1(COLOR)/2(SPRITE)/3(SCALE)',
                '--- AVAILABLE COMPONENTS ---',
                'Renderer: cc.Sprite, cc.Label, cc.RichText, cc.Graphics, cc.Mask, cc.TiledMap, cc.Spine, cc.DragonBones',
                'UI: cc.Button, cc.Toggle, cc.ToggleContainer, cc.Slider, cc.ProgressBar, cc.EditBox, cc.ScrollView, cc.PageView, cc.ScrollBar',
                'Layout: cc.Widget, cc.Layout, cc.UITransform(auto), cc.UIOpacity(auto for opacity shortcut), cc.Canvas, cc.SafeArea, cc.BlockInputEvents',
                'Animation: cc.Animation, cc.Skeleton',
                'Audio: cc.AudioSource',
                'Camera: cc.Camera',
                '--- COMMON COMPONENT PROPERTIES ---',
                'cc.Sprite: spriteFrame("db://..." or "default"), sizeMode(0=CUSTOM,1=TRIMMED,2=RAW), type(0=SIMPLE,1=SLICED,2=TILED,3=FILLED), color("#hex")',
                'cc.Label: string, fontSize, lineHeight, horizontalAlign(0=LEFT,1=CENTER,2=RIGHT), verticalAlign(0=TOP,1=CENTER,2=BOTTOM), overflow(0=NONE,1=CLAMP,2=SHRINK,3=RESIZE_HEIGHT), color, isBold, isItalic, enableWrapText',
                'cc.Button: transition(0=NONE,1=COLOR,2=SPRITE,3=SCALE), normalColor/pressedColor/hoverColor/disabledColor, zoomScale(for SCALE transition, default 1.2), normalSprite/pressedSprite/hoverSprite/disabledSprite',
                'cc.Widget: isAlignTop/isAlignBottom/isAlignLeft/isAlignRight(bool), top/bottom/left/right(number), isAlignHorizontalCenter/isAlignVerticalCenter(bool), horizontalCenter/verticalCenter(number)',
                'cc.Layout: type(0=NONE,1=HORIZONTAL,2=VERTICAL,3=GRID), resizeMode(0=NONE,1=CONTAINER,2=CHILDREN), spacingX, spacingY, paddingTop/paddingBottom/paddingLeft/paddingRight',
                'cc.ScrollView: horizontal(bool), vertical(bool), inertia(bool), brake(number 0-1), bounceDuration(number)',
                'cc.ProgressBar: mode(0=HORIZONTAL,1=VERTICAL), totalLength, progress(0-1)',
                'cc.Toggle: isChecked(bool)',
                'cc.EditBox: string, placeholder, maxLength, inputMode(0-6), returnType(0-4)',
                'cc.UIOpacity: opacity(0-255)',
                '--- UIRenderer CONFLICT ---',
                'IMPORTANT: cc.Sprite, cc.Label, cc.RichText, cc.Graphics, cc.TiledMap, cc.Spine, cc.DragonBones are all UIRenderer subclasses and CANNOT coexist on the same node. Only the first UIRenderer in the components list is added; others are skipped with a warning. Place text (cc.Label) in a child node of the Sprite node.',
                '--- DEFAULT SPRITE BEHAVIOR ---',
                'When cc.Sprite is added without a spriteFrame in props, a default SpriteFrame is auto-assigned with type=SLICED and sizeMode=CUSTOM. If you specify a spriteFrame, type defaults to SIMPLE.',
                'SPRITE SIZE FIX: Setting spriteFrame may reset sizeMode to TRIMMED, causing auto-resize to sprite dimensions. Builder automatically re-enforces sizeMode=CUSTOM and re-applies your specified size AFTER spriteFrame assignment. Your "size" field always wins.',
                '--- POST-BUILD ACTIONS ---',
                'Components like cc.ScrollView, cc.ProgressBar, cc.Slider, cc.Toggle need post-build property linking. After build, check the postBuildActions array in the response for required set_component_property calls with UUIDs.',
                '--- DESIGN RESOLUTION ---',
                'Build response includes designResolution({width,height}) and viewport context. Use these to correctly size your UI elements.',
                'Auto-created Camera: ORTHO + SOLID_COLOR + orthoHeight=designHeight/2 + visibility=DEFAULT|UI_2D|UI_3D|USER. Matches project design resolution.',
                'Canvas UITransform contentSize matches actual project design resolution (queried from project settings, not hardcoded).',
                '--- COORDINATE SYSTEM ---',
                'Canvas anchor=(0.5,0.5), so children use CENTER-ORIGIN: (0,0)=screen center.',
                'Visible bounds for Canvas children: x∈[-designWidth/2, designWidth/2], y∈[-designHeight/2, designHeight/2].',
                'Example 1280x720: center=(0,0). Visible=(-640,-360)~(640,360). A button at position(0,0) is screen-center.',
                'Direct Canvas children should default to position(0,0) unless offset is needed.',
                'Bounding box: left=x-w*ax, right=x+w*(1-ax), bottom=y-h*ay, top=y+h*(1-ay). Default anchor=(0.5,0.5).',
                'Positions are RELATIVE TO PARENT. Direct Canvas children: position relative to Canvas center. Nested children: worldPos=parent.worldPos+local.position.',
                'Build response includes "viewport" with designResolution, visibleRect, center, coordinateHint. Out-of-bounds nodes generate warnings.',
                '--- AUTO CANVAS + CAMERA ---',
                'If parent is "Canvas" (default) and Canvas does not exist in the scene, the builder auto-creates Camera(ORTHO) + Canvas(full-screen with design resolution). Existing Camera/Canvas detected by component (cc.Camera/cc.Canvas), not just by name. Duplicate Canvas nodes are auto-removed.',
                '--- LIMITS ---',
                'Max 200 nodes per build call, max 15 levels deep',
                'Uses snapshot for atomicity — if build fails midway, all changes are rolled back',
                '--- BATCH TIP ---',
                'After building a node tree, use cocos_node(action:"batch_modify") to adjust positions/sizes of multiple nodes at once, rather than calling modify repeatedly.'
            ],
            examples: [
                {
                    title: 'Simple label node',
                    input: {
                        action: 'build',
                        tree: {
                            name: 'HelloLabel',
                            components: ['cc.Label'],
                            props: { 'cc.Label': { string: 'Hello World', fontSize: 36 } }
                        }
                    }
                },
                {
                    title: 'Button with label child',
                    input: {
                        action: 'build',
                        tree: {
                            name: 'StartBtn',
                            size: { width: 200, height: 60 },
                            components: ['cc.Sprite', 'cc.Button'],
                            props: {
                                'cc.Sprite': { spriteFrame: 'button', sizeMode: 0 },
                                'cc.Button': { transition: 2, zoomScale: 1.2 }
                            },
                            children: [{
                                    name: 'Label',
                                    components: ['cc.Label'],
                                    props: { 'cc.Label': { string: 'Start', fontSize: 28, horizontalAlign: 1, verticalAlign: 1 } }
                                }]
                        }
                    }
                },
                {
                    title: 'Main menu with multiple elements (center-origin coordinates)',
                    input: {
                        action: 'build',
                        tree: {
                            name: 'MainMenu',
                            size: { width: 960, height: 640 },
                            children: [
                                {
                                    name: 'Background',
                                    size: { width: 960, height: 640 },
                                    components: ['cc.Sprite'],
                                    props: { 'cc.Sprite': { sizeMode: 0 } }
                                },
                                {
                                    name: 'Title',
                                    position: { x: 0, y: 180 },
                                    components: ['cc.Label'],
                                    props: { 'cc.Label': { string: 'Welcome', fontSize: 48, horizontalAlign: 1 } }
                                },
                                {
                                    name: 'StartBtn',
                                    position: { x: 0, y: -40 },
                                    size: { width: 240, height: 60 },
                                    components: ['cc.Sprite', 'cc.Button'],
                                    props: {
                                        'cc.Sprite': { spriteFrame: 'button', sizeMode: 0 },
                                        'cc.Button': { transition: 1, normalColor: '#4CAF50' }
                                    },
                                    children: [{
                                            name: 'Label',
                                            components: ['cc.Label'],
                                            props: { 'cc.Label': { string: 'Play', fontSize: 28, color: '#FFFFFF', horizontalAlign: 1, verticalAlign: 1 } }
                                        }]
                                },
                                {
                                    name: 'SettingsBtn',
                                    position: { x: 0, y: -130 },
                                    size: { width: 240, height: 60 },
                                    components: ['cc.Sprite', 'cc.Button'],
                                    props: {
                                        'cc.Sprite': { spriteFrame: 'button', sizeMode: 0 },
                                        'cc.Button': { transition: 2 }
                                    },
                                    children: [{
                                            name: 'Label',
                                            components: ['cc.Label'],
                                            props: { 'cc.Label': { string: 'Settings', fontSize: 28, horizontalAlign: 1, verticalAlign: 1 } }
                                        }]
                                }
                            ]
                        }
                    }
                },
                {
                    title: 'HUD panel with score and life bar',
                    input: {
                        action: 'build',
                        tree: {
                            name: 'HUD',
                            size: { width: 960, height: 100 },
                            children: [
                                {
                                    name: 'ScoreLabel',
                                    position: { x: -350, y: 0 },
                                    components: ['cc.Label'],
                                    props: { 'cc.Label': { string: 'Score: 0', fontSize: 24, horizontalAlign: 0 } }
                                },
                                {
                                    name: 'LifeBar',
                                    position: { x: 300, y: 0 },
                                    size: { width: 200, height: 20 },
                                    components: ['cc.Sprite', 'cc.ProgressBar'],
                                    props: {
                                        'cc.Sprite': { sizeMode: 0 },
                                        'cc.ProgressBar': { progress: 1, totalLength: 200 }
                                    }
                                }
                            ]
                        }
                    }
                },
                {
                    title: 'Using type for prefab-based UI controls (recommended)',
                    input: {
                        action: 'build',
                        tree: {
                            name: 'StartPanel',
                            size: { width: 400, height: 300 },
                            components: ['cc.Sprite'],
                            props: { 'cc.Sprite': { spriteFrame: 'panel', sizeMode: 0 } },
                            children: [
                                {
                                    name: 'Title',
                                    type: 'Label',
                                    position: { x: 0, y: 100 },
                                    children: [{ name: 'Label', props: { 'cc.Label': { string: 'Ready?', fontSize: 36 } } }]
                                },
                                {
                                    name: 'StartBtn',
                                    type: 'Button',
                                    position: { x: 0, y: -50 },
                                    size: { width: 200, height: 60 },
                                    children: [{ name: 'Label', props: { 'cc.Label': { string: 'Start', fontSize: 28 } } }]
                                }
                            ]
                        }
                    }
                },
                {
                    title: 'Clean parent before building',
                    input: {
                        action: 'build',
                        parent: 'Canvas/GameUI',
                        clean: true,
                        tree: {
                            name: 'NewPanel',
                            size: { width: 400, height: 300 },
                            children: [{
                                    name: 'Title',
                                    components: ['cc.Label'],
                                    props: { 'cc.Label': { string: 'Rebuilt', fontSize: 32 } }
                                }]
                        }
                    }
                }
            ],
            see: ['composite.create_button', 'composite.create_label', 'composite.create_image', 'template.apply', 'node.create']
        }
    }
};
