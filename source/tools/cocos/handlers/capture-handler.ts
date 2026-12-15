/**
 * Capture Handler — cocos_capture
 * Scene snapshot tool: returns structured JSON of scene/node layout
 * so AI can understand the current visual state without screenshots.
 *
 * Actions:
 *   scene_snapshot — Full scene layout (hierarchy, positions, sizes, widget, camera, resolution)
 *   node_snapshot  — Focused subtree with full component detail for a specific node
 */

import * as path from 'path';
import { ToolResponse } from '../../../types';
import { NodeTreeCache } from '../utils/node-tree-cache';
import { safeResolveNodeFull, ResolvedNode } from '../utils/node-resolver';
import { validateArgs, ActionDef, guideHint } from '../utils/param-validator';
import { MCPLogger } from '../utils/mcp-logger';
import { getProjectContext } from '../utils/project-context';
import { hideLocalPaths } from '../utils/privacy';
import { runHeadlessCapture } from '../utils/headless-runner';

declare const Editor: any;

// Node bundled with early Creator 3.8 does not support lstatSync({ throwIfNoEntry: false }).
function isSymbolicLink(file: string): boolean {
    try { return require('fs').lstatSync(file).isSymbolicLink(); }
    catch (error: any) { return error.code !== 'ENOENT'; }
}

const ACTION_PARAMS: Record<string, ActionDef> = {
    scene_snapshot: { optional: ['maxDepth'] },
    node_snapshot: { required: ['node'], optional: ['maxDepth'] },
    screenshot: { optional: ['mode', 'scenePath', 'width', 'height', 'background', 'savePath', 'window', 'maxWidth', 'delay', 'inlineImage', 'region', 'rect', 'readyFrames', 'rebuild', 'timeout'] }
};

// --- Compact node info interfaces ---

interface CompactNode {
    name: string;
    uuid: string;
    path: string;
    active: boolean;
    position: { x: number; y: number };
    size: { width: number; height: number };
    anchor?: { x: number; y: number };
    scale?: { x: number; y: number };
    rotation?: number;
    opacity?: number;
    components: string[];
    widget?: WidgetInfo;
    label?: { string: string; fontSize: number };
    sprite?: { spriteFrame: string; sizeMode: number };
    children?: CompactNode[];
}

interface WidgetInfo {
    alignFlags?: string[];
    top?: number;
    bottom?: number;
    left?: number;
    right?: number;
    horizontalCenter?: number;
    verticalCenter?: number;
}

interface CameraInfo {
    nodeName: string;
    nodeUuid: string;
    enabled: boolean;
    clearColor?: { r: number; g: number; b: number; a: number };
    projection?: number;
    fov?: number;
    orthoHeight?: number;
    near?: number;
    far?: number;
    rect?: { x: number; y: number; width: number; height: number };
}

interface SceneSnapshot {
    sceneName: string;
    resolution: { width: number; height: number; fitWidth: boolean; fitHeight: boolean } | null;
    cameras: CameraInfo[];
    totalNodes: number;
    maxDepth: number;
    hierarchy: CompactNode[];
}

// --- Handler ---

