"use strict";
/**
 * Built-in Prefab Loader — Runtime discovery of Cocos Creator built-in UI prefab UUIDs.
 *
 * At plugin startup, scans {Editor.App.path}/resources/resources/3d/engine/editor/assets/default_prefab/
 * to read .prefab.meta files and extract UUIDs. This avoids hardcoding version-specific UUIDs.
 *
 * Supports Cocos Creator 3.7.0+.
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.loadBuiltinPrefabMap = loadBuiltinPrefabMap;
exports.getBuiltinPrefabUuid = getBuiltinPrefabUuid;
exports.isBuiltinPrefabType = isBuiltinPrefabType;
exports.getAvailablePrefabTypes = getAvailablePrefabTypes;
exports.destroyPrefabLoader = destroyPrefabLoader;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const mcp_logger_1 = require("./mcp-logger");
let _cache = null;
/**
 * Name normalization: maps various input formats to canonical prefab file names.
 * Keys are lowercase, values are the exact prefab file name (without .prefab).
 */
const NAME_ALIASES = {
    // Direct matches (lowercase)
    'button': 'Button',
    'editbox': 'EditBox',
    'edit_box': 'EditBox',
    'scrollview': 'ScrollView',
    'scroll_view': 'ScrollView',
    'pageview': 'pageView',
    'page_view': 'pageView',
    'slider': 'Slider',
    'progressbar': 'ProgressBar',
    'progress_bar': 'ProgressBar',
    'toggle': 'Toggle',
    'togglecontainer': 'ToggleContainer',
    'toggle_container': 'ToggleContainer',
    'richtext': 'RichText',
    'rich_text': 'RichText',
    'label': 'Label',
    'sprite': 'Sprite',
    'image': 'Sprite', // "image" maps to Sprite prefab
    'graphics': 'Graphics',
    'mask': 'Mask',
    'layout': 'Layout',
    'widget': 'Widget',
    'canvas': 'Canvas',
    'particlesystem2d': 'ParticleSystem2D',
    'particle_system_2d': 'ParticleSystem2D',
    'particle2d': 'ParticleSystem2D',
    'particle': 'ParticleSystem2D',
    'videoplayer': 'VideoPlayer',
    'video_player': 'VideoPlayer',
    'webview': 'WebView',
    'web_view': 'WebView',
    'tiledmap': 'TiledMap',
    'tiled_map': 'TiledMap',
    'spritesplash': 'SpriteSplash',
    'sprite_splash': 'SpriteSplash',
    'spriterenderer': 'SpriteRenderer',
    'sprite_renderer': 'SpriteRenderer',
};
/**
 * Normalize a type name to the canonical prefab file name.
 */
function normalizeTypeName(type) {
    if (!type)
        return null;
    const lower = type.toLowerCase().trim();
    return NAME_ALIASES[lower] || null;
}
const PREFAB_SUBPATH = path.join('resources', 'resources', '3d', 'engine', 'editor', 'assets', 'default_prefab');
/**
 * Get candidate prefab directories from the editor installation.
 * Uses multiple strategies to handle different OS/installation layouts.
 */
