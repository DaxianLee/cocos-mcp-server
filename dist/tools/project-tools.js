"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProjectTools = void 0;
const privacy_1 = require("./cocos/utils/privacy");
class ProjectTools {
    constructor() {
        this._activePreview = 'none';
    }
    getTools() {
        return [
            {
                name: 'project_manage',
                description: 'PROJECT MANAGEMENT: Core project operations and configuration. COMMON WORKFLOWS: get_info for project details, run for preview testing, build for deployment preparation, get_settings for configuration inspection. Note: Build operations require manual interaction due to API limitations.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        action: {
                            type: 'string',
                            enum: ['run', 'stop', 'refresh_preview', 'build', 'get_info', 'get_settings'],
                            description: 'Project operation: "run" = start preview/testing (requires platform) | "stop" = stop current preview | "refresh_preview" = reload the running preview in place (no restart) | "build" = prepare for deployment (requires buildPlatform) | "get_info" = project metadata and paths | "get_settings" = configuration by category (requires category)'
                        },
                        // For run action
                        platform: {
                            type: 'string',
                            enum: ['browser', 'simulator', 'editor'],
                            description: 'Preview platform (run action). "browser" = web preview (most common), "simulator" = native simulator, "editor" = editor inline preview. Recommended: browser for quick testing.',
                            default: 'browser'
                        },
                        // For build action
                        buildPlatform: {
                            type: 'string',
                            enum: ['web-mobile', 'web-desktop', 'ios', 'android', 'windows', 'mac'],
                            description: 'Target deployment platform (REQUIRED for build action). "web-mobile" = mobile web, "web-desktop" = desktop web, "ios" = iPhone/iPad, "android" = Android devices, "windows" = Windows desktop, "mac" = macOS desktop.'
                        },
                        debug: {
                            type: 'boolean',
                            description: 'Build configuration (build action). true = development build with debug info and source maps (larger size, easier debugging), false = optimized production build (smaller size, harder debugging). Recommended: true for testing.',
                            default: true
                        },
                        // For get_settings action
                        category: {
                            type: 'string',
                            enum: ['general', 'physics', 'render', 'assets'],
                            description: 'Configuration category (get_settings action). "general" = basic project settings, "physics" = physics engine config, "render" = rendering settings, "assets" = asset processing. Default: general for basic info.',
                            default: 'general'
                        }
                    },
                    required: ['action']
                }
            },
            {
                name: 'project_build_system',
                description: 'BUILD SYSTEM: Control build panel, check builder status, and manage preview servers. Use this for build-related operations and preview management.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        action: {
                            type: 'string',
                            enum: ['get_build_settings', 'open_build_panel', 'check_builder_status', 'start_preview_server', 'stop_preview_server'],
                            description: 'Build system action to perform'
                        },
                        port: {
                            type: 'number',
                            description: 'Preview server port (start_preview_server action only)',
                            default: 7456
                        }
                    },
                    required: ['action']
                }
            }
        ];
    }
    async execute(toolName, args) {
        switch (toolName) {
            case 'project_manage':
                return await this.handleProjectManage(args);
            case 'project_build_system':
                return await this.handleBuildSystem(args);
            default:
                throw new Error(`Unknown tool: ${toolName}`);
        }
    }
    // New consolidated handlers
    async handleProjectManage(args) {
        const { action } = args;
        switch (action) {
            case 'run':
                return await this.runProject(args.platform);
            case 'stop':
                return await this.stopProject();
            case 'refresh_preview':
                return await this.refreshPreview();
            case 'build':
                return await this.buildProject({ platform: args.buildPlatform || args.platform || 'web-mobile', debug: args.debug });
            case 'get_info':
                return await this.getProjectInfo();
            case 'get_settings':
                return await this.getProjectSettings(args.category);
            default:
                return { success: false, error: `Unknown project manage action: ${action}` };
        }
    }
    async handleBuildSystem(args) {
        const { action } = args;
        switch (action) {
            case 'get_build_settings':
                return await this.getBuildSettings();
            case 'open_build_panel':
                return await this.openBuildPanel();
            case 'check_builder_status':
                return await this.checkBuilderStatus();
            case 'start_preview_server':
                return await this.startPreviewServer(args.port);
            case 'stop_preview_server':
                return await this.stopPreviewServer();
            default:
                return { success: false, error: `Unknown build system action: ${action}` };
        }
    }
    /**
     * Execute JS in editor's main BrowserWindow renderer process.
     * Returns the result from the first window that has window.xxx.
     */
    async execInToolbar(js) {
        try {
            const { BrowserWindow } = require('electron');
            const wins = BrowserWindow.getAllWindows();
            for (const win of wins) {
                try {
                    const result = await win.webContents.executeJavaScript(js);
                    if (result !== undefined && result !== null)
                        return result;
                }
                catch (_) { }
            }
        }
        catch (_) { }
        return null;
    }
    /** Stop only the preview belonging to the current editor. */
    async stopEditorPreview() {
        // Stop editor preview via toolbar (ensures button syncs)
        await this.execInToolbar(`(async function(){
            var vm = window.xxx;
            if (vm && vm.gameView && vm.gameView.isPlay) {
                await vm.play(); // toggle off (async)
                return true;
            }
            return null;
        })()`);
        // Fallback: also stop via API in case toolbar isn't available
        try {
            await Editor.Message.request('scene', 'editor-preview-set-play', false);
        }
        catch (_) { }
    }
    /**
     * The preview target currently selected in the editor's toolbar, mapped onto our
     * platform names. Returns '' when it cannot be read.
     *
     * Used when the caller did not name a platform: forcing 'browser' there ignores the
     * user's own choice in the preview dropdown, so someone who picked "Preview in
     * Editor" still got a browser window and reasonably concluded the editor target was
     * unsupported.
     */
    async detectPreviewPlatform() {
        try {
            const current = await this.execInToolbar(`(function(){ var vm = window.xxx; return (vm && vm.currPlatform) || ''; })()`);
            const name = String(current || '').toLowerCase();
            if (!name)
                return '';
            // 'gameView' is what the toolbar calls the in-editor preview.
            if (name === 'gameview')
                return 'editor';
            if (name.indexOf('simulator') >= 0)
                return 'simulator';
            // Everything else in that dropdown is a browser (default browser, Chrome, …).
            return 'browser';
        }
        catch (_) {
            return '';
        }
    }
    // Original implementation methods
    async runProject(platform) {
        // No explicit platform → follow whatever the editor's preview dropdown is set to,
        // and only fall back to the browser when that cannot be read.
        if (!platform) {
            platform = (await this.detectPreviewPlatform()) || 'browser';
        }
        // Stop the current Game View before switching preview targets.
        await this.stopEditorPreview();
        await new Promise(resolve => setTimeout(resolve, 300));
        let result;
        switch (platform) {
            case 'simulator':
                result = await this.runSimulator();
                break;
            case 'editor':
                result = await this.runEditorPreview();
                break;
            case 'browser':
            default:
                result = await this.runBrowserPreview();
                platform = 'browser';
                break;
        }
        if (result.success) {
            this._activePreview = platform;
        }
        return result;
    }
    async stopProject() {
        const hadPreview = this._activePreview !== 'none';
        this._activePreview = 'none';
        await this.stopEditorPreview();
        return {
            success: true,
            message: hadPreview ? '✅ Preview stopped.' : 'No active preview to stop.'
        };
    }
    /**
     * Reload whatever preview is currently running, without tearing it down and starting
     * it again (which is what stop + run costs today).
     *
     * Browser and simulator previews are separate processes that pull their content from
     * the editor's preview server, so `reload-terminal` makes them re-fetch — the same
     * thing the refresh button in the preview toolbar does. The editor's own Game View
     * runs in-process with nothing to re-fetch, so it is stopped and started again
     * through the toolbar vm, matching how runProject drives it (keeps the button in sync).
     */
    async refreshPreview() {
        // Only refresh a preview we know is running. `reload-terminal` sent with nothing
        // previewing wedges the editor's message handling — and since the executor
        // processes tool calls serially, every later call then times out behind it.
        //
        // The preview server's connect count is NOT usable to detect this: it reports a
        // client even when no preview is running. So tracking is _activePreview (previews
        // started in this session) plus a direct read of the Game View's play state; a
        // browser preview that outlived an editor reload is deliberately not refreshable.
        let mode = this._activePreview;
        if (mode === 'none' && await this.isGameViewPlaying())
            mode = 'editor';
        if (mode === 'none') {
            return {
                success: false,
                error: 'No preview is running — nothing to refresh. Start one with action:"run" first. '
                    + '(A browser/simulator preview started before the last editor reload is no longer '
                    + 'tracked — run it again to make it refreshable.)'
            };
        }
        if (mode === 'editor')
            return await this.refreshEditorPreview();
        try {
            await Editor.Message.request('preview', 'reload-terminal');
        }
        catch (err) {
            return { success: false, error: `Failed to reload preview: ${err.message}` };
        }
        return {
            success: true,
            message: '✅ Preview reloaded.',
            data: {
                platform: mode,
                note: 'Scene and script changes are picked up on reload. For newly added assets, call cocos_asset(action:"refresh") first.'
            }
        };
    }
    /** Whether the editor's in-process Game View is currently playing. */
    async isGameViewPlaying() {
        const playing = await this.execInToolbar(`(function(){ var vm = window.xxx; return !!(vm && vm.gameView && vm.gameView.isPlay); })()`);
        return playing === true;
    }
    /** Game View restart. vm.play() toggles, so stop and start are the same call twice. */
    async refreshEditorPreview() {
        const stopped = await this.execInToolbar(`(async function(){
            var vm = window.xxx;
            if (!vm || !vm.gameView) return null;
            if (vm.gameView.isPlay) { await vm.play(); }
            return true;
        })()`);
        if (stopped !== true) {
            return { success: false, error: 'Editor preview (Game View) is not available — is the editor window open?' };
        }
        // play() resolves before the view has finished tearing down; starting again too
        // soon lands on a half-stopped Game View.
        await new Promise(resolve => setTimeout(resolve, 300));
        const restarted = await this.execInToolbar(`(async function(){
            var vm = window.xxx;
            if (!vm || !vm.gameView) return null;
            if (!vm.gameView.isPlay) { await vm.play(); }
            return vm.gameView.isPlay === true;
        })()`);
        if (restarted !== true) {
            this._activePreview = 'none';
            return {
                success: false,
                error: 'Game View stopped but did not restart — start it again with action:"run", platform:"editor".'
            };
        }
        this._activePreview = 'editor';
        return {
            success: true,
            message: '✅ Editor preview (Game View) restarted.',
            data: { platform: 'editor', playing: true }
        };
    }
    async runBrowserPreview() {
        try {
            // Step 1: Switch to browser platform
            try {
                await Editor.Message.request('preview', 'change-platform', 'browser');
            }
            catch (_) { /* ignore if not supported */ }
            // Step 2: Open terminal (launch preview)
            try {
                await Editor.Message.request('preview', 'open-terminal');
            }
            catch (_) { /* ignore */ }
            // Step 3: Force browser preview
            try {
                await Editor.Message.request('preview', 'preview-scene-in-browser');
            }
            catch (_) {
                // Fallback: open browser manually
                try {
                    const port = 7456;
                    await Editor.Message.request('shell', 'openExternal', `http://localhost:${port}`);
                }
                catch (_) { /* ignore */ }
            }
            return {
                success: true,
                message: '✅ Browser preview launched',
                data: { platform: 'browser' }
            };
        }
        catch (err) {
            return { success: false, error: err.message };
        }
    }
    async runSimulator() {
        var _a, _b;
        try {
            // Step 1: Switch to simulator platform
            try {
                await Editor.Message.request('preview', 'change-platform', 'simulator');
            }
            catch (_) { /* ignore */ }
            // Step 2: Open terminal
            try {
                await Editor.Message.request('preview', 'open-terminal');
            }
            catch (_) { /* ignore */ }
            // Step 3: Restart simulator
            try {
                await Editor.Message.request('preview', 'restart-simulator');
            }
            catch (_) {
                // Fallback: try to find and launch SimulatorApp-Mac.app directly
                try {
                    const cocosVersion = ((_a = Editor.App) === null || _a === void 0 ? void 0 : _a.version) || ((_b = Editor.versions) === null || _b === void 0 ? void 0 : _b.cocos) || '3.8.0';
                    const simPath = `/Applications/Cocos/Creator/${cocosVersion}/CocosCreator.app/Contents/Resources/resources/3d/engine/native/simulator/Release/SimulatorApp-Mac.app`;
                    await Editor.Message.request('shell', 'openExternal', simPath);
                }
                catch (_) {
                    // Final fallback: open browser preview instead
                    try {
                        const port = 7456;
                        await Editor.Message.request('shell', 'openExternal', `http://localhost:${port}`);
                    }
                    catch (_) { /* ignore */ }
                }
            }
            return {
                success: true,
                message: '✅ Simulator preview launched',
                data: { platform: 'simulator' }
            };
        }
        catch (err) {
            return { success: false, error: err.message };
        }
    }
    async runEditorPreview() {
        try {
            // Start via toolbar vm.play() — this syncs both the game AND the button
            const played = await this.execInToolbar(`(async function(){
                var vm = window.xxx;
                if (!vm) return null;
                // Switch to gameView platform if needed
                if (vm.currPlatform !== 'gameView') {
                    try { vm.changePlatform('gameView'); } catch(e) { vm.currPlatform = 'gameView'; }
                }
                // Start playing if not already (play() is async)
                if (vm.gameView && !vm.gameView.isPlay) {
                    await vm.play();
                    return true;
                }
                // Already playing
                return vm.gameView && vm.gameView.isPlay ? true : null;
            })()`);
            if (played) {
                return {
                    success: true,
                    message: '✅ Editor preview (Game View) started.',
                    data: {
                        platform: 'editor',
                        playing: true,
                        note: 'Use cocos_editor(action:"stop") to stop, or cocos_editor(action:"log_search", keyword:"error") to check runtime errors.'
                    }
                };
            }
            // Fallback: toolbar not available, use API directly
            Editor.Message.send('preview', 'change-platform', 'gameView');
            const r = await Editor.Message.request('scene', 'editor-preview-set-play', true);
            return {
                success: true,
                message: '✅ Editor preview (Game View) started.',
                data: {
                    platform: 'editor',
                    playing: r !== false,
                    note: 'Toolbar may not sync. Use cocos_editor(action:"stop") to stop.'
                }
            };
        }
        catch (_) { }
        // Fallback: browser
        const fallback = await this.runBrowserPreview();
        fallback.data = Object.assign(Object.assign({}, fallback.data), { note: 'Editor preview not available, fell back to browser' });
        return fallback;
    }
    async buildProject(args) {
        return new Promise((resolve) => {
            const buildOptions = {
                platform: args.platform,
                debug: args.debug !== false,
                sourceMaps: args.debug !== false,
                buildPath: `build/${args.platform}`
            };
            // Note: Builder module only supports 'open' and 'query-worker-ready'
            // Building requires manual interaction through the build panel
            Editor.Message.request('builder', 'open').then(() => {
                resolve({
                    success: true,
                    message: `✅ Build panel opened for ${args.platform}. Please configure and start build manually.`,
                    data: {
                        platform: args.platform,
                        debug: args.debug,
                        instruction: "Use the build panel to configure and start the build process",
                        buildOptions
                    }
                });
            }).catch((err) => {
                resolve({ success: false, error: err.message });
            });
        });
    }
    async getProjectInfo() {
        return new Promise((resolve) => {
            var _a, _b;
            const info = {
                name: Editor.Project.name,
                path: '.',
                uuid: Editor.Project.uuid,
                version: Editor.Project.version || '1.0.0',
                cocosVersion: ((_a = Editor.App) === null || _a === void 0 ? void 0 : _a.version) || ((_b = Editor.versions) === null || _b === void 0 ? void 0 : _b.cocos) || 'Unknown'
            };
            // Note: 'query-info' API doesn't exist, using 'query-config' instead
            Editor.Message.request('project', 'query-config', 'project').then((additionalInfo) => {
                if (additionalInfo) {
                    Object.assign(info, { config: (0, privacy_1.redactConfig)(additionalInfo) });
                }
                resolve({
                    success: true,
                    message: `✅ Project info retrieved: ${info.name}`,
                    data: info
                });
            }).catch(() => {
                // Return basic info even if detailed query fails
                resolve({
                    success: true,
                    message: `✅ Basic project info retrieved: ${info.name}`,
                    data: info
                });
            });
        });
    }
    async getProjectSettings(category = 'general') {
        return new Promise((resolve) => {
            const configMap = {
                general: 'project',
                physics: 'physics',
                render: 'render',
                assets: 'asset-db'
            };
            const configName = configMap[category] || 'project';
            Editor.Message.request('project', 'query-config', configName).then((settings) => {
                resolve({
                    success: true,
                    message: `✅ ${category} settings retrieved successfully`,
                    data: {
                        category: category,
                        config: (0, privacy_1.redactConfig)(settings)
                    }
                });
            }).catch((err) => {
                resolve({ success: false, error: err.message });
            });
        });
    }
    async getBuildSettings() {
        return new Promise((resolve) => {
            Editor.Message.request('builder', 'query-worker-ready').then((ready) => {
                resolve({
                    success: true,
                    message: `✅ Build settings status retrieved`,
                    data: {
                        builderReady: ready,
                        message: 'Build settings are limited in MCP plugin environment',
                        availableActions: [
                            'Open build panel with cocos_editor action "open_build_panel"',
                            'Check builder status with cocos_editor action "builder_status"',
                            'Start Game View with cocos_editor action "start_preview"',
                            'Stop Game View with cocos_editor action "stop_preview"'
                        ],
                        limitation: 'Full build configuration requires direct Editor UI access'
                    }
                });
            }).catch((err) => {
                resolve({ success: false, error: err.message });
            });
        });
    }
    async openBuildPanel() {
        return new Promise((resolve) => {
            Editor.Message.request('builder', 'open').then(() => {
                resolve({
                    success: true,
                    message: '✅ Build panel opened successfully'
                });
            }).catch((err) => {
                resolve({ success: false, error: err.message });
            });
        });
    }
    async checkBuilderStatus() {
        return new Promise((resolve) => {
            Editor.Message.request('builder', 'query-worker-ready').then((ready) => {
                resolve({
                    success: true,
                    message: '✅ Builder status checked successfully',
                    data: {
                        ready: ready,
                        status: ready ? 'Builder worker is ready' : 'Builder worker is not ready'
                    }
                });
            }).catch((err) => {
                resolve({ success: false, error: err.message });
            });
        });
    }
    async startPreviewServer(port) {
        // Creator owns the HTTP listener. Only Game View has a reversible play/stop lifecycle.
        if (port !== undefined) {
            const url = await Editor.Message.request('preview', 'query-preview-url');
            if (!url || Number(new URL(url).port) !== port) {
                return { success: false, error: 'Set the preview port in Creator first, or omit port to use Game View.' };
            }
        }
        return this.runProject('editor');
    }
    async stopPreviewServer() {
        return this.stopProject();
    }
}
exports.ProjectTools = ProjectTools;
