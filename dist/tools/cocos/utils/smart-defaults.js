"use strict";
/**
 * Smart defaults for Cocos Creator node/component creation.
 * Provides sensible defaults and dynamic built-in resource resolution.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_SPRITE_FRAME_UUID = void 0;
exports.resolveBuiltinSpriteFrame = resolveBuiltinSpriteFrame;
exports.resolveImageToSpriteFrame = resolveImageToSpriteFrame;
exports.invalidateSpriteFrameCache = invalidateSpriteFrameCache;
exports.getUINodeDefaults = getUINodeDefaults;
exports.getComponentDefaults = getComponentDefaults;
const mcp_logger_1 = require("./mcp-logger");
// Fallback UUID (built-in white sprite default_sprite.png)
exports.DEFAULT_SPRITE_FRAME_UUID = '57520716-48c8-4a19-8acf-41c9f8777fb0@f9941';
/**
 * UI context → built-in sprite frame name mapping.
 * SpriteFrame sub-asset UUID = asset UUID + '@f9941'
 */
const UI_SPRITE_MAP = {
    button: 'default_btn_normal.png',
    btn_pressed: 'default_btn_pressed.png',
    btn_disabled: 'default_btn_disabled.png',
    panel: 'default_panel.png',
    image: 'default_sprite.png',
    sprite: 'default_sprite.png',
    editbox: 'default_editbox_bg.png',
    toggle: 'default_toggle_normal.png',
    toggle_check: 'default_toggle_checkmark.png',
    scrollbar: 'default_scrollbar.png',
    progressbar: 'default_progressbar.png',
};
/** Cache: asset name → SpriteFrame UUID */
let spriteFrameCache = null;
/**
 * Query all built-in UI sprite frames from db://internal/default_ui,
 * build a cache: assetName → spriteFrame UUID.
 */
async function loadBuiltinSpriteFrames() {
    if (spriteFrameCache)
        return spriteFrameCache;
    spriteFrameCache = {};
    try {
        // Use asset-db query-assets to list internal default_ui folder
        const assets = await Editor.Message.request('asset-db', 'query-assets', { pattern: 'db://internal/default_ui/**/*', ccType: 'cc.ImageAsset' });
        if (Array.isArray(assets)) {
            for (const asset of assets) {
                if (asset.name && asset.uuid) {
                    // SpriteFrame sub-asset UUID = main asset UUID + '@f9941'
                    spriteFrameCache[asset.name] = `${asset.uuid}@f9941`;
                }
            }
        }
        mcp_logger_1.MCPLogger.info('SmartDefaults', `Loaded ${Object.keys(spriteFrameCache).length} built-in sprite frames`);
    }
    catch (err) {
        mcp_logger_1.MCPLogger.warn('SmartDefaults', `Failed to query built-in sprites: ${err.message}`);
        // Fallback: try alternative query method
        try {
            const folderInfo = await Editor.Message.request('asset-db', 'query-asset-info', 'db://internal/default_ui');
            if (folderInfo && folderInfo.uuid) {
                const children = await Editor.Message.request('asset-db', 'query-asset-children', folderInfo.uuid);
                if (Array.isArray(children)) {
                    for (const child of children) {
                        if (child.name && child.name.endsWith('.png') && child.uuid) {
                            spriteFrameCache[child.name] = `${child.uuid}@f9941`;
                        }
                    }
                }
            }
        }
        catch (_a) {
            mcp_logger_1.MCPLogger.warn('SmartDefaults', 'Fallback query also failed, using hardcoded defaults');
        }
    }
    return spriteFrameCache;
}
/**
 * Resolve the SpriteFrame UUID for a given UI context.
 * Dynamically queries Cocos Creator internal assets and caches results.
 *
 * @param context - UI context: 'button', 'image', 'panel', 'toggle', etc.
 *                  Or a db:// path for user assets.
 * @returns SpriteFrame UUID string
 */
