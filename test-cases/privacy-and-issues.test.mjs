import test from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync, mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';

const require = createRequire(import.meta.url);
const { MCPServer } = require('../dist/mcp-server');
const { MCPConfigManager } = require('../dist/mcp-config-manager');
const { redactLog, redactConfig } = require('../dist/tools/cocos/utils/privacy');
const { MCPLogger } = require('../dist/tools/cocos/utils/mcp-logger');
const { SceneTools } = require('../dist/tools/scene-tools');
const { NodeTools } = require('../dist/tools/node-tools');
const { ComponentTools } = require('../dist/tools/component-tools');
const { AssetAdvancedTools } = require('../dist/tools/asset-advanced-tools');
const runner = require('../dist/tools/cocos/utils/headless-runner');

function fixture(t, request = async () => null) {
    const root = mkdtempSync(join(tmpdir(), 'creator-qa-'));
    const project = join(root, 'Sample');
    mkdirSync(project);
    const previous = global.Editor;
    global.Editor = { App: { version: '3.8.6' }, Project: { name: 'Sample', path: project }, Message: { request } };
    t.after(() => {
        if (previous === undefined) delete global.Editor;
        else global.Editor = previous;
        MCPLogger.clear();
        rmSync(root, { recursive: true, force: true });
    });
    const server = new MCPServer({ port: 3000, autoStart: false, allowLanAccess: false, maxConnections: 5 });
    server.setupTools();
    const marker = randomUUID();
    const check = value => {
        const text = JSON.stringify(value);
        assert(!text.includes(marker), 'a private fixture value reached the client');
        assert(!text.includes(JSON.stringify(project).slice(1, -1)), 'project root reached the client');
    };
    async function call(tool, args) {
        const result = await server.executeToolCall('cocos_' + tool, args);
        check(result);
        return result;
    }
    return { call, check, marker, project, server };
}

test('log readers, search context and in-memory diagnostics mask credentials and local paths', async t => {
    const { call, marker, project, check } = fixture(t);
    const keys = ['client_secret', 'id_token', 'AWS_SECRET_ACCESS_KEY', 'PRIVATE_KEY', 'DATABASE_URL',
        'npm_token', 'pwd', 'accessKeyId', 'apiKey', 'password', 'authorization', 'set-cookie', 'refreshToken'];
    const data = keys.map(k => '[ERROR] ' + k + '=' + marker);
    const keyLabel = ['PRIVATE', 'KEY'].join(' ');
    data.push('[INFO] normal output', JSON.stringify({ clientSecret: marker }), 'Bearer ' + marker,
        'Basic ' + marker, 'https://example:' + marker + '@example.test/path', project + '/assets',
        '-----BEGIN ' + keyLabel + '-----\n' + marker + '\n-----END ' + keyLabel + '-----');
    for (const line of data) {
        check(redactLog(line));
        MCPLogger.info('fixture', line);
    }
    mkdirSync(join(project, 'temp/logs'), { recursive: true });
    writeFileSync(join(project, 'temp/logs/project.log'), data.join('\n'));
    for (const action of ['console_logs', 'log_read', 'log_search', 'mcp_log_read']) {
        const output = await call('editor', { action, ...(action === 'log_search' && { keyword: 'ERROR' }) });
        assert(output.success);
        assert.match(JSON.stringify(output), /redacted/);
        if (action !== 'log_search') assert.match(JSON.stringify(output), /normal output/);
    }
    for (const base of ['Users', 'home']) check(redactLog('/' + base + '/' + marker + '/fixture'));
    check(redactLog(['C:', 'Users', marker, 'fixture'].join('\\')));
});

test('preference reads, scalar lookups, writes, search, project settings and both export formats are safe', async t => {
    const { marker, project, call, check } = fixture(t, async (_, op, category, key, value) => {
        if (op === 'set-config') { assert.equal(value, marker); return true; }
        if (op === 'query-config') return key ? marker : config;
    });
    const config = { window: { size: 720 }, items: [{ password: marker }], clientSecret: marker,
        env: [{ name: 'ACCESS_TOKEN', value: marker }], workspace: project, nested: JSON.stringify({ privateKey: marker }) };
    check(redactConfig(config));
    assert.equal(config.items[0].password, marker);
    for (const action of ['pref_all', 'pref_get', 'pref_search', 'pref_export', 'project_settings', 'project_info']) {
        const result = await call('editor', { action, category: 'extensions', query: 'items' });
        assert(result.success, action);
        if (action === 'pref_export') {
            const json = JSON.parse(result.data.jsonData);
            assert.equal(json.preferences.extensions.window.size, 720);
            assert.equal(json.preferences.extensions.items[0].password, '[redacted]');
        }
    }
    for (const action of ['pref_get', 'pref_set']) {
        const result = await call('editor', { action, category: 'extensions', path: 'nested[0].password', value: marker });
        assert(result.success);
        assert.equal(result.data[action === 'pref_get' ? 'config' : 'value'], '[redacted]');
    }
});