export class CaptureHandler {
    getToolDefinition() {
        return {
            name: 'capture',
            description: 'Capture — scene layout JSON + real screenshot.\n'
                + 'Actions: scene_snapshot (full scene JSON), node_snapshot (focused subtree JSON), screenshot (PNG).\n'
                + 'screenshot has TWO modes:\n'
                + '  • mode:"content" (RECOMMENDED for pixel diffs) — returns a REAL engine render of ONLY the Canvas content at design resolution with a transparent (or chosen) background: NO editor panels/grid/gizmos/FPS overlay. Runs the built web runtime headlessly internally (one MCP call → content PNG). Requires scenePath. Renders the LAST BUILT (saved) scene; reuses build/web-mobile (auto-builds if missing; rebuild:true forces a fresh build, ~60s). Deterministic. Returns pngBase64.\n'
                + '    TIMING: a content capture runs a CLI web build (only when missing or rebuild:true, ~60s) plus a headless render, so one call can take up to ~165s — longer than the 60s per-request deadline most MCP clients use. The server sends progress notifications every 5s, which resets that deadline on clients that support it. If you still get a client-side timeout, the capture is almost certainly STILL RUNNING and the build it produced is reused: wait a few seconds and retry WITHOUT rebuild (fast path) rather than firing rebuild:true again.\n'
                + '  • mode:"window" (default, legacy) — PNG of the Creator editor window via OS capture; includes panels/grid. Returns contentRect (the scene-viewport box, when detectable) so you can crop.\n'
                + 'Use scene/node_snapshot for position/size/component data; use screenshot for a real visual.\n'
                + 'Examples: {action:"screenshot", mode:"content", scenePath:"db://assets/scenes/Main.scene"} or {action:"screenshot", mode:"content", scenePath:"Sprite", width:1280, height:720, background:{r:0,g:0,b:0,a:0}, rebuild:true} or legacy {action:"screenshot"}',
            inputSchema: {
                type: 'object',
                properties: {
                    action: {
                        type: 'string',
                        enum: ['scene_snapshot', 'node_snapshot', 'screenshot'],
                        description: 'Capture action: scene_snapshot, node_snapshot or screenshot'
                    },
                    node: { type: 'string', description: 'Target node for node_snapshot, e.g. "Canvas/Panel"' },
                    maxDepth: { type: 'number', description: 'Max traversal depth, default 10 (scene) / 15 (node)' },
                    mode: { type: 'string', enum: ['content', 'window'], description: 'screenshot: "content" = REAL Canvas-only content render at design resolution via internal headless runtime (transparent bg, no editor chrome/overlay; returns pngBase64). "window" = whole editor window (default, legacy; returns contentRect).' },
                    scenePath: { type: 'string', description: 'screenshot(content): REQUIRED. Scene to render (db://assets/.../X.scene or a bare scene name). The built runtime loads this scene by name.' },
                    rebuild: { type: 'boolean', description: 'screenshot(content): force a fresh web build before capturing (default false — reuses build/web-mobile, building once if missing). Set true after editing/saving scenes so the capture reflects changes. Costs ~60s and is what pushes a call past a client request timeout — set it once after saving, then leave it false for follow-up captures of the same scene.' },
                    timeout: { type: 'number', description: 'screenshot(content): headless run timeout ms (default 45000; build, when needed, is given ≥90000). Raises the SERVER-side budget only — it cannot extend the AI client\'s own per-request deadline, which is configured in the client.' },
                    width: { type: 'number', description: 'screenshot(content): output pixel width. Default = project design resolution width.' },
                    height: { type: 'number', description: 'screenshot(content): output pixel height. Default = project design resolution height.' },
                    background: { type: 'object', description: 'screenshot(content): clear color {r,g,b,a} channels 0-255. Default transparent {0,0,0,0}.' },
                    readyFrames: { type: 'number', description: 'screenshot(content): how many frames to render before reading pixels (default 4) so async assets/layout settle.' },
                    savePath: { type: 'string', description: 'screenshot: PNG output path (db:// or absolute fs path). Defaults to ./temp/mcp-screenshots/. Returned project paths are relative.' },
                    window: { type: 'string', enum: ['main', 'focused'], description: 'screenshot(window): which editor window to capture (default main = largest visible window).' },
                    maxWidth: { type: 'number', description: 'screenshot(window): downscale to this width to limit size, default 1600. Set 0 to keep native resolution.' },
                    delay: { type: 'number', description: 'screenshot(window): ms to wait before capturing so the scene finishes rendering, default 400.' },
                    inlineImage: { type: 'boolean', description: 'screenshot: also return the PNG inline as an image block (default true).' },
                    region: { type: 'string', enum: ['full', 'scene'], description: 'screenshot(window): "scene" auto-crops to the scene-editor viewport panel; "full" = whole window (default).' },
                    rect: { type: 'object', description: 'screenshot(window): explicit crop rectangle in CSS pixels {x,y,width,height} relative to the window. Overrides region.' }
                },
                required: ['action']
            }
        };
    }

    async execute(args: any): Promise<ToolResponse> {
        const validationError = validateArgs(args, 'capture', ACTION_PARAMS);
        if (validationError) return validationError;

        const { action } = args;

        switch (action) {
            case 'scene_snapshot':
                return await this.sceneSnapshot(args.maxDepth ?? 10);
            case 'node_snapshot':
                return await this.nodeSnapshot(args);
            case 'screenshot':
                try {
                    return await this.screenshot(args);
                } catch {
                    return { success: false, error: 'Screenshot failed. Check the active scene and output permissions.' };
                }
            default:
                return { success: false, error: `Unknown capture action: ${action}`, instruction: guideHint('capture') };
        }
    }

    // ============================
    //  screenshot — dispatcher
    // ============================

    /**
     * Two capture modes:
     *   content — offscreen Canvas-only render at design resolution (no editor
     *             chrome, transparent background). The reference path for pixel diffs.
     *   window  — legacy OS capture of the whole editor window (default, for
     *             backward compatibility). Returns contentRect when detectable.
     */
    private async screenshot(args: any): Promise<ToolResponse> {
        if (args.mode === 'content') {
            return this.screenshotContent(args);
        }
        return this.screenshotWindow(args);
    }

    /**
     * Open a scene for capture, resolving a db:// path to its UUID first.
     *
     * IMPORTANT: `scene:open-scene` expects a scene asset UUID, NOT a db:// path —
     * passing the path opens a blank "Untitled" scene (and yields a blank capture).
     * This mirrors the proven open flow in scene-tools.openScene. A bare UUID is
     * passed through as-is.
     */
    private async openSceneForCapture(scenePath: string): Promise<ToolResponse> {
        let uuid = scenePath;
        if (scenePath.startsWith('db://')) {
            try { uuid = await Editor.Message.request('asset-db', 'query-uuid', scenePath); } catch { uuid = ''; }
            if (!uuid) return { success: false, error: `Scene not found (could not resolve UUID): ${scenePath}` };
        }
        try {
            // Force flag suppresses the save-confirmation dialog when supported.
            await (Editor.Message.request as any)('scene', 'open-scene', uuid, true);
        } catch {
            try {
                await Editor.Message.request('scene', 'open-scene', uuid);
            } catch {
                return { success: false, error: 'Failed to open the requested scene for capture.' };
            }
        }
        return { success: true };
    }

