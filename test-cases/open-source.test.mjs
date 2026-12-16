import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer, request } from 'node:http';
import { createRequire } from 'node:module';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const pkg = require('../package.json');

test('startup preserves old settings, exposes the public catalogue offline and enforces opt-outs', async t => {
    const dir = mkdtempSync(join(tmpdir(), 'cocos-mcp-'));
    const file = name => join(dir, 'settings', name);
    const occupied = createServer().listen(0, '127.0.0.1');
    await once(occupied, 'listening');
    const port = occupied.address().port;
    const initial = { port, autoStart: true, maxConnections: 5, allowLanAccess: 'false', legacyField: 'unused' };
    mkdirSync(file('.'));
    writeFileSync(file('mcp-server.json'), JSON.stringify(initial));
    writeFileSync(file('tool-manager.json'), JSON.stringify({
        currentConfigId: 'old', configurations: [{ id: 'old', name: 'My tools',
            tools: [{ category: 'node', name: 'deleteNode', enabled: false }] }]
    }));
    // Isolate client configuration discovery and any port resync from real user profiles.
    const home = process.env.HOME;
    process.env.HOME = dir;
    global.Editor = { Project: { path: dir }, App: { path: dir, version: '3.8.6' }, Panel: { define: panel => panel } };
    const { MCPConfigManager } = require('../dist/mcp-config-manager');
    const sync = t.mock.method(MCPConfigManager, 'resyncAllClients', () => new Map());
    const originalConsole = [console.log, console.warn, console.error];
    const { load, unload, methods } = require('../dist/main');
    t.after(() => {
        unload();
        occupied.close();
        delete global.Editor;
        if (home === undefined) delete process.env.HOME;
        else process.env.HOME = home;
        rmSync(dir, { recursive: true, force: true });
    });
    const panels = Object.fromEntries(Object.entries(pkg.panels).map(([id, panel]) => [id, require('../' + panel.main)]));
    for (const { methods: names } of Object.values(pkg.contributions.messages)) {
        for (const name of names) {
            const [id, method] = name.split('.');
            assert.equal(typeof (method ? panels[id].methods[method] : methods[id]), 'function', name);
        }
    }
    const scene = require('../' + pkg.contributions.scene.script);
    for (const method of pkg.contributions.scene.methods) assert.equal(typeof scene.methods[method], 'function', method);
    load();
    assert.deepEqual([console.log, console.warn, console.error], originalConsole);
    for (let n = 0; n < 50 && !existsSync(file('.mcp-port.json')); n++) {
        await new Promise(resolve => setTimeout(resolve, 20));
    }
    const state = methods.getServerStatus();
    assert.equal(state.running, true);
    assert.equal(state.settings.maxConnections, 5);
    assert.equal(state.settings.port, port);
    assert.equal(state.settings.allowLanAccess, false);
    assert.equal('legacyField' in state.settings, false);
    assert.equal('legacyField' in JSON.parse(readFileSync(file('mcp-server.json'))), false);
    assert.ok(state.port > port);
    assert.equal(state.portFallback.actualPort, state.port);
    assert.equal(sync.mock.callCount(), 1);
    const endpoint = JSON.parse(readFileSync(file('.mcp-port.json'), 'utf8')).url;
    const rpc = async (method, params = {}) => {
        const res = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
        assert.equal(res.status, 200);
        const response = await res.json();
        assert.equal(response.error, undefined);
        return response.result;
    };
    const call = async (name, args) => JSON.parse((await rpc('tools/call', { name, arguments: args })).content[0].text);
    // Browser and Host checks must apply before either API is routed (#24, #26).
    const origin = new URL(endpoint).origin;
    for (const path of ['/mcp', '/api/tools', '/api/cocos/node', '/health']) {
        for (const method of ['OPTIONS', 'POST']) {
            const forbidden = await fetch(origin + path, { method, headers: { Origin: 'https://example.invalid' } });
            assert.equal(forbidden.status, 403);
            assert.equal(forbidden.headers.get('access-control-allow-origin'), null);
        }
    }
    for (const value of ['null', 'http://localhost:6060', 'https://localhost', 'file://']) {
        assert.equal((await fetch(endpoint, { method: 'OPTIONS', headers: { Origin: value } })).status, 403);
    }
    const wrongHost = await new Promise((resolve, reject) => {
        request(origin + '/health', { headers: { Host: 'example.invalid' } }, res => {
            res.resume();
            resolve(res.statusCode);
        }).on('error', reject).end();
    });
    assert.equal(wrongHost, 403);
    const sameOrigin = await fetch(endpoint, { method: 'OPTIONS', headers: { Origin: origin } });
    assert.equal(sameOrigin.status, 200);
    assert.equal(sameOrigin.headers.get('access-control-allow-origin'), origin);
    const rest = async (tool, args) => (await fetch(origin + '/api/cocos/' + tool, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(args)
    })).json();
    const initialization = await rpc('initialize');
    assert.equal(initialization.serverInfo.version, pkg.version);
    assert.equal(JSON.stringify(initialization).includes(dir), false);
    assert.equal((await rpc('tools/list')).tools.length, 15);
    assert.match((await call('cocos_node', { action: 'list' })).error, /disabled/);
    assert.match((await rest('node', { action: 'list' })).result.error, /disabled/);
    assert.equal((await rest('knowledge', { topic: 'tool_guide', query: 'node.create' })).success, true);
    await methods.updateToolStatus('cocos', 'node', true);
    const { tools } = await rpc('tools/list');
    assert.equal(tools.length, 16);
    assert.equal(tools.reduce((n, { inputSchema: { properties: p } }) => n + (p.action ?? p.topic).enum.length, 0), 234);
    assert.equal((await call('cocos_knowledge', { topic: 'tool_guide', query: 'node.create' })).success, true);
    assert.equal((await call('cocos_knowledge', { topic: 'component_properties', query: 'cc.Label' })).success, true);
    const { MCPLogger } = require('../dist/tools/cocos/utils/mcp-logger');
    for (let i = 0; i < 505; i++) MCPLogger.info('Test', 'sample-' + i);
    const log = await call('cocos_editor', { action: 'mcp_log_read', lines: 10, keyword: 'sample-504' });
    assert.equal(log.data.total, 500);
    assert.equal(log.data.returned, 1);
    assert.equal(existsSync(join(dir, 'temp', 'logs')), false);
    mkdirSync(join(dir, 'temp', 'logs'), { recursive: true });
    const filePath = join(dir, 'temp', 'logs', 'project.log');
    writeFileSync(filePath, '[INFO] opening scene\n[ERROR] api_key=sample-private-value\n');
    const consoleOutput = await call('cocos_editor', { action: 'console_logs', logType: 'error' });
    assert.equal(consoleOutput.data.returned, 1);
    assert.match(consoleOutput.data.logs[0].message, /redacted/);
    assert.doesNotMatch(JSON.stringify(consoleOutput), /sample-private-value/);
    assert.deepEqual(readdirSync(join(dir, 'temp', 'logs')), ['project.log']);
    await methods.updateToolStatusBatch(tools.map(({name}) => ({ category: 'cocos', name: name.slice(6), enabled: false })));
    assert.equal((await rpc('tools/list')).tools.length, 0);
    assert.equal(methods.getFilteredToolsList().length, 0);
    assert.match((await rest('knowledge', { topic: 'tool_guide' })).result.error, /disabled/);
    assert.equal((await call('cocos_knowledge', { topic: 'tool_guide' })).success, false);
    methods.stopServer();
    assert.deepEqual(MCPLogger.entries(), []);
    assert.equal(methods.getServerStatus().running, false);
    assert.equal(existsSync(file('.mcp-port.json')), false);
    assert.equal(JSON.parse(readFileSync(file('tool-manager.json'))).configurations[0].name, 'My tools');
});