test('project validation accepts a project name or local path without echoing the path', async t => {
    const { project, call } = fixture(t);
    const args = { topic: 'tool_guide', query: 'node.create' };
    for (const expectedProject of [project, 'Sample']) {
        const result = await call('knowledge', { ...args, expectedProject });
        assert(result.success);
        assert.equal(result.project, 'Sample');
    }
    assert((await call('knowledge', { ...args, expectedProject: 'different' })).projectMismatch);
    global.Editor.Project.path += '-switched';
    assert((await call('knowledge', args)).projectMismatch);
});

test('screenshot failures discard page errors, child diagnostics and thrown exceptions', async t => {
    const { project, marker, call } = fixture(t);
    const simulate = t.mock.method(runner, 'runHeadlessCapture', async () => ({
        success: false, error: marker, stderr: marker, pageErrors: [marker], reason: marker
    }));
    const args = { action: 'screenshot', mode: 'content', scenePath: 'Fixture', width: 4, height: 4 };
    assert.equal((await call('capture', args)).success, false);
    simulate.mock.mockImplementation(async () => { throw new Error(marker); });
    assert.equal((await call('capture', args)).success, false);
    simulate.mock.mockImplementation(async ({ outPath }) => {
        assert(outPath.startsWith(project));
        writeFileSync(outPath, 'fixture');
        return { success: true, path: marker, opaquePixels: 1 };
    });
    const result = await call('capture', args);
    assert(result.success);
    assert.match(result.data.path, /^\.[\\/]temp[\\/]/);
});

test('public schemas cover client limits, array items and registered save actions (#8, #9, #11, #14)', t => {
    const { server } = fixture(t);
    const tools = server.getAvailableTools();
    const name = MCPConfigManager.projectServerName('a'.repeat(180));
    assert.notEqual(name, MCPConfigManager.projectServerName('a'.repeat(181)));
    assert.equal(tools.length, 16);
    const walk = value => {
        if (!value || typeof value !== 'object') return;
        if ([value.type].flat().includes('array')) assert(value.items);
        Object.values(value).forEach(walk);
    };
    for (const tool of tools) {
        assert(('mcp_' + name + '_' + tool.name).length <= 60);
        walk(tool.inputSchema);
    }
    const src = readFileSync(new URL('../source/mcp-server.ts', import.meta.url), 'utf8');
    const saving = src.split('const SCENE_MODIFYING_ACTIONS = new Set([')[1].split(']);')[0];
    const actions = new Set(tools.flatMap(tool => tool.inputSchema.properties.action?.enum ?? []));
    for (const [, action] of saving.matchAll(/'(\w+)'/g)) assert(actions.has(action), action);
});

test('node list uses recursive paths even without parent references (#28)', async t => {
    fixture(t, async () => [{ name: 'Canvas', children: [{ name: 'Panel', children: [{ name: 'Go', uuid: 'nested' }] }] }]);
    const tools = new NodeTools();
    const result = await tools.execute('node_query', { action: 'list_all' });
    assert.equal(result.data.nodes.at(-1).path, 'Canvas/Panel/Go');
    const found = await tools.execute('node_query', { action: 'find', pattern: 'Go' });
    assert.equal(found.data[0].path, 'Canvas/Panel/Go');
});

test('scripts resolve to the compiled class of the selected asset and reject missing or unrelated components (#15, #18)', async t => {
    let created = false;
    const writes = [];
    fixture(t, async (_, op, args) => {
        if (op === 'query-uuid') return 'source';
        if (op === 'query-components') return [{ cid: 'registered', assetUuid: 'source', name: 'ActualClass' }];
        if (op === 'query-node') return { __comps__: created ? [{ __type__: 'cc.MissingScript' }, { __type__: 'OtherScript' }] : [] };
        if (op === 'create-component') { created = true; writes.push(args.component); }
    });
    const script = await new NodeTools().execute('node_script_management', { action: 'attach', nodeUuid: 'n', scriptPath: 'db://assets/Alias.ts' });
    assert.equal(script.success, false);
    created = false;
    const component = await new ComponentTools().execute('component_manage', { action: 'add', nodeUuid: 'n', componentType: 'ActualClass' });
    assert.equal(component.success, false);
    assert.deepEqual(writes, ['registered', 'registered']);
});

test('cancelled scene saves block navigation and preserve recovery files (#18)', async t => {
    let opened = false;
    const { project } = fixture(t, async (_, op) => {
        if (op === 'save-scene') return false;
        if (op === 'query-uuid') return 'other';
        if (op === 'query-dirty') return true;
        if (op === 'query-current-scene') return 'current';
        if (op === 'query-url') return 'db://assets/Current.scene';
        if (op === 'open-scene') opened = true;
    });
    const dir = join(project, 'temp/scene/cache');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'info.json'), '{}');
    const scenes = new SceneTools();
    for (const action of ['save', 'open', 'create', 'close']) {
        const result = await scenes.execute('scene_management', { action, sceneName: 'Test', savePath: 'db://assets/Test.scene', scenePath: 'db://assets/Test.scene' });
        assert.equal(result.success, false);
    }
    assert.equal(opened, false);
    assert.equal(readFileSync(join(dir, 'info.json'), 'utf8'), '{}');
});

