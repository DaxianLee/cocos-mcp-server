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

import { MCPLogger } from './mcp-logger';

declare const Editor: any;

// --- Interfaces ---

export interface DesignResolution {
    width: number;    // e.g. 1280
    height: number;   // e.g. 720
    fitWidth: boolean;
    fitHeight: boolean;
}

export interface ProjectContext {
    designResolution: DesignResolution;
    /** Editor scene-panel view mode (2D/3D toggle). NOT project type. Informational only. */
    is2D: boolean;
}

// --- Defaults (fallback when query fails) ---

const DEFAULT_RESOLUTION: DesignResolution = {
    width: 960, height: 640, fitWidth: false, fitHeight: true
};

// --- Cache ---

let _cache: ProjectContext | null = null;
let _cacheTime = 0;
const CACHE_TTL = 30_000; // 30 seconds

// --- Public API ---

export async function getProjectContext(): Promise<ProjectContext> {
    if (_cache && Date.now() - _cacheTime < CACHE_TTL) return _cache;
    const dr = await queryDesignResolution();
    const is2D = await queryIs2D();
    _cache = { designResolution: dr, is2D };
    _cacheTime = Date.now();
    MCPLogger.debug('ProjectContext', `Resolved: ${dr.width}x${dr.height}, is2D(viewMode)=${is2D}`);
    return _cache;
}

export function invalidateProjectContext(): void {
    _cache = null;
}

// --- Internal queries ---

async function queryDesignResolution(): Promise<DesignResolution> {
    try {
        // API pattern verified in capture-handler.ts:407-425
        const settings = await Editor.Message.request('project', 'query-config', 'project');
        const dr = settings?.general?.designResolution;
        if (dr && dr.width > 0 && dr.height > 0) {
            return {
                width: Math.round(dr.width),
                height: Math.round(dr.height),
                fitWidth: dr.fitWidth ?? false,
                fitHeight: dr.fitHeight ?? true
            };
        }
    } catch (err: any) {
        MCPLogger.debug('ProjectContext', `queryDesignResolution failed: ${err.message}`);
    }
    return { ...DEFAULT_RESOLUTION };
}

/**
 * Returns the editor scene-panel 2D/3D view mode toggle.
 * WARNING: This is NOT the project type — it's the editor UI toggle.
 * A 2D project can be in 3D view and vice versa.
 * Used for informational purposes only.
 */
async function queryIs2D(): Promise<boolean> {
    try {
        const result = await Editor.Message.request('scene', 'query-is2D');
        return result !== false;
    } catch {
        return true;
    }
}
