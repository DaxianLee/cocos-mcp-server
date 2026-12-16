#!/usr/bin/env node
/**
 * MCP 在线集成测试 — 需要编辑器运行 + MCP 服务端口 3000
 *
 * 覆盖:
 *   1. 基础连接 & 场景查询
 *   2. 节点 CRUD (create/info/modify/delete)
 *   3. 节点 create type 参数 (prefab 工厂)
 *   4. composite create_ui 全参数 (spriteFrame/text/fontSize/color)
 *   5. composite create_button / create_label / create_image
 *   6. composite batch_create_button / batch_create_label
 *   7. builder type 字段 (prefab 工厂)
 *   8. builder 传统 components 模式
 *   9. composite setup_widget
 *  10. composite mount_and_bind (if script exists)
 *  11. component add/info/set_property
 *  12. node batch_modify
 *  13. 回归: SpriteFrame UUID 正确性
 *  14. 清理
 *
 * 运行: node test-tools.mjs
 * 环境变量: MCP_PORT=3000 (默认)，MCP_EXPECTED_PROJECT 可指定测试工程名或绝对路径
 */

import http from 'http';

const PORT = process.env.MCP_PORT || 3000;
const expectedProject = process.env.MCP_EXPECTED_PROJECT;
const MCP = `http://127.0.0.1:${PORT}/mcp`;
let PASS = 0, FAIL = 0, SKIP = 0, TOTAL = 0;

function assert(cond, label, detail) {
    TOTAL++;
    if (cond) { PASS++; return true; }
    FAIL++; console.log(`  \u274C ${label}${detail ? ' \u2014 ' + detail : ''}`);
    return false;
}
function skip(label) { TOTAL++; SKIP++; console.log(`  \u23ED ${label} (skipped)`); }
function section(t) { console.log(`\n${'='.repeat(60)}\n  ${t}\n${'='.repeat(60)}`); }

function callMcp(tool, args, timeout = 30000) {
    return new Promise((resolve, reject) => {
        const body = JSON.stringify({
            jsonrpc: '2.0', id: Date.now(), method: 'tools/call',
            params: { name: tool, arguments: expectedProject ? { ...args, expectedProject } : args }
        });
        const req = http.request(MCP, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) },
            timeout,
        }, res => {
            const chunks = [];
            res.on('data', c => chunks.push(c));
            res.on('end', () => {
                try {
                    const data = JSON.parse(Buffer.concat(chunks).toString());
                    const content = data.result?.content || [];
                    const text = content.find(c => c.type === 'text')?.text;
                    resolve(text ? JSON.parse(text) : {});
                } catch (e) { reject(e); }
            });
        });
        req.on('error', reject);
        req.on('timeout', () => { req.destroy(); reject(new Error('timeout')); });
        req.write(body);
        req.end();
    });
}

async function safeCall(tool, args, timeout) {
    try {
        return await callMcp(tool, args, timeout);
    } catch (e) {
        return { success: false, error: e.message };
    }
}

// Track created nodes for cleanup
const cleanupUuids = [];

// ============================================================
// 0. Connectivity check
// ============================================================
try {
    const info = await callMcp('cocos_editor', { action: 'project_info' });
    if (!assert(info.success, 'MCP connectivity', info.error)) process.exit(1);
    console.log(`  Connected to: ${info.data?.name || 'unknown'} (port ${PORT})`);
} catch (e) {
    console.error(`\u274C Cannot connect to MCP at ${MCP}`);
    console.error('   Start editor + plugin first.');
    process.exit(1);
}

// ============================================================
// 1. Scene query
// ============================================================
section('1. Scene query');
const scene = await safeCall('cocos_scene', { action: 'hierarchy' });
assert(scene.success, 'scene hierarchy query');

// ============================================================
// 2. Node CRUD
// ============================================================
section('2. Node CRUD');

const createResult = await safeCall('cocos_node', { action: 'create', name: '__test_node_crud', parent: 'Canvas' });
assert(createResult.success, 'create node');
const crudUuid = createResult.data?.uuid;
if (crudUuid) {
    cleanupUuids.push(crudUuid);

    const infoResult = await safeCall('cocos_node', { action: 'info', node: crudUuid });
    assert(infoResult.success, 'info node');
    assert(infoResult.data?.name === '__test_node_crud', 'info: correct name');

    const modifyResult = await safeCall('cocos_node', { action: 'modify', node: crudUuid, position: { x: 100, y: 50, z: 0 } });
    assert(modifyResult.success, 'modify node position');

    const findResult = await safeCall('cocos_node', { action: 'find', node: '__test_node_crud' });
    assert(findResult.success, 'find node by name');
    assert(findResult.data?.matches?.length >= 1, 'find: at least 1 match');
} else {
    skip('node info (no uuid)');
    skip('node modify (no uuid)');
    skip('node find (no uuid)');
}

