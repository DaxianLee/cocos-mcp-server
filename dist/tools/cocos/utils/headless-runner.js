"use strict";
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
exports.runHeadlessCapture = runHeadlessCapture;
const path = __importStar(require("path"));
const fs = __importStar(require("fs"));
const child_process_1 = require("child_process");
const EDITOR_BIN = process.execPath; // Electron binary; runs as node with ELECTRON_RUN_AS_NODE=1
/** The extension root (…/extensions/cocos-mcp-server). __dirname is …/dist/tools/cocos/utils. */
function extensionRoot() {
    return path.resolve(__dirname, '..', '..', '..', '..');
}
function headlessScriptPath() {
    return path.join(extensionRoot(), 'scripts', 'headless-screenshot.js');
}
function projectPath() {
    var _a, _b;
    return ((_b = (_a = globalThis.Editor) === null || _a === void 0 ? void 0 : _a.Project) === null || _b === void 0 ? void 0 : _b.path) || Editor.Project.path;
}
/** Resolve the Cocos editor app binary for CLI builds. */
function cocosCliBin() {
    // process.execPath is …/CocosCreator.app/Contents/MacOS/CocosCreator (macOS)
    // or …\CocosCreator.exe (Windows).
    const p = EDITOR_BIN;
    if (p && /CocosCreator(\.exe)?$/i.test(p) && fs.existsSync(p))
        return p;
    return null;
}
function webBuildDir() {
    return path.join(projectPath(), 'build', 'web-mobile');
}
function buildExists() {
    return fs.existsSync(path.join(webBuildDir(), 'index.html'));
}
/** Run the Cocos CLI to produce a web-mobile build. ~60s; does not lock the open editor. */
function runCliBuild(timeoutMs) {
    return new Promise((resolve) => {
        const bin = cocosCliBin();
        if (!bin) {
            resolve(false);
            return;
        }
        const proj = projectPath();
        const args = ['--project', proj, '--build', 'platform=web-mobile;debug=true;buildPath=build'];
        // The CLI build must NOT run as node — invoke the editor binary normally.
        const env = Object.assign({}, process.env);
        delete env.ELECTRON_RUN_AS_NODE;
        // Keep CLI builds from starting a second MCP listener for this project.
        env.MCP_SKIP_AUTOSTART = '1';
        (0, child_process_1.execFile)(bin, args, { timeout: timeoutMs, maxBuffer: 64 * 1024 * 1024, env }, () => {
            resolve(buildExists());
        });
    });
}
/** Spawn the headless screenshot script and parse its JSON result line. */
function runHeadlessScript(opts) {
    return new Promise((resolve) => {
        var _a, _b;
        const script = headlessScriptPath();
        if (!fs.existsSync(script)) {
            resolve({ success: false, reason: 'render' });
            return;
        }
        const bg = opts.background || { r: 0, g: 0, b: 0, a: 0 };
        const args = [
            script,
            '--build', webBuildDir(),
            '--scene', opts.scenePath,
            '--out', opts.outPath,
            '--width', String(opts.width),
            '--height', String(opts.height),
            '--ready-frames', String((_a = opts.readyFrames) !== null && _a !== void 0 ? _a : 4),
            '--bg', `${bg.r},${bg.g},${bg.b},${bg.a}`,
        ];
        // Early Creator 3.8 releases ship Node 14. Puppeteer needs Node 18+.
        const useElectron = Number(process.versions.node.split('.')[0]) >= 18;
        const env = Object.assign({}, process.env);
        if (useElectron)
            env.ELECTRON_RUN_AS_NODE = '1';
        else
            delete env.ELECTRON_RUN_AS_NODE;
        delete env.NODE_OPTIONS;
        delete env.NODE_PATH;
        const timeout = (_b = opts.timeoutMs) !== null && _b !== void 0 ? _b : 45000;
        (0, child_process_1.execFile)(useElectron ? EDITOR_BIN : 'node', args, { timeout, maxBuffer: 256 * 1024 * 1024, env }, (err, stdout) => {
            // Never forward process errors, stdout, stderr or page console messages.
            if (!useElectron && (err === null || err === void 0 ? void 0 : err.code) === 'ENOENT') {
                resolve({ success: false, reason: 'node' });
                return;
            }
            if (err === null || err === void 0 ? void 0 : err.killed) {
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
            }
            catch ( /* No valid result. The output may contain private game diagnostics. */_a) { /* No valid result. The output may contain private game diagnostics. */ }
            resolve({ success: false, reason: 'render' });
        });
    });
}
/**
 * Ensure a web build exists (build if missing or rebuild requested), then run the
 * headless content capture. Returns the parsed result (PNG written to outPath).
 */
async function runHeadlessCapture(opts) {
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