test('only owned, unchanged project entries can be moved or removed', t => {
    const dir = mkdtempSync(join(tmpdir(), 'cocos-mcp-config-'));
    const originalEditor = global.Editor;
    global.Editor = { Project: { path: join(dir, 'one', 'game') } };
    t.after(() => {
        if (originalEditor === undefined) delete global.Editor;
        else global.Editor = originalEditor;
        rmSync(dir, { recursive: true, force: true });
    });
    t.mock.method(require('node:os'), 'homedir', () => dir);
    const clients = require('../dist/mcp-client-configs');
    const { MCPConfigManager: manager } = require('../dist/mcp-config-manager');
    const file = type => join(dir, type === 'codex-cli' ? 'config.toml' : type + '.json');
    t.mock.method(clients, 'getConfigFilePath', file);
    const projectA = Editor.Project.path;
    const name = manager.projectServerName(projectA);
    const first = manager.generateCocosServerConfig(3456, name);
    const next = manager.generateCocosServerConfig(3457, name);
    const legacy = { url: first.serverUrl };
    const custom = { command: 'unrelated', args: ['sample'] };
    writeFileSync(file('cursor'), JSON.stringify({ mcpServers: { 'cocos-creator': legacy, manual: custom } }));
    writeFileSync(file('codex-cli'), 'model = "local"\n');
    writeFileSync(file('windsurf'), '{invalid');
    writeFileSync(file('trae'), JSON.stringify({ mcpServers: { [name]: { url: 'http://example.org:3456/mcp' } } }));
    assert.throws(() => manager.readConfig('windsurf'));
    assert.equal(manager.defaultServerName(projectA), name);
    assert.equal(manager.addServer('cursor', first).success, true);
    assert.equal(manager.addServer('codex-cli', first).success, true);
    assert.equal(manager.removeServer('cursor', 'manual').success, false);
    assert.equal(manager.removeServer('cursor', 'cocos-creator').success, false);
    assert.equal(manager.removeFromAllClients('manual', ['cursor']).size, 0);
    assert.equal(manager.getConfigStatus('manual').find(c => c.clientType === 'cursor').conflict, true);
    Editor.Project.path = join(dir, 'two', 'game');
    assert.notEqual(manager.projectServerName(Editor.Project.path), name);
    assert.equal(manager.removeServer('cursor', name).success, false);
    assert.equal(manager.resyncAllClients(next, 3456).has('cursor'), false);
    assert.equal(manager.readConfig('cursor').mcpServers[name].url, first.serverUrl);
    Editor.Project.path = projectA;
    const results = manager.resyncAllClients(next, 3456);
    assert.ok(results.get('cursor').success);
    assert.ok(results.get('codex-cli').success);
    const cursor = manager.readConfig('cursor');
    assert.deepEqual(cursor.mcpServers[name], { url: next.serverUrl });
    assert.deepEqual(cursor.mcpServers['cocos-creator'], legacy);
    assert.deepEqual(cursor.mcpServers.manual, custom);
    const codex = manager.readConfig('codex-cli');
    assert.equal(codex.mcp_servers[name].url, next.serverUrl);
    assert.equal(codex.model, 'local');
    assert.equal(results.get('windsurf').success, false);
    assert.equal(readFileSync(file('windsurf'), 'utf8'), '{invalid');
    assert.equal(results.has('trae'), false);
    assert.equal(existsSync(file('vscode')), false);
    cursor.mcpServers[name].custom = true;
    writeFileSync(file('cursor'), JSON.stringify(cursor));
    assert.equal(manager.removeServer('cursor', name).success, false);
    assert.equal(manager.resyncAllClients(first, 3457).has('cursor'), false);
    assert.equal(manager.removeFromAllClients(name, ['cursor']).size, 0);
    assert.equal(manager.removeFromAllClients(name, ['cursor', 'codex-cli']).get('codex-cli').success, true);
    assert.equal(manager.readConfig('cursor').mcpServers[name].custom, true);
});

