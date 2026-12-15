"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.captureGuide = void 0;
exports.captureGuide = {
    desc: 'Scene snapshot: get structured JSON layout of the current scene or a specific node subtree for AI context',
    actions: {
        scene_snapshot: {
            desc: 'Full scene layout snapshot. Returns structured JSON with: scene name, design resolution, cameras, and full node hierarchy (name, position, size, widget alignment, label text, active state). Use this to understand the overall scene structure.',
            params: {
                maxDepth: { type: 'number', desc: 'Max hierarchy traversal depth', default: 10 }
            },
            returns: '{ sceneName, resolution:{width,height,fitWidth,fitHeight}, cameras:[{nodeName,enabled,projection,...}], totalNodes, maxDepth, hierarchy:[{name,uuid,path,active,position:{x,y},size:{width,height},anchor?,scale?,rotation?,opacity?,components:[],widget?,label?,children?}] }',
            notes: [
                'Each node includes: name, uuid, path, active, position(x,y), size(width,height), components list',
                'Optional fields only appear when non-default: anchor(if not 0.5,0.5), scale(if not 1,1), rotation(if not 0), opacity(if not 255)',
                'Widget alignment info included when cc.Widget is present: alignFlags[], top/bottom/left/right margins',
                'Label text and fontSize included when cc.Label is present',
                'Cameras detected automatically from any cc.Camera components in the tree',
                'Design resolution extracted from cc.Canvas component (fitWidth/fitHeight adaptation mode)',
                'Nodes beyond maxDepth show _childCount instead of children array'
            ],
            example: { input: { action: 'scene_snapshot' }, output: 'Full scene JSON with hierarchy, resolution 960x640, 1 camera' },
            see: ['node_snapshot']
        },
        node_snapshot: {
            desc: 'Focused snapshot of a specific node and its subtree. Returns layout hierarchy plus detailed component properties for the node and its children. Handles duplicate names via UUID or path.',
            params: {
                node: { type: 'string', req: true, desc: 'Target node: UUID, path (e.g. "Canvas/Panel"), or name. Use path or UUID for duplicate names.' },
                maxDepth: { type: 'number', desc: 'Max hierarchy traversal depth', default: 15 }
            },
            returns: '{ rootName, rootUuid, rootPath, totalNodes, maxDepth, cameras, layout:{...compact hierarchy...}, componentDetails:{nodeName:[{type,size?,string?,fontSize?,color?,widget?,...}]} }',
            notes: [
                'layout: same compact hierarchy format as scene_snapshot, but includes sprite info (spriteFrame, sizeMode)',
                'componentDetails: per-node component breakdown with type-specific properties extracted',
                'Component properties extracted: UITransform(size,anchor), Label(string,fontSize,align,color,wrap), Sprite(spriteFrame,type,sizeMode,color), Button(transition,normalColor,zoomScale), Widget(alignment), Layout(type,spacing), ProgressBar(progress), Camera(projection,fov)',
                'For duplicate node names, use path format: "Canvas/Panel/MyButton" or UUID directly',
                'componentDetails covers root + up to 3 levels of children for performance'
            ],
            examples: [
                { title: 'By name', input: { action: 'node_snapshot', node: 'Canvas' } },
                { title: 'By path (for duplicates)', input: { action: 'node_snapshot', node: 'Canvas/MainMenu/StartBtn' } },
                { title: 'By UUID', input: { action: 'node_snapshot', node: 'abc123-def456-...' } },
                { title: 'Limited depth', input: { action: 'node_snapshot', node: 'Canvas', maxDepth: 3 } }
            ],
            see: ['scene_snapshot', 'node.info', 'node.tree', 'component.info']
        }
    }
};
