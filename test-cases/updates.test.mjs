import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { Readable } from 'node:stream';
import { createRequire } from 'node:module';
import https from 'node:https';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const { checkForUpdate } = require('../dist/update-checker');
const { version } = require('../package.json');
const productPage = 'https://www.vberai.com/game-engines/cocos';
const base = 'https://api.vberai.com/api/v1/products/cocos-mcp/';
const response = data => ({ success: true, data: { productCode: 'cocos-mcp', ...data } });

function feed(t, ...responses) {
    const calls = [];
    t.mock.method(https, 'get', (url, options, handle) => {
        calls.push({ url, options });
        const request = new EventEmitter();
        const call = calls[calls.length - 1];
        request.destroy = () => {
            call.cancelled = true;
            request.emit('close');
        };
        const body = responses.shift();
        queueMicrotask(() => {
            if (call.cancelled) return;
            if (body instanceof Error) {
                request.emit('error', body);
                request.emit('close');
                return;
            }
            const raw = typeof body === 'string' ? body : JSON.stringify(body ?? {});
            const message = Readable.from([Buffer.from(raw)]);
            message.statusCode = body?.statusCode ?? 200;
            message.once('close', () => request.emit('close'));
            handle(message);
        });
        return request;
    });
    return calls;
}

test('update checks use only public product endpoints and match localized notes by release', async t => {
    const url = 'https://www.vberai.com/zh-CN/game-engines/cocos';
    const calls = feed(t,
        response({ version: 'v1.10.0', releaseNotes: 'fallback', downloadUrl: url }),
        response({ changelog: [{ version: '1.9.9', releaseNotes: 'different release' },
            { version: '1.10.0', releaseNotes: '修复说明' }] }));
    assert.deepEqual(await checkForUpdate('zh'), {
        status: 'available', latestVersion: '1.10.0', changelog: '修复说明', downloadUrl: url
    });
    assert.deepEqual(calls, ['version?edition=standalone', 'changelog?edition=standalone&locale=zh-CN']
        .map(path => ({ url: base + path, options: { headers: { Accept: 'application/json' } } })));
});

test('manual checks never request or expose release notes for a downgrade', async t => {
    const calls = feed(t, response({ version: '1.8.3', releaseNotes: 'outdated notes', downloadUrl: productPage }));
    assert.deepEqual(await checkForUpdate('zh', true), { status: 'current', latestVersion: '1.8.3' });
    assert.equal(calls.length, 1);
});

test('same and older releases stay silent, manual checks can still read matching notes', async t => {
    const calls = feed(t, response({ version }), response({ version: '1.8.3' }), response({ version }),
        response({ changelog: [{ version, releaseNotes: 'notes' }] }));
    assert.equal((await checkForUpdate('en')).status, 'current');
    assert.equal((await checkForUpdate('en')).status, 'current');
    assert.equal(calls.length, 2);
    const manual = await checkForUpdate('fil', true);
    assert.equal(manual.status, 'current');
    assert.equal(manual.changelog, 'notes');
    assert.ok(calls.at(-1).url.endsWith('locale=fil'));
});

test('unavailable or mismatched logs fall back to the version notes and trusted product page', async t => {
    const newer = response({ version: '2.0.0', downloadUrl: 'https://example.invalid/update',
        releaseNotes: { 'zh-TW': '說明', 'en-US': 'English' } });
    const calls = feed(t, newer, new Error('offline'), newer,
        response({ changelog: [{ version: '1.0.0', releaseNotes: 'wrong notes' }] }));
    const result = await checkForUpdate('zh-TW');
    assert.equal(result.changelog, '說明');
    assert.equal(result.downloadUrl, productPage);
    assert.equal((await checkForUpdate('en&extra=bad')).changelog, 'English');
    assert.ok(calls.at(-1).url.endsWith('locale=en-US'));
});

test('network failures, redirects and invalid releases never report a successful check', async t => {
    const invalid = [new Error('offline'), 'not JSON', { statusCode: 302 }, { success: false },
        response({ version: '3.0.0', productCode: 'other' }), response({ version: '3.0.0-beta' }),
        response({ version: '2.0.0', releaseNotes: 'x'.repeat(512 * 1024) })];
    const calls = feed(t, ...invalid);
    for (const _ of invalid) assert.deepEqual(await checkForUpdate('en'), { status: 'error' });
    assert.equal(calls.length, invalid.length);
});

