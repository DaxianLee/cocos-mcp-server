"use strict";
/**
 * Editor Handler — cocos_editor
 * Merges ProjectTools(2) + DebugTools(3) + PreferencesTools(3) + ServerTools(2) = 10 tools into 1.
 * Delegates to existing tool instances.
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
exports.EditorHandler = void 0;
const project_tools_1 = require("../../project-tools");
const debug_tools_1 = require("../../debug-tools");
const preferences_tools_1 = require("../../preferences-tools");
const server_tools_1 = require("../../server-tools");
const mcp_logger_1 = require("../utils/mcp-logger");
const param_validator_1 = require("../utils/param-validator");
const fs = __importStar(require("fs"));
const ACTION_PARAMS = {
    // Project
    project_info: {},
    project_settings: { optional: ['category'] },
    run: { optional: ['platform'] },
    stop: {},
    refresh_preview: {},
    build: { optional: ['platform'] },
    build_settings: { optional: ['startScene', 'includedScenes'] },
    open_build_panel: {},
    builder_status: {},
    start_preview: { optional: ['port'] },
    stop_preview: {},
    // Debug
    console_logs: { optional: ['limit', 'logType'] },
    console_clear: {},
    log_read: { optional: ['lines', 'keyword', 'logType'] },
    log_search: { required: ['keyword'] },
    log_info: {},
    mcp_log_read: { optional: ['lines', 'keyword'] },
    mcp_log_clear: {},
    editor_info: {},
    performance: {},
    // Preferences
    pref_open: { optional: ['tab'] },
    pref_get: { required: ['category'], optional: ['path', 'scope'] },
    pref_set: { required: ['category', 'path', 'value'], optional: ['scope'] },
    pref_reset: { required: ['category'], optional: ['scope'] },
    pref_all: {},
    pref_categories: {},
    pref_search: { required: ['query'] },
    pref_export: {},
    // Server
    server_ips: {},
    server_port: {},
    server_status: {},
    server_test: { optional: ['timeout'] },
    server_interfaces: {},
    // Editor window
    reload: {}
};
class EditorHandler {
    constructor() {
        this.projectTools = new project_tools_1.ProjectTools();
        this.debugTools = new debug_tools_1.DebugTools();
        this.preferencesTools = new preferences_tools_1.PreferencesTools();
        this.serverTools = new server_tools_1.ServerTools();
    }
    getToolDefinition() {
        const actions = [
            // Project
            'project_info', 'project_settings', 'run', 'stop', 'refresh_preview', 'build',
            'build_settings', 'open_build_panel', 'builder_status',
            'start_preview', 'stop_preview',
            // Debug
            'console_logs', 'console_clear',
            'log_read', 'log_search', 'log_info',
            'mcp_log_read', 'mcp_log_clear',
            'editor_info', 'performance',
            // Preferences
            'pref_open', 'pref_get', 'pref_set', 'pref_reset',
            'pref_all', 'pref_categories', 'pref_search', 'pref_export',
            // Server
            'server_ips', 'server_port', 'server_status',
            'server_test', 'server_interfaces',
            // Editor window
            'reload'
        ];
        return {
            name: 'editor',
            description: 'Editor utilities — project info, console logs, preferences, build, preview, run/stop/refresh, reload.\nGroups: project_*, console_*, log_*, pref_*, build*, server_*, run, stop, refresh_preview, reload.\n"run" launches preview; with no platform it follows the preview dropdown in the editor (browser/simulator/editor), pass platform only to override. "stop" stops editor preview. "refresh_preview" reloads the ALREADY RUNNING preview in place — use it after editing scenes or scripts instead of stop+run. "reload" reloads the editor window itself (Developer → 重新加载).\nExample: {action:"run", platform:"editor"} → edit something → {action:"refresh_preview"} → {action:"stop"}',
            inputSchema: {
                type: 'object',
                properties: {
                    action: {
                        type: 'string',
                        enum: actions,
                        description: 'Editor action to perform'
                    },
                    // Project params
                    category: { type: 'string', description: 'Settings or registered preference package, e.g. console or preview' },
                    startScene: { type: 'string', description: 'build_settings: entry scene UUID or db:// path' },
                    includedScenes: { type: 'array', items: { type: 'string' }, description: 'build_settings: included scene UUIDs or db:// paths' },
                    scope: { type: 'string', enum: ['local', 'global'], description: 'Preference scope. Use local for the current project only.' },
                    platform: { type: 'string', description: 'For run, omit to use the editor selection or choose browser/simulator/editor. For build, specify the target platform. This opens the build panel for manual confirmation.' },
                    port: { type: 'number', description: 'Optional expected Creator preview port. start_preview and stop_preview control Game View, not the HTTP listener.' },
                    // Debug params
                    limit: { type: 'number', description: 'Max log entries to return' },
                    logType: { type: 'string', description: 'Log type filter: log, warn, error' },
                    keyword: { type: 'string', description: 'Search keyword for log_search' },
                    lines: { type: 'number', description: 'Number of log lines to read' },
                    // Preferences params
                    tab: { type: 'string', description: 'Preferences panel tab to open' },
                    path: { type: 'string', description: 'Preference config path' },
                    value: { description: 'Value to set for pref_set' },
                    query: { type: 'string', description: 'Search query for pref_search' },
                    // Server params
                    timeout: { type: 'number', description: 'Timeout for server_test in ms' }
                },
                required: ['action']
            }
        };
    }
    async execute(args) {
        const validationError = (0, param_validator_1.validateArgs)(args, 'editor', ACTION_PARAMS);
        if (validationError)
            return validationError;
        const { action } = args;
        if (action.startsWith('pref_') && args.scope !== undefined && !['local', 'global'].includes(args.scope)) {
            return { success: false, error: 'Preference scope must be local or global.' };
        }
        switch (action) {
            // --- Project ---
            case 'project_info':
                return this.projectTools.execute('project_manage', { action: 'get_info' });
            case 'project_settings':
                return this.projectTools.execute('project_manage', { action: 'get_settings', category: args.category });
            case 'run':
                // 不传 platform 时不要替调用方决定：projectTools 会读编辑器预览下拉里
                // 当前选的目标（浏览器/模拟器/编辑器内），这里硬塞 'browser' 会让
                // 用户在编辑器里选的 "Preview in Editor" 完全不起作用。
                return this.projectTools.execute('project_manage', { action: 'run', platform: args.platform });
            case 'stop':
                return this.projectTools.execute('project_manage', { action: 'stop' });
            case 'refresh_preview':
                return this.projectTools.execute('project_manage', { action: 'refresh_preview' });
            case 'build':
                return this.projectTools.execute('project_manage', { action: 'build', platform: args.platform });
            case 'build_settings':
                if (args.startScene || args.includedScenes) {
                    return this.setBuildScenes(args);
                }
                return this.projectTools.execute('project_build_system', { action: 'get_build_settings' });
            case 'open_build_panel':
                return this.projectTools.execute('project_build_system', { action: 'open_build_panel' });
            case 'builder_status':
                return this.projectTools.execute('project_build_system', { action: 'check_builder_status' });
            case 'start_preview':
                return this.projectTools.execute('project_build_system', { action: 'start_preview_server', port: args.port });
            case 'stop_preview':
                return this.projectTools.execute('project_build_system', { action: 'stop_preview_server' });
            // --- Debug ---
            case 'console_logs':
                return this.debugTools.execute('debug_console', { action: 'get_logs', limit: args.limit, filter: args.logType });
            case 'console_clear':
                return this.debugTools.execute('debug_console', { action: 'clear' });
            case 'log_read':
                return this.debugTools.execute('debug_logs', { action: 'read', lines: args.lines, filterKeyword: args.keyword, logLevel: args.logType });
            case 'log_search':
                return this.debugTools.execute('debug_logs', { action: 'search', pattern: args.keyword });
            case 'log_info':
                return this.debugTools.execute('debug_logs', { action: 'info' });
            case 'mcp_log_read':
                return this.readMCPLog(args.lines, args.keyword);
            case 'mcp_log_clear':
                return this.clearMCPLog();
            case 'editor_info':
                return this.debugTools.execute('debug_system', { action: 'editor_info' });
            case 'performance':
                return this.debugTools.execute('debug_system', { action: 'performance' });
            // --- Preferences ---
            case 'pref_open':
                return this.preferencesTools.execute('preferences_manage', { action: 'open_panel', tab: args.tab });
            case 'pref_get':
                return this.preferencesTools.execute('preferences_manage', { action: 'get_config', scope: args.scope, category: args.category, path: args.path });
            case 'pref_set':
                return this.preferencesTools.execute('preferences_manage', { action: 'set_config', scope: args.scope, category: args.category, path: args.path, value: args.value });
            case 'pref_reset':
                return this.preferencesTools.execute('preferences_manage', { action: 'reset_config', scope: args.scope, category: args.category });
            case 'pref_all':
                return this.preferencesTools.execute('preferences_query', { action: 'get_all' });
            case 'pref_categories':
                return this.preferencesTools.execute('preferences_query', { action: 'list_categories' });
            case 'pref_search':
                return this.preferencesTools.execute('preferences_query', { action: 'search_settings', keyword: args.query || args.keyword });
            case 'pref_export':
                return this.preferencesTools.execute('preferences_backup', { action: 'export' });
            // --- Server ---
            case 'server_ips':
                return this.serverTools.execute('server_information', { action: 'get_sorted_ip_list' });
            case 'server_port':
                return this.serverTools.execute('server_information', { action: 'get_port' });
            case 'server_status':
                return this.serverTools.execute('server_information', { action: 'get_comprehensive_status' });
            case 'server_test':
                return this.serverTools.execute('server_connectivity', { action: 'test_connectivity', timeout: args.timeout });
            case 'server_interfaces':
                return this.serverTools.execute('server_connectivity', { action: 'get_network_interfaces' });
            // --- Editor Window ---
            case 'reload':
                return this.reloadEditorWindow();
            default:
                return { success: false, error: `Unknown editor action: ${action}`, instruction: (0, param_validator_1.guideHint)('editor') };
        }
    }
    async reloadEditorWindow() {
        var _a, _b, _c, _d;
        try {
            // Equivalent to Developer menu → "重新加载" (Reload)
            const electron = require('electron');
            const win = ((_b = (_a = electron.BrowserWindow) === null || _a === void 0 ? void 0 : _a.getFocusedWindow) === null || _b === void 0 ? void 0 : _b.call(_a))
                || ((_d = (_c = electron.BrowserWindow) === null || _c === void 0 ? void 0 : _c.getAllWindows) === null || _d === void 0 ? void 0 : _d.call(_c)[0]);
            if (win) {
                win.reload();
                return { success: true, message: 'Editor window reloaded (equivalent to Developer → 重新加载).' };
            }
            return { success: false, error: 'No editor window found to reload.' };
        }
        catch (err) {
            return { success: false, error: `Failed to reload editor window: ${err.message}` };
        }
    }
    readMCPLog(lines = 100, keyword) {
        const entries = mcp_logger_1.MCPLogger.entries();
        const count = Number.isInteger(lines) && lines > 0 ? lines : 100;
        const filter = String(keyword || '').toLowerCase();
        const logs = entries.slice(-count).filter(line => line.toLowerCase().includes(filter));
        return {
            success: true,
            message: `Retrieved ${logs.length} MCP log entries from this session`,
            data: { total: entries.length, returned: logs.length, logs }
        };
    }
    clearMCPLog() {
        mcp_logger_1.MCPLogger.clear();
        return { success: true, message: 'MCP debug log cleared.' };
    }
    /**
     * Set build scene list by writing to project settings file.
     * Supports startScene (UUID or db:// path) and includedScenes (array of UUIDs or db:// paths).
     */
    async setBuildScenes(args) {
        var _a, _b;
        try {
            const projectPath = (_b = (_a = globalThis.Editor) === null || _a === void 0 ? void 0 : _a.Project) === null || _b === void 0 ? void 0 : _b.path;
            if (!projectPath)
                return { success: false, error: 'Cannot determine project path' };
            const path = require('path');
            const settingsPath = path.join(projectPath, 'settings', 'v2', 'packages', 'builder.json');
            // Read existing builder settings
            let builderSettings = {};
            if (fs.existsSync(settingsPath)) {
                builderSettings = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
            }
            // Resolve scene UUIDs from db:// paths
            const resolveSceneUuid = async (sceneRef) => {
                if (sceneRef.startsWith('db://')) {
                    try {
                        const info = await Editor.Message.request('asset-db', 'query-asset-info', sceneRef);
                        return (info === null || info === void 0 ? void 0 : info.uuid) || sceneRef;
                    }
                    catch (_a) {
                        return sceneRef;
                    }
                }
                return sceneRef;
            };
            const changes = [];
            if (args.startScene) {
                const uuid = await resolveSceneUuid(args.startScene);
                if (!builderSettings.general)
                    builderSettings.general = {};
                builderSettings.general.startScene = uuid;
                changes.push(`startScene=${uuid}`);
            }
            if (args.includedScenes && Array.isArray(args.includedScenes)) {
                const uuids = [];
                for (const scene of args.includedScenes) {
                    uuids.push(await resolveSceneUuid(scene));
                }
                if (!builderSettings.general)
                    builderSettings.general = {};
                builderSettings.general.includeScenes = uuids;
                changes.push(`includedScenes=[${uuids.length} scenes]`);
            }
            if (changes.length === 0) {
                return { success: false, error: 'No build settings to update. Provide startScene or includedScenes.' };
            }
            // Write back
            const settingsDir = path.dirname(settingsPath);
            if (!fs.existsSync(settingsDir)) {
                fs.mkdirSync(settingsDir, { recursive: true });
            }
            fs.writeFileSync(settingsPath, JSON.stringify(builderSettings, null, 2), 'utf8');
            return {
                success: true,
                message: `✅ Build settings updated: ${changes.join(', ')}`,
                data: Object.assign({ settingsPath }, builderSettings.general)
            };
        }
        catch (err) {
            return { success: false, error: `Failed to update build settings: ${err.message}` };
        }
    }
}
exports.EditorHandler = EditorHandler;
