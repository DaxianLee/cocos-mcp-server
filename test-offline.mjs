#!/usr/bin/env node
/**
 * 离线回归测试 — 不需要编辑器，验证编译产物的结构完整性
 *
 * 覆盖:
 *   1. Handler tool definition schema 完整性
 *   2. Builder NodeDef type 字段 + prefab factory 导入
 *   3. Composite create_ui ACTION_PARAMS 新参数
 *   4. 知识库 guide 完整性 (composite/node/builder)
 *   5. Prefab loader 导出
 *   6. Smart defaults 导出
 *   7. 组件知识库回归 (从 test-regression.mjs 精简)
 *
 * 运行: node test-offline.mjs
 */

import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const require = createRequire(import.meta.url);
const __dirname = dirname(fileURLToPath(import.meta.url));
const dist = (p) => resolve(__dirname, 'dist', p);

let PASS = 0, FAIL = 0, TOTAL = 0;
function assert(cond, label, detail) {
    TOTAL++;
    if (cond) { PASS++; return; }
    FAIL++; console.log(`  \u274C ${label}${detail ? ' \u2014 ' + detail : ''}`);
}
function section(t) { console.log(`\n${'='.repeat(60)}\n  ${t}\n${'='.repeat(60)}`); }

// ============================================================
// 1. Handler tool definitions — schema 结构验证
// ============================================================
section('1. Handler tool definitions');

// CompositeHandler
const { CompositeHandler } = require(dist('tools/cocos/handlers/composite-handler'));
const composite = new CompositeHandler();
const compDef = composite.getToolDefinition();
assert(compDef.name === 'composite', 'CompositeHandler name = composite');
const compActions = compDef.inputSchema.properties.action.enum;
assert(compActions.includes('create_ui'), 'composite has create_ui action');
assert(compActions.includes('create_button'), 'composite has create_button action');
assert(compActions.includes('batch_create_button'), 'composite has batch_create_button action');
assert(compActions.includes('batch_create_label'), 'composite has batch_create_label action');
assert(compActions.includes('batch_create_image'), 'composite has batch_create_image action');
assert(compActions.includes('mount_and_bind'), 'composite has mount_and_bind action');
assert(compActions.includes('setup_widget'), 'composite has setup_widget action');

// Verify create_ui related schema fields
assert(compDef.inputSchema.properties.type, 'composite schema has type field');
assert(compDef.inputSchema.properties.spriteFrame, 'composite schema has spriteFrame field');
assert(compDef.inputSchema.properties.text, 'composite schema has text field');
assert(compDef.inputSchema.properties.fontSize, 'composite schema has fontSize field');
assert(compDef.inputSchema.properties.color, 'composite schema has color field');

// NodeHandler
const { NodeHandler } = require(dist('tools/cocos/handlers/node-handler'));
const nodeH = new NodeHandler();
const nodeDef = nodeH.getToolDefinition();
assert(nodeDef.name === 'node', 'NodeHandler name = node');
const nodeActions = nodeDef.inputSchema.properties.action.enum;
assert(nodeActions.includes('create'), 'node has create action');
assert(nodeActions.includes('batch_modify'), 'node has batch_modify action');
assert(nodeActions.includes('detect_type'), 'node has detect_type action');
assert(nodeDef.inputSchema.properties.type, 'node schema has type field');
assert(nodeDef.inputSchema.properties.type.description.includes('Button'), 'node type description mentions Button');

// BuilderHandler
const { BuilderHandler } = require(dist('tools/cocos/handlers/builder-handler'));
const builder = new BuilderHandler();
const builderDef = builder.getToolDefinition();
assert(builderDef.name === 'builder', 'BuilderHandler name = builder');
assert(builderDef.description.includes('prefab') || builderDef.description.includes('Prefab'), 'builder description mentions prefab');
assert(builderDef.description.includes('type'), 'builder description mentions type field');

// ============================================================
// 2. Builder NodeDef type field + prefab imports
// ============================================================
section('2. Builder prefab factory integration');