test('client snippets contain only the selected server endpoint', () => {
    const { MCPConfigManager: manager } = require('../dist/mcp-config-manager');
    const config = { ...manager.generateCocosServerConfig(3000, 'cocos-test'),
        headers: { ignored: 'test-data' }, env: { extra: 'test-data' } };
    const snippets = ['codex-cli', 'cursor'].map(type => manager.generateConfigContent(type, config));
    for (const output of [...snippets, ...Object.values(manager.generateCLICommands(config))]) {
        assert.ok(output.includes(config.serverUrl));
        assert.ok(!output.includes('test-data'));
    }
});

test('the panel links directly to Studio and localizes its controls in every language', () => {
    const { messages } = require('../static/panel-i18n');
    const html = readFileSync(new URL('../static/template/vue/mcp-server-app.html', import.meta.url), 'utf8');
    const profiles = readFileSync(new URL('../static/template/default/tool-manager.html', import.meta.url), 'utf8');
    const keys = [...html.matchAll(/\bt\('([a-z_]+)'/g)].map(match => match[1]);
    keys.push(...Array.from(profiles.matchAll(/data-i18n(?:-placeholder)?="([a-z_]+)"/g), m => m[1]));
    require('@vue/compiler-dom').compile(html);
    const brand = require('../static/brand-icon');
    for (const asset of ['../static/server-art.svg', '../docs/images/cocos-mcp.svg']) {
        assert.ok(readFileSync(new URL(asset, import.meta.url), 'utf8').includes(brand), asset);
    }
    assert.equal(pkg.homepage, 'https://www.vberai.com/zh-CN/studio');
    for (const name of ['wordmark', 'studio-link', 'studio-example']) {
        assert.ok(html.includes('class="' + name + '" href="' + pkg.homepage + '" @click.prevent="openExternalUrl($event.currentTarget.href)"'));
    }
    assert.ok(readFileSync(join('static', 'external-links.js'), 'utf8').includes("'" + pkg.homepage + "'"));
    assert.equal(messages.zh.open_vberai, '打开 vberAI');
    for (const locale of Object.values(messages)) {
        for (const k of [...keys, 'server_tab', 'config_tab', 'tools_tab']) assert.ok(locale[k], k);
    }
});

function mockCreator(t, request) {
    const saved = global.Editor;
    global.Editor = { Message: { request }, App: { version: '3.8.6' } };
    t.after(() => {
        if (saved === undefined) delete global.Editor;
        else global.Editor = saved;
    });
}

test('Creator 3.8.6 animation editing reads the clip and root from the scene bridge', async t => {
    mockCreator(t, async (_, op) => op === 'query-current-animation-info' ? { clipid: 'clip', rootid: 'root' } : null);
    const { AnimationHandler } = require('../dist/tools/cocos/handlers/animation-handler');
    const { data } = await new AnimationHandler().execute({ action: 'query_edit_info' });
    assert.deepEqual([data.isEditing, data.clip, data.rootNode], [true, 'clip', 'root']);
});

test('reference image selection and transforms use Creator paths, axes and percentages', async t => {
    const calls = [];
    mockCreator(t, async (_, op, ...args) => {
        if (op === 'query-config') return { images: [{ path: 'a.png' }, { path: 'b.png' }] };
        if (op !== 'query-current') calls.push([op, ...args]);
    });
    const { ViewHandler } = require('../dist/tools/cocos/handlers/view-handler');
    const view = new ViewHandler();
    for (const args of [{ action: 'ref_switch', index: 1 }, { action: 'ref_scale', scaleValue: 0.8 },
        { action: 'ref_opacity', opacity: 0.65 }, { action: 'ref_data', data: { key: 'x', value: 5 } }]) {
        assert.equal((await view.execute(args)).success, true);
    }
    assert.equal((await view.execute({ action: 'ref_switch', index: 10 })).success, false);
    assert.equal((await view.execute({ action: 'ref_opacity', opacity: 3 })).success, false);
    assert.deepEqual(calls, [['switch-image', 'b.png'], ['set-image-data', 'sx', 0.8],
        ['set-image-data', 'sy', 0.8], ['set-image-data', 'opacity', 65], ['set-image-data', 'x', 5]]);
});

test('prefab changes require a real write or confirmation and unlink must survive a fresh query', async t => {
    const dir = mkdtempSync(join(tmpdir(), 'cocos-prefab-'));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const path = join(dir, 'Sample.prefab');
    writeFileSync(path, '[]');
    let linked = true, write = false;
    mockCreator(t, async (_, op, id, recursive) => {
        if (op === 'query-url') return 'db://assets/Sample.prefab';
        if (op === 'query-path') return path;
        assert.equal(id, 'node');
        if (op === 'query-node') return { __prefab__: linked ? { uuid: 'asset' } : null };
        if (op === 'apply-prefab' && write) writeFileSync(path, '[{}]');
        if (op === 'unlink-prefab') {
            assert.equal(recursive, false);
            linked = false;
        }
    });
    const { PrefabTools } = require('../dist/tools/prefab-tools');
    const prefab = new PrefabTools();
    const call = action => prefab.execute('prefab_instance', { action, nodeUuid: 'node' });
    assert.equal((await call('apply')).success, false);
    write = true;
    assert.equal((await call('apply')).data.verified, true);
    assert.equal((await call('unlink')).data.verified, true);
    assert.equal((await call('unlink')).success, false);
});

test('the Spine socket array retains typed elements and verifies the saved target', async t => {
    const node = '11111111-1111-4111-8111-111111111111', target = '22222222-2222-4222-8222-222222222222';
    const path = 'root/marker';
    const element = { type: 'sp.Skeleton.SpineSocket', value: { path: { value: '' }, target: { value: { uuid: '' } } } };
    const sockets = { type: element.type, elementTypeData: element, value: [] };
    mockCreator(t, async (_, op, arg) => {
        if (op === 'query-node-tree') return null;
        if (op === 'query-node') return { __comps__: [{ type: 'sp.Skeleton', value: { sockets } }] };
        if (op === 'set-property') sockets.value = arg.dump.value;
    });
    const { SpineHandler } = require('../dist/tools/cocos/handlers/spine-handler');
    const spine = new SpineHandler();
    const add = () => spine.execute({ action: 'add_socket', node, path, target });
    assert.equal((await add()).success, true);
    assert.equal(sockets.value[0].type, element.type);
    assert.equal(sockets.value[0].value.target.value.uuid, target);
    assert.equal(element.value.path.value, '');
    assert.equal((await add()).success, false);
    assert.equal((await spine.execute({ action: 'remove_socket', node, path })).success, true);
    assert.deepEqual(sockets.value, []);
});

test('session activity keeps the SSE stream open, idle sessions still expire', async t => {
    const { MCPServer } = require('../dist/mcp-server');
    const dir = mkdtempSync(join(tmpdir(), 'mcp-session-'));
    const previous = global.Editor;
    global.Editor = { Project: { path: dir }, App: { path: dir, version: '3.8.6' } };
    const server = new MCPServer({ port: 0, autoStart: false, maxConnections: 2, allowLanAccess: false });
    const original = global.setInterval;
    let cleanup;
    t.mock.method(global, 'setInterval', (fn, delay, ...args) => {
        if (delay === 60000) cleanup = fn;
        return original(fn, delay, ...args);
    });
    t.after(() => {
        server.stop();
        if (previous === undefined) delete global.Editor;
        else global.Editor = previous;
        rmSync(dir, { recursive: true, force: true });
    });
    await server.start();
    const endpoint = 'http://127.0.0.1:' + server.httpServer.address().port + '/mcp';
    const headers = { 'Mcp-Session-Id': 'active' };
    const stream = await fetch(endpoint, { headers });
    const idle = await fetch(endpoint, { headers: { 'Mcp-Session-Id': 'idle' } });
    for (const client of server.getClients()) client.lastActivity = new Date(Date.now() - 360000);
    const ping = await fetch(endpoint, { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', method: 'ping', id: 1 }) });
    assert.equal((await ping.json()).id, 1);
    cleanup();
    assert.deepEqual(server.getClients().map(c => c.id), ['active']);
    await stream.body.cancel();
    await idle.body.cancel();
});
