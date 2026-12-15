#!/usr/bin/env node
/**
 * Headless content screenshot for Cocos Creator 3.x web builds.
 *
 * Why this exists: in the editor's edit-mode the render pipeline does NOT
 * rasterize scene geometry into a custom RenderTexture, and the in-editor
 * gameView preview runs in a separate engine context the MCP scene process
 * can't reach. So the only way to get a REAL engine render of just the Canvas
 * content (no editor chrome) is to run the actual runtime. This script loads a
 * web build in headless Chrome, switches to the target scene, waits for it to
 * render, and screenshots the game canvas — producing a content-only PNG at the
 * design resolution with a transparent (or chosen) background.
 *
 * Pipeline: static-serve the web build -> headless Chrome -> wait engine boot
 *   -> director.loadScene(name) -> wait assets+layout+frames -> canvas screenshot.
 *
 * Usage:
 *   node headless-screenshot.js --build <web-build-dir> --scene <name|db://...>
 *        [--out <png>] [--width N] [--height N]
 *        [--bg r,g,b,a]  (0-255; default transparent)
 *        [--timeout ms] [--ready-frames N] [--keep-fps]
 *
 * Exit 0 on success; prints a JSON result line (success,path,width,height,opaquePixels...).
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { encodePng } = require('../dist/tools/cocos/utils/png-encoder');

// ---- arg parsing ----
function parseArgs(argv) {
    const a = {};
    for (let i = 2; i < argv.length; i++) {
        const k = argv[i];
        if (k.startsWith('--')) {
            const key = k.slice(2);
            const next = argv[i + 1];
            if (next === undefined || next.startsWith('--')) { a[key] = true; }
            else { a[key] = next; i++; }
        }
    }
    return a;
}
const args = parseArgs(process.argv);

function fail(msg, reason = 'render') {
    console.log(JSON.stringify({ success: false, reason, error: msg }));
    process.exit(1);
}

const BUILD_DIR = args.build && path.resolve(args.build);
if (!BUILD_DIR || !fs.existsSync(path.join(BUILD_DIR, 'index.html'))) {
    fail('--build must point to a web build directory containing index.html.');
}
// Scene: accept a db:// path or a bare name; we use the basename without extension.
let sceneArg = args.scene;
if (!sceneArg || sceneArg === true) fail('--scene <name|db://assets/.../X.scene> is required');
const sceneName = String(sceneArg).replace(/^db:\/\//, '').replace(/\.scene$/, '').split('/').pop();

const OUT = args.out ? path.resolve(args.out) : path.join(require('os').tmpdir(), `cocos3x_headless_${sceneName}.png`);
if (path.extname(OUT).toLowerCase() !== '.png') fail('The screenshot output must be a PNG file.');
const WANT_W = args.width ? parseInt(args.width, 10) : 0;
const WANT_H = args.height ? parseInt(args.height, 10) : 0;
let BG = { r: 0, g: 0, b: 0, a: 0 };
if (args.bg && args.bg !== true) {
    const p = String(args.bg).split(',').map(s => parseInt(s.trim(), 10));
    BG = { r: p[0] || 0, g: p[1] || 0, b: p[2] || 0, a: p[3] === undefined ? 255 : p[3] };
}
const TIMEOUT = args.timeout ? parseInt(args.timeout, 10) : 30000;
const READY_FRAMES = Math.max(1, Math.min(120, parseInt(args['ready-frames'], 10) || 4));
const KEEP_FPS = !!args['keep-fps'];
// Optional: deactivate node(s) by name before capture (comma-separated). Useful to
// drop a scene's full-screen background to verify a truly transparent capture.
const HIDE_NODES = (args.hide && args.hide !== true) ? String(args.hide).split(',').map(s => s.trim()).filter(Boolean) : [];

// Use an installed browser. The editor does not download browser binaries.
function findChrome() {
    const env = process.env;
    let candidates;
    if (process.platform === 'win32') {
        candidates = [
            path.join(env['ProgramFiles'] || 'C:\\Program Files', 'Google', 'Chrome', 'Application', 'chrome.exe'),
            path.join(env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Google', 'Chrome', 'Application', 'chrome.exe'),
            env['LOCALAPPDATA'] ? path.join(env['LOCALAPPDATA'], 'Google', 'Chrome', 'Application', 'chrome.exe') : null,
            path.join(env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
            path.join(env['ProgramFiles'] || 'C:\\Program Files', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
        ];
    } else if (process.platform === 'darwin') {
        candidates = [
            '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
            '/Applications/Chromium.app/Contents/MacOS/Chromium',
            '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
        ];
    } else {
        candidates = [
            '/usr/bin/google-chrome',
            '/usr/bin/google-chrome-stable',
            '/usr/bin/chromium',
            '/usr/bin/chromium-browser',
            '/usr/bin/microsoft-edge',
        ];
    }
    for (const c of candidates) if (c && fs.existsSync(c)) return c;
    return null;
}

// ---- minimal static file server for the build dir ----
const MIME = {
    '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json',
    '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
    '.wasm': 'application/wasm', '.bin': 'application/octet-stream', '.mp3': 'audio/mpeg',
    '.ttf': 'font/ttf', '.plist': 'application/xml', '.svg': 'image/svg+xml',
};
function startServer(root) {
    const base = fs.realpathSync(root);
    return new Promise((resolve, reject) => {
        const server = http.createServer((req, res) => {
            const address = '127.0.0.1:' + server.address().port;
            if (req.headers.host !== address || !['GET', 'HEAD'].includes(req.method)) {
                res.writeHead(403).end();
                return;
            }
            try {
                const pathname = decodeURIComponent(req.url.split('?')[0]);
                const file = fs.realpathSync(path.join(base, pathname === '/' ? 'index.html' : pathname));
                const relative = path.relative(base, file);
                if (path.isAbsolute(relative) || relative.split(path.sep).includes('..') || !fs.statSync(file).isFile()) {
                    res.writeHead(404).end();
                    return;
                }
                res.setHeader('Content-Type', MIME[path.extname(file)] || 'application/octet-stream');
                fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
            } catch {
                res.writeHead(404).end();
            }
        });
        server.once('error', reject);
        server.listen(0, '127.0.0.1', () => resolve(server));
    });
}

// ---- in-page driver: boot wait + loadScene + readiness + transparent bg ----
// Runs inside the headless page. Only pixels and rendering status leave the page.
function pageDriver(sceneName, bg, keepFps, hideNodes, readyFrames) {
    return new Promise((resolve) => {
        const T0 = Date.now();
        const HARD = 25000;
        function err() { resolve({ ok: false }); }

        // 1) Wait for the engine to FULLY boot AND the start scene to actually be
        //    running before we switch scenes. Proceeding as soon as `director` exists
        //    races the in-flight start-scene load, which then clobbers our loadScene
        //    (capturing the start scene instead of the target). Require getScene() to
        //    return a real scene, then a short settle.
        let bootSeenAt = 0;
        (function waitEngine() {
            const cc = window.cc;
            const scene = cc && cc.director && cc.director.getScene ? cc.director.getScene() : null;
            const booted = cc && cc.director && cc.game && cc.game.canvas && scene && scene.name;
            if (booted) {
                if (!bootSeenAt) bootSeenAt = Date.now();
                // Let the start scene fully settle so its async load can't clobber ours.
                if (Date.now() - bootSeenAt >= 600) { afterEngine(cc); return; }
            }
            if (Date.now() - T0 > HARD) { err(); return; }
            setTimeout(waitEngine, 50);
        })();

        function afterEngine(cc) {
            try {
                // Switch to the target scene (the build starts at the project start scene).
                let switched = false;
                // loadScene returns false synchronously for an unknown scene and never
                // calls back — guard with that and a timeout so a bad scene name yields
                // a clean error instead of hanging until the outer timeout.
                const ret = cc.director.loadScene(sceneName, function (e) {
                    switched = true;
                    if (e) { err(); return; }
                    afterScene(cc);
                });
                if (ret === false) { err(); return; }
                setTimeout(() => { if (!switched) err(); }, 8000);
            } catch { err(); }
        }

        function afterScene(cc) {
            try {
                // Hide the FPS/profiler stats overlay so it isn't captured as content.
                // Must be DETERMINISTIC for pixel-diff baselines: the engine can
                // (re)create the PROFILER_NODE on scene load and re-show stats a frame
                // later, so a one-shot hideStats() races. We hide it three ways and
                // re-apply every frame (see hideProfiler in the per-frame hook below):
                //   1) cc.profiler.hideStats()  2) deactivate the PROFILER_NODE
                //   3) zero the profiler setting so it can't re-show.
                const hideProfiler = () => {
                    if (keepFps) return;
                    try { if (cc.profiler && cc.profiler.hideStats) cc.profiler.hideStats(); } catch (e) {}
                    try {
                        const sc = cc.director.getScene();
                        if (sc) {
                            for (const n of sc.children) {
                                if (n && n.name === 'PROFILER_NODE') { n.active = false; }
                            }
                        }
                    } catch (e) {}
                    try { if (cc.settings && cc.settings.overrideSettings) cc.settings.overrideSettings('profiling', 'showFPS', false); } catch (e) {}
                };
                hideProfiler();
                window.__hideProfiler = hideProfiler;

                // Optionally deactivate named nodes (e.g. a full-screen Background) so
                // a truly transparent capture can be produced for verification.
                if (hideNodes && hideNodes.length) {
                    try {
                        const sc0 = cc.director.getScene();
                        const want = new Set(hideNodes);
                        (function walk(n) {
                            if (!n) return;
                            if (want.has(n.name)) n.active = false;
                            (n.children || []).forEach(walk);
                        })(sc0);
                    } catch (e) {}
                }

                // The web build's style.css gives <body> an opaque grey background.
                // With a transparent canvas, that grey would show through the canvas
                // compositing (and leak into the element screenshot). Null out the
                // page background so only the canvas content is captured.
                if (bg.a === 0) {
                    try {
                        document.documentElement.style.background = 'transparent';
                        document.body.style.background = 'transparent';
                        const c = cc.game.canvas;
                        if (c) c.style.background = 'transparent';
                    } catch (e) {}
                }

                // Make the on-screen canvas exactly the design resolution and force
                // the Canvas camera(s) to clear to the requested (transparent) color.
                const scene = cc.director.getScene();
                const Color = cc.Color;
                const cams = [];
                (function walk(n) {
                    if (!n) return;
                    if (n.getComponent) {
                        const cam = n.getComponent(cc.Camera);
                        if (cam) cams.push(cam);
                    }
                    (n.children || []).forEach(walk);
                })(scene);
                const FLAG = cc.gfx.ClearFlagBit;
                // Re-apply the requested clear color to every camera (component +
                // low-level render camera) BEFORE EACH DRAW. The engine re-syncs the
                // low-level camera from the component each frame, so a one-shot set is
                // overwritten — re-applying every frame keeps it stuck until capture.
                const applyClear = () => {
                    // Keep the FPS overlay hidden every frame (it can re-show otherwise).
                    hideProfiler();
                    for (const cam of cams) {
                        try {
                            cam.clearColor = new Color(bg.r, bg.g, bg.b, bg.a);
                            cam.clearFlags = FLAG.ALL;
                            const low = cam.camera;
                            if (low) {
                                if (low.clearColor && typeof low.clearColor.set === 'function') {
                                    low.clearColor.set(bg.r / 255, bg.g / 255, bg.b / 255, bg.a / 255);
                                } else {
                                    low.clearColor = { x: bg.r / 255, y: bg.g / 255, z: bg.b / 255, w: bg.a / 255 };
                                }
                                if ('clearFlag' in low) low.clearFlag = FLAG.ALL;
                            }
                        } catch (e) {}
                    }
                };
                applyClear();
                try { cc.director.on(cc.Director.EVENT_BEFORE_DRAW, applyClear); } catch (e) {}
                // NOTE: do NOT force canvas.width/height here — the engine's design
                // resolution policy already sizes the backbuffer, and resizing
                // mid-switch can capture a stale/previous scene. The page viewport is
                // set to the target size before load so the canvas comes up correct.
                // Wait for several real frames, then read the WebGL pixels DIRECTLY
                // off the backbuffer (inside the AFTER_DRAW handler, before the browser
                // composites/clears). This bypasses puppeteer's element-screenshot
                // compositing — which leaks the page background and drops alpha — and
                // gives the exact canvas content with a correct alpha channel.
                const canvas = cc.game.canvas;
                const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
                let frames = 0;
                let done = false;
                const finish = (rgbaBase64) => {
                    if (done) return; done = true;
                    cc.director.off(cc.Director.EVENT_AFTER_DRAW, onDraw);
                    // Report the ACTUAL backbuffer dimensions (the PNG must match what
                    // gl.readPixels returned, not the requested size which the engine's
                    // resolution policy may have adjusted).
                    resolve({ ok: true, w: canvas.width, h: canvas.height, frames, rgbaBase64 });
                };
                const grab = () => {
                    try {
                        const cw = canvas.width, ch = canvas.height;
                        const buf = new Uint8Array(cw * ch * 4);
                        gl.readPixels(0, 0, cw, ch, gl.RGBA, gl.UNSIGNED_BYTE, buf);
                        // base64-encode in-page (binary-safe).
                        let bin = '';
                        const CHUNK = 0x8000;
                        for (let i = 0; i < buf.length; i += CHUNK) {
                            bin += String.fromCharCode.apply(null, buf.subarray(i, i + CHUNK));
                        }
                        return btoa(bin);
                    } catch (e) { return null; }
                };
                // Give the freshly-loaded scene time to (a) finish loading async
                // sprite/font textures and (b) settle layout, BEFORE we start counting
                // the frames we capture. Reading too early can grab the previous scene
                // (preserveDrawingBuffer keeps the last frame) or a half-loaded one.
                const SETTLE_MS = 1200;
                const t0 = Date.now();
                let counting = false;
                const onDraw = () => {
                    if (!counting) {
                        if (Date.now() - t0 < SETTLE_MS) return;
                        counting = true; frames = 0;
                    }
                    frames++;
                    if (frames >= readyFrames) {
                        const data = gl ? grab() : null;
                        finish(data);
                    }
                };
                cc.director.on(cc.Director.EVENT_AFTER_DRAW, onDraw);
                // Safety timeout: if AFTER_DRAW stalls, grab whatever is there.
                setTimeout(() => { if (!done) finish(gl ? grab() : null); }, SETTLE_MS + 4000);
            } catch { err(); }
        }
    });
}

// ---- main ----
(async () => {
    const chromePath = findChrome();
    if (!chromePath) fail('Install Chrome, Chromium or Edge to take content screenshots.', 'browser');

    if (Number(process.versions.node.split('.')[0]) < 18) fail('Content screenshots require Node.js 18+.', 'node');
    const { default: puppeteer } = await import('puppeteer-core');

    const server = await startServer(BUILD_DIR);
    const port = server.address().port;
    const url = `http://127.0.0.1:${port}/index.html`;

    let browser;
    try {
        browser = await puppeteer.launch({
            executablePath: chromePath,
            headless: 'new',
            args: [
                '--use-gl=angle',
                '--use-angle=swiftshader',           // software WebGL — reliable in headless
                '--enable-webgl',
                '--ignore-gpu-blocklist',
                '--hide-scrollbars',
                '--mute-audio',
                '--force-device-scale-factor=1',
            ],
        });
        const page = await browser.newPage();
        await page.setViewport({ width: Math.max(WANT_W || 960, 320), height: Math.max(WANT_H || 640, 240), deviceScaleFactor: 1 });

        // Patch HTMLCanvasElement.getContext BEFORE any page script runs:
        //  - alpha:true so a transparent backbuffer is possible (the engine otherwise
        //    creates the context opaque from cc.macro.ENABLE_TRANSPARENT_CANVAS=false,
        //    which we can't reliably flip before context creation);
        //  - preserveDrawingBuffer:true so gl.readPixels returns the rendered frame
        //    instead of a cleared buffer.
        // We then read the canvas pixels directly (in the page driver) and encode the
        // PNG in Node — bypassing puppeteer's element screenshot, which composites the
        // canvas against the page's grey body background and drops the alpha channel.
        await page.evaluateOnNewDocument((wantAlpha) => {
            try {
                const orig = HTMLCanvasElement.prototype.getContext;
                HTMLCanvasElement.prototype.getContext = function (type, attrs) {
                    if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') {
                        attrs = Object.assign({}, attrs, { preserveDrawingBuffer: true });
                        if (wantAlpha) { attrs.alpha = true; attrs.premultipliedAlpha = true; }
                        else { attrs.alpha = false; }
                    }
                    return orig.call(this, type, attrs);
                };
            } catch (e) { /* ignore */ }
        }, BG.a === 0);

        await page.goto(url, { waitUntil: 'networkidle2', timeout: TIMEOUT });

        const driveResult = await page.evaluate(pageDriver, sceneName, BG, KEEP_FPS, HIDE_NODES, READY_FRAMES);
        if (!driveResult || !driveResult.ok) {
            fail('Unable to render the scene. Check its name and rebuild web-mobile.');
        }
        const W = driveResult.w, H = driveResult.h;

        let pngBuf;
        let opaquePixels;
        if (driveResult.rgbaBase64) {
            // Direct WebGL readback path (preferred): exact content + correct alpha.
            const rgba = Buffer.from(driveResult.rgbaBase64, 'base64');
            opaquePixels = 0;
            for (let i = 3; i < rgba.length; i += 4) if (rgba[i] !== 0) opaquePixels++;
            // gl.readPixels is bottom-up; flip to top-down for PNG.
            pngBuf = encodePng({ rgba, width: W, height: H, flipY: true });
        } else {
            // Fallback: puppeteer element screenshot (may include page bg / no alpha).
            const canvasEl = await page.$('#GameCanvas') || await page.$('canvas');
            if (!canvasEl) fail('No game canvas element found and no GL readback.');
            pngBuf = await canvasEl.screenshot({ omitBackground: BG.a === 0, type: 'png' });
        }
        fs.writeFileSync(OUT, pngBuf);

        console.log(JSON.stringify({
            success: true,
            path: OUT,
            width: W,
            height: H,
            bytes: pngBuf.length,
            scene: sceneName,
            background: BG,
            frames: driveResult.frames,
            opaquePixels: opaquePixels,
            captureMethod: driveResult.rgbaBase64 ? 'gl-readback' : 'puppeteer-screenshot',
        }));
        await browser.close();
        server.close();
        process.exit(0);
    } catch (e) {
        try { if (browser) await browser.close(); } catch (_) {}
        try { server.close(); } catch (_) {}
        fail('The headless browser could not finish the screenshot.');
    }
})().catch(() => fail('Unable to start the headless capture.'));