// Verify builtin-prefab-loader exports
const prefabLoader = require(dist('tools/cocos/utils/builtin-prefab-loader'));
assert(typeof prefabLoader.isBuiltinPrefabType === 'function', 'isBuiltinPrefabType exported');
assert(typeof prefabLoader.getAvailablePrefabTypes === 'function', 'getAvailablePrefabTypes exported');

// Verify known types
const knownTypes = ['Button', 'Label', 'Sprite', 'EditBox', 'ScrollView', 'PageView',
    'Slider', 'ProgressBar', 'Toggle', 'ToggleContainer', 'RichText'];
for (const t of knownTypes) {
    // isBuiltinPrefabType depends on runtime scan, but getAvailablePrefabTypes may return empty
    // At minimum, the function should not throw
    try {
        prefabLoader.isBuiltinPrefabType(t);
        assert(true, `isBuiltinPrefabType("${t}") callable`);
    } catch (e) {
        assert(false, `isBuiltinPrefabType("${t}") threw`, e.message);
    }
}

// Verify prefab-factory exports
const prefabFactory = require(dist('tools/cocos/utils/prefab-factory'));
assert(typeof prefabFactory.createFromBuiltinPrefab === 'function', 'createFromBuiltinPrefab exported');

// ============================================================
// 3. Composite ACTION_PARAMS validation
// ============================================================
section('3. Composite ACTION_PARAMS');

// Read source to verify ACTION_PARAMS includes new params
// We do this indirectly by checking the handler accepts args without throwing on validation
// The handler won't execute without Editor, but we can verify the definition matches

const createUiType = compDef.inputSchema.properties.type;
assert(createUiType.type === 'string', 'create_ui type is string');
assert(createUiType.description.includes('Button'), 'create_ui type lists Button');
assert(createUiType.description.includes('ScrollView'), 'create_ui type lists ScrollView');
assert(createUiType.description.includes('EditBox'), 'create_ui type lists EditBox');

// ============================================================
// 4. Knowledge guide completeness
// ============================================================
section('4. Knowledge guides');

const { getToolGuide, getActionGuide, getActionNames } = require(dist('tools/cocos/data/tool-guides'));

// composite guide — Level 2 (overview)
const cGuide = getToolGuide('composite');
assert(cGuide !== null && cGuide !== undefined, 'composite guide exists');
assert(cGuide.actions.create_ui, 'composite guide has create_ui');
assert(cGuide.actions.create_button, 'composite guide has create_button');
assert(cGuide.actions.create_label, 'composite guide has create_label');
assert(cGuide.actions.create_image, 'composite guide has create_image');
assert(cGuide.actions.mount_and_bind, 'composite guide has mount_and_bind');
assert(cGuide.actions.setup_widget, 'composite guide has setup_widget');
assert(cGuide.actions.batch_create_button, 'composite guide has batch_create_button');
assert(cGuide.actions.batch_create_label, 'composite guide has batch_create_label');
assert(cGuide.actions.batch_create_image, 'composite guide has batch_create_image');

// composite create_ui — Level 3 (action detail)
const cuiGuide = getActionGuide('composite', 'create_ui');
assert(cuiGuide !== null, 'getActionGuide(composite, create_ui) returns data');
assert(cuiGuide.params.type, 'create_ui guide has type param');
assert(cuiGuide.params.spriteFrame, 'create_ui guide has spriteFrame param');
assert(cuiGuide.params.text, 'create_ui guide has text param');
assert(cuiGuide.params.fontSize, 'create_ui guide has fontSize param');
assert(cuiGuide.params.color, 'create_ui guide has color param');

// node guide
const nGuide = getToolGuide('node');
assert(nGuide !== null && nGuide !== undefined, 'node guide exists');
assert(nGuide.actions.create, 'node guide has create');
assert(nGuide.actions.batch_modify, 'node guide has batch_modify');
assert(nGuide.actions.find, 'node guide has find');
assert(nGuide.actions.info, 'node guide has info');

// node create — Level 3
const nodeCreateGuide = getActionGuide('node', 'create');
assert(nodeCreateGuide.params.type, 'node guide create has type param');
assert(nodeCreateGuide.desc.includes('type') || nodeCreateGuide.desc.includes('prefab'), 'node guide create desc mentions type/prefab');