    // ============================
    //  screenshot:content — REAL content via headless runtime
    // ============================

    /**
     * Produce a content-only PNG (just the Canvas content, no editor chrome, at
     * the design resolution, transparent/chosen background) by rendering the scene
     * in the ACTUAL runtime headlessly.
     *
     * Why headless: the editor edit-mode pipeline does not rasterize scene geometry
     * into a custom RenderTexture, and the in-editor gameView preview runs in a
     * separate engine context the scene process can't reach — so an in-editor
     * offscreen render returns a blank background. The only way to get a real,
     * geometry-correct content image is to run the built web runtime. This spawns
     * the bundled headless-screenshot.js (web build -> headless Chrome ->
     * director.loadScene -> read canvas pixels), reusing build/web-mobile (built on
     * demand if missing; pass rebuild:true to force a fresh build).
     *
     * Renders the LAST BUILT (saved) state of the scene — which is exactly what an
     * import-fidelity diff wants (unsaved editor edits are irrelevant to fidelity).
     */
    private async screenshotContent(args: any): Promise<ToolResponse> {
        if (!args.scenePath) {
            return { success: false, error: 'screenshot(content): scenePath is required (db://assets/.../X.scene or a scene name). The headless content path renders the built scene by name.' };
        }

        // Resolve target resolution — default to the project design resolution.
        let width = args.width;
        let height = args.height;
        if (!width || !height) {
            try {
                const ctx = await getProjectContext();
                width = width || ctx.designResolution.width;
                height = height || ctx.designResolution.height;
            } catch { /* fall through to validation below */ }
        }
        width = Math.round(width || 0);
        height = Math.round(height || 0);
        if (!width || !height || width < 1 || height < 1) {
            return { success: false, error: 'screenshot(content): could not determine output resolution. Pass width and height explicitly.' };
        }

        // Resolve the output path (db:// or fs; default temp/mcp-screenshots).
        const fs = require('fs');
        let outPath: string = args.savePath || '';
        let dbUrl = '';
        if (outPath.startsWith('db://')) {
            dbUrl = outPath;
            try { outPath = await Editor.Message.request('asset-db', 'query-path', dbUrl); } catch { outPath = ''; }
            if (!outPath) return { success: false, error: `Could not resolve filesystem path for ${dbUrl}` };
        }
        if (!outPath) {
            const projectPath = (globalThis as any).Editor?.Project?.path || Editor.Project.path;
            const dir = path.join(projectPath, 'temp', 'mcp-screenshots');
            if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
            const ts = new Date().toISOString().replace(/[:.]/g, '-');
            outPath = path.join(dir, `content-${ts}.png`);
        } else {
            if (!path.isAbsolute(outPath) || path.extname(outPath).toLowerCase() !== '.png' ||
                isSymbolicLink(outPath)) {
                return { success: false, error: 'Use an absolute PNG path or a db:// PNG asset path.' };
            }
            const dir = path.dirname(outPath);
            if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        }

        const background = args.background || { r: 0, g: 0, b: 0, a: 0 };

        // Run the out-of-process headless capture (builds the web package first if
        // it is missing or rebuild:true). Generous timeout to cover an optional build.
        const hr = await runHeadlessCapture({
            scenePath: args.scenePath, width, height, background, outPath,
            rebuild: args.rebuild === true, timeoutMs: args.timeout, readyFrames: args.readyFrames,
        });
        if (!hr.success) {
            // Keep this boundary closed even when a different runner returns raw diagnostics.
            const errors = new Map([
                ['build', 'Build web-mobile in Creator and retry the screenshot.'],
                ['browser', 'Install Chrome, Chromium or Edge to take content screenshots.'],
                ['node', 'Install Node.js 18+ on PATH and restart Creator.'],
                ['timeout', 'The screenshot timed out. Check the scene or increase timeout.'],
            ]);
            return {
                success: false,
                error: errors.get(hr.reason || '') || 'Content screenshot failed. Check the scene name and rebuild web-mobile.',
                data: { builtNow: hr.builtNow === true },
            };
        }

        // Only read the requested output, never a path supplied by the child process.
        const png: Buffer = fs.readFileSync(outPath);
        const displayPath = dbUrl || hideLocalPaths(outPath);

        // Guard against a blank/empty result slipping through.
        const opaque = typeof hr.opaquePixels === 'number' ? hr.opaquePixels : undefined;
        if (opaque === 0) {
            return { success: false, error: `screenshot(content/headless): rendered image is blank (opaquePixels=0) for scene "${args.scenePath}". The scene may be empty, or the build is stale — try rebuild:true.`, data: { path: displayPath, width: hr.width, height: hr.height } };
        }

        if (dbUrl) {
            try { await Editor.Message.request('asset-db', 'refresh-asset', dbUrl.replace(/\/[^/]+$/, '')); } catch { /* ignore */ }
        }

        const pngBase64 = png.toString('base64');
        const result: any = {
            success: true,
            data: {
                mode: 'content',
                via: 'headless',
                path: displayPath,
                width: hr.width || width,
                height: hr.height || height,
                bytes: png.length,
                pngBase64,
                background,
                scene: args.scenePath,
                opaquePixels: opaque,
                builtNow: hr.builtNow,
                captureMethod: hr.captureMethod,
            },
            message: `Content screenshot (headless): ${displayPath} (${hr.width || width}x${hr.height || height}, ${Math.round(png.length / 1024)}KB, real-runtime content${hr.builtNow ? ', built web package' : ''})`
        };
        if (args.inlineImage !== false) {
            result.image = { mimeType: 'image/png', data: pngBase64 };
        }
        return result;
    }