function getPrefabDirs() {
    var _a, _b;
    const dirs = [];
    const seen = new Set();
    const add = (d) => { const n = path.normalize(d); if (!seen.has(n)) {
        seen.add(n);
        dirs.push(n);
    } };
    try {
        const editorPath = (_a = Editor === null || Editor === void 0 ? void 0 : Editor.App) === null || _a === void 0 ? void 0 : _a.path;
        const version = ((_b = Editor === null || Editor === void 0 ? void 0 : Editor.App) === null || _b === void 0 ? void 0 : _b.version) || '';
        mcp_logger_1.MCPLogger.info('PrefabLoader', `Editor.App.path = "${editorPath}", version = "${version}"`);
        // Strategy 1: Walk up from Editor.App.path to find default_prefab
        // Editor.App.path may be: .../Creator/3.8.8/resources/app.asar or .../Creator/3.8.8
        if (editorPath) {
            let current = path.resolve(editorPath);
            for (let i = 0; i < 5; i++) {
                add(path.join(current, PREFAB_SUBPATH));
                const parent = path.dirname(current);
                if (parent === current)
                    break;
                current = parent;
            }
        }
        // Strategy 2: Known installation base paths
        // Covers: CocosDashboard, CocosCreator, CocosEditors, custom installs
        const knownDirNames = ['CocosDashboard', 'CocosCreator', 'CocosEditors', 'Cocos'];
        const drives = ['C:', 'D:', 'E:', 'F:'];
        const subPaths = ['Creator', 'editors/Creator', ''];
        const basePaths = [];
        for (const drive of drives) {
            for (const dirName of knownDirNames) {
                for (const sub of subPaths) {
                    basePaths.push(path.join(drive, dirName, sub));
                    basePaths.push(path.join(drive, 'Software', dirName, sub));
                    basePaths.push(path.join(drive, 'Program Files', dirName, sub));
                }
            }
        }
        // User-specific paths
        const home = process.env.HOME || process.env.USERPROFILE || '';
        if (home) {
            basePaths.push(path.join(home, '.CocosCreator', 'Creator'));
            basePaths.push(path.join(home, 'CocosCreator', 'Creator'));
        }
        // With version
        if (version) {
            for (const base of basePaths) {
                add(path.join(base, version, PREFAB_SUBPATH));
            }
        }
        // Strategy 3: Auto-discover — scan base paths for ANY version directory
        for (const base of basePaths) {
            try {
                if (!fs.existsSync(base))
                    continue;
                const versionDirs = fs.readdirSync(base).filter(d => /^\d+\.\d+/.test(d));
                versionDirs.sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
                for (const ver of versionDirs) {
                    add(path.join(base, ver, PREFAB_SUBPATH));
                }
            }
            catch (_c) { }
        }
    }
    catch (_d) { }
    return dirs;
}
/**
 * Scan a prefab directory and its subdirectories for .prefab.meta files.
 * Returns a map of canonical name → UUID.
 */
function scanPrefabDir(baseDir) {
    const map = {};
    function scan(dir) {
        let entries;
        try {
            entries = fs.readdirSync(dir, { withFileTypes: true });
        }
        catch (_a) {
            return;
        }
        for (const entry of entries) {
            const fullPath = path.join(dir, entry.name);
            if (entry.isDirectory()) {
                scan(fullPath);
                continue;
            }
            if (!entry.name.endsWith('.prefab.meta'))
                continue;
            try {
                const meta = JSON.parse(fs.readFileSync(fullPath, 'utf-8'));
                if (meta.uuid) {
                    const name = entry.name.replace('.prefab.meta', '');
                    map[name] = meta.uuid;
                }
            }
            catch (_b) { }
        }
    }
    scan(baseDir);
    return map;
}
/**
 * Load built-in prefab UUID map from the editor installation.
 * Scans default_prefab/ directory for .prefab.meta files.
 * Results are cached — subsequent calls return the cached map.
 */
function loadBuiltinPrefabMap() {
    if (_cache)
        return _cache;
    const dirs = getPrefabDirs();
    for (const dir of dirs) {
        try {
            if (!fs.existsSync(dir))
                continue;
            const map = scanPrefabDir(dir);
            if (Object.keys(map).length > 0) {
                _cache = map;
                mcp_logger_1.MCPLogger.info('PrefabLoader', `Loaded ${Object.keys(map).length} built-in prefab UUIDs from ${dir}`);
                return _cache;
            }
        }
        catch (e) {
            mcp_logger_1.MCPLogger.warn('PrefabLoader', `Failed to scan ${dir}: ${e.message}`);
        }
    }
    mcp_logger_1.MCPLogger.warn('PrefabLoader', 'No built-in prefabs found. UI factory creation will not be available.');
    _cache = {};
    return _cache;
}
/**
 * Get the built-in prefab UUID for a given type name.
 * Supports various input formats: "Button", "button", "scroll_view", "ScrollView", etc.
 * Returns null if not found.
 */
function getBuiltinPrefabUuid(type) {
    const map = loadBuiltinPrefabMap();
    // Try direct match first (exact prefab file name)
    if (map[type])
        return map[type];
    // Try normalized name
    const canonical = normalizeTypeName(type);
    if (canonical && map[canonical])
        return map[canonical];
    return null;
}
/**
 * Check if a type name corresponds to a known built-in prefab.
 */
function isBuiltinPrefabType(type) {
    return getBuiltinPrefabUuid(type) !== null;
}
/**
 * Get all available built-in prefab type names.
 */
function getAvailablePrefabTypes() {
    const map = loadBuiltinPrefabMap();
    return Object.keys(map);
}
/**
 * Clear the cached prefab map. Called on plugin unload.
 */
function destroyPrefabLoader() {
    _cache = null;
}
