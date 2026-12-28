import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { PrefabHandler } = require('../dist/tools/cocos/handlers/prefab-handler');
const { queryEditorMode } = require('../dist/tools/cocos/utils/editor-mode');
const { MCPServer } = require('../dist/mcp-server');

const main = 'db://assets/Main.scene';
const alpha = 'db://assets/Alpha.prefab';
const beta = 'db://assets/Beta.prefab';

// The 3.8.6 prefab tree has a temporary scene root and no hidden wrapper.
function editor(t) {
    const urls = { main, alpha, beta, other: 'db://assets/Other.scene' };
    const state = { active: 'main', dirty: false, opens: [], saves: [], frames: [] };
    const handler = new PrefabHandler();
    state.call = (action, prefabPath) => handler.execute({ action, prefabPath });
    const uuid = ref => Object.keys(urls).find(id => ref === id || ref === urls[id]);
    const previous = global.Editor;
    t.after(() => { if (previous) global.Editor = previous; else delete global.Editor; });
    // Advance by editor observations instead of wall clock time, including on timeouts.
    t.mock.method(global, 'setTimeout', callback => queueMicrotask(callback));
    global.Editor = { Message: { async request(_, op, arg) {
        switch (op) {
            case 'query-is-ready': {
                const frame = state.frames.shift();
                if (frame === 'unavailable') throw new Error('scene closed');
                if (frame === 'loading') return false;
                if (frame) state.active = frame;
                return true;
            }
            case 'query-current-scene': return state.current ?? state.active;
            case 'query-asset-info': return { uuid: uuid(arg), url: urls[uuid(arg)] };
            case 'query-node-tree': return state.tree ?? {
                uuid: urls[state.active].endsWith('.prefab') ? 'temp-' + state.active : state.active,
                name: 'Scene', type: 'cc.Scene', children: [{ name: 'Node' }]
            };
            case 'query-dirty': return state.dirty;
            case 'open-asset':
                state.opens.push(arg);
                if (state.enter) return state.enter();
                state.active = uuid(arg);
                return true;
            case 'save-scene':
                state.saves.push(state.active);
                if (state.save) return state.save();
                state.dirty = false;
                return true;
            case 'open-scene':
                state.opens.push(arg);
                if (state.exit) return state.exit();
                state.active = arg;
                return undefined;
            default: throw new Error('Unexpected operation: ' + op);
        }
    } } };
    return state;
}

test('consecutive edits wait for the original scene even across a transient scene frame', async t => {
    const e = editor(t);
    for (const [path, id] of [[alpha, 'alpha'], [beta, 'beta']]) {
        e.enter = () => { e.frames.push('loading', 'unavailable', 'main', id); };
        const entered = await e.call('edit_enter', path);
        assert.equal(entered.data.currentMode, 'prefab-edit');
        assert.equal(entered.data.verified, true);
        e.dirty = true;
        assert.equal((await e.call('edit_save')).data.prefabPath, path);
        e.exit = () => { e.frames.push('main', id, 'unavailable', 'other', 'main'); };
        const exited = await e.call('edit_exit');
        assert.equal(exited.data.status, 'scene');
        assert.equal(exited.data.currentRoot.uuid, 'main');
        assert.equal(exited.data.verified, true);
        assert.equal(e.frames.length, 0);
        assert.equal((await e.call('edit_exit')).success, true);
    }
    assert.deepEqual(e.opens, [alpha, 'main', beta, 'main']);
    assert.deepEqual(e.saves, ['alpha', 'beta']);
});

test('failed or timed-out exit retains the return target and blocks unsafe follow-up operations', async t => {
    const e = editor(t);
    assert.ok((await e.call('edit_enter', alpha)).success);
    e.exit = () => false;
    assert.equal((await e.call('edit_exit')).success, false);
    e.exit = () => undefined; // accepted, but the active prefab never changes
    const failed = await e.call('edit_exit');
    assert.equal(failed.success, false);
    assert.notEqual(failed.data?.status, 'scene');
    assert.equal((await e.call('edit_enter', beta)).success, false);
    assert.equal((await e.call('edit_test', alpha)).success, false);
    assert.equal((await e.call('edit_save')).data.prefabPath, alpha);
    e.exit = undefined;
    assert.equal((await e.call('edit_exit')).data.currentRoot.uuid, 'main');
    assert.ok((await e.call('edit_enter', beta)).success);
});