// ============================================================
// 3. Node create with type (prefab factory)
// ============================================================
section('3. Node create with type (prefab)');

const btnPrefab = await safeCall('cocos_node', { action: 'create', name: '__test_prefab_btn', parent: 'Canvas', type: 'Button' });
assert(btnPrefab.success, 'create node type=Button');
if (btnPrefab.data?.uuid) {
    cleanupUuids.push(btnPrefab.data.uuid);
    // Verify it has Button-like structure (children)
    const treeResult = await safeCall('cocos_node', { action: 'tree', node: btnPrefab.data.uuid, maxDepth: 2 });
    assert(treeResult.success, 'tree of prefab Button');
}

const lblPrefab = await safeCall('cocos_node', { action: 'create', name: '__test_prefab_lbl', parent: 'Canvas', type: 'Label' });
assert(lblPrefab.success, 'create node type=Label');
if (lblPrefab.data?.uuid) cleanupUuids.push(lblPrefab.data.uuid);

// ============================================================
// 4. Composite create_ui with full params
// ============================================================
section('4. Composite create_ui (full params)');

const cuiBtn = await safeCall('cocos_composite', {
    action: 'create_ui', type: 'Button', parent: 'Canvas',
    name: '__test_cui_btn', text: 'Test Button', fontSize: 32,
    position: { x: 0, y: 100 }, size: { width: 240, height: 70 }
});
assert(cuiBtn.success, 'create_ui Button');
if (cuiBtn.data?.uuid) {
    cleanupUuids.push(cuiBtn.data.uuid);
    assert(cuiBtn.data.type === 'Button', 'create_ui: type in response');
    assert(cuiBtn.data.childUuids, 'create_ui: childUuids in response');
    assert(cuiBtn.data.components, 'create_ui: components in response');
    // Verify instruction mentions UUID
    assert(cuiBtn.instruction?.includes('UUID') || cuiBtn.instruction?.includes('uuid'),
        'create_ui: instruction mentions UUID for child operations');
}

const cuiSlider = await safeCall('cocos_composite', {
    action: 'create_ui', type: 'Slider', parent: 'Canvas',
    name: '__test_cui_slider', position: { x: 0, y: -100 }
});
assert(cuiSlider.success, 'create_ui Slider');
if (cuiSlider.data?.uuid) {
    cleanupUuids.push(cuiSlider.data.uuid);
    assert(cuiSlider.data.children?.length > 0, 'Slider has children');
}

const cuiScroll = await safeCall('cocos_composite', {
    action: 'create_ui', type: 'ScrollView', parent: 'Canvas',
    name: '__test_cui_scroll'
});
assert(cuiScroll.success, 'create_ui ScrollView');
if (cuiScroll.data?.uuid) {
    cleanupUuids.push(cuiScroll.data.uuid);
    assert(cuiScroll.data.children?.length >= 2, 'ScrollView has >= 2 children');
}

// Label with text override
const cuiLabel = await safeCall('cocos_composite', {
    action: 'create_ui', type: 'Label', parent: 'Canvas',
    name: '__test_cui_label', text: 'Custom Text', fontSize: 48
});
assert(cuiLabel.success, 'create_ui Label');
if (cuiLabel.data?.uuid) cleanupUuids.push(cuiLabel.data.uuid);

// ============================================================
// 5. Composite create_button / create_label / create_image
// ============================================================
section('5. Composite single-UI creation');

const cBtn = await safeCall('cocos_composite', {
    action: 'create_button', parent: 'Canvas', name: '__test_comp_btn',
    text: 'Hello', fontSize: 24, size: { width: 180, height: 50 }
});
assert(cBtn.success, 'create_button');
if (cBtn.data?.button?.uuid) cleanupUuids.push(cBtn.data.button.uuid);

const cLbl = await safeCall('cocos_composite', {
    action: 'create_label', parent: 'Canvas', name: '__test_comp_lbl',
    text: 'Score: 0', fontSize: 20
});
assert(cLbl.success, 'create_label');
if (cLbl.data?.uuid) cleanupUuids.push(cLbl.data.uuid);

const cImg = await safeCall('cocos_composite', {
    action: 'create_image', parent: 'Canvas', name: '__test_comp_img',
    size: { width: 80, height: 80 }
});
assert(cImg.success, 'create_image');
if (cImg.data?.uuid) cleanupUuids.push(cImg.data.uuid);

// ============================================================
// 6. Composite batch creation
// ============================================================
section('6. Composite batch creation');