    // ============================
    //  screenshot:window — real editor window capture (legacy)
    // ============================

    /**
     * Capture a PNG of the Creator editor window via Electron's
     * BrowserWindow.capturePage(). This goes through the OS compositor, so it
     * includes the rendered scene view's WebGL canvas — unlike canvas.toDataURL,
     * which returns blank without preserveDrawingBuffer.
     */
    private async screenshotWindow(args: any): Promise<ToolResponse> {
        // One-shot open for the window path too, so scenePath works in both modes.
        if (args.scenePath) {
            const opened = await this.openSceneForCapture(args.scenePath);
            if (!opened.success) return opened;
            await new Promise(r => setTimeout(r, args.delay ?? 600));
        }
        let electron: any;
        try { electron = require('electron'); } catch { electron = null; }
        const BrowserWindow = electron?.BrowserWindow || electron?.remote?.BrowserWindow;
        if (!BrowserWindow) {
            return { success: false, error: 'Electron BrowserWindow API unavailable — cannot capture the editor window.' };
        }

        // Pick the target window.
        const wins = BrowserWindow.getAllWindows() || [];
        let target: any = null;
        if (args.window === 'focused' && typeof BrowserWindow.getFocusedWindow === 'function') {
            target = BrowserWindow.getFocusedWindow();
        }
        if (!target) {
            // Default: the largest visible window (the main editor window).
            let maxArea = 0;
            for (const w of wins) {
                try {
                    if (w.isDestroyed && w.isDestroyed()) continue;
                    if (w.isVisible && !w.isVisible()) continue;
                    const sz = (w.getContentSize ? w.getContentSize() : w.getSize()) || [0, 0];
                    const area = (sz[0] || 0) * (sz[1] || 0);
                    if (area > maxArea) { maxArea = area; target = w; }
                } catch { /* skip */ }
            }
        }
        if (!target) target = wins[0];
        if (!target) return { success: false, error: 'No editor window found to capture.' };

        // Let the scene finish rendering after a recent open/switch.
        const delay = args.delay ?? 400;
        if (delay > 0) await new Promise(r => setTimeout(r, delay));

        let image = await this.capturePage(target);
        if (!image || (image.isEmpty && image.isEmpty())) {
            return { success: false, error: 'capturePage returned an empty image.' };
        }

        // Always try to locate the scene viewport box so we can return contentRect
        // even when not cropping — callers can use it to crop the full-window PNG
        // themselves (the退一步 fallback when content-only mode is unavailable).
        let contentRect: any = null;
        try { contentRect = await this.detectSceneRect(target); } catch { contentRect = null; }

        // Crop to a region if requested — e.g. just the scene viewport for pixel diffs.
        let cropRect: any = args.rect || null;
        if (!cropRect && args.region === 'scene') {
            cropRect = contentRect;
            if (!cropRect) {
                return { success: false, error: 'Could not locate the scene viewport in the editor DOM. Capture once with region:"full", read off the viewport box, then pass an explicit rect:{x,y,width,height}.' };
            }
        }
        let croppedTo: any = null;
        if (cropRect && typeof image.crop === 'function') {
            // cropRect is in CSS pixels (DIP); the captured image is in physical
            // pixels. Scale by the window's DIP→physical ratio so the crop lands
            // exactly on the viewport regardless of display scaling.
            const full = image.getSize ? image.getSize() : { width: 0, height: 0 };
            const cs = (target.getContentSize ? target.getContentSize() : [full.width, full.height]) || [full.width, full.height];
            const scaleX = cs[0] ? full.width / cs[0] : 1;
            const scaleY = cs[1] ? full.height / cs[1] : 1;
            const px = {
                x: Math.max(0, Math.round((cropRect.x || 0) * scaleX)),
                y: Math.max(0, Math.round((cropRect.y || 0) * scaleY)),
                width: Math.round((cropRect.width || 0) * scaleX),
                height: Math.round((cropRect.height || 0) * scaleY),
            };
            px.width = Math.min(px.width, full.width - px.x);
            px.height = Math.min(px.height, full.height - px.y);
            if (px.width > 0 && px.height > 0) {
                image = image.crop(px);
                croppedTo = px;
            }
        }

        // Optionally downscale to keep the payload reasonable.
        const maxWidth = args.maxWidth ?? 1600;
        const nativeSize = image.getSize ? image.getSize() : { width: 0, height: 0 };
        if (maxWidth > 0 && nativeSize.width > maxWidth && typeof image.resize === 'function') {
            image = image.resize({ width: maxWidth });
        }
        const size = image.getSize ? image.getSize() : nativeSize;
        const png: Buffer = image.toPNG();

        // Resolve output path.
        const fs = require('fs');
        let outPath: string = args.savePath || '';
        let dbUrl = '';
        if (outPath.startsWith('db://')) {
            dbUrl = outPath;
            try { outPath = await Editor.Message.request('asset-db', 'query-path', dbUrl); } catch { outPath = ''; }
            if (!outPath) return { success: false, error: `Could not resolve filesystem path for ${dbUrl}` };
        }
        if (!outPath) {
            const projectPath = (globalThis as any).Editor?.Project?.path || Editor.Project.path;
            const dir = path.join(projectPath, 'temp', 'mcp-screenshots');
            if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
            const ts = new Date().toISOString().replace(/[:.]/g, '-');
            outPath = path.join(dir, `screenshot-${ts}.png`);
        } else {
            if (!path.isAbsolute(outPath) || path.extname(outPath).toLowerCase() !== '.png' ||
                isSymbolicLink(outPath)) {
                return { success: false, error: 'Use an absolute PNG path or a db:// PNG asset path.' };
            }
            const dir = path.dirname(outPath);
            if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        }
        fs.writeFileSync(outPath, png);

        // If saved into the asset db, import it so it appears in the editor.
        if (dbUrl) {
            try { await Editor.Message.request('asset-db', 'refresh-asset', dbUrl.replace(/\/[^/]+$/, '')); } catch { /* ignore */ }
        }

        const displayPath = dbUrl || hideLocalPaths(outPath);
        const regionKind = cropRect ? (args.rect ? 'custom' : 'scene') : 'full';
        const result: any = {
            success: true,
            data: {
                mode: 'window',
                path: displayPath,
                width: size.width,
                height: size.height,
                bytes: png.length,
                region: regionKind,
                croppedPx: croppedTo || undefined,
                // The scene-viewport box in CSS pixels relative to the window —
                // returned for the full-window case so callers can crop. {x,y,w,h}.
                contentRect: contentRect
                    ? { x: contentRect.x, y: contentRect.y, w: contentRect.width, h: contentRect.height }
                    : undefined,
                contentRectNote: contentRect ? undefined
                    : 'Scene viewport box could not be auto-detected (the scene panel lives in a nested editor webview). For a repeatable crop, capture once, read the viewport box off the image, and pass an explicit rect:{x,y,width,height}.',
            },
            message: `Screenshot saved: ${displayPath} (${size.width}x${size.height}, ${regionKind}, ${Math.round(png.length / 1024)}KB)`
        };
        if (args.inlineImage !== false) {
            result.image = { mimeType: 'image/png', data: png.toString('base64') };
        }
        return result;
    }

