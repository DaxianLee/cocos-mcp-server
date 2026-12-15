#!/usr/bin/env node
/**
 * 回归测试 — 确保已知正确行为不退步
 * 不需要编辑器，纯本地跑
 *
 * 冻结的基线值：每个断言都是"曾经正确的行为"，如果失败说明有退步
 */

import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const require = createRequire(import.meta.url);
const __dirname = dirname(fileURLToPath(import.meta.url));
const mod = require(resolve(__dirname, '../dist/tools/cocos/utils/component-knowledge'));
const { KnowledgeHandler } = require(resolve(__dirname, '../dist/tools/cocos/handlers/knowledge-handler'));
const handler = new KnowledgeHandler();

let PASS = 0, FAIL = 0, TOTAL = 0;
function assert(cond, label, detail) {
    TOTAL++;
    if (cond) { PASS++; return; }
    FAIL++; console.log(`  ❌ REGRESSION: ${label}${detail ? ' — ' + detail : ''}`);
}
function section(t) { console.log(`\n${'═'.repeat(60)}\n  ${t}\n${'═'.repeat(60)}`); }

async function query(comp) {
    return handler.execute({ action: 'component_properties', topic: 'component_properties', query: comp });
}

// ============================================================
// R1. 组件数量基线（不能减少）
// ============================================================
section('R1. 组件数量基线');

const all = await handler.execute({ action: 'component_properties', topic: 'component_properties' });
const count = all.data?.available?.length || 0;
assert(count >= 67, `组件数 ≥ 67（基线）`, `got ${count}`);

// ============================================================
// R2. 核心组件属性数基线（不能减少）
// ============================================================
section('R2. 核心组件属性数基线');

const baselines = {
    'cc.Button': 14, 'cc.Label': 24, 'cc.Sprite': 10,
    'cc.Widget': 27, 'cc.Layout': 18, 'cc.UITransform': 6,
    'cc.ScrollView': 11, 'cc.Toggle': 17, 'cc.EditBox': 14,
    'cc.Camera': 29, 'cc.DirectionalLight': 23,
    'cc.RichText': 13, 'cc.Graphics': 7, 'cc.Mask': 4,
    'cc.ProgressBar': 5, 'cc.ParticleSystem2D': 45,
    'cc.RigidBody2D': 12, 'cc.RigidBody': 14,
};

for (const [comp, minProps] of Object.entries(baselines)) {
    const r = await query(comp);
    const propCount = Object.keys(r.data?.properties || {}).length;
    assert(propCount >= minProps, `${comp} ≥ ${minProps} props`, `got ${propCount}`);
}

// ============================================================
// R3. 关键属性必须存在（曾经缺失现已修复的）
// ============================================================
section('R3. 关键属性存在性');

const mustExist = {
    'cc.Button': ['target', 'clickEvents', 'normalSprite', 'pressedSprite', 'hoverSprite', 'disabledSprite'],
    'cc.Label': ['enableOutline', 'outlineColor', 'outlineWidth', 'enableShadow', 'shadowColor', 'shadowBlur', 'font'],
    'cc.Sprite': ['spriteAtlas', 'fillType', 'fillCenter', 'fillStart', 'fillRange'],
    'cc.ScrollView': ['content', 'scrollEvents', 'horizontalScrollBar', 'verticalScrollBar'],
    'cc.UITransform': ['contentSize', 'anchorPoint', 'width', 'height', 'anchorX', 'anchorY'],
    'cc.Toggle': ['isChecked', 'checkMark', 'checkEvents', 'interactable', 'transition'],
    'cc.EditBox': ['backgroundImage', 'editingDidBegan', 'textChanged'],
};

for (const [comp, props] of Object.entries(mustExist)) {
    const r = await query(comp);
    const available = Object.keys(r.data?.properties || {});
    for (const prop of props) {
        assert(available.includes(prop), `${comp}.${prop} exists`);
    }
}

// ============================================================
// R4. 之前失败的组件现在必须可查（RichText/Graphics/Mask）
// ============================================================
section('R4. 曾失败组件可查');

for (const comp of ['cc.RichText', 'cc.Graphics', 'cc.Mask', 'dragonBones.ArmatureDisplay']) {
    const r = await query(comp);
    assert(r.success, `${comp}: query succeeds`);
}

// ============================================================
// R5. 类型归一化不退步
// ============================================================
section('R5. 类型归一化');