const batchBtn = await safeCall('cocos_composite', {
    action: 'batch_create_button', parent: 'Canvas',
    buttons: [
        { name: '__test_bb1', text: 'A', size: { width: 100, height: 40 } },
        { name: '__test_bb2', text: 'B', size: { width: 100, height: 40 }, position: { x: 0, y: -50 } },
        { name: '__test_bb3', text: 'C', size: { width: 100, height: 40 }, position: { x: 0, y: -100 } }
    ]
});
assert(batchBtn.success, 'batch_create_button');
assert(batchBtn.data?.created === 3, 'batch_create_button: 3 created', `got ${batchBtn.data?.created}`);
for (const r of (batchBtn.data?.results || [])) {
    if (r.uuid) cleanupUuids.push(r.uuid);
}

const batchLbl = await safeCall('cocos_composite', {
    action: 'batch_create_label', parent: 'Canvas',
    labels: [
        { name: '__test_bl1', text: 'X' },
        { name: '__test_bl2', text: 'Y' },
        { name: '__test_bl3', text: 'Z' }
    ]
});
assert(batchLbl.success, 'batch_create_label');
assert(batchLbl.data?.created === 3, 'batch_create_label: 3 created', `got ${batchLbl.data?.created}`);
for (const r of (batchLbl.data?.results || [])) {
    if (r.uuid) cleanupUuids.push(r.uuid);
}

// ============================================================
// 7. Builder with type field (prefab)
// ============================================================
section('7. Builder type field (prefab)');

const buildPrefab = await safeCall('cocos_builder', {
    action: 'build', parent: 'Canvas',
    tree: {
        name: '__test_build_prefab',
        type: 'Button',
        position: { x: 200, y: 0 },
        size: { width: 220, height: 55 },
        children: [{
            name: 'Label',
            props: { 'cc.Label': { string: 'Built via Prefab', fontSize: 26 } }
        }]
    }
});
assert(buildPrefab.success, 'builder with type=Button');
if (buildPrefab.data?.rootUuid) {
    cleanupUuids.push(buildPrefab.data.rootUuid);
    assert(buildPrefab.data.totalCreated >= 1, 'builder prefab: totalCreated >= 1', `got ${buildPrefab.data.totalCreated}`);
    // Check that prefab child 'Label' was found and props applied (not created as new)
    const labelNode = buildPrefab.data.nodes?.find(n => n.name === 'Label');
    assert(labelNode, 'builder prefab: Label child in nodes list');
}

// ============================================================
// 8. Builder traditional components mode
// ============================================================
section('8. Builder traditional mode');

const buildTraditional = await safeCall('cocos_builder', {
    action: 'build', parent: 'Canvas',
    tree: {
        name: '__test_build_trad',
        size: { width: 300, height: 200 },
        components: ['cc.Sprite'],
        props: { 'cc.Sprite': { sizeMode: 0 } },
        children: [
            {
                name: 'Title',
                position: { x: 0, y: 60 },
                components: ['cc.Label'],
                props: { 'cc.Label': { string: 'Traditional', fontSize: 30, horizontalAlign: 1 } }
            },
            {
                name: 'SubText',
                position: { x: 0, y: -30 },
                components: ['cc.Label'],
                props: { 'cc.Label': { string: 'Sub text', fontSize: 18 } }
            }
        ]
    }
});
assert(buildTraditional.success, 'builder traditional mode');
if (buildTraditional.data?.rootUuid) {
    cleanupUuids.push(buildTraditional.data.rootUuid);
    assert(buildTraditional.data.totalCreated === 3, 'builder trad: 3 nodes created', `got ${buildTraditional.data.totalCreated}`);
}

// ============================================================
// 9. Composite setup_widget
// ============================================================
section('9. Composite setup_widget');

// Create a test node first, then setup widget
const widgetNode = await safeCall('cocos_node', { action: 'create', name: '__test_widget', parent: 'Canvas' });
if (widgetNode.success && widgetNode.data?.uuid) {
    cleanupUuids.push(widgetNode.data.uuid);
    const widgetResult = await safeCall('cocos_composite', {
        action: 'setup_widget', node: widgetNode.data.uuid,
        align: 'full', margin: { top: 10, bottom: 10, left: 10, right: 10 }
    });
    assert(widgetResult.success, 'setup_widget full');
    assert(widgetResult.data?.verified === true || widgetResult.data?.failedProperties?.length === 0, 'setup_widget verified');
} else {
    skip('setup_widget (node creation failed)');
}

// ============================================================
// 10. Component add / info / set_property
// ============================================================
section('10. Component operations');

