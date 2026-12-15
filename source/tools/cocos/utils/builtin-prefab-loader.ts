/**
 * Built-in Prefab Loader — Runtime discovery of Cocos Creator built-in UI prefab UUIDs.
 *
 * At plugin startup, scans {Editor.App.path}/resources/resources/3d/engine/editor/assets/default_prefab/
 * to read .prefab.meta files and extract UUIDs. This avoids hardcoding version-specific UUIDs.
 *
 * Supports Cocos Creator 3.7.0+.
 */

import * as fs from 'fs';
import * as path from 'path';
import { MCPLogger } from './mcp-logger';

declare const Editor: any;

/** Canonical type name → prefab UUID */
type PrefabMap = Record<string, string>;

let _cache: PrefabMap | null = null;

/**
 * Name normalization: maps various input formats to canonical prefab file names.
 * Keys are lowercase, values are the exact prefab file name (without .prefab).
 */
const NAME_ALIASES: Record<string, string> = {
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
    'image': 'Sprite',          // "image" maps to Sprite prefab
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
function normalizeTypeName(type: string): string | null {
    if (!type) return null;
    const lower = type.toLowerCase().trim();
    return NAME_ALIASES[lower] || null;
}

const PREFAB_SUBPATH = path.join('resources', 'resources', '3d', 'engine', 'editor', 'assets', 'default_prefab');

/**
 * Get candidate prefab directories from the editor installation.
 * Uses multiple strategies to handle different OS/installation layouts.
 */
function getPrefabDirs(): string[] {
    const dirs: string[] = [];
    const seen = new Set<string>();
    const add = (d: string) => { const n = path.normalize(d); if (!seen.has(n)) { seen.add(n); dirs.push(n); } };

    try {
        const editorPath = Editor?.App?.path;
        const version = Editor?.App?.version || '';
        MCPLogger.info('PrefabLoader', `Editor.App.path = "${editorPath}", version = "${version}"`);

        // Strategy 1: Walk up from Editor.App.path to find default_prefab
        // Editor.App.path may be: .../Creator/3.8.8/resources/app.asar or .../Creator/3.8.8
        if (editorPath) {
            let current = path.resolve(editorPath);
            for (let i = 0; i < 5; i++) {
                add(path.join(current, PREFAB_SUBPATH));
                const parent = path.dirname(current);
                if (parent === current) break;
                current = parent;
            }
        }

        // Strategy 2: Known installation base paths
        // Covers: CocosDashboard, CocosCreator, CocosEditors, custom installs
        const knownDirNames = ['CocosDashboard', 'CocosCreator', 'CocosEditors', 'Cocos'];
        const drives = ['C:', 'D:', 'E:', 'F:'];
        const subPaths = ['Creator', 'editors/Creator', ''];

        const basePaths: string[] = [];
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
                if (!fs.existsSync(base)) continue;
                const versionDirs = fs.readdirSync(base).filter(d => /^\d+\.\d+/.test(d));
                versionDirs.sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
                for (const ver of versionDirs) {
                    add(path.join(base, ver, PREFAB_SUBPATH));
                }
            } catch {}
        }
    } catch {}
    return dirs;
}

/**
 * Scan a prefab directory and its subdirectories for .prefab.meta files.
 * Returns a map of canonical name → UUID.
 */
function scanPrefabDir(baseDir: string): PrefabMap {
    const map: PrefabMap = {};

    function scan(dir: string) {
        let entries: fs.Dirent[];
        try {
            entries = fs.readdirSync(dir, { withFileTypes: true });
        } catch {
            return;
        }
        for (const entry of entries) {
            const fullPath = path.join(dir, entry.name);
            if (entry.isDirectory()) {
                scan(fullPath);
                continue;
            }
            if (!entry.name.endsWith('.prefab.meta')) continue;
            try {
                const meta = JSON.parse(fs.readFileSync(fullPath, 'utf-8'));
                if (meta.uuid) {
                    const name = entry.name.replace('.prefab.meta', '');
                    map[name] = meta.uuid;
                }
            } catch {}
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
export function loadBuiltinPrefabMap(): PrefabMap {
    if (_cache) return _cache;

    const dirs = getPrefabDirs();
    for (const dir of dirs) {
        try {
            if (!fs.existsSync(dir)) continue;
            const map = scanPrefabDir(dir);
            if (Object.keys(map).length > 0) {
                _cache = map;
                MCPLogger.info('PrefabLoader', `Loaded ${Object.keys(map).length} built-in prefab UUIDs from ${dir}`);
                return _cache;
            }
        } catch (e: any) {
            MCPLogger.warn('PrefabLoader', `Failed to scan ${dir}: ${e.message}`);
        }
    }

    MCPLogger.warn('PrefabLoader', 'No built-in prefabs found. UI factory creation will not be available.');
    _cache = {};
    return _cache;
}

/**
 * Get the built-in prefab UUID for a given type name.
 * Supports various input formats: "Button", "button", "scroll_view", "ScrollView", etc.
 * Returns null if not found.
 */
export function getBuiltinPrefabUuid(type: string): string | null {
    const map = loadBuiltinPrefabMap();
    // Try direct match first (exact prefab file name)
    if (map[type]) return map[type];
    // Try normalized name
    const canonical = normalizeTypeName(type);
    if (canonical && map[canonical]) return map[canonical];
    return null;
}

/**
 * Check if a type name corresponds to a known built-in prefab.
 */
export function isBuiltinPrefabType(type: string): boolean {
    return getBuiltinPrefabUuid(type) !== null;
}

/**
 * Get all available built-in prefab type names.
 */
export function getAvailablePrefabTypes(): string[] {
    const map = loadBuiltinPrefabMap();
    return Object.keys(map);
}

/**
 * Clear the cached prefab map. Called on plugin unload.
 */
export function destroyPrefabLoader(): void {
    _cache = null;
}