    /**
     * Locate the scene-editor viewport rectangle (in CSS pixels, relative to the
     * window) by inspecting the editor DOM. Each dock panel is a <webview>/<iframe>;
     * the scene panel's src contains "scene". Falls back to the largest frame.
     * Returns null if nothing plausible is found.
     */
    private async detectSceneRect(win: any): Promise<{ x: number; y: number; width: number; height: number } | null> {
        try {
            const js = `(function(){
                try {
                    var wvs = Array.prototype.slice.call(document.querySelectorAll('webview, iframe'));
                    var scene = null;
                    for (var i = 0; i < wvs.length; i++) {
                        var src = wvs[i].src || wvs[i].getAttribute('src') || '';
                        if (/scene/i.test(src)) { scene = wvs[i]; break; }
                    }
                    if (!scene) {
                        var area = 0;
                        for (var j = 0; j < wvs.length; j++) {
                            var rr = wvs[j].getBoundingClientRect();
                            var a = rr.width * rr.height;
                            if (a > area) { area = a; scene = wvs[j]; }
                        }
                    }
                    if (!scene) return 'null';
                    var r = scene.getBoundingClientRect();
                    return JSON.stringify({ x: r.left, y: r.top, width: r.width, height: r.height });
                } catch (e) { return 'null'; }
            })()`;
            const res = await win.webContents.executeJavaScript(js, true);
            const rect = res && res !== 'null' ? JSON.parse(res) : null;
            if (rect && rect.width > 0 && rect.height > 0) return rect;
            return null;
        } catch {
            return null;
        }
    }

    /** capturePage adapter: supports both Promise-style (new Electron) and callback-style (old Electron). */
    private capturePage(win: any): Promise<any> {
        return new Promise((resolve, reject) => {
            try {
                const maybe = win.capturePage();
                if (maybe && typeof maybe.then === 'function') {
                    maybe.then(resolve).catch(reject);
                } else {
                    win.capturePage((img: any) => resolve(img));
                }
            } catch (e) {
                try { win.capturePage((img: any) => resolve(img)); } catch (e2) { reject(e2); }
            }
        });
    }

    // ============================
    //  scene_snapshot
    // ============================