const compNode = await safeCall('cocos_node', { action: 'create', name: '__test_comp_ops', parent: 'Canvas' });
if (compNode.success && compNode.data?.uuid) {
    const compUuid = compNode.data.uuid;
    cleanupUuids.push(compUuid);

    const addComp = await safeCall('cocos_component', { action: 'add', node: compUuid, componentType: 'cc.Sprite' });
    assert(addComp.success, 'component add cc.Sprite');

    const compInfo = await safeCall('cocos_component', { action: 'info', node: compUuid, componentType: 'cc.Sprite' });
    assert(compInfo.success, 'component info cc.Sprite');

    // Set sizeMode property
    const setProp = await safeCall('cocos_component', {
        action: 'set_property', node: compUuid,
        component: 'cc.Sprite', property: 'sizeMode', value: 0
    });
    assert(setProp.success, 'component set_property sizeMode=0');
} else {
    skip('component add (no uuid)');
    skip('component info (no uuid)');
    skip('component set_property (no uuid)');
}

// ============================================================
// 11. Node batch_modify
// ============================================================
section('11. Node batch_modify');

// Create 3 nodes then batch modify
const bm1 = await safeCall('cocos_node', { action: 'create', name: '__test_bm1', parent: 'Canvas' });
const bm2 = await safeCall('cocos_node', { action: 'create', name: '__test_bm2', parent: 'Canvas' });
const bm3 = await safeCall('cocos_node', { action: 'create', name: '__test_bm3', parent: 'Canvas' });
const bmUuids = [bm1, bm2, bm3].map(r => r.data?.uuid).filter(Boolean);
bmUuids.forEach(u => cleanupUuids.push(u));

if (bmUuids.length === 3) {
    const batchMod = await safeCall('cocos_node', {
        action: 'batch_modify',
        nodes: [
            { node: bmUuids[0], position: { x: -200, y: 200, z: 0 } },
            { node: bmUuids[1], position: { x: 0, y: 200, z: 0 }, scale: { x: 1.5, y: 1.5, z: 1 } },
            { node: bmUuids[2], position: { x: 200, y: 200, z: 0 }, active: false }
        ]
    });
    assert(batchMod.success, 'batch_modify 3 nodes');
    assert(batchMod.data?.modified === 3, 'batch_modify: 3 modified', `got ${batchMod.data?.modified}`);
} else {
    skip('batch_modify (node creation incomplete)');
}

// ============================================================
// 12. Regression: SpriteFrame UUID correctness
// ============================================================
section('12. Regression: SpriteFrame UUID');

// Create an image with default spriteFrame — should NOT produce warnings about missing assets
const sfTest = await safeCall('cocos_composite', {
    action: 'create_image', parent: 'Canvas', name: '__test_sf_reg',
    size: { width: 50, height: 50 }
});
assert(sfTest.success, 'create_image (default SF)');
if (sfTest.data?.uuid) cleanupUuids.push(sfTest.data.uuid);
// Default spriteFrame should NOT trigger "NOT FOUND" warning
const sfWarnings = sfTest.data?.warnings || [];
assert(!sfWarnings.some(w => w.includes('NOT FOUND')), 'default SF: no NOT FOUND warning');

// Create button with spriteFrame='default'
const sfBtn = await safeCall('cocos_composite', {
    action: 'create_button', parent: 'Canvas', name: '__test_sf_btn',
    spriteFrame: 'default', text: 'SF Test'
});
assert(sfBtn.success, 'create_button with spriteFrame=default');
if (sfBtn.data?.button?.uuid) cleanupUuids.push(sfBtn.data.button.uuid);

// ============================================================
// 13. Cleanup
// ============================================================
section('13. Cleanup');

let cleaned = 0;
let cleanFailed = 0;
for (const uuid of cleanupUuids) {
    try {
        const del = await callMcp('cocos_node', { action: 'delete', node: uuid });
        if (del.success) cleaned++;
        else cleanFailed++;
    } catch {
        cleanFailed++;
    }
}
console.log(`  Cleaned ${cleaned}/${cleanupUuids.length} nodes${cleanFailed > 0 ? ` (${cleanFailed} failed)` : ''}`);

// Do not persist a failed cleanup or report success after a cancelled save.
if (assert(cleanFailed === 0, 'all test nodes removed')) {
    const saved = await safeCall('cocos_scene', { action: 'save' });
    if (assert(saved.success, 'scene saved after cleanup', saved.error)) console.log('  Scene saved');
}

// ============================================================
// Summary
// ============================================================
section('SUMMARY \u2014 Integration Tests');
console.log(`\n  \u2705 Passed: ${PASS}`);
console.log(`  \u274C Failed: ${FAIL}`);
console.log(`  \u23ED Skipped: ${SKIP}`);
console.log(`  Total:    ${TOTAL}`);
console.log(`  Pass rate: ${(PASS / (TOTAL - SKIP) * 100).toFixed(1)}% (excl. skipped)`);
console.log(FAIL === 0 ? '\n  \uD83C\uDF89 ALL TESTS PASSED!' : `\n  \u26A0\uFE0F ${FAIL} test(s) failed.`);
process.exit(FAIL > 0 ? 1 : 0);
