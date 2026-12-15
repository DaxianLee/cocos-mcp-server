/**
 * Headless Runner — drives the out-of-process headless content screenshot.
 *
 * The Cocos editor's edit-mode render pipeline does not rasterize scene geometry
 * into a custom RenderTexture, and the in-editor gameView preview runs in a
 * separate engine context the scene process can't reach. So to return a REAL
 * engine render of just the Canvas content (no editor chrome) from an MCP call,
 * we run the actual web runtime headlessly: ensure a web build exists (build it
 * via the Cocos CLI if missing), then spawn the bundled `headless-screenshot.js`
 * which loads the build in headless Chrome, switches to the target scene, and
 * reads the canvas pixels back as a PNG.
 *
 * Everything here runs in the plugin (Node) process via child_process. The Node
 * runtime is the editor's Electron binary, or system Node on older editors.
 */

import * as path from 'path';
import * as fs from 'fs';
import { execFile } from 'child_process';

declare const Editor: any;

export interface HeadlessOptions {
    scenePath: string;          // db://... or bare scene name
    width: number;
    height: number;
    background?: { r: number; g: number; b: number; a: number };
    outPath: string;
    rebuild?: boolean;          // force a fresh web build
    readyFrames?: number;
    timeoutMs?: number;         // overall cap for the headless run (excl. build)
}

export interface HeadlessResult {
    success: boolean;
    reason?: 'build' | 'browser' | 'node' | 'timeout' | 'render';
    width?: number;
    height?: number;
    opaquePixels?: number;
    bytes?: number;
    captureMethod?: string;
    builtNow?: boolean;
}

const EDITOR_BIN = (process as any).execPath; // Electron binary; runs as node with ELECTRON_RUN_AS_NODE=1

/** The extension root (…/extensions/cocos-mcp-server). __dirname is …/dist/tools/cocos/utils. */
function extensionRoot(): string {
    return path.resolve(__dirname, '..', '..', '..', '..');
}

function headlessScriptPath(): string {
    return path.join(extensionRoot(), 'scripts', 'headless-screenshot.js');
}

function projectPath(): string {
    return (globalThis as any).Editor?.Project?.path || Editor.Project.path;
}

/** Resolve the Cocos editor app binary for CLI builds. */
function cocosCliBin(): string | null {
    // process.execPath is …/CocosCreator.app/Contents/MacOS/CocosCreator (macOS)
    // or …\CocosCreator.exe (Windows).
    const p = EDITOR_BIN;
    if (p && /CocosCreator(\.exe)?$/i.test(p) && fs.existsSync(p)) return p;
    return null;
}

function webBuildDir(): string {
    return path.join(projectPath(), 'build', 'web-mobile');
}

function buildExists(): boolean {
    return fs.existsSync(path.join(webBuildDir(), 'index.html'));
}

/** Run the Cocos CLI to produce a web-mobile build. ~60s; does not lock the open editor. */
function runCliBuild(timeoutMs: number): Promise<boolean> {
    return new Promise((resolve) => {
        const bin = cocosCliBin();
        if (!bin) { resolve(false); return; }
        const proj = projectPath();
        const args = ['--project', proj, '--build', 'platform=web-mobile;debug=true;buildPath=build'];
        // The CLI build must NOT run as node — invoke the editor binary normally.
        const env = { ...process.env };
        delete (env as any).ELECTRON_RUN_AS_NODE;
        // Keep CLI builds from starting a second MCP listener for this project.
        (env as any).MCP_SKIP_AUTOSTART = '1';
        execFile(bin, args, { timeout: timeoutMs, maxBuffer: 64 * 1024 * 1024, env }, () => {
            resolve(buildExists());
        });
    });
}

/** Spawn the headless screenshot script and parse its JSON result line. */
function runHeadlessScript(opts: HeadlessOptions): Promise<HeadlessResult> {
    return new Promise((resolve) => {
        const script = headlessScriptPath();
        if (!fs.existsSync(script)) { resolve({ success: false, reason: 'render' }); return; }
        const bg = opts.background || { r: 0, g: 0, b: 0, a: 0 };
        const args = [
            script,
            '--build', webBuildDir(),
            '--scene', opts.scenePath,
            '--out', opts.outPath,
            '--width', String(opts.width),
            '--height', String(opts.height),
            '--ready-frames', String(opts.readyFrames ?? 4),
            '--bg', `${bg.r},${bg.g},${bg.b},${bg.a}`,
        ];
        // Early Creator 3.8 releases ship Node 14. Puppeteer needs Node 18+.
        const useElectron = Number(process.versions.node.split('.')[0]) >= 18;
        const env = { ...process.env };
        if (useElectron) env.ELECTRON_RUN_AS_NODE = '1';
        else delete env.ELECTRON_RUN_AS_NODE;
        delete env.NODE_OPTIONS;
        delete env.NODE_PATH;
        const timeout = opts.timeoutMs ?? 45000;
        execFile(useElectron ? EDITOR_BIN : 'node', args, { timeout, maxBuffer: 256 * 1024 * 1024, env }, (err, stdout) => {
            // Never forward process errors, stdout, stderr or page console messages.
            if (!useElectron && err?.code === 'ENOENT') {
                resolve({ success: false, reason: 'node' });
                return;
            }
            if (err?.killed) {
                resolve({ success: false, reason: 'timeout' });
                return;
            }
            try {
                const result = JSON.parse(String(stdout).trim().split('\n').pop() || '');
                if (result.success === true && !err) {
                    resolve({
                        success: true,
                        width: Number(result.width),
                        height: Number(result.height),
                        opaquePixels: typeof result.opaquePixels === 'number' ? result.opaquePixels : undefined,
                        captureMethod: result.captureMethod === 'gl-readback' ? 'gl-readback' : 'puppeteer-screenshot',
                    });
                    return;
                }
                if (result.reason === 'browser' || result.reason === 'node') {
                    resolve({ success: false, reason: result.reason });
                    return;
                }
            } catch { /* No valid result. The output may contain private game diagnostics. */ }
            resolve({ success: false, reason: 'render' });
        });
    });
}

/**
 * Ensure a web build exists (build if missing or rebuild requested), then run the
 * headless content capture. Returns the parsed result (PNG written to outPath).
 */
export async function runHeadlessCapture(opts: HeadlessOptions): Promise<HeadlessResult> {
    let builtNow = false;
    if (opts.rebuild || !buildExists()) {
        const buildTimeout = opts.timeoutMs ? Math.max(opts.timeoutMs, 90000) : 90000;
        if (!await runCliBuild(buildTimeout)) {
            return { success: false, reason: 'build', builtNow: false };
        }
        builtNow = true;
    }
    const r = await runHeadlessScript(opts);
    r.builtNow = builtNow;
    return r;
}