    private async sceneSnapshot(maxDepth: number): Promise<ToolResponse> {
        const tree = await NodeTreeCache.getTree();
        if (!tree) return { success: false, error: 'No scene loaded', instruction: guideHint('capture', 'scene_snapshot') };

        const sceneName = this.extractVal(tree.name) || 'Unknown';
        const cameras: CameraInfo[] = [];
        let resolution: SceneSnapshot['resolution'] = null;
        let totalNodes = 0;
        let deepestDepth = 0;

        // Build compact hierarchy from scene children (skip Scene root itself)
        const hierarchy: CompactNode[] = [];
        const sceneChildren = tree.children || [];

        for (const child of sceneChildren) {
            const childUuid = this.extractVal(child.uuid);
            if (!childUuid) continue;

            const compactTree = await this.buildCompactNode(child, '', 0, maxDepth, cameras);
            if (compactTree) {
                hierarchy.push(compactTree);
            }
        }

        // Count nodes and measure depth
        for (const h of hierarchy) {
            const stats = this.countTree(h, 0);
            totalNodes += stats.count;
            if (stats.depth > deepestDepth) deepestDepth = stats.depth;
        }

        // Extract resolution from Canvas node
        resolution = await this.findCanvasResolution(sceneChildren);

        const snapshot: SceneSnapshot = {
            sceneName,
            resolution,
            cameras,
            totalNodes,
            maxDepth: deepestDepth,
            hierarchy
        };

        return {
            success: true,
            data: snapshot,
            message: `Scene "${sceneName}": ${totalNodes} nodes, depth ${deepestDepth}, ${cameras.length} camera(s).${resolution ? ` Design resolution: ${resolution.width}x${resolution.height}` : ''}`
        };
    }

    // ============================
    //  node_snapshot
    // ============================

    private async nodeSnapshot(args: any): Promise<ToolResponse> {
        const nodeId = args.node;
        const maxDepth = args.maxDepth ?? 15;

        // Resolve node (handles UUID, path, name, duplicates)
        const resolvedOrError = await safeResolveNodeFull(nodeId);
        if ('success' in resolvedOrError) return resolvedOrError as ToolResponse;
        const resolved = resolvedOrError as ResolvedNode;

        // Get the subtree from this node
        let subtree: any;
        try {
            subtree = await Editor.Message.request('scene', 'query-node-tree', resolved.uuid);
        } catch (err: any) {
            return { success: false, error: `Failed to query subtree: ${err.message}`, instruction: guideHint('capture', 'node_snapshot') };
        }
        if (!subtree) {
            return { success: false, error: `Node "${nodeId}" subtree is empty`, instruction: guideHint('capture', 'node_snapshot') };
        }

        // Build detailed compact tree
        const cameras: CameraInfo[] = [];
        const compactRoot = await this.buildCompactNode(subtree, '', 0, maxDepth, cameras, true);

        if (!compactRoot) {
            return { success: false, error: 'Failed to build node snapshot', instruction: guideHint('capture', 'node_snapshot') };
        }

        // Count
        const stats = this.countTree(compactRoot, 0);

        // Also collect full component detail for root + children
        const componentDetails = await this.collectComponentDetails(subtree, 0, Math.min(maxDepth, 3));

        return {
            success: true,
            data: {
                rootName: resolved.name,
                rootUuid: resolved.uuid,
                rootPath: resolved.path,
                totalNodes: stats.count,
                maxDepth: stats.depth,
                cameras,
                layout: compactRoot,
                componentDetails
            },
            message: `Node snapshot "${resolved.name}": ${stats.count} nodes, depth ${stats.depth}.`
        };
    }

    // ============================
    //  Build compact node tree
    // ============================