test('asset moves verify identity even on null editor returns or an occupied target (#28)', async t => {
    const source = 'db://assets/Before.txt', target = 'db://assets/After.txt';
    let actual = source;
    fixture(t, async (_, op, url) => {
        if (op === 'query-uuid') return url === source || actual === target ? 'original' : 'other';
        if (op === 'query-url') return actual;
        if (op === 'move-asset') return null;
    });
    const assets = new AssetAdvancedTools();
    const run = () => assets.execute('asset_operations', { action: 'move', source, target });
    assert.equal((await run()).success, false);
    actual = target;
    assert.equal((await run()).success, true);
});

test('batch suggestions keep the MCP text block valid JSON after repeated operations', async t => {
    const { server } = fixture(t);
    t.mock.method(server, 'executeToolCall', async () => ({ success: true }));
    for (let id = 1; id <= 3; id++) {
        const reply = await server.handleMessage({ jsonrpc: '2.0', id, method: 'tools/call',
            params: { name: 'cocos_node', arguments: { action: 'modify' } } });
        const result = JSON.parse(reply.result.content[0].text);
        assert(result.success);
        if (id === 3) assert.match(result.batchHint, /batch_modify/);
    }
});

test('a log tail starting inside a multi-line key masks the entire fragment', async t => {
    const { project, call, marker } = fixture(t);
    const file = join(project, 'temp/logs/project.log');
    mkdirSync(join(project, 'temp/logs'), { recursive: true });
    for (const lines of [2, 4000]) {
        const block = '-----BEGIN PRIVATE KEY-----\n' + ('chunk line ' + marker + '\n').repeat(lines);
        const suffix = 'first\n' + marker + '\n-----END PRIVATE KEY-----\n[INFO] visible output\n';
        writeFileSync(file, block + suffix + ' '.repeat(1024 * 1024 - suffix.length));
        const result = await call('editor', { action: 'console_logs' });
        assert.match(JSON.stringify(result), /visible output/);
    }
});

test('profile import, persistence and recovery are transactional and fail closed', t => {
    const { project } = fixture(t);
    const { ToolManager } = require('../dist/tools/tool-manager');
    const m = new ToolManager();
    const active = m.getCurrentConfiguration();
    const file = join(project, 'settings/tool-manager.json');
    const before = readFileSync(file, 'utf8');
    const row = active.tools[0];
    for (const tools of [[null], [], [{ ...row, name: 'not-a-tool' }], [{ ...row, category: 'unknown' }], [{ ...row, enabled: 'false' }], [row, row]]) {
        assert.throws(() => m.importConfiguration(JSON.stringify({ ...active, tools })));
    }
    assert.throws(() => m.updateToolStatusBatch(active.id, [{ ...row, enabled: false }, { ...row, name: 'not-a-tool' }]));
    assert.equal(m.getCurrentConfiguration().tools[0].enabled, true);
    assert.equal(readFileSync(file, 'utf8'), before);
    const added = m.importConfiguration(JSON.stringify({ ...active, extra: 'test-only', tools: [{ ...row, extra: 'test-only' }] }));
    assert.doesNotMatch(m.exportConfiguration(added.id), /test-only/);
    const broken = JSON.stringify({ currentConfigId: active.id, configurations: [{ ...active, tools: [null] }] });
    writeFileSync(file, broken);
    const recovery = new ToolManager();
    assert.equal(recovery.getToolManagerState().recovering, true);
    assert.deepEqual(recovery.getEnabledTools(), []);
    assert.equal(readFileSync(file, 'utf8'), broken);
    recovery.updateToolStatus(recovery.getCurrentConfiguration().id, row.category, row.name, true);
    assert.equal(new ToolManager().getEnabledTools().length, 1);
    const folder = join(project, 'settings');
    const copy = require('node:fs').readdirSync(folder).find(name => name.endsWith('.bak'));
    assert.equal(readFileSync(join(folder, copy), 'utf8'), broken);
});

test('console clear never returns discarded text or an unfinished key spanning multiple chunks', async t => {
    const { project, call, marker } = fixture(t);
    global.Editor.Message.send = () => {};
    const file = join(project, 'temp/logs/project.log');
    mkdirSync(join(project, 'temp/logs'), { recursive: true });
    writeFileSync(file, 'before ' + marker + ' -----BEGIN PRIVATE');
    assert((await call('editor', { action: 'console_clear' })).success);
    appendFileSync(file, ' KEY-----\n' + marker + '\n-----END PRIVATE KEY-----\n[INFO] visible\n');
    const result = await call('editor', { action: 'console_logs' });
    assert.match(JSON.stringify(result), /visible/);
    appendFileSync(file, '-----BEGIN RSA PRIVATE KEY-----\n' + 'padding\n'.repeat(17000));
    assert((await call('editor', { action: 'console_clear' })).success);
    appendFileSync(file, marker + '\n');
    assert((await call('editor', { action: 'console_logs' })).success);
    appendFileSync(file, '-----END RSA PRIVATE KEY-----\n[INFO] restored\n');
    assert.match(JSON.stringify(await call('editor', { action: 'console_logs' })), /restored/);
});