test('rejects overlapping requests, mismatched paths, cancelled saves and unsaved exits', async t => {
    const e = editor(t);
    const entering = e.call('edit_enter', alpha);
    assert.equal((await e.call('edit_enter', beta)).success, false);
    assert.ok((await entering).success);
    assert.equal((await e.call('edit_save', beta)).success, false);
    assert.equal((await e.call('edit_exit', beta)).success, false);
    e.dirty = true;
    e.save = () => false;
    assert.equal((await e.call('edit_save')).success, false);
    e.save = () => true;
    assert.equal((await e.call('edit_save')).success, false);
    assert.equal((await e.call('edit_exit')).success, false);
    assert.deepEqual(e.opens, [alpha]);
    e.save = undefined;
    assert.ok((await e.call('edit_save')).success);
    assert.ok((await e.call('edit_exit')).success);
});

test('never saves or closes an unrelated prefab, or guesses a scene without a session', async t => {
    const e = editor(t);
    e.active = 'beta';
    assert.equal((await e.call('edit_exit')).success, false);
    e.active = 'main';
    e.enter = () => { e.active = 'beta'; };
    assert.equal((await e.call('edit_enter', alpha)).success, false);
    assert.equal((await e.call('edit_save', alpha)).success, false);
    assert.equal((await e.call('edit_exit', alpha)).success, false);
    assert.deepEqual(e.saves, []);
    assert.deepEqual(e.opens, [alpha]);
});

test('mode detection handles URLs and wrapped values, and automatic saves skip prefabs', async t => {
    const e = editor(t);
    const server = new MCPServer({ autoStart: false });
    e.dirty = true;
    e.active = 'alpha';
    e.current = { uuid: 'alpha' };
    assert.equal((await queryEditorMode()).mode, 'prefab-edit');
    await server.doAutoSave();
    e.current = main;
    e.tree = [{ uuid: { value: 'temp' }, children: [{ name: { value: 'should_hide_in_hierarchy' } }] }];
    assert.equal((await queryEditorMode()).mode, 'unknown');
    await server.doAutoSave();
    assert.deepEqual(e.saves, []);
    e.active = 'main';
    e.tree = [{ uuid: { value: 'main' }, children: [] }];
    await server.doAutoSave();
    assert.deepEqual(e.saves, ['main']);
});

test('a stale hierarchy cannot confirm either direction of a switch', async t => {
    const e = editor(t);
    e.enter = () => {
        e.active = 'alpha';
        e.tree = { uuid: 'main', children: [{ name: 'Canvas' }] };
    };
    assert.equal((await e.call('edit_enter', alpha)).success, false);
    assert.equal((await e.call('edit_save')).success, false);
    assert.deepEqual(e.saves, []);
    e.tree = undefined;
    e.exit = () => {
        e.active = 'main';
        e.tree = { uuid: 'temp-alpha', children: [{ name: 'Alpha' }] };
    };
    assert.equal((await e.call('edit_exit')).success, false);
    e.tree = undefined;
    assert.ok((await e.call('edit_exit')).success);
    assert.deepEqual(e.opens, [alpha, 'main']);
});

test('a rejected open releases the busy flag and does not install a save target', async t => {
    const e = editor(t);
    e.enter = () => false;
    assert.equal((await e.call('edit_enter', alpha)).success, false);
    e.active = 'alpha';
    assert.equal((await e.call('edit_save')).success, false);
    e.active = 'main';
    e.enter = () => { throw new Error('editor refused'); };
    assert.equal((await e.call('edit_enter', alpha)).success, false);
    e.enter = undefined;
    assert.ok((await e.call('edit_enter', beta)).success);
});