    private async buildCompactNode(
        treeNode: any,
        parentPath: string,
        depth: number,
        maxDepth: number,
        cameras: CameraInfo[],
        detailed: boolean = false
    ): Promise<CompactNode | null> {
        const uuid = this.extractVal(treeNode.uuid);
        const name = this.extractVal(treeNode.name) || 'unnamed';
        const path = parentPath ? `${parentPath}/${name}` : name;

        if (!uuid) return null;

        // Default values
        const compact: CompactNode = {
            name,
            uuid,
            path,
            active: treeNode.active !== false && treeNode.active?.value !== false,
            position: { x: 0, y: 0 },
            size: { width: 0, height: 0 },
            components: []
        };

        // Query node detail
        try {
            const nodeData = await Editor.Message.request('scene', 'query-node', uuid);
            if (nodeData) {
                // Position
                if (nodeData.position?.value) {
                    const p = nodeData.position.value;
                    compact.position = { x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100 };
                }

                // Scale (only if not default)
                if (nodeData.scale?.value) {
                    const s = nodeData.scale.value;
                    if (s.x !== 1 || s.y !== 1) {
                        compact.scale = { x: s.x, y: s.y };
                    }
                }

                // Rotation (only if non-zero, extract Z euler)
                if (nodeData.angle?.value !== undefined && nodeData.angle.value !== 0) {
                    compact.rotation = Math.round(nodeData.angle.value * 100) / 100;
                }

                // Components
                if (nodeData.__comps__) {
                    for (const comp of nodeData.__comps__) {
                        const compData = comp as any;
                        const type = compData.__type__ || compData.cid || compData.type || '';
                        compact.components.push(type);
                        const val = compData.value || compData;

                        // UITransform → size + anchor
                        if (type === 'cc.UITransform') {
                            if (val?.contentSize?.value) {
                                const cs = val.contentSize.value;
                                compact.size = { width: Math.round(cs.width), height: Math.round(cs.height) };
                            }
                            if (val?.anchorPoint?.value) {
                                const ap = val.anchorPoint.value;
                                if (ap.x !== 0.5 || ap.y !== 0.5) {
                                    compact.anchor = { x: ap.x, y: ap.y };
                                }
                            }
                        }

                        // UIOpacity → opacity
                        if (type === 'cc.UIOpacity') {
                            const opVal = val?.opacity?.value;
                            if (opVal !== undefined && opVal !== 255) {
                                compact.opacity = opVal;
                            }
                        }

                        // Widget → alignment info
                        if (type === 'cc.Widget') {
                            compact.widget = this.extractWidgetInfo(val);
                        }

                        // Label → text + fontSize
                        if (type === 'cc.Label') {
                            const str = val?.string?.value;
                            const fs = val?.fontSize?.value;
                            if (str !== undefined || fs !== undefined) {
                                compact.label = {
                                    string: str !== undefined ? String(str) : '',
                                    fontSize: fs !== undefined ? Number(fs) : 0
                                };
                            }
                        }

                        // Sprite → spriteFrame + sizeMode (in detailed mode)
                        if (type === 'cc.Sprite' && detailed) {
                            const sf = val?.spriteFrame?.value?.uuid || '';
                            const sm = val?.sizeMode?.value;
                            compact.sprite = {
                                spriteFrame: sf ? String(sf).substring(0, 20) + '...' : '(none)',
                                sizeMode: sm !== undefined ? sm : 1
                            };
                        }

                        // Camera → collect
                        if (type === 'cc.Camera') {
                            cameras.push(this.extractCameraInfo(name, uuid, val));
                        }
                    }
                }

                // Active (re-check from nodeData which is more accurate)
                if (nodeData.active?.value !== undefined) {
                    compact.active = nodeData.active.value;
                }
            }
        } catch (err: any) {
            MCPLogger.debug('CaptureHandler', `query-node failed for ${uuid}: ${err.message}`);
        }

        // Recurse children
        if (depth < maxDepth && treeNode.children && treeNode.children.length > 0) {
            compact.children = [];
            for (const child of treeNode.children) {
                const childNode = await this.buildCompactNode(child, path, depth + 1, maxDepth, cameras, detailed);
                if (childNode) {
                    compact.children.push(childNode);
                }
            }
            if (compact.children.length === 0) delete compact.children;
        } else if (treeNode.children && treeNode.children.length > 0) {
            // Indicate truncated children
            (compact as any)._childCount = treeNode.children.length;
        }

        return compact;
    }

    // ============================
    //  Extract helper methods
    // ============================

    private extractWidgetInfo(val: any): WidgetInfo {
        const info: WidgetInfo = {};
        const flags: string[] = [];

        if (val?.isAlignTop?.value) { flags.push('top'); info.top = val.top?.value ?? 0; }
        if (val?.isAlignBottom?.value) { flags.push('bottom'); info.bottom = val.bottom?.value ?? 0; }
        if (val?.isAlignLeft?.value) { flags.push('left'); info.left = val.left?.value ?? 0; }
        if (val?.isAlignRight?.value) { flags.push('right'); info.right = val.right?.value ?? 0; }
        if (val?.isAlignHorizontalCenter?.value) { flags.push('hCenter'); info.horizontalCenter = val.horizontalCenter?.value ?? 0; }
        if (val?.isAlignVerticalCenter?.value) { flags.push('vCenter'); info.verticalCenter = val.verticalCenter?.value ?? 0; }

        if (flags.length > 0) info.alignFlags = flags;
        return info;
    }

    private extractCameraInfo(nodeName: string, nodeUuid: string, val: any): CameraInfo {
        const cam: CameraInfo = {
            nodeName,
            nodeUuid,
            enabled: val?.enabled?.value !== false
        };

        if (val?.clearColor?.value) cam.clearColor = val.clearColor.value;
        if (val?.projection?.value !== undefined) cam.projection = val.projection.value;
        if (val?.fov?.value !== undefined) cam.fov = val.fov.value;
        if (val?.orthoHeight?.value !== undefined) cam.orthoHeight = val.orthoHeight.value;
        if (val?.near?.value !== undefined) cam.near = val.near.value;
        if (val?.far?.value !== undefined) cam.far = val.far.value;
        if (val?.rect?.value) cam.rect = val.rect.value;

        return cam;
    }

    // ============================
    //  Canvas resolution extraction
    // ============================

    private async findCanvasResolution(_sceneChildren: any[]): Promise<SceneSnapshot['resolution']> {
        // In Cocos Creator 3.x, design resolution is in project settings
        try {
            const settings = await Editor.Message.request('project', 'query-config', 'project');
            const general = settings?.general;
            const dr = general?.designResolution;
            if (dr) {
                return {
                    width: Math.round(dr.width || 0),
                    height: Math.round(dr.height || 0),
                    fitWidth: dr.fitWidth ?? false,
                    fitHeight: dr.fitHeight ?? true
                };
            }
        } catch (err: any) {
            MCPLogger.debug('CaptureHandler', `query-config failed: ${err.message}`);
        }
        return null;
    }

    // ============================
    //  Component detail collector (for node_snapshot)
    // ============================