test('the download button cannot be redirected to an arbitrary URL by the feed', async () => {
    const open = require('../static/external-links');
    for (const address of ['file:///tmp/test', 'javascript:void(0)', 'http://www.vberai.com/game-engines/cocos',
        'https://www.vberai.com.example.org/game-engines/cocos', 'https://www.vberai.com@other.test/game-engines/cocos',
        productPage + '?next=https://example.org', 'https://www.vberai.com/other']) {
        assert.equal(open.downloadPage(address), productPage);
        await assert.rejects(open(address), /Unsupported/);
    }
});

test('automatic checks and skipped releases are local preferences preserved across language changes', t => {
    const dir = mkdtempSync(join(tmpdir(), 'cocos-update-'));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const prefs = require('../static/panel-i18n');
    prefs.configureStorage(() => dir);
    assert.equal(prefs.savePreferences({ autoCheck: false, skippedVersion: '2.0.0' }), true);
    assert.equal(prefs.setLanguage('ja'), true);
    assert.deepEqual(prefs.readPreferences(), { language: 'ja', autoCheck: false, skippedVersion: '2.0.0' });
});

// Capture the real panel component without starting Creator or writing user preferences.
async function mountPanel(t, request) {
    const vue = require('vue');
    const { renderToString } = require('vue/server-renderer');
    const components = {};
    const dir = mkdtempSync(join(tmpdir(), 'cocos-panel-'));
    const previous = { Editor: global.Editor, window: global.window };
    t.after(() => {
        Object.assign(global, previous);
        rmSync(dir, { recursive: true, force: true });
    });
    global.Editor = { Panel: { define: panel => panel }, I18n: { language: 'en' }, Message: { request } };
    global.window = { addEventListener() {}, removeEventListener() {} };
    t.mock.method(vue, 'createApp', () => ({
        config: { compilerOptions: {} },
        component(name, component) { components[name] = component; },
        mount() {}
    }));
    const panel = require('../dist/panels/default');
    require('../static/panel-i18n').configureStorage(() => dir);
    panel.ready.call({ $: { app: {} } });
    let state;
    const render = async () => {
        const component = components.McpServerApp;
        const app = vue.createSSRApp({ ...component, setup() { return state ??= component.setup(); } });
        app.component('McpIcon', components.McpIcon);
        return renderToString(app);
    };
    await render();
    return { state, render };
}

test('retry reuses the open dialog, blocks duplicate requests and respects dismissal', async t => {
    let requests = 0, openings = 0, finish;
    const pending = new Promise(resolve => { finish = resolve; });
    const { state, render } = await mountPanel(t, async () => ++requests === 1 ? { status: 'error' } : pending);
    state.updateDialog.value = { open: false, showModal() { openings++; this.open = true; } };
    await state.checkUpdates(true);
    assert.match(await render(), /Retry/);
    const retry = state.checkUpdates(true);
    await state.checkUpdates(true);
    const waiting = await render();
    assert.match(waiting, /class="update-spinner"/);
    assert.doesNotMatch(waiting, /Retry/);
    assert.equal(requests, 2);
    state.updateDialog.value.open = false;
    finish({ status: 'current', latestVersion: '1.8.3', changelog: 'outdated notes' });
    await retry;
    assert.equal(openings, 1);
    assert.equal(state.updateDialog.value.open, false);
    const html = await render();
    assert.match(html, /No updates available/);
    assert.doesNotMatch(html, /outdated notes|v1\.8\.3|class="release-notes"/);
});

test('a stopped endpoint cannot show a stale copy confirmation after a restart', async t => {
    let running = true;
    const { state, render } = await mountPanel(t, async (_, action) => {
        if (action === 'stop-server') running = false;
        if (action === 'start-server') running = true;
        return { running, port: 3000, success: true };
    });
    const endpoint = async () => (await render()).split('class="endpoint"')[1].split('</div>')[0];
    assert.doesNotMatch(await endpoint(), /copied/);
    await state.changeServer(false);
    state.copied.value = state.httpUrl.value;
    assert.match(await endpoint(), /class="copied"/);
    await state.changeServer(true);
    assert.match(await endpoint(), /disabled/);
    assert.doesNotMatch(await endpoint(), /copied/);
    await state.changeServer(true);
    assert.doesNotMatch(await endpoint(), /copied|disabled/);
});