// builder guide
const bGuide = getToolGuide('builder');
assert(bGuide !== null && bGuide !== undefined, 'builder guide exists');
assert(bGuide.actions.build, 'builder guide has build');

// builder build — Level 3
const buildGuide = getActionGuide('builder', 'build');
assert(buildGuide !== null, 'getActionGuide(builder, build) returns data');
const buildNotes = buildGuide.notes.join('\n');
assert(buildNotes.includes('PREFAB SHORTCUT') || buildNotes.includes('type'), 'builder guide notes mention type/prefab shortcut');
assert(buildNotes.includes('Button'), 'builder guide notes list Button as type');

// builder guide examples — should have prefab example
const buildExamples = buildGuide.examples || [];
const hasPrefabExample = buildExamples.some(e => JSON.stringify(e.input).includes('"type"'));
assert(hasPrefabExample, 'builder guide has prefab type example');

// ============================================================
// 5. Smart defaults exports
// ============================================================
section('5. Smart defaults');

const smartDefaults = require(dist('tools/cocos/utils/smart-defaults'));
assert(typeof smartDefaults.resolveBuiltinSpriteFrame === 'function', 'resolveBuiltinSpriteFrame exported');
assert(typeof smartDefaults.resolveImageToSpriteFrame === 'function', 'resolveImageToSpriteFrame exported');
assert(typeof smartDefaults.DEFAULT_SPRITE_FRAME_UUID === 'string', 'DEFAULT_SPRITE_FRAME_UUID exported');
assert(smartDefaults.DEFAULT_SPRITE_FRAME_UUID.length > 10, 'DEFAULT_SPRITE_FRAME_UUID is non-trivial');
// Verify @f9941 suffix is present in the UUID
assert(smartDefaults.DEFAULT_SPRITE_FRAME_UUID.includes('@'), 'DEFAULT_SPRITE_FRAME_UUID contains sub-asset marker');

// ============================================================
// 6. Component knowledge regression (streamlined)
// ============================================================
section('6. Component knowledge regression');

const mod = require(dist('tools/cocos/utils/component-knowledge'));
const { KnowledgeHandler } = require(dist('tools/cocos/handlers/knowledge-handler'));
const kHandler = new KnowledgeHandler();

async function queryComp(comp) {
    return kHandler.execute({ action: 'component_properties', topic: 'component_properties', query: comp });
}

// Component count baseline
const all = await kHandler.execute({ action: 'component_properties', topic: 'component_properties' });
const count = all.data?.available?.length || 0;
assert(count >= 67, `Component count >= 67`, `got ${count}`);

// Core component property count baselines
const baselines = {
    'cc.Button': 14, 'cc.Label': 24, 'cc.Sprite': 10,
    'cc.Widget': 27, 'cc.Layout': 18, 'cc.UITransform': 6,
    'cc.ScrollView': 11, 'cc.Toggle': 17, 'cc.EditBox': 14,
};
for (const [comp, minProps] of Object.entries(baselines)) {
    const r = await queryComp(comp);
    const propCount = Object.keys(r.data?.properties || {}).length;
    assert(propCount >= minProps, `${comp} >= ${minProps} props`, `got ${propCount}`);
}

// Critical properties that were previously missing (regression guard)
const mustExist = {
    'cc.Button': ['target', 'clickEvents', 'normalSprite'],
    'cc.Label': ['font', 'enableOutline', 'outlineColor'],
    'cc.Sprite': ['spriteAtlas', 'fillType'],
    'cc.UITransform': ['contentSize', 'anchorPoint', 'width', 'height'],
};
for (const [comp, props] of Object.entries(mustExist)) {
    const r = await queryComp(comp);
    const available = Object.keys(r.data?.properties || {});
    for (const prop of props) {
        assert(available.includes(prop), `${comp}.${prop} exists`);
    }
}

// d.ts parse baseline
assert(mod.parseDtsClass('Button') !== null, 'Button parseable');
assert(mod.parseDtsClass('Label') !== null, 'Label parseable');
assert(mod.parseDtsClass('Sprite') !== null, 'Sprite parseable');
assert(mod.parseDtsClass('RichText')?.className === 'RichTextComponent', 'RichText alias works');

