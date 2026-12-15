"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.animationOperation = animationOperation;
exports.saveClipCache = saveClipCache;
exports.queryComponentsList = queryComponentsList;
exports.queryAssets = queryAssets;
exports.trySetEditClip = trySetEditClip;
exports.tryChangeAnimationRoot = tryChangeAnimationRoot;
exports.getCreatorAppBundlePaths = getCreatorAppBundlePaths;
exports.buildVersionedApiDocUrl = buildVersionedApiDocUrl;
exports.recordAnimation = recordAnimation;
exports.saveAnimClip = saveAnimClip;
// Creator 3.8+ editor messages shared by the tool handlers.
const version_detector_1 = require("./version-detector");
async function animationOperation(operations, extraArg = null) {
    return Editor.Message.request('scene', 'animation-operation', operations, extraArg);
}
async function saveClipCache(nodeUuid, clipUuid) {
    await Editor.Message.request('animator', 'save-clip-cache', nodeUuid, clipUuid);
}
// query-components supplies the registered class name, CID and script asset UUID.
async function queryComponentsList() {
    return Editor.Message.request('scene', 'query-components');
}
async function queryAssets(pattern) {
    return Editor.Message.request('asset-db', 'query-assets', { pattern });
}
async function trySetEditClip(clipUuid) {
    try {
        await Editor.Message.request('scene', 'set-edit-clip', clipUuid);
        return true;
    }
    catch (_a) {
        return false;
    }
}
async function tryChangeAnimationRoot(nodeUuid, clipUuid) {
    try {
        await Editor.Message.request('scene', 'change-animation-root', nodeUuid, clipUuid);
        return true;
    }
    catch (_a) {
        return false;
    }
}
function getCreatorAppBundlePaths() {
    const v = (0, version_detector_1.getCreatorVersion)();
    const versions = new Set([[v.major, v.minor, v.patch].join('.'), '3.8.6', '3.8.5', '3.8.4']);
    return Array.from(versions, version => '/Applications/Cocos/Creator/' + version +
        '/CocosCreator.app/Contents/Resources/resources/3d/engine/bin/.declarations/cc.d.ts');
}
function buildVersionedApiDocUrl(className, lang = 'en') {
    const version = (0, version_detector_1.getVersionSlug)();
    const base = `https://docs.cocos.com/creator/${version}/api/${lang}`;
    return `${base}/class/${className}`;
}
async function recordAnimation(nodeUuid, enable, clipUuid) {
    if (enable && clipUuid)
        return Editor.Message.request('scene', 'record-animation', nodeUuid, true, clipUuid);
    return Editor.Message.request('scene', 'record-animation', nodeUuid, enable);
}
async function saveAnimClip(nodeUuid, clipUuid) {
    await saveClipCache(nodeUuid, clipUuid);
    await Editor.Message.request('scene', 'save-clip');
}