test('communication loss invalidates the cached endpoint until the next successful status', async t => {
    let connected = true;
    const { state, render } = await mountPanel(t, async () => {
        if (!connected) throw new Error('status unavailable');
        return { running: true, port: 3501, clients: 3 };
    });
    await state.changeServer(false);
    state.copied.value = state.httpUrl.value;
    connected = false;
    await state.changeServer(false);
    assert.equal(state.serverRunning.value, false);
    assert.equal(state.httpUrl.value, '');
    assert.equal(state.copied.value, null);
    const endpoint = (await render()).split('class="endpoint"')[1].split('</div>')[0];
    assert.match(endpoint, /disabled/);
    assert.doesNotMatch(endpoint, /3501|copied/);
    connected = true;
    await state.changeServer(false);
    assert.equal(state.serverRunning.value, true);
    assert.match(state.httpUrl.value, /3501/);
});

test('opting out aborts a pending automatic request and prevents the changelog request', async t => {
    const { cancelUpdate } = require('../dist/update-checker');
    const calls = feed(t, response({ version: '2.0.0' }), response({ changelog: [] }));
    const { state } = await mountPanel(t, async (_plugin, action, ...args) =>
        action === 'cancel-update' ? cancelUpdate(...args) : checkForUpdate(...args));
    const pending = state.checkUpdates(false);
    state.setAutoCheck(false);
    assert.equal(calls[0].cancelled, true);
    await pending;
    await state.checkUpdates(false);
    assert.equal(calls.length, 1);
    assert.equal(state.checking.value, false);
    assert.equal(state.update.value, undefined);
});

test('status loss invalidates manual CLI commands, even if command generation finishes late', async t => {
    let connected = true, finish;
    const pending = new Promise(resolve => { finish = resolve; });
    const { state, render } = await mountPanel(t, async (_, action) => {
        if (action === 'generate-cli-commands') return pending;
        if (!connected) throw new Error('offline');
        return { running: true, port: 3000, clients: 1 };
    });
    await state.changeServer(false);
    state.configMode.value = 'manual';
    const generating = state.refreshCLICommands();
    connected = false;
    await state.changeServer(false);
    finish({ success: true, commands: { claude: 'old-command', gemini: 'old-command' } });
    await generating;
    assert.deepEqual(state.cliCommands.value, {claude: '', gemini: ''});
    assert.doesNotMatch(await render(), /old-command/);
    assert.match(await render(), /disabled[^>]*>Refresh/);
});

test('tool profile recovery notice explains why tools are disabled and when the file is backed up', async t => {
    const { state, render } = await mountPanel(t, async () => ({ success: true, availableTools: [], recovering: true }));
    await state.setTools(false);
    assert.match(await render(), /All tools are off.*back up the original file/);
});

test('Creator with no AbortController can request notes and stop all pending checks on unload', async t => {
    const original = Object.getOwnPropertyDescriptor(global, 'AbortController');
    Object.defineProperty(global, 'AbortController', { configurable: true, value: undefined });
    t.after(() => original ? Object.defineProperty(global, 'AbortController', original) : delete global.AbortController);
    const { cancelAllUpdates } = require('../dist/update-checker');
    const calls = feed(t, response({ version: '2.0.0' }), response({ changelog: [{ version: '2.0.0', releaseNotes: 'release' }] }));
    assert.equal((await checkForUpdate('en', true, 'manual')).changelog, 'release');
    const one = checkForUpdate('zh', false, 'a');
    const two = checkForUpdate('en', true, 'b');
    cancelAllUpdates();
    assert.deepEqual(await Promise.all([one, two]), [{status:'error'}, {status:'error'}]);
    assert.equal(calls.length, 4);
    assert.ok(calls.slice(2).every(item => item.cancelled));
});