// ============================================================
// 7. All handler tool definitions — no crashes
// ============================================================
section('7. All handler tool definitions load');

const handlerFiles = [
    'scene-handler', 'node-handler', 'component-handler', 'prefab-handler',
    'asset-handler', 'editor-handler', 'view-handler', 'composite-handler',
    'knowledge-handler', 'validate-handler', 'template-handler', 'capture-handler',
    'builder-handler', 'animation-handler', 'spine-handler', 'font-handler'
];

for (const file of handlerFiles) {
    try {
        const mod = require(dist(`tools/cocos/handlers/${file}`));
        const className = Object.keys(mod).find(k => k.endsWith('Handler'));
        if (className) {
            const instance = new mod[className]();
            const def = instance.getToolDefinition();
            assert(def.name && def.inputSchema, `${file}: definition valid`);
        } else {
            assert(false, `${file}: no Handler class found`);
        }
    } catch (e) {
        assert(false, `${file}: load failed`, e.message);
    }
}

// ============================================================
// Asset import identity — simulate UUID drift that is unsafe to induce on a real asset.
// ============================================================
section('8. Image import preserves Texture2D references');
{
    const { AssetHandler } = require(dist('tools/cocos/handlers/asset-handler'));
    const handler = new AssetHandler();
    const url = 'db://assets/test.png';
    const uuid = 'test-image';
    const textureUuid = 'stored-texture-uuid';
    const originalMeta = {
        uuid, importer: 'image', imported: true, userData: { type: 'texture' },
        subMetas: { texture: { uuid: textureUuid, importer: 'texture', userData: { wrapModeS: 'repeat' } } },
    };
    let meta = structuredClone(originalMeta);
    let changeUuidOnce = true;
    const priorEditor = globalThis.Editor;
    globalThis.Editor = { Message: { async request(_package, message, _asset, content) {
        switch (message) {
            case 'query-asset-meta': return structuredClone(meta);
            case 'query-asset-info': {
                const texture = { uuid: meta.subMetas.texture.uuid, type: 'cc.Texture2D', imported: true };
                const subAssets = { texture };
                if (meta.userData.type === 'sprite-frame') {
                    subAssets.sprite = { uuid: 'sprite-uuid', type: 'cc.SpriteFrame', imported: true };
                }
                return { uuid, url, file: '/test.png', importer: 'image', imported: true, subAssets };
            }
            case 'save-asset-meta':
                meta = JSON.parse(content);
                if (changeUuidOnce) {
                    meta.subMetas.texture.uuid = 'replacement-uuid';
                    changeUuidOnce = false;
                }
                return { uuid };
            default: throw new Error(`Unexpected AssetDB message: ${message}`);
        }
    } } };
    try {
        const change = importType => handler.execute({ action: 'set_image_import_type', url, importType });
        const failed = await change('sprite-frame');
        assert(!failed.success && failed.error.includes(textureUuid), 'reject changed Texture2D identity');
        assert(JSON.stringify(meta) === JSON.stringify(originalMeta), 'restore original metadata on UUID mismatch');
        const [sprite, texture] = await Promise.all([change('sprite-frame'), change('texture')]);
        assert(sprite.success && sprite.data.textureUuid === textureUuid, 'first queued import retains the stored UUID');
        assert(texture.success && texture.data.previousImportType === 'sprite-frame' && meta.userData.type === 'texture',
            'opposite queued requests finish in order');
    } finally {
        if (priorEditor === undefined) delete globalThis.Editor;
        else globalThis.Editor = priorEditor;
    }
}

// ============================================================
// Summary
// ============================================================
section('SUMMARY \u2014 Offline Tests');
console.log(`\n  \u2705 Passed: ${PASS}`);
console.log(`  \u274C Failed: ${FAIL}`);
console.log(`  Total:    ${TOTAL}`);
console.log(`  Pass rate: ${(PASS / TOTAL * 100).toFixed(1)}%`);
console.log(FAIL === 0 ? '\n  \uD83C\uDF89 ALL TESTS PASSED!' : `\n  \u26A0\uFE0F ${FAIL} test(s) failed.`);
process.exit(FAIL > 0 ? 1 : 0);