async function resolveBuiltinSpriteFrame(context) {
    // If it looks like a path or explicit UUID, resolve directly
    if (context.startsWith('db://') || context.length > 30) {
        try {
            const uuid = await Editor.Message.request('asset-db', 'query-uuid', context);
            if (uuid) {
                // Ensure SpriteFrame sub-asset suffix for image assets
                return uuid.includes('@') ? uuid : `${uuid}@f9941`;
            }
        }
        catch (_a) { }
        return exports.DEFAULT_SPRITE_FRAME_UUID;
    }
    const assetName = UI_SPRITE_MAP[context];
    if (!assetName) {
        return exports.DEFAULT_SPRITE_FRAME_UUID;
    }
    const cache = await loadBuiltinSpriteFrames();
    const cachedUuid = cache[assetName];
    if (cachedUuid) {
        mcp_logger_1.MCPLogger.debug('SmartDefaults', `resolveBuiltinSpriteFrame(${context}) => ${cachedUuid}`);
        return cachedUuid;
    }
    // Direct query fallback
    try {
        const info = await Editor.Message.request('asset-db', 'query-asset-info', `db://internal/default_ui/${assetName}`);
        if (info && info.uuid) {
            const sfUuid = `${info.uuid}@f9941`;
            cache[assetName] = sfUuid;
            return sfUuid;
        }
    }
    catch (_b) { }
    mcp_logger_1.MCPLogger.warn('SmartDefaults', `Cannot resolve sprite frame for context "${context}", using default`);
    return exports.DEFAULT_SPRITE_FRAME_UUID;
}
/** Standard SpriteFrame sub-asset suffix in Cocos Creator 3.x */
const SPRITE_FRAME_SUB_ASSET_SUFFIX = '@f9941';
/** Image file extensions that have SpriteFrame sub-assets */
const IMAGE_EXTENSIONS = /\.(png|jpe?g|bmp|webp|gif|tiff?|ico|svg)$/i;
/** 图集类容器：子 SpriteFrame 没有独立文件，只作为容器的 subAssets 存在。 */
const ATLAS_CONTAINER = /^(db:\/\/.+?\.(?:plist|atlas|labelatlas|fnt))\/(.+)$/i;
/**
 * 把图集子路径（.../pack.plist/white）解析成那一帧自己的 uuid。
 *
 * 不能靠 query-uuid + 补 @f9941：图集容器解析出来的是 SpriteAtlas 的 uuid，
 * 而子帧的后缀也不是 f9941（那是图片资源的 SpriteFrame 用的）。把容器 uuid 赋到
 * sprite.spriteFrame 上引擎不报错也不生效，节点就是全黑 —— 「调用成功但没图」。
 * 子帧的真实 uuid 在容器的 subAssets 里。
 */
async function resolveAtlasSubFrameUuid(dbUrl) {
    const m = dbUrl.match(ATLAS_CONTAINER);
    if (!m)
        return '';
    const containerUrl = m[1];
    const frameName = m[2];
    try {
        const info = await Editor.Message.request('asset-db', 'query-asset-info', containerUrl);
        const subs = info && info.subAssets;
        if (!subs || typeof subs !== 'object')
            return '';
        // 帧名带不带扩展名取决于打图集的工具，两种都认一下。
        for (const key of [frameName, frameName.replace(/\.[^/.]+$/, '')]) {
            const sub = subs[key];
            if (sub && sub.uuid)
                return String(sub.uuid);
        }
    }
    catch ( /* fall through */_a) { /* fall through */ }
    return '';
}
/**
 * Resolve an image asset path or UUID to its SpriteFrame sub-asset UUID.
 * In Cocos Creator 3.x, every imported image has a SpriteFrame sub-asset
 * whose UUID = mainAssetUUID + '@f9941'.
 *
 * Handles: db:// paths, raw UUIDs, already-resolved sub-asset UUIDs,
 * and atlas sub-paths (.plist/frameName).
 */
async function resolveImageToSpriteFrame(value) {
    if (!value)
        return '';
    // Already has sub-asset suffix → likely already a SpriteFrame UUID
    if (value.includes('@'))
        return value;
    let uuid = value;
    let isImage = false;
    if (value.startsWith('db://')) {
        // 图集子路径要先于 query-uuid 处理：后者对这类路径给回的是容器 uuid。
        if (ATLAS_CONTAINER.test(value)) {
            // 解析不出就返回空串，让调用方走「找不到」的分支给出警告并退回占位图 ——
            // 绝不能把容器 uuid 顶上去，那会变成一个不报错的全黑节点。
            return await resolveAtlasSubFrameUuid(value);
        }
        isImage = IMAGE_EXTENSIONS.test(value);
        try {
            const resolved = await Editor.Message.request('asset-db', 'query-uuid', value);
            if (!resolved)
                return '';
            uuid = String(resolved);
        }
        catch (_a) {
            return '';
        }
    }
    // If resolved UUID already has sub-asset suffix, return as-is
    if (uuid.includes('@'))
        return uuid;
    // For image paths, always append SpriteFrame sub-asset suffix
    if (isImage)
        return `${uuid}${SPRITE_FRAME_SUB_ASSET_SUFFIX}`;
    // For raw UUIDs (no db:// prefix, no @), assume it's an ImageAsset and append suffix
    // This covers the case where AI passes a raw texture UUID
    if (!value.startsWith('db://'))
        return `${uuid}${SPRITE_FRAME_SUB_ASSET_SUFFIX}`;
    // Non-image db:// path (e.g., .plist atlas) — return as-is
    return uuid;
}
/** Invalidate the sprite frame cache (e.g., after project change) */
function invalidateSpriteFrameCache() {
    spriteFrameCache = null;
}
/**
 * Get default components for a node type when created under a UI parent.
 */
function getUINodeDefaults() {
    return ['cc.UITransform'];
}
/**
 * Get default properties for common component types.
 */
function getComponentDefaults(componentType) {
    switch (componentType) {
        case 'cc.Sprite':
            return {
                spriteFrame: exports.DEFAULT_SPRITE_FRAME_UUID,
                sizeMode: 0 // CUSTOM
            };
        case 'cc.Label':
            return {
                fontSize: 24,
                lineHeight: 26
            };
        case 'cc.Button':
            return {
                transition: 3 // SCALE (0=NONE, 1=COLOR, 2=SPRITE, 3=SCALE)
            };
        case 'cc.UITransform':
            return {
                contentSize: { width: 100, height: 100 }
            };
        default:
            return null;
    }
}
