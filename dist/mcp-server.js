"use strict";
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
exports.MCPServer = void 0;
const privacy_1 = require("./tools/cocos/utils/privacy");
const http = __importStar(require("http"));
const url = __importStar(require("url"));
const os = __importStar(require("os"));
const uuid_1 = require("uuid");
const cocos_tools_1 = require("./tools/cocos/cocos-tools");
const mcp_logger_1 = require("./tools/cocos/utils/mcp-logger");
const file_guard_1 = require("./tools/cocos/utils/file-guard");
// Scene-modifying tools that should trigger auto-save
const SCENE_MODIFYING_TOOLS = new Set(['cocos_node', 'cocos_component', 'cocos_animation', 'cocos_prefab', 'cocos_spine', 'cocos_label']);
const SCENE_MODIFYING_ACTIONS = new Set([
    // Node actions
    'create', 'delete', 'modify', 'move', 'reorder', 'duplicate', 'paste', 'cut',
    'mount_script', 'remove_script', 'reset',
    // Component actions
    'add', 'remove', 'set_property', 'click_event',
    // Animation actions
    'create_clip', 'save_clip',
    'update_key', 'remove_key', 'move_keys',
    'create_key', 'create_prop', 'remove_prop', 'clear_keys',
    'copy_keys_to', 'spacing_keys', 'modify_curve',
    'add_event', 'delete_event', 'update_event', 'move_events', 'copy_events_to',
    'remove_node', 'change_node_path',
    'change_sample', 'change_speed', 'change_wrap_mode',
    'enter_edit', 'exit_edit', 'batch', 'batch_file', 'preset',
    // Prefab actions
    'save', 'apply', 'revert',
    'instantiate', 'unlink',
    'edit_enter', 'edit_save', 'edit_exit', 'edit_test',
    // Batch actions
    'batch_modify',
    // Spine actions
    'set_animation', 'set_skin', 'set_data', 'add_socket', 'remove_socket',
    // Font actions
    'set_text', 'set_font', 'set_style', 'set_outline', 'set_shadow',
    'batch_set_font', 'batch_set_style',
]);
// Stale streaming client timeout (5 minutes)
const STALE_CLIENT_TIMEOUT = 5 * 60 * 1000;
class MCPServer {
    constructor(settings) {
        var _a, _b;
        this.httpServer = null;
        this.clients = new Map();
        this.tools = {};
        this.toolsList = [];
        this.staleClientTimer = null;
        /** Project path recorded at server startup — used to detect project switches */
        this._initialProjectPath = '';
        /** Track repeated action calls to suggest batch alternatives */
        this.actionCallCounts = new Map();
        /** Debounce timer for auto-save to avoid rapid consecutive saves */
        this.autoSaveTimer = null;
        console.log('[MCPServer] Transport: Streamable HTTP (MCP 2025-03-26)');
        this.settings = settings;
        this.initializeTools();
        // Record project path at startup
        try {
            this._initialProjectPath = ((_b = (_a = globalThis.Editor) === null || _a === void 0 ? void 0 : _a.Project) === null || _b === void 0 ? void 0 : _b.path) || '';
        }
        catch (_c) { }
    }
    initializeTools() {
        try {
            console.log('[MCPServer] Initializing unified CocosTools...');
            this.tools.cocos = new cocos_tools_1.CocosTools();
            console.log('[MCPServer] CocosTools initialized');
        }
        catch (error) {
            console.error('[MCPServer] Error initializing tools:', error);
            throw error;
        }
    }
    /**
     * The interface to bind. 0.0.0.0 is a superset of 127.0.0.1 — turning LAN access on
     * never takes local access away — but it also exposes an endpoint that authenticates
     * nobody, so it stays opt-in.
     */
    bindHost() {
        return this.settings.allowLanAccess ? '0.0.0.0' : '127.0.0.1';
    }
    tryListen(port) {
        return new Promise((resolve, reject) => {
            this.httpServer.listen(port, this.bindHost(), () => resolve());
            this.httpServer.once('error', (err) => reject(err));
        });
    }
    /**
     * First non-internal IPv4 address, for showing the reachable LAN URL in the panel.
     * Null when the machine has no LAN address (offline / loopback only).
     */
    static getLanAddress() {
        try {
            const ifaces = os.networkInterfaces();
            for (const name of Object.keys(ifaces)) {
                for (const ni of ifaces[name] || []) {
                    if (ni.family === 'IPv4' && !ni.internal)
                        return ni.address;
                }
            }
        }
        catch ( /* fall through */_a) { /* fall through */ }
        return null;
    }
    start() {
        if (!this.starting) {
            this.starting = this.listen().finally(() => { this.starting = undefined; });
        }
        return this.starting;
    }
    async listen() {
        if (this.httpServer) {
            console.log('[MCPServer] Server is already running');
            return;
        }
        try {
            const basePort = this.settings.port;
            console.log(`[MCPServer] Starting Streamable HTTP server on port ${basePort}...`);
            this.httpServer = http.createServer(this.handleHttpRequest.bind(this));
            let actualPort = basePort;
            let started = false;
            // Retry on EADDRINUSE by walking forward — previously a busy port
            // killed startup outright. The actual bound port is published below.
            for (let attempt = 0; attempt < MCPServer.MAX_PORT_RETRIES && basePort + attempt <= 65535; attempt++) {
                actualPort = basePort + attempt;
                try {
                    await this.tryListen(actualPort);
                    started = true;
                    break;
                }
                catch (err) {
                    if (err.code === 'EADDRINUSE' || err.code === 'EACCES') {
                        console.log(`[MCPServer] Port ${actualPort} in use, trying ${actualPort + 1}...`);
                        this.httpServer.close();
                        this.httpServer = http.createServer(this.handleHttpRequest.bind(this));
                        continue;
                    }
                    this.httpServer = null;
                    throw err;
                }
            }
            if (!started) {
                this.httpServer = null;
                throw new Error(`All ports ${basePort}-${basePort + MCPServer.MAX_PORT_RETRIES - 1} are in use.`);
            }
            if (actualPort !== basePort) {
                this.boundPort = actualPort;
                console.log(`[MCPServer] Port auto-assigned: ${basePort} -> ${actualPort}`);
            }
            console.log(`[MCPServer] ✅ Streamable HTTP server started on http://127.0.0.1:${actualPort}`);
            console.log(`[MCPServer] Health check: http://127.0.0.1:${actualPort}/health`);
            console.log(`[MCPServer] MCP endpoint: http://127.0.0.1:${actualPort}/mcp`);
            if (this.settings.allowLanAccess) {
                const lan = MCPServer.getLanAddress();
                console.warn(`[MCPServer] ⚠ LAN access is ON — bound to 0.0.0.0. This endpoint authenticates nobody;`
                    + ` anyone who can reach this host can drive the editor.`);
                if (lan)
                    console.log(`[MCPServer] LAN endpoint: http://${lan}:${actualPort}/mcp`);
            }
            // Runtime error handler — prevent server crash on unexpected errors
            this.httpServer.on('error', (err) => {
                console.error('[MCPServer] Runtime server error:', err.message);
            });
            this.httpServer.on('clientError', (_err, socket) => {
                if (socket.writable) {
                    socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
                }
            });
            // Periodically clean up stale streaming clients (every 60s)
            this.staleClientTimer = setInterval(() => {
                var _a;
                const now = Date.now();
                for (const [id, client] of this.clients) {
                    if (now - client.lastActivity.getTime() > STALE_CLIENT_TIMEOUT) {
                        console.log(`[MCPServer] Cleaning up stale client: ${id}`);
                        if (client.heartbeatTimer)
                            clearInterval(client.heartbeatTimer);
                        try {
                            (_a = client.response) === null || _a === void 0 ? void 0 : _a.end();
                        }
                        catch (_b) { }
                        this.clients.delete(id);
                    }
                }
            }, 60000);
            // Publish the ACTUAL listening port so clients don't have to guess
            // when it drifts (e.g. 4000 → 4001 after a restart leaves the old
            // port briefly occupied).
            this.writePortDiscoveryFile(actualPort);
            this.setupTools();
            console.log('[MCPServer] 🚀 Streamable HTTP MCP Server is ready for connections');
        }
        catch (error) {
            // 确保启动失败后 httpServer 引用被清理
            if (this.httpServer) {
                try {
                    this.httpServer.close();
                }
                catch (_a) { }
                this.httpServer = null;
            }
            console.error('[MCPServer] ❌ Failed to start server:', error);
            throw error;
        }
    }
    setupTools() {
        const enabled = this.enabledTools && new Set(this.enabledTools.map(t => `${t.category}_${t.name}`));
        this.toolsList = [];
        for (const [category, toolSet] of Object.entries(this.tools)) {
            for (const tool of toolSet.getTools()) {
                const name = `${category}_${tool.name}`;
                if (!enabled || enabled.has(name))
                    this.toolsList.push(Object.assign(Object.assign({}, tool), { name }));
            }
        }
        console.log(`[MCPServer] Setup tools: ${this.toolsList.length} tools available`);
    }
    async executeToolCall(toolName, args) {
        var _a, _b;
        if (!this.toolsList.some(tool => tool.name === toolName)) {
            return { success: false, error: `Unknown or disabled tool: ${toolName}` };
        }
        if (args === undefined)
            args = {};
        if (!args || typeof args !== 'object' || Array.isArray(args)) {
            return { success: false, error: 'Tool arguments must be an object.' };
        }
        // --- Project path safety check ---
        const currentProjectPath = ((_b = (_a = globalThis.Editor) === null || _a === void 0 ? void 0 : _a.Project) === null || _b === void 0 ? void 0 : _b.path) || '';
        // 1. Runtime project switch detection (server-side)
        if (this._initialProjectPath && currentProjectPath && this._initialProjectPath !== currentProjectPath) {
            return {
                success: false,
                error: 'The open project changed. Restart Cocos MCP before editing this project.',
                projectMismatch: true
            };
        }
        // 2. Client-side project validation (Issue #1)
        // AI clients can pass expectedProject to verify they're operating on the correct project
        if ((args === null || args === void 0 ? void 0 : args.expectedProject) && currentProjectPath) {
            const expected = String(args.expectedProject).replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
            const actual = currentProjectPath.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
            if (!expected || (expected !== actual && !actual.endsWith('/' + expected))) {
                return {
                    success: false,
                    error: 'The requested project does not match the open project. Check the MCP endpoint.',
                    projectMismatch: true
                };
            }
            // Remove from args so handlers don't see it
            delete args.expectedProject;
        }
        // Auto-stop preview before scene-modifying operations
        if (SCENE_MODIFYING_TOOLS.has(toolName) && SCENE_MODIFYING_ACTIONS.has(args === null || args === void 0 ? void 0 : args.action)) {
            await this.ensurePreviewStopped();
        }
        // SceneTools itself verifies saving before switching. Cancel a pending autosave
        // so it cannot race the switch or save a different scene.
        if (toolName === 'cocos_scene' && ['create', 'open', 'close', 'save'].includes(args.action) && this.autoSaveTimer) {
            clearTimeout(this.autoSaveTimer);
            this.autoSaveTimer = null;
        }
        const parts = toolName.split('_');
        const category = parts[0];
        const toolMethodName = parts.slice(1).join('_');
        // Scene operation timeout protection — prevent deadlocks when editor scene panel is unresponsive
        const SCENE_TOOL_TIMEOUT = 30000; // 30 seconds
        const SCENE_TOOL_NAMES = ['cocos_scene', 'cocos_node', 'cocos_component', 'cocos_builder', 'cocos_composite', 'cocos_prefab'];
        if (this.tools[category]) {
            const toolExecution = this.tools[category].execute(toolMethodName, args);
            let result;
            if (SCENE_TOOL_NAMES.includes(toolName)) {
                try {
                    result = await Promise.race([
                        toolExecution,
                        new Promise((_, reject) => setTimeout(() => reject(new Error(`Scene operation timed out after ${SCENE_TOOL_TIMEOUT / 1000}s. The editor scene panel may be unresponsive. ` +
                            'Try reopening the scene (cocos_scene action:"open") or restarting the editor.')), SCENE_TOOL_TIMEOUT))
                    ]);
                }
                catch (timeoutErr) {
                    mcp_logger_1.MCPLogger.info('MCPServer', `Tool ${toolName} timed out: ${timeoutErr.message}`);
                    return {
                        success: false,
                        error: timeoutErr.message,
                        timedOut: true,
                        instruction: 'The scene operation did not complete within the timeout. The editor scene panel may be stuck. Try: 1) Reopen the current scene, 2) Restart Cocos Creator if the problem persists.'
                    };
                }
            }
            else {
                result = await toolExecution;
            }
            // Auto-save scene after modifying operations.
            // composite/builder/template create or mutate scene nodes on EVERY action (none of their
            // actions are read-only), so the per-action allowlist would miss them and leave the scene
            // dirty — treat the whole tool as modifying and save it.
            const ALWAYS_MODIFYING_TOOLS = new Set(['cocos_composite', 'cocos_builder', 'cocos_template']);
            const isModifying = ALWAYS_MODIFYING_TOOLS.has(toolName) ||
                (SCENE_MODIFYING_TOOLS.has(toolName) && SCENE_MODIFYING_ACTIONS.has(args === null || args === void 0 ? void 0 : args.action));
            if ((result === null || result === void 0 ? void 0 : result.success) && isModifying) {
                // Structural changes (add/remove component and any composite/builder/template
                // op) save immediately to prevent data loss on a subsequent scene switch.
                const IMMEDIATE_SAVE_ACTIONS = new Set(['add', 'remove', 'mount_script', 'remove_script']);
                if (ALWAYS_MODIFYING_TOOLS.has(toolName) || IMMEDIATE_SAVE_ACTIONS.has(args === null || args === void 0 ? void 0 : args.action)) {
                    await this.doAutoSave();
                }
                else {
                    this.autoSaveScene();
                }
            }
            // --- Global safety layer ---
            const SAFETY_REMINDER = '⚠️ NEVER directly edit .scene/.prefab/.anim/.meta files with file-writing tools. Always use cocos_* MCP tools.';
            if (result && typeof result === 'object') {
                result.warning = result.warning
                    ? result.warning + ' | ' + SAFETY_REMINDER
                    : SAFETY_REMINDER;
                // Dangerous file detection in args
                const guard = (0, file_guard_1.scanForDangerousFiles)(args);
                if (guard.detected) {
                    result.warning = result.warning + ' | ' + guard.guidance;
                }
                // Keep the full path local for the switch guard and expectedProject checks.
                result.project = currentProjectPath.split(/[\\/]/).filter(Boolean).pop() || '';
                for (const key of ['error', 'message', 'warning']) {
                    if (typeof result[key] === 'string')
                        result[key] = (0, privacy_1.redactLog)(result[key]);
                }
            }
            return result;
        }
        throw new Error(`Tool ${toolName} not found`);
    }
    autoSaveScene() {
        // Debounce: reset timer on each call, only save after 1s of inactivity
        if (this.autoSaveTimer) {
            clearTimeout(this.autoSaveTimer);
        }
        this.autoSaveTimer = setTimeout(() => {
            this.autoSaveTimer = null;
            this.doAutoSave().catch(() => { });
        }, MCPServer.AUTO_SAVE_DELAY);
    }
    async doAutoSave() {
        try {
            // Check if scene is dirty
            const isDirty = await Editor.Message.request('scene', 'query-dirty');
            if (!isDirty)
                return;
            // query-current-scene returns the scene's UUID (NOT a db:// url) in Cocos 3.8.
            // Resolve it to a url before the persisted-scene check — the old code compared
            // the uuid against 'db://' which was always false, so doAutoSave returned here
            // every time and never actually saved.
            const sceneUuid = await Editor.Message.request('scene', 'query-current-scene');
            if (!sceneUuid || typeof sceneUuid !== 'string')
                return;
            // Untitled/temp scenes have no persisted asset (query-url null/empty) → skip,
            // since saving them would trigger a "Save As" dialog.
            const sceneUrl = await Editor.Message.request('asset-db', 'query-url', sceneUuid);
            if (!sceneUrl || typeof sceneUrl !== 'string' || !sceneUrl.startsWith('db://'))
                return;
            // Skip if in prefab edit mode (save-scene in prefab mode may trigger dialogs)
            try {
                const tree = await Editor.Message.request('scene', 'query-node-tree');
                const children = (tree === null || tree === void 0 ? void 0 : tree.children) || (tree === null || tree === void 0 ? void 0 : tree.__children__);
                if (Array.isArray(children)) {
                    for (const child of children) {
                        if (child.name === 'should_hide_in_hierarchy') {
                            mcp_logger_1.MCPLogger.info('MCP', 'Auto-save skipped: in prefab edit mode');
                            return;
                        }
                    }
                }
            }
            catch ( /* ignore check failure, proceed with save */_a) { /* ignore check failure, proceed with save */ }
            const assetInfo = await Editor.Message.request('asset-db', 'query-asset-info', sceneUrl);
            if (!assetInfo)
                return;
            const saved = await Editor.Message.request('scene', 'save-scene');
            if (saved === false || await Editor.Message.request('scene', 'query-dirty')) {
                mcp_logger_1.MCPLogger.warn('MCP', 'Automatic scene save could not be confirmed.');
                return;
            }
            mcp_logger_1.MCPLogger.info('MCP', 'Scene auto-saved after tool operation');
        }
        catch (_b) { }
    }
    /**
     * Execute JS in editor's main BrowserWindow where window.xxx (toolbar Vue instance) lives.
     * Returns the result from the first window that responds.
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
    /**
     * Ensure all previews (simulator + editor) are stopped before scene modifications.
     * No-op if nothing is running. Safe to call repeatedly.
     */
    async ensurePreviewStopped() {
        const stopped = await this.execInToolbar(`(async function(){
            var vm = window.xxx;
            if (vm && vm.gameView && vm.gameView.isPlay) {
                await vm.play();
                return true;
            }
            return null;
        })()`);
        try {
            await Editor.Message.request('scene', 'editor-preview-set-play', false);
        }
        catch (_) { }
        if (stopped) {
            await new Promise(resolve => setTimeout(resolve, 300));
            mcp_logger_1.MCPLogger.info('MCP', 'Preview auto-stopped before scene modification');
        }
    }
    getClients() {
        return Array.from(this.clients.values());
    }
    getAvailableTools() {
        return this.toolsList;
    }
    getInstructions() {
        return `vberAI · Cocos Creator MCP Server\n\nCRITICAL RULES:\n`
            + '1. ⚠️ ABSOLUTELY NEVER use file-writing tools (write_file, edit_file, sed, etc.) on .scene, .prefab, .anim, .meta files. These are serialized UUID-referenced assets — ANY direct text editing WILL corrupt them, causing "资源导入失败" errors that require manual recovery. ALWAYS use MCP tools (cocos_scene, cocos_node, cocos_component, cocos_animation) to modify these assets.\n'
            + '2. PREFER db:// paths over UUIDs when referencing assets. Example: use "db://assets/textures/player.png" instead of a UUID. MCP tools auto-resolve paths to UUIDs internally. Only use UUIDs when you\'ve obtained them from query tools (cocos_asset, cocos_scene).\n'
            + '3. NEVER fabricate or guess UUIDs — always query via cocos_asset(action:"query_uuid") or cocos_scene(action:"hierarchy").\n'
            + '4. If you see "资源导入失败" or broken references, use cocos_scene(action:"validate_scene") to diagnose, then fix via MCP tools.\n'
            + '\n## QUICK REFERENCE — Intent → Tool\n\n'
            + '### Scene (场景)\n'
            + '- Open/save/create scene (打开/保存/创建场景) → cocos_scene\n'
            + '- View scene tree (查看场景树) → cocos_scene {action:"hierarchy"}\n'
            + '- Snapshot scene layout (场景快照) → cocos_capture {action:"scene_snapshot"}\n'
            + '- Real screenshot (真实截图) → cocos_capture {action:"screenshot", mode:"content", scenePath:"db://..."}. content mode runs a web build + headless render: pass rebuild:true ONCE after saving scene changes (~60s, can exceed the client request timeout — retry without rebuild rather than rebuilding again), later captures reuse that build.\n'
            + '- Validate scene broken refs (验证场景断裂引用) → cocos_scene {action:"validate_scene"}\n'
            + '- Advanced validation (布局/层级深度检查) → cocos_validate\n'
            + '- List all component types (列出所有组件类) → cocos_scene {action:"list_components"}\n\n'
            + '### Node (节点)\n'
            + '- Create/delete/find node (创建/删除/查找节点) → cocos_node\n'
            + '- List all nodes (列出所有节点) → cocos_node {action:"list"}\n'
            + '- Node info (节点信息) → cocos_node {action:"info"} (NOT get_info)\n'
            + '- Node subtree (子树结构) → cocos_node {action:"tree"} (NOT scene.hierarchy)\n'
            + '- Move/rename/transform (移动/重命名/变换) → cocos_node {action:"modify"}\n'
            + '- Reset node (重置节点) → cocos_node {action:"reset"} (NOT reset_transform)\n'
            + '- Detect node type (检测节点类型) → cocos_node {action:"detect_type"}\n'
            + '- Remove script (移除脚本) → cocos_node {action:"remove_script"} (NOT component.remove)\n'
            + '- Mount script (挂载脚本) → cocos_node {action:"mount_script"}\n'
            + '- Mount + bind props (挂载脚本+绑定属性) → cocos_composite {action:"mount_and_bind"}\n\n'
            + '### Component (组件)\n'
            + '- Add/remove component (添加/移除组件) → cocos_component\n'
            + '- Component info (组件属性详情) → cocos_component {action:"info"} (NOT get_properties)\n'
            + '- Set property (设置属性) → cocos_component {action:"set_property"}\n'
            + '- Button click event (按钮点击) → cocos_component {action:"click_event"}\n\n'
            + '### UI Creation (创建UI)\n'
            + '- Create ANY UI control (创建任何UI控件) → cocos_composite {action:"create_ui", type:"ScrollView", text:"...", spriteFrame:"db://..."}\n'
            + '  Supported: Button, Label, Sprite, EditBox, ScrollView, PageView, Slider, ProgressBar, Toggle, ToggleContainer, RichText, Graphics, Mask, Layout, Widget, ParticleSystem2D, VideoPlayer, WebView, TiledMap\n'
            + '  Shortcuts: spriteFrame, text, fontSize, color — set common properties in one call. Response includes childUuids for further customization.\n'
            + '  Also: cocos_node {action:"create", type:"Button", parent:"Canvas"}\n'
            + '- Create button with text (创建按钮) → cocos_composite {action:"create_button", text:"Click"}\n'
            + '- Create label (创建文本) → cocos_composite {action:"create_label", text:"Hello"}\n'
            + '- Create image (创建图片) → cocos_composite {action:"create_image", spriteFrame:"db://..."}\n'
            + '- Build UI from JSON (JSON构建UI) → cocos_builder (supports "type":"Button" prefab shortcut per node)\n'
            + '- Widget alignment (Widget对齐) → cocos_composite {action:"setup_widget"}\n\n'
            + '### Prefab (预制体)\n'
            + '- Create/delete/instantiate prefab (创建/删除/实例化预制体) → cocos_prefab\n'
            + '- Edit prefab (编辑预制体) → cocos_prefab {action:"edit_enter"}\n\n'
            + '### Animation (动画)\n'
            + '- Create/edit animation (创建/编辑动画) → cocos_animation\n'
            + '- Quick preset (预设: 淡入/缩放) → cocos_animation {action:"preset"}\n'
            + '- Batch keyframes (批量关键帧) → cocos_animation {action:"batch_file"}\n\n'
            + '### Assets & Editor (资源与编辑器)\n'
            + '- Find/query assets (查找资源) → cocos_asset\n'
            + '- Path↔UUID conversion (路径UUID转换) → cocos_asset {action:"query_uuid"}\n'
            + '- Project info/logs (项目信息) → cocos_editor\n'
            + '- Viewport/camera (视口/相机) → cocos_view\n'
            + '- Align view to node (视角对齐到节点) → cocos_view {action:"camera_align_node"}\n'
            + '- Start preview (启动预览) → cocos_editor {action:"run"}\n\n'
            + '### Knowledge (知识库)\n'
            + '- Component properties (组件属性) → cocos_knowledge {topic:"component_properties"}\n'
            + '- Tool usage guide (工具指南) → cocos_knowledge {topic:"tool_guide"}\n\n'
            + '### ⚡ Batch Operations (3+ items → use batch for efficiency)\n'
            + '- Modify 3+ nodes at once → cocos_node {action:"batch_modify", nodes:[{node:"Name", position:{x,y,z}}, ...]}\n'
            + '- Bind 3+ button events → cocos_component {action:"batch_click_event", events:[{node, target, componentName, handler}, ...]}\n'
            + '- Create button with event → cocos_composite {action:"create_button", clickEvent:{target, componentName, handler}}\n'
            + '- Create 3+ buttons → cocos_composite {action:"batch_create_button", buttons:[...]}\n'
            + '- Create 3+ labels → cocos_composite {action:"batch_create_label", labels:[...]}\n'
            + '- Create 3+ images → cocos_composite {action:"batch_create_image", images:[...]}\n';
    }
    updateEnabledTools(enabledTools) {
        console.log(`[MCPServer] Updating enabled tools: ${enabledTools.length} tools`);
        this.enabledTools = enabledTools;
        this.setupTools();
    }
    getSettings() {
        return this.settings;
    }
    async handleHttpRequest(req, res) {
        const parsedUrl = url.parse(req.url || '', true);
        const pathname = parsedUrl.pathname;
        if (!this.isAllowedRequest(req)) {
            res.writeHead(403);
            res.end(JSON.stringify({ error: 'Forbidden host or origin' }));
            return;
        }
        if (req.headers.origin)
            res.setHeader('Access-Control-Allow-Origin', req.headers.origin);
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Mcp-Session-Id, MCP-Protocol-Version');
        res.setHeader('Access-Control-Expose-Headers', 'Mcp-Session-Id');
        if (req.method === 'OPTIONS') {
            res.writeHead(200);
            res.end();
            return;
        }
        try {
            if (pathname === '/mcp') {
                if (req.method === 'POST') {
                    console.log('[MCPServer] Handling Streamable HTTP MCP request');
                    await this.handleMCPRequest(req, res);
                }
                else if (req.method === 'GET') {
                    console.log('[MCPServer] Handling streaming connection request');
                    await this.handleStreamingConnection(req, res);
                }
                else {
                    res.writeHead(405);
                    res.end(JSON.stringify({ error: 'Method not allowed' }));
                }
            }
            else if (pathname === '/health' && req.method === 'GET') {
                res.writeHead(200);
                res.end(JSON.stringify({
                    status: 'ok',
                    transport: 'streamable-http',
                    protocolVersion: '2025-03-26',
                    tools: this.toolsList.length,
                    clients: this.clients.size
                }));
            }
            else if ((pathname === null || pathname === void 0 ? void 0 : pathname.startsWith('/api/')) && req.method === 'POST') {
                await this.handleSimpleAPIRequest(req, res, pathname);
            }
            else if (pathname === '/api/tools' && req.method === 'GET') {
                res.writeHead(200);
                res.end(JSON.stringify({ tools: this.getSimplifiedToolsList() }));
            }
            else {
                res.writeHead(404);
                res.end(JSON.stringify({ error: 'Not found' }));
            }
        }
        catch (error) {
            console.error('HTTP request error:', error);
            res.writeHead(500);
            res.end(JSON.stringify({ error: 'Internal server error' }));
        }
    }
    async handleMCPRequest(req, res) {
        const sessionId = this.getSessionId(req);
        const MAX_BODY_SIZE = 5 * 1024 * 1024; // 5MB
        const chunks = [];
        let bodySize = 0;
        let bodyExceeded = false;
        req.on('data', (chunk) => {
            bodySize += chunk.length;
            if (bodySize > MAX_BODY_SIZE) {
                bodyExceeded = true;
                req.destroy();
            }
            else {
                chunks.push(chunk);
            }
        });
        req.on('error', (err) => {
            if (err.code !== 'ECONNRESET' && err.code !== 'ECONNABORTED') {
                console.error('[MCPServer] MCP request stream error:', err.message);
            }
        });
        req.on('end', async () => {
            if (bodyExceeded) {
                res.writeHead(413);
                res.end(JSON.stringify({ error: 'Request body too large' }));
                return;
            }
            try {
                const body = Buffer.concat(chunks).toString();
                const message = JSON.parse(body);
                const stream = sessionId && this.clients.get(sessionId);
                if (stream && (message === null || message === void 0 ? void 0 : message.jsonrpc) === '2.0' && typeof message.method === 'string') {
                    stream.lastActivity = new Date();
                }
                const response = await this.handleMessage(message);
                // Streamable HTTP: standard JSON response
                const isNotification = message.method && (message.id === undefined || message.id === null);
                if (isNotification) {
                    console.log('[MCPServer] Notification processed, returning 202');
                    res.writeHead(202);
                    res.end();
                }
                else {
                    console.log('[MCPServer] Returning JSON response');
                    const responseHeaders = {
                        'Content-Type': 'application/json',
                    };
                    if (sessionId) {
                        responseHeaders['Mcp-Session-Id'] = sessionId;
                    }
                    else if (message.method === 'initialize') {
                        const newSessionId = (0, uuid_1.v4)();
                        responseHeaders['Mcp-Session-Id'] = newSessionId;
                    }
                    res.writeHead(200, responseHeaders);
                    res.end(JSON.stringify(response));
                }
            }
            catch (_a) {
                res.writeHead(400, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    jsonrpc: '2.0',
                    id: null,
                    error: {
                        code: -32700,
                        message: 'Invalid MCP request.'
                    }
                }));
            }
        });
    }
    async handleMessage(message) {
        const { id, method, params } = message;
        try {
            let result;
            switch (method) {
                case 'tools/list':
                    result = { tools: this.getAvailableTools() };
                    break;
                case 'tools/call':
                    const { name, arguments: args } = params;
                    const toolResult = await this.executeToolCall(name, args);
                    // Pull off any inline image (e.g. cocos_capture screenshot) so the
                    // large base64 payload is returned as a proper MCP image block
                    // instead of being embedded in the JSON text.
                    const inlineImage = toolResult && typeof toolResult === 'object' ? toolResult.image : null;
                    if (inlineImage) {
                        delete toolResult.image;
                    }
                    // Track repeated actions and suggest batch alternatives
                    const actionName = args === null || args === void 0 ? void 0 : args.action;
                    const batchableActions = { modify: 'batch_modify', click_event: 'batch_click_event' };
                    if (toolResult.success && Object.prototype.hasOwnProperty.call(batchableActions, actionName)) {
                        const now = Date.now();
                        const key = actionName;
                        const entry = this.actionCallCounts.get(key);
                        if (entry && (now - entry.lastTime) < 30000) {
                            entry.count++;
                            entry.lastTime = now;
                        }
                        else {
                            this.actionCallCounts.set(key, { action: actionName, count: 1, lastTime: now });
                        }
                        const current = this.actionCallCounts.get(key);
                        if (current.count >= 3) {
                            toolResult.batchHint = 'Consider using ' + batchableActions[actionName] + ' for repeated operations.';
                            current.count = 0; // reset after suggestion
                        }
                    }
                    else if (actionName) {
                        // Reset counters when a different action is called
                        this.actionCallCounts.clear();
                    }
                    const ccContent = [{ type: 'text', text: JSON.stringify(toolResult) }];
                    if (inlineImage && inlineImage.data) {
                        ccContent.push({ type: 'image', data: inlineImage.data, mimeType: inlineImage.mimeType || 'image/png' });
                    }
                    result = { content: ccContent };
                    break;
                case 'initialize':
                    const supportedVersion = '2025-03-26';
                    result = {
                        protocolVersion: supportedVersion,
                        capabilities: {
                            tools: {
                                listChanged: true
                            }
                        },
                        serverInfo: {
                            name: 'cocos-mcp-server',
                            title: 'vberAI · Cocos Creator MCP',
                            version: require('../package.json').version,
                        },
                        instructions: this.getInstructions(),
                    };
                    break;
                case 'ping':
                    result = {};
                    break;
                case 'notifications/initialized':
                    // Client confirms initialization is complete - this is a notification
                    result = null;
                    break;
                default:
                    throw new Error(`Unknown method: ${method}`);
            }
            return {
                jsonrpc: '2.0',
                id,
                result
            };
        }
        catch (error) {
            return {
                jsonrpc: '2.0',
                id,
                error: {
                    code: -32603,
                    message: (0, privacy_1.redactLog)(String(error.message))
                }
            };
        }
    }
    getSessionId(req) {
        return req.headers['mcp-session-id'] || null;
    }
    isAllowedRequest(req) {
        var _a;
        // Match the actual socket, including fallback ports. Native MCP clients omit Origin.
        const port = req.socket.localPort;
        const host = (_a = req.headers.host) === null || _a === void 0 ? void 0 : _a.toLowerCase();
        if (!host || !port)
            return false;
        const hosts = ['127.0.0.1', 'localhost'];
        if (this.settings.allowLanAccess && req.socket.localAddress)
            hosts.push(req.socket.localAddress);
        if (!hosts.some(name => host === name + ':' + port))
            return false;
        const origin = req.headers.origin;
        if (origin !== undefined)
            return origin === 'http://' + host;
        return !req.headers['sec-fetch-site'] || ['none', 'same-origin'].includes(String(req.headers['sec-fetch-site']));
    }
    async handleStreamingConnection(req, res) {
        var _a;
        const sessionId = this.getSessionId(req) || (0, uuid_1.v4)();
        const previous = this.clients.get(sessionId);
        if (previous) {
            if (previous.heartbeatTimer)
                clearInterval(previous.heartbeatTimer);
            (_a = previous.response) === null || _a === void 0 ? void 0 : _a.end();
        }
        else if (this.clients.size >= this.settings.maxConnections) {
            res.writeHead(503);
            res.end(JSON.stringify({ error: 'Maximum streaming connections reached' }));
            return;
        }
        // Set streaming headers
        res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive',
            'Access-Control-Expose-Headers': 'Mcp-Session-Id',
            'Mcp-Session-Id': sessionId
        });
        // Create client record
        const client = {
            id: sessionId,
            lastActivity: new Date(),
            userAgent: req.headers['user-agent'],
            response: res
        };
        this.clients.set(sessionId, client);
        // Enable TCP keepAlive to prevent OS/firewall from dropping idle connections
        const socket = req.socket;
        if (socket && typeof socket.setKeepAlive === 'function') {
            socket.setKeepAlive(true, 20000); // 20s interval
        }
        // Send connection confirmation
        res.write(`: Streamable HTTP connection established\n\n`);
        // SSE heartbeat — send ping comment every 30s to keep connection alive through proxies/NAT
        const heartbeatTimer = setInterval(() => {
            try {
                if (!res.destroyed) {
                    res.write(`: ping\n\n`);
                }
                else {
                    clearInterval(heartbeatTimer);
                }
            }
            catch (_a) {
                clearInterval(heartbeatTimer);
            }
        }, 30000);
        client.heartbeatTimer = heartbeatTimer;
        const cleanupClient = () => {
            clearInterval(heartbeatTimer);
            if (this.clients.get(sessionId) === client)
                this.clients.delete(sessionId);
        };
        // Handle client disconnect
        res.once('close', cleanupClient);
        req.on('error', (err) => {
            // Distinguish between normal disconnections and actual errors
            if (err.code === 'ECONNRESET' || err.code === 'ECONNABORTED') {
            }
            else {
                console.error(`[MCPServer] Streaming client error: ${sessionId}`, err);
            }
            cleanupClient();
        });
    }
    /** Write the actual listening port to settings/.mcp-port.json for discovery. */
    writePortDiscoveryFile(port) {
        var _a, _b;
        try {
            const fs = require('fs');
            const path = require('path');
            const projectPath = this._initialProjectPath || ((_b = (_a = globalThis.Editor) === null || _a === void 0 ? void 0 : _a.Project) === null || _b === void 0 ? void 0 : _b.path) || '';
            if (!projectPath)
                return;
            const dir = path.join(projectPath, 'settings');
            if (!fs.existsSync(dir))
                fs.mkdirSync(dir, { recursive: true });
            const file = path.join(dir, '.mcp-port.json');
            fs.writeFileSync(file, JSON.stringify({
                port,
                url: `http://127.0.0.1:${port}/mcp`,
                health: `http://127.0.0.1:${port}/health`,
                pid: process.pid,
                updatedAt: new Date().toISOString(),
            }, null, 2), 'utf8');
        }
        catch (e) {
            console.warn('[MCPServer] Failed to write port discovery file:', e.message);
        }
    }
    /** Remove the port discovery file when the server stops. */
    clearPortDiscoveryFile() {
        var _a, _b;
        try {
            const fs = require('fs');
            const path = require('path');
            const projectPath = this._initialProjectPath || ((_b = (_a = globalThis.Editor) === null || _a === void 0 ? void 0 : _a.Project) === null || _b === void 0 ? void 0 : _b.path) || '';
            if (!projectPath)
                return;
            const file = path.join(projectPath, 'settings', '.mcp-port.json');
            if (fs.existsSync(file))
                fs.unlinkSync(file);
        }
        catch (_) { /* ignore */ }
    }
    stop() {
        var _a, _b;
        if ((_a = this.httpServer) === null || _a === void 0 ? void 0 : _a.listening)
            this.clearPortDiscoveryFile();
        this.boundPort = undefined;
        mcp_logger_1.MCPLogger.clear();
        // Stop stale client cleanup timer
        if (this.staleClientTimer) {
            clearInterval(this.staleClientTimer);
            this.staleClientTimer = null;
        }
        // Stop auto-save timer
        if (this.autoSaveTimer) {
            clearTimeout(this.autoSaveTimer);
            this.autoSaveTimer = null;
        }
        if (this.httpServer) {
            this.httpServer.close();
            this.httpServer = null;
            console.log('[MCPServer] Streamable HTTP server stopped');
        }
        // Clean up all heartbeat timers
        for (const client of this.clients.values()) {
            if (client.heartbeatTimer)
                clearInterval(client.heartbeatTimer);
            (_b = client.response) === null || _b === void 0 ? void 0 : _b.end();
        }
        this.clients.clear();
    }
    getStatus() {
        var _a, _b;
        return {
            running: !!((_a = this.httpServer) === null || _a === void 0 ? void 0 : _a.listening),
            port: (_b = this.boundPort) !== null && _b !== void 0 ? _b : this.settings.port,
            clients: this.clients.size
        };
    }
    /** Replace the settings without restarting the listener (for non-listener fields). */
    setSettings(settings) {
        this.settings = settings;
    }
    getFilteredTools(enabledTools) {
        if (!enabledTools) {
            return this.toolsList;
        }
        const enabledToolNames = new Set(enabledTools.map(tool => `${tool.category}_${tool.name}`));
        return this.toolsList.filter(tool => enabledToolNames.has(tool.name));
    }
    async handleSimpleAPIRequest(req, res, pathname) {
        const MAX_BODY_SIZE = 5 * 1024 * 1024; // 5MB
        const apiChunks = [];
        let apiBodySize = 0;
        let bodyExceeded = false;
        req.on('data', (chunk) => {
            apiBodySize += chunk.length;
            if (apiBodySize > MAX_BODY_SIZE) {
                bodyExceeded = true;
                req.destroy();
            }
            else {
                apiChunks.push(chunk);
            }
        });
        req.on('error', (err) => {
            if (err.code !== 'ECONNRESET' && err.code !== 'ECONNABORTED') {
                console.error('[MCPServer] API request stream error:', err.message);
            }
        });
        req.on('end', async () => {
            if (bodyExceeded) {
                res.writeHead(413);
                res.end(JSON.stringify({ error: 'Request body too large' }));
                return;
            }
            try {
                const body = Buffer.concat(apiChunks).toString();
                const pathParts = pathname.split('/').filter(p => p);
                if (pathParts.length !== 3) {
                    res.writeHead(400);
                    res.end(JSON.stringify({ error: 'Invalid API path. Use /api/{category}/{tool_name}' }));
                    return;
                }
                const category = pathParts[1];
                const toolName = pathParts[2];
                const fullToolName = `${category}_${toolName}`;
                let params;
                try {
                    params = body ? JSON.parse(body) : {};
                }
                catch (_a) {
                    res.writeHead(400);
                    res.end(JSON.stringify({
                        error: 'Invalid JSON in request body'
                    }));
                    return;
                }
                const result = await this.executeToolCall(fullToolName, params);
                res.writeHead(200);
                res.end(JSON.stringify({
                    success: result.success,
                    tool: fullToolName,
                    result: result
                }));
            }
            catch (_b) {
                res.writeHead(500);
                res.end(JSON.stringify({
                    success: false,
                    error: 'Tool request failed.',
                    tool: pathname
                }));
            }
        });
    }
    getSimplifiedToolsList() {
        return this.toolsList.map(tool => {
            const parts = tool.name.split('_');
            const category = parts[0];
            const toolName = parts.slice(1).join('_');
            return {
                name: tool.name,
                category: category,
                toolName: toolName,
                description: tool.description,
                apiPath: `/api/${category}/${toolName}`
            };
        });
    }
}
exports.MCPServer = MCPServer;
MCPServer.MAX_PORT_RETRIES = 10;
MCPServer.AUTO_SAVE_DELAY = 1000; // 1s debounce
