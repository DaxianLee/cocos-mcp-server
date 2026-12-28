"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.queryEditorMode = queryEditorMode;
const unknown = () => ({ mode: 'unknown', currentRoot: null, assetUuid: null });
/**
 * Creator uses a temporary cc.Scene to edit a prefab. Its root UUID is not
 * the prefab UUID and some 3.8 versions omit the hidden hierarchy wrapper.
 * Identify the open asset first, and reject incomplete transition snapshots.
 */
async function queryEditorMode() {
    var _a, _b, _c, _d, _e, _f, _g;
    try {
        if (!await Editor.Message.request('scene', 'query-is-ready'))
            return unknown();
        const current = await Editor.Message.request('scene', 'query-current-scene');
        const ref = typeof current === 'string' ? current : (current === null || current === void 0 ? void 0 : current.uuid) || (current === null || current === void 0 ? void 0 : current.url);
        if (!ref)
            return unknown();
        const asset = await Editor.Message.request('asset-db', 'query-asset-info', ref);
        if (!(asset === null || asset === void 0 ? void 0 : asset.uuid) || !((_a = asset.url) === null || _a === void 0 ? void 0 : _a.startsWith('db://')))
            return unknown();
        const tree = await Editor.Message.request('scene', 'query-node-tree');
        const root = Array.isArray(tree) ? tree[0] : tree;
        const uuid = (_c = (_b = root === null || root === void 0 ? void 0 : root.uuid) === null || _b === void 0 ? void 0 : _b.value) !== null && _c !== void 0 ? _c : root === null || root === void 0 ? void 0 : root.uuid;
        const children = (_d = root === null || root === void 0 ? void 0 : root.children) !== null && _d !== void 0 ? _d : root === null || root === void 0 ? void 0 : root.__children__;
        if (typeof uuid !== 'string' || !uuid || !Array.isArray(children))
            return unknown();
        const currentRoot = { name: (_g = (_f = (_e = root.name) === null || _e === void 0 ? void 0 : _e.value) !== null && _f !== void 0 ? _f : root.name) !== null && _g !== void 0 ? _g : '', uuid, type: root.type || root.__type__ || '' };
        const assetUuid = asset.uuid;
        if (asset.url.endsWith('.prefab') && children.length) {
            return { mode: 'prefab-edit', assetUuid, currentRoot };
        }
        const wrapped = children.some(child => { var _a, _b; return ((_b = (_a = child === null || child === void 0 ? void 0 : child.name) === null || _a === void 0 ? void 0 : _a.value) !== null && _b !== void 0 ? _b : child === null || child === void 0 ? void 0 : child.name) === 'should_hide_in_hierarchy'; });
        if (asset.url.endsWith('.scene') && !wrapped) {
            return { mode: 'scene', assetUuid, currentRoot };
        }
    }
    catch (_h) {
        // The scene panel can be unavailable between scene:close and scene:ready.
    }
    return unknown();
}