const typeChecks = [
    ['cc.Button', 'transition', 'Enum'],
    ['cc.Button', 'normalColor', 'cc.Color'],
    ['cc.Button', 'target', 'cc.Node'],
    ['cc.Button', 'clickEvents', 'cc.Component.EventHandler[]'],
    ['cc.Label', 'horizontalAlign', 'Enum'],
    ['cc.Label', 'font', 'cc.Font'],
    ['cc.Sprite', 'type', 'Enum'],
    ['cc.ScrollView', 'content', 'cc.Node'],
];

for (const [comp, prop, expectedType] of typeChecks) {
    const r = await query(comp);
    const actualType = r.data?.properties?.[prop]?.type;
    assert(actualType === expectedType, `${comp}.${prop} type = ${expectedType}`, `got ${actualType}`);
}

// ============================================================
// R6. d.ts 解析基线
// ============================================================
section('R6. D.TS 解析基线');

// 基本解析
assert(mod.parseDtsClass('Button') !== null, 'Button parseable');
assert(mod.parseDtsClass('Label') !== null, 'Label parseable');
assert(mod.parseDtsClass('Sprite') !== null, 'Sprite parseable');

// 别名
assert(mod.parseDtsClass('RichText')?.className === 'RichTextComponent', 'RichText alias works');
assert(mod.parseDtsClass('Graphics')?.className === 'GraphicsComponent', 'Graphics alias works');
assert(mod.parseDtsClass('Mask')?.className === 'MaskComponent', 'Mask alias works');

// 递归继承
const toggle = mod.parseDtsClass('Toggle', { recursive: true });
assert(toggle?.properties?.interactable, 'Toggle inherits interactable');
assert(toggle?.properties?.isChecked, 'Toggle has own isChecked');

// 递归深度限制
const label = mod.parseDtsClass('Label', { recursive: true });
assert(Object.keys(label?.properties || {}).length < 50, 'Label recursion depth limited');

// ============================================================
// R7. Benchmark 分数不低于 95
// ============================================================
section('R7. Benchmark 分数基线');

// Run inline mini-benchmark
const totalComponents = count;
let totalProps = 0, propsWithDesc = 0, propsWithDefault = 0, nonStdTypes = 0;

const STD = new Set(['Boolean','Float','String','Enum','Integer','Object','String[]',
    'cc.Color','cc.Vec2','cc.Vec3','cc.Size','cc.Rect','cc.Vec2[]',
    'cc.Node','cc.SpriteFrame','cc.Font','cc.SpriteAtlas',
    'cc.Material','cc.AudioClip','cc.VideoClip','cc.Texture2D',
    'cc.Mesh','cc.Skeleton','cc.AnimationClip','cc.AnimationClip[]','cc.EffectAsset','cc.TextureCube',
    'cc.Sprite','cc.Label','cc.Camera','cc.ScrollBar','cc.PageViewIndicator',
    'cc.SkeletalAnimation','cc.ParticleAsset','cc.Component.EventHandler[]',
    'cc.PhysicsMaterial','cc.RigidBody2D','cc.DragonBonesAsset','cc.DragonBonesAtlasAsset']);

for (const comp of all.data.available) {
    const r = await query(comp);
    if (!r.success) continue;
    for (const [, info] of Object.entries(r.data?.properties || {})) {
        totalProps++;
        if (info.description?.trim()) propsWithDesc++;
        if (info.default !== undefined) propsWithDefault++;
        if (info.type && !STD.has(info.type) && !info.type?.startsWith('cc.')) nonStdTypes++;
    }
}

assert(totalProps >= 600, `总属性 ≥ 600`, `got ${totalProps}`);
assert(propsWithDesc / totalProps >= 0.99, `描述率 ≥ 99%`, `${(propsWithDesc/totalProps*100).toFixed(1)}%`);
assert(1 - nonStdTypes/totalProps >= 0.97, `类型标准化 ≥ 97%`, `${((1-nonStdTypes/totalProps)*100).toFixed(1)}%`);
assert(propsWithDefault / totalProps >= 0.80, `默认值 ≥ 80%`, `${(propsWithDefault/totalProps*100).toFixed(1)}%`);

// ============================================================
// Summary
// ============================================================
section('SUMMARY — Regression Tests');
console.log(`\n  ✅ Passed: ${PASS}`);
console.log(`  ❌ Failed: ${FAIL}`);
console.log(`  Total:    ${TOTAL}`);
console.log(`  Pass rate: ${(PASS / TOTAL * 100).toFixed(1)}%`);
console.log(FAIL === 0 ? '\n  🎉 NO REGRESSIONS!' : `\n  ⚠️ ${FAIL} REGRESSION(s) detected!`);
process.exit(FAIL > 0 ? 1 : 0);