    private async collectComponentDetails(
        treeNode: any,
        depth: number,
        maxDetailDepth: number
    ): Promise<Record<string, any[]>> {
        const details: Record<string, any[]> = {};
        const uuid = this.extractVal(treeNode.uuid);
        const name = this.extractVal(treeNode.name) || 'unnamed';

        if (uuid) {
            try {
                const nodeData = await Editor.Message.request('scene', 'query-node', uuid);
                if (nodeData && nodeData.__comps__) {
                    const comps: any[] = [];
                    for (const comp of nodeData.__comps__) {
                        const compData = comp as any;
                        const type = compData.__type__ || compData.cid || '';
                        const val = compData.value || compData;
                        const info: any = { type };

                        // Extract meaningful properties per component type
                        if (type === 'cc.UITransform') {
                            if (val?.contentSize?.value) info.size = val.contentSize.value;
                            if (val?.anchorPoint?.value) info.anchor = val.anchorPoint.value;
                        } else if (type === 'cc.Label') {
                            if (val?.string?.value !== undefined) info.string = val.string.value;
                            if (val?.fontSize?.value !== undefined) info.fontSize = val.fontSize.value;
                            if (val?.horizontalAlign?.value !== undefined) info.horizontalAlign = val.horizontalAlign.value;
                            if (val?.verticalAlign?.value !== undefined) info.verticalAlign = val.verticalAlign.value;
                            if (val?.overflow?.value !== undefined) info.overflow = val.overflow.value;
                            if (val?.color?.value) info.color = val.color.value;
                            if (val?.enableWrapText?.value !== undefined) info.enableWrapText = val.enableWrapText.value;
                        } else if (type === 'cc.Sprite') {
                            if (val?.spriteFrame?.value?.uuid) info.spriteFrame = val.spriteFrame.value.uuid;
                            if (val?.type?.value !== undefined) info.spriteType = val.type.value;
                            if (val?.sizeMode?.value !== undefined) info.sizeMode = val.sizeMode.value;
                            if (val?.color?.value) info.color = val.color.value;
                        } else if (type === 'cc.Button') {
                            if (val?.transition?.value !== undefined) info.transition = val.transition.value;
                            if (val?.normalColor?.value) info.normalColor = val.normalColor.value;
                            if (val?.zoomScale?.value !== undefined) info.zoomScale = val.zoomScale.value;
                            if (val?.interactable?.value !== undefined) info.interactable = val.interactable.value;
                        } else if (type === 'cc.Widget') {
                            info.widget = this.extractWidgetInfo(val);
                        } else if (type === 'cc.Layout') {
                            if (val?.type?.value !== undefined) info.layoutType = val.type.value;
                            if (val?.resizeMode?.value !== undefined) info.resizeMode = val.resizeMode.value;
                            if (val?.spacingX?.value !== undefined) info.spacingX = val.spacingX.value;
                            if (val?.spacingY?.value !== undefined) info.spacingY = val.spacingY.value;
                        } else if (type === 'cc.ScrollView') {
                            if (val?.horizontal?.value !== undefined) info.horizontal = val.horizontal.value;
                            if (val?.vertical?.value !== undefined) info.vertical = val.vertical.value;
                        } else if (type === 'cc.ProgressBar') {
                            if (val?.progress?.value !== undefined) info.progress = val.progress.value;
                            if (val?.totalLength?.value !== undefined) info.totalLength = val.totalLength.value;
                        } else if (type === 'cc.Camera') {
                            if (val?.projection?.value !== undefined) info.projection = val.projection.value;
                            if (val?.fov?.value !== undefined) info.fov = val.fov.value;
                            if (val?.orthoHeight?.value !== undefined) info.orthoHeight = val.orthoHeight.value;
                        } else if (type === 'cc.UIOpacity') {
                            if (val?.opacity?.value !== undefined) info.opacity = val.opacity.value;
                        } else {
                            // Custom script or other — just report enabled
                            if (val?.enabled?.value !== undefined) info.enabled = val.enabled.value;
                        }

                        comps.push(info);
                    }
                    if (comps.length > 0) {
                        details[`${name} (${uuid.substring(0, 8)})`] = comps;
                    }
                }
            } catch {}
        }

        // Recurse children up to maxDetailDepth
        if (depth < maxDetailDepth && treeNode.children) {
            for (const child of treeNode.children) {
                const childDetails = await this.collectComponentDetails(child, depth + 1, maxDetailDepth);
                Object.assign(details, childDetails);
            }
        }

        return details;
    }

    // ============================
    //  Utilities
    // ============================

    private countTree(node: CompactNode, depth: number): { count: number; depth: number } {
        let count = 1;
        let maxD = depth;
        if (node.children) {
            for (const child of node.children) {
                const sub = this.countTree(child, depth + 1);
                count += sub.count;
                if (sub.depth > maxD) maxD = sub.depth;
            }
        }
        return { count, depth: maxD };
    }

    /** Extract raw value from Cocos dump format (handles {value, default, type} or raw) */
    private extractVal(v: any): any {
        if (v === null || v === undefined) return undefined;
        if (typeof v === 'object' && 'value' in v) return v.value;
        return v;
    }
}
