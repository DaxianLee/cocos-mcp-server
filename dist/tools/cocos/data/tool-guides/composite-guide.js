"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.compositeGuide = void 0;
exports.compositeGuide = {
    desc: 'High-level composite operations: create UI elements, mount scripts, setup widgets, batch create',
    actions: {
        create_button: {
            desc: 'Create a complete Button node (with Label, Sprite, Button component)',
            params: {
                parent: { type: 'string', desc: 'Parent node: UUID, path, or name' },
                name: { type: 'string', desc: 'Button node name' },
                text: { type: 'string', desc: 'Button label text' },
                fontSize: { type: 'number', desc: 'Font size', default: 28 },
                size: { type: 'object', desc: '{width, height}' },
                position: { type: 'object', desc: '{x, y}' },
                color: { type: 'any', desc: 'Color: "#hex" or {r,g,b,a}' },
                spriteFrame: { type: 'string', desc: 'Button normal-state sprite frame path (e.g. "db://assets/resources/textures/ui/btn-normal/spriteFrame")' },
                pressedSpriteFrame: { type: 'string', desc: 'Button pressed-state sprite frame path (e.g. "db://assets/resources/textures/ui/btn-pressed/spriteFrame")' }
            },
            notes: [
                'Canvas children: (0,0)=screen center. Visible: (-designWidth/2,-designHeight/2)~(designWidth/2,designHeight/2)',
                'Response includes viewport context. Out-of-bounds positions trigger warnings.',
                'Button auto-configured: Sprite sizeMode=CUSTOM, _type=SLICED(nine-slice), Button transition=SPRITE, Label overflow=SHRINK(auto-fit text)',
                'IMPORTANT: After creation, bind click event with cocos_component(action:"click_event") — buttons without click events do nothing when clicked'
            ],
            example: { input: { action: 'create_button', parent: 'Canvas', name: 'StartBtn', text: 'Start Game', fontSize: 32, size: { width: 200, height: 60 }, spriteFrame: 'db://assets/resources/textures/ui/btn-normal/spriteFrame', pressedSpriteFrame: 'db://assets/resources/textures/ui/btn-pressed/spriteFrame' } }
        },
        create_label: {
            desc: 'Create a Label node',
            params: {
                parent: { type: 'string', desc: 'Parent node: UUID, path, or name' },
                name: { type: 'string', desc: 'Label node name' },
                text: { type: 'string', desc: 'Text content' },
                fontSize: { type: 'number', desc: 'Font size', default: 28 },
                size: { type: 'object', desc: '{width, height}' },
                position: { type: 'object', desc: '{x, y}' }
            },
            notes: [
                'Canvas children: (0,0)=screen center. Visible: (-designWidth/2,-designHeight/2)~(designWidth/2,designHeight/2)',
                'Response includes viewport context. Out-of-bounds positions trigger warnings.'
            ],
            example: { input: { action: 'create_label', parent: 'Canvas/HUD', name: 'Score', text: 'Score: 0', fontSize: 24 } }
        },
        create_image: {
            desc: 'Create a Sprite/image node',
            params: {
                parent: { type: 'string', desc: 'Parent node: UUID, path, or name' },
                name: { type: 'string', desc: 'Sprite node name' },
                size: { type: 'object', desc: '{width, height}' },
                position: { type: 'object', desc: '{x, y}' },
                spriteFrame: { type: 'string', desc: 'Sprite frame path or "default"' }
            },
            notes: [
                'Canvas children: (0,0)=screen center. Visible: (-designWidth/2,-designHeight/2)~(designWidth/2,designHeight/2)',
                'Response includes viewport context. Out-of-bounds positions trigger warnings.'
            ],
            example: { input: { action: 'create_image', parent: 'Canvas', name: 'BgImage', spriteFrame: 'db://assets/textures/bg/spriteFrame', size: { width: 960, height: 640 } } }
        },
        mount_and_bind: {
            desc: 'Mount script to node and bind properties to child nodes/assets',
            params: {
                node: { type: 'string', req: true, desc: 'Target node: UUID, path, or name' },
                scriptPath: { type: 'string', req: true, desc: 'Script asset path (e.g. "db://assets/scripts/Game.ts")' },
                bindings: { type: 'object', desc: 'Property bindings: {"propName": "NodeName" or "Canvas/Path/Node" or "db://asset/path"}. Node names auto-resolved with nearby-first strategy.' }
            },
            notes: ['bindings values: node names/paths (auto-resolved), asset db:// URLs, or UUIDs. Same-name nodes resolved by proximity to target node.'],
            example: { input: { action: 'mount_and_bind', node: 'Canvas/Dialog', scriptPath: 'db://assets/scripts/DialogController.ts', bindings: { titleLabel: 'Title', confirmBtn: 'ButtonGroup/Confirm' } } }
        },
        setup_widget: {
            desc: 'Configure Widget component alignment on a node',
            params: {
                node: { type: 'string', req: true, desc: 'Target node: UUID, path, or name' },
                align: { type: 'string', req: true, desc: 'Alignment preset', enum: ['full', 'top', 'bottom', 'left', 'right', 'center', 'top-left', 'top-right', 'bottom-left', 'bottom-right', 'stretch-horizontal', 'stretch-vertical'] },
                margin: { type: 'object', desc: 'Margins: {top, bottom, left, right}' }
            },
            notes: ['Automatically adds Widget component if not present'],
            example: { input: { action: 'setup_widget', node: 'Canvas/Background', align: 'full', margin: { top: 0, bottom: 0, left: 0, right: 0 } } }
        },
        batch: {
            desc: 'Batch create multiple nodes from template or source',
            params: {
                parent: { type: 'string', desc: 'Parent node: UUID, path, or name' },
                count: { type: 'number', desc: 'Number of items to create' },
                template: { type: 'object', desc: 'Template definition: {type, text, ...}' },
                source: { type: 'string', desc: 'Source node to clone (UUID, path, or name)' },
                namePrefix: { type: 'string', desc: 'Name prefix for items (e.g. "Item" → "Item_0", "Item_1")' }
            },
            notes: ['Use template for new nodes, or source to clone existing node'],
            example: { input: { action: 'batch', parent: 'Canvas/List', count: 5, source: 'Canvas/List/ItemTemplate', namePrefix: 'ListItem' } }
        },
        batch_create_button: {
            desc: 'Batch create multiple complete Button nodes in one call (3+ buttons → use this)',
            params: {
                parent: { type: 'string', desc: 'Default parent node for all buttons (can be overridden per-button)' },
                buttons: { type: 'array', req: true, desc: 'Array of button definitions: [{name, text?, fontSize?, size?, spriteFrame?, color?, clickEvent?, position?}]' }
            },
            notes: [
                'Each button is created using the same logic as create_button',
                'Per-button position is set after creation if provided',
                'Returns {created, failed, results: [{name, uuid, warnings?, error?}]}'
            ],
            example: { input: { action: 'batch_create_button', parent: 'Canvas', buttons: [{ name: 'StartBtn', text: 'Start', size: { width: 200, height: 60 } }, { name: 'QuitBtn', text: 'Quit', size: { width: 200, height: 60 }, position: { x: 0, y: -80 } }] } }
        },
        batch_create_label: {
            desc: 'Batch create multiple Label nodes in one call (3+ labels → use this)',
            params: {
                parent: { type: 'string', desc: 'Default parent node for all labels (can be overridden per-label)' },
                labels: { type: 'array', req: true, desc: 'Array of label definitions: [{name, text, fontSize?, color?, position?}]' }
            },
            notes: [
                'Each label is created using the same logic as create_label',
                'Per-label position and color are set after creation if provided',
                'Returns {created, failed, results: [{name, uuid, warnings?, error?}]}'
            ],
            example: { input: { action: 'batch_create_label', parent: 'Canvas/HUD', labels: [{ name: 'Score', text: 'Score: 0', fontSize: 24 }, { name: 'Lives', text: 'Lives: 3', fontSize: 24, position: { x: 200, y: 0 } }] } }
        },
        create_ui: {
            desc: 'Create any built-in UI control from engine prefab template — produces the exact result as editor menu → Create → UI → {type}',
            params: {
                type: { type: 'string', req: true, desc: 'Built-in UI type: Button, Label, Sprite, EditBox, ScrollView, PageView, Slider, ProgressBar, Toggle, ToggleContainer, RichText, Graphics, Mask, Layout, Widget, ParticleSystem2D, VideoPlayer, WebView, TiledMap' },
                parent: { type: 'string', desc: 'Parent node: UUID, path, or name (default: Canvas)' },
                name: { type: 'string', desc: 'Custom node name' },
                position: { type: 'object', desc: '{x, y}' },
                size: { type: 'object', desc: '{width, height}' },
                spriteFrame: { type: 'string', desc: 'Sprite frame path for root Sprite component (e.g. "db://assets/textures/btn/spriteFrame" or "default")' },
                text: { type: 'string', desc: 'Text content for Label component (root or Label child)' },
                fontSize: { type: 'number', desc: 'Font size for Label component' },
                color: { type: 'any', desc: 'Root Sprite color: "#hex" or {r,g,b,a}' }
            },
            notes: [
                'Preferred over manual node+component creation — engine handles all internal structure, child nodes, bindings, and defaults',
                'Response includes childUuids map (childName → UUID). Use UUIDs to modify children: cocos_component(action:"set_property", node:"<UUID>", ...)',
                'spriteFrame/text/fontSize/color are convenience shortcuts — for deeper customization, use childUuids + cocos_component',
                'For complex multi-level UI, prefer cocos_builder with type field on each node'
            ],
            example: { input: { action: 'create_ui', type: 'Button', parent: 'Canvas', name: 'StartBtn', text: 'Start', spriteFrame: 'db://assets/textures/ui/btn/spriteFrame' } }
        },
        batch_create_image: {
            desc: 'Batch create multiple Sprite/image nodes in one call (3+ images → use this)',
            params: {
                parent: { type: 'string', desc: 'Default parent node for all images (can be overridden per-image)' },
                images: { type: 'array', req: true, desc: 'Array of image definitions: [{name, spriteFrame, size?, position?}]' }
            },
            notes: [
                'Each image is created using the same logic as create_image',
                'Per-image position is set after creation if provided',
                'Returns {created, failed, results: [{name, uuid, warnings?, error?}]}'
            ],
            example: { input: { action: 'batch_create_image', parent: 'Canvas', images: [{ name: 'Icon1', spriteFrame: 'db://assets/textures/icon1/spriteFrame', size: { width: 64, height: 64 } }, { name: 'Icon2', spriteFrame: 'db://assets/textures/icon2/spriteFrame', size: { width: 64, height: 64 }, position: { x: 80, y: 0 } }] } }
        }
    }
};
