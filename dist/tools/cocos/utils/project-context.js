"use strict";
/**
 * Project Context — runtime query of project design resolution.
 * Provides cached access to avoid repeated Editor API calls.
 * Used by scene-setup, builder-handler, template-handler to adapt to actual project config.
 *
 * IMPORTANT: `is2D` comes from `scene:query-is2D` which returns the EDITOR VIEW MODE
 * (the 2D/3D toggle in the scene panel), NOT the project type.
 * DO NOT use `is2D` for Camera/Canvas creation decisions — always use 2D defaults
 * because our builder/template system is UI-focused.
 * `is2D` is included only as informational metadata in responses.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.getProjectContext = getProjectContext;
exports.invalidateProjectContext = invalidateProjectContext;
const mcp_logger_1 = require("./mcp-logger");
// --- Defaults (fallback when query fails) ---
const DEFAULT_RESOLUTION = {
    width: 960, height: 640, fitWidth: false, fitHeight: true
};
// --- Cache ---
let _cache = null;
let _cacheTime = 0;
const CACHE_TTL = 30000; // 30 seconds
// --- Public API ---
async function getProjectContext() {
    if (_cache && Date.now() - _cacheTime < CACHE_TTL)
        return _cache;
    const dr = await queryDesignResolution();
    const is2D = await queryIs2D();
    _cache = { designResolution: dr, is2D };
    _cacheTime = Date.now();
    mcp_logger_1.MCPLogger.debug('ProjectContext', `Resolved: ${dr.width}x${dr.height}, is2D(viewMode)=${is2D}`);
    return _cache;
}
function invalidateProjectContext() {
    _cache = null;
}
// --- Internal queries ---
async function queryDesignResolution() {
    var _a, _b, _c;
    try {
        // API pattern verified in capture-handler.ts:407-425
        const settings = await Editor.Message.request('project', 'query-config', 'project');
        const dr = (_a = settings === null || settings === void 0 ? void 0 : settings.general) === null || _a === void 0 ? void 0 : _a.designResolution;
        if (dr && dr.width > 0 && dr.height > 0) {
            return {
                width: Math.round(dr.width),
                height: Math.round(dr.height),
                fitWidth: (_b = dr.fitWidth) !== null && _b !== void 0 ? _b : false,
                fitHeight: (_c = dr.fitHeight) !== null && _c !== void 0 ? _c : true
            };
        }
    }
    catch (err) {
        mcp_logger_1.MCPLogger.debug('ProjectContext', `queryDesignResolution failed: ${err.message}`);
    }
    return Object.assign({}, DEFAULT_RESOLUTION);
}
/**
 * Returns the editor scene-panel 2D/3D view mode toggle.
 * WARNING: This is NOT the project type — it's the editor UI toggle.
 * A 2D project can be in 3D view and vice versa.
 * Used for informational purposes only.
 */
async function queryIs2D() {
    try {
        const result = await Editor.Message.request('scene', 'query-is2D');
        return result !== false;
    }
    catch (_a) {
        return true;
    }
}
