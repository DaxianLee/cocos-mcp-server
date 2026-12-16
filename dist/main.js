"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.methods = void 0;
exports.load = load;
exports.unload = unload;
const mcp_server_1 = require("./mcp-server");
const update_checker_1 = require("./update-checker");
const settings_1 = require("./settings");
const tool_manager_1 = require("./tools/tool-manager");
const mcp_config_manager_1 = require("./mcp-config-manager");
const mcp_client_configs_1 = require("./mcp-client-configs");
const version_detector_1 = require("./compat/version-detector");
const builtin_prefab_loader_1 = require("./tools/cocos/utils/builtin-prefab-loader");
let prefabTimer;
let mcpServer = null;
let toolManager;
let portFallbackNotice = null;
// Content capture launches a second, headless Creator process for the same project.
function isCliBuildProcess() {
    // Explicit signal from our own runCliBuild(), immune to any argv reshaping by the editor.
    if (process.env.MCP_SKIP_AUTOSTART === '1')
        return true;
    // A build the user started by hand carries no such variable; the editor's argv is the fallback.
    return process.argv.includes('--build');
}
function syncClients(previousPort, port) {
    if (previousPort === port)
        return [];
    const config = mcp_config_manager_1.MCPConfigManager.generateCocosServerConfig(port, mcp_config_manager_1.MCPConfigManager.projectServerName(Editor.Project.path));
    return Array.from(mcp_config_manager_1.MCPConfigManager.resyncAllClients(config, previousPort).entries())
        .filter(([, result]) => result.success)
        .map(([client]) => mcp_client_configs_1.MCP_CLIENTS[client].name);
}
async function startServer() {
    var _a;
    const server = mcpServer;
    if (!server)
        return { success: false, message: 'Server not initialized' };
    try {
        server.updateEnabledTools(toolManager.getEnabledTools());
        await server.start();
        if (server !== mcpServer || !server.getStatus().running) {
            return { success: false, message: 'Server stopped during startup' };
        }
        const settings = server.getSettings();
        const actualPort = server.getStatus().port;
        const previousPort = (_a = settings.activePort) !== null && _a !== void 0 ? _a : settings.port;
        const resyncedClients = syncClients(previousPort, actualPort);
        portFallbackNotice = actualPort === settings.port
            ? null : { requestedPort: settings.port, actualPort, resyncedClients };
        if (previousPort !== actualPort) {
            const updated = Object.assign(Object.assign({}, settings), { activePort: actualPort });
            server.setSettings(updated);
            (0, settings_1.saveSettings)(updated);
        }
        return { success: true, resyncedClients };
    }
    catch (error) {
        console.error('[MCPServer] Start failed:', error.message);
        return { success: false, message: error.message };
    }
}
/**
 * @en Registration method for the main process of Extension
 * @zh 为扩展的主进程的注册方法
 */
exports.methods = {
    /**
     * @en Open the MCP server panel
     * @zh 打开 MCP 服务器面板
     */
    openPanel() {
        Editor.Panel.open('cocos-mcp-server');
    },
    openToolManager() {
        Editor.Panel.open('cocos-mcp-server.tool-manager');
    },
    startServer,
    checkUpdate: update_checker_1.checkForUpdate,
    stopServer() {
        portFallbackNotice = null;
        mcpServer === null || mcpServer === void 0 ? void 0 : mcpServer.stop();
        return { success: true };
    },
    /**
     * @en Get server status
     * @zh 获取服务器状态
     */
    getServerStatus() {
        const status = mcpServer ? mcpServer.getStatus() : { running: false, port: 0, clients: 0, protocol: 'http' };
        const settings = mcpServer ? mcpServer.getSettings() : (0, settings_1.readSettings)();
        return Object.assign(Object.assign({}, status), { settings: settings, portFallback: portFallbackNotice });
    },
    async updateSettings(settings) {
        var _a, _b;
        if (!Number.isInteger(settings.port) || settings.port < 1024 || settings.port > 65535) {
            return { success: false, message: 'Port must be between 1024 and 65535' };
        }
        if (!Number.isInteger(settings.maxConnections) || settings.maxConnections < 1 || settings.maxConnections > 100) {
            return { success: false, message: 'Connection limit must be between 1 and 100' };
        }
        const previous = (_a = mcpServer === null || mcpServer === void 0 ? void 0 : mcpServer.getSettings()) !== null && _a !== void 0 ? _a : (0, settings_1.readSettings)();
        const previousPort = (_b = previous.activePort) !== null && _b !== void 0 ? _b : previous.port;
        const portChanged = settings.port !== previous.port;
        const restart = portChanged || !!settings.allowLanAccess !== !!previous.allowLanAccess;
        const running = mcpServer === null || mcpServer === void 0 ? void 0 : mcpServer.getStatus().running;
        const shouldStart = (restart && running) || (!running && settings.autoStart && !previous.autoStart);
        const updated = (0, settings_1.normalizeSettings)(Object.assign(Object.assign(Object.assign({}, previous), settings), { activePort: previousPort }));
        (0, settings_1.saveSettings)(updated);
        if (restart) {
            exports.methods.stopServer();
        }
        if (!mcpServer || restart) {
            mcpServer = new mcp_server_1.MCPServer(updated);
            mcpServer.updateEnabledTools(toolManager.getEnabledTools());
        }
        else {
            mcpServer.setSettings(updated);
        }
        if (shouldStart) {
            const result = await startServer();
            return Object.assign(Object.assign({}, result), { settings: mcpServer === null || mcpServer === void 0 ? void 0 : mcpServer.getSettings() });
        }
        const resyncedClients = portChanged ? syncClients(previousPort, updated.port) : [];
        if (portChanged) {
            updated.activePort = updated.port;
            (0, settings_1.saveSettings)(updated);
        }
        return { success: true, settings: updated, resyncedClients };
    },
    /**
     * @en Get tools list
     * @zh 获取工具列表
     */
    getToolsList() {
        return mcpServer ? mcpServer.getAvailableTools() : [];
    },
    getFilteredToolsList() {
        if (!mcpServer)
            return [];
        // 获取当前启用的工具
        const enabledTools = toolManager.getEnabledTools();
        // 更新MCP服务器的启用工具列表
        mcpServer.updateEnabledTools(enabledTools);
        return mcpServer.getFilteredTools(enabledTools);
    },
    /**
     * @en Get server settings
     * @zh 获取服务器设置
     */
    async getServerSettings() {
        return mcpServer ? mcpServer.getSettings() : (0, settings_1.readSettings)();
    },
    /**
     * @en Get server settings (alternative method)
     * @zh 获取服务器设置（替代方法）
     */
    async getSettings() {
        return mcpServer ? mcpServer.getSettings() : (0, settings_1.readSettings)();
    },
    // 工具管理器相关方法
    async getToolManagerState() {
        return toolManager.getToolManagerState();
    },
    async createToolConfiguration(name, description) {
        try {
            const config = toolManager.createConfiguration(name, description);
            mcpServer === null || mcpServer === void 0 ? void 0 : mcpServer.updateEnabledTools(toolManager.getEnabledTools());
            return { success: true, id: config.id, config };
        }
        catch (error) {
            throw new Error(`创建配置失败: ${error.message}`);
        }
    },
    async updateToolConfiguration(configId, updates) {
        try {
            const config = toolManager.updateConfiguration(configId, updates);
            mcpServer === null || mcpServer === void 0 ? void 0 : mcpServer.updateEnabledTools(toolManager.getEnabledTools());
            return config;
        }
        catch (error) {
            throw new Error(`更新配置失败: ${error.message}`);
        }
    },
    async deleteToolConfiguration(configId) {
        try {
            toolManager.deleteConfiguration(configId);
            mcpServer === null || mcpServer === void 0 ? void 0 : mcpServer.updateEnabledTools(toolManager.getEnabledTools());
            return { success: true };
        }
        catch (error) {
            throw new Error(`删除配置失败: ${error.message}`);
        }
    },
    async setCurrentToolConfiguration(configId) {
        try {
            toolManager.setCurrentConfiguration(configId);
            mcpServer === null || mcpServer === void 0 ? void 0 : mcpServer.updateEnabledTools(toolManager.getEnabledTools());
            return { success: true };
        }
        catch (error) {
            throw new Error(`设置当前配置失败: ${error.message}`);
        }
    },
    async updateToolStatus(category, toolName, enabled) {
        try {
            const currentConfig = toolManager.getCurrentConfiguration();
            if (!currentConfig) {
                throw new Error('没有当前配置');
            }
            toolManager.updateToolStatus(currentConfig.id, category, toolName, enabled);
            // 更新MCP服务器的工具列表
            if (mcpServer) {
                const enabledTools = toolManager.getEnabledTools();
                mcpServer.updateEnabledTools(enabledTools);
            }
            return { success: true };
        }
        catch (error) {
            throw new Error(`更新工具状态失败: ${error.message}`);
        }
    },
    async updateToolStatusBatch(updates) {
        try {
            console.log(`[Main] updateToolStatusBatch called with updates count:`, updates ? updates.length : 0);
            const currentConfig = toolManager.getCurrentConfiguration();
            if (!currentConfig) {
                throw new Error('没有当前配置');
            }
            toolManager.updateToolStatusBatch(currentConfig.id, updates);
            // 更新MCP服务器的工具列表
            if (mcpServer) {
                const enabledTools = toolManager.getEnabledTools();
                mcpServer.updateEnabledTools(enabledTools);
            }
            return { success: true };
        }
        catch (error) {
            throw new Error(`批量更新工具状态失败: ${error.message}`);
        }
    },
    async exportToolConfiguration(configId) {
        try {
            return { configJson: toolManager.exportConfiguration(configId) };
        }
        catch (error) {
            throw new Error(`导出配置失败: ${error.message}`);
        }
    },
    async importToolConfiguration(configJson) {
        try {
            return toolManager.importConfiguration(configJson);
        }
        catch (error) {
            throw new Error(`导入配置失败: ${error.message}`);
        }
    },
    async getEnabledTools() {
        return toolManager.getEnabledTools();
    },
    // ========== 一键配置相关方法 ==========
    /**
     * @en Default client-config entry name for this project
     * @zh 本项目一键配置默认使用的条目名 (按项目命名；旧版已配好的 'cocos-creator' 沿用)
     */
    getDefaultServerName() {
        var _a;
        try {
            const settings = mcpServer ? mcpServer.getSettings() : (0, settings_1.readSettings)();
            return mcp_config_manager_1.MCPConfigManager.defaultServerName(Editor.Project.path, (_a = settings.activePort) !== null && _a !== void 0 ? _a : settings.port);
        }
        catch (error) {
            console.error('[MCP插件] getDefaultServerName failed:', (error === null || error === void 0 ? void 0 : error.message) || error);
            return mcp_config_manager_1.MCPConfigManager.projectServerName(Editor.Project.path);
        }
    },
    /**
     * @en Get configuration status for all clients
     * @zh 获取所有客户端的配置状态
     */
    async getConfigStatus(serverName) {
        try {
            return { success: true, clients: mcp_config_manager_1.MCPConfigManager.getConfigStatus(serverName) };
        }
        catch (error) {
            console.error('[MCP插件] Failed to get config status:', error);
            return {
                success: false,
                message: error.message,
                clients: []
            };
        }
    },
    /**
     * @en Generate CLI commands for all CLI tools
     * @zh 为所有CLI工具生成命令
     */
    async generateCLICommands(serverConfig) {
        try {
            const commands = mcp_config_manager_1.MCPConfigManager.generateCLICommands(serverConfig);
            return {
                success: true,
                commands: commands
            };
        }
        catch (error) {
            console.error('[MCP插件] Failed to generate CLI commands:', error);
            return {
                success: false,
                message: error.message,
                commands: { claude: '', gemini: '' }
            };
        }
    },
    /**
     * @en Generate config content for a specific client
     * @zh 为指定客户端生成配置内容
     */
    async generateClientConfig(clientType, serverConfig) {
        try {
            const configContent = mcp_config_manager_1.MCPConfigManager.generateConfigContent(clientType, serverConfig);
            return {
                success: true,
                content: configContent
            };
        }
        catch (error) {
            console.error('[MCP插件] Failed to generate config:', error);
            return {
                success: false,
                message: error.message,
                content: ''
            };
        }
    },
    /**
     * @en Add MCP server to a specific client
     * @zh 添加MCP服务器到指定客户端
     */
    async addToClient(clientType, serverConfig) {
        try {
            const result = mcp_config_manager_1.MCPConfigManager.addServer(clientType, serverConfig);
            return result;
        }
        catch (error) {
            console.error('[MCP插件] Failed to add to client:', error);
            return {
                success: false,
                message: error.message
            };
        }
    },
    /**
     * @en Remove MCP server from a specific client
     * @zh 从指定客户端删除MCP服务器
     */
    async removeFromClient(clientType, serverName) {
        try {
            const result = mcp_config_manager_1.MCPConfigManager.removeServer(clientType, serverName);
            return result;
        }
        catch (error) {
            console.error('[MCP插件] Failed to remove from client:', error);
            return {
                success: false,
                message: error.message
            };
        }
    },
    /**
     * @en Add MCP server to all IDE clients
     * @zh 添加MCP服务器到所有IDE客户端
     */
    async addToAllClients(serverConfig) {
        try {
            const results = mcp_config_manager_1.MCPConfigManager.addToAllClients(serverConfig);
            const formattedResults = {};
            for (const [clientType, result] of results.entries()) {
                const clientName = mcp_client_configs_1.MCP_CLIENTS[clientType].name;
                formattedResults[clientName] = {
                    success: result.success,
                    message: result.message,
                    messageKey: result.messageKey,
                    messageArgs: result.messageArgs
                };
            }
            return {
                success: true,
                results: formattedResults
            };
        }
        catch (error) {
            console.error('[MCP插件] Failed to add to all clients:', error);
            return {
                success: false,
                message: error.message,
                results: {}
            };
        }
    },
    /**
     * @en Remove MCP server from all IDE clients
     * @zh 从所有IDE客户端删除MCP服务器
     */
    async removeFromAllClients(serverName) {
        try {
            const results = mcp_config_manager_1.MCPConfigManager.removeFromAllClients(serverName);
            const formattedResults = {};
            for (const [clientType, result] of results.entries()) {
                const clientName = mcp_client_configs_1.MCP_CLIENTS[clientType].name;
                formattedResults[clientName] = {
                    success: result.success,
                    message: result.message,
                    messageKey: result.messageKey,
                    messageArgs: result.messageArgs
                };
            }
            return {
                success: true,
                results: formattedResults
            };
        }
        catch (error) {
            console.error('[MCP插件] Failed to remove from all clients:', error);
            return {
                success: false,
                message: error.message,
                results: {}
            };
        }
    },
    /**
     * @en Open configuration file in default editor
     * @zh 在默认编辑器中打开配置文件
     */
    async openConfigFile(configPath) {
        try {
            const allowed = Object.keys(mcp_client_configs_1.MCP_CLIENTS).some(type => {
                if (type === 'claude-cli' || type === 'gemini-cli')
                    return false;
                try {
                    return (0, mcp_client_configs_1.getConfigFilePath)(type) === configPath;
                }
                catch (_a) {
                    return false;
                }
            });
            if (!allowed || !configPath)
                throw new Error('Unknown client configuration path.');
            const message = await require('electron').shell.openPath(configPath);
            return { success: !message, message };
        }
        catch (error) {
            console.error('[MCP插件] Failed to open config file:', error);
            return {
                success: false,
                message: `打开配置文件失败: ${error.message}`
            };
        }
    }
};
/**
 * @en Method Triggered on Extension Startup
 * @zh 扩展启动时触发的方法
 */
function load() {
    if (isCliBuildProcess())
        return;
    console.log('[vberAI] Cocos MCP loaded');
    // ========== Version Detection ==========
    (0, version_detector_1.initVersionDetector)();
    // ========== Built-in Prefab Cache ==========
    // Deferred init with retry — Editor.App.path/version may not be ready during early load
    const initPrefabWithRetry = (attempt = 1) => {
        try {
            const map = (0, builtin_prefab_loader_1.loadBuiltinPrefabMap)();
            const uiCount = Object.keys(map).filter(k => ['Button', 'Label', 'Sprite', 'EditBox', 'ScrollView', 'Slider', 'ProgressBar', 'Toggle'].includes(k)).length;
            console.log(`[MCP插件] Loaded ${Object.keys(map).length} built-in prefab UUIDs (${uiCount} UI types) [attempt ${attempt}]`);
            if (uiCount === 0 && attempt < 3) {
                // No UI prefabs found — Editor.App may not be ready yet, retry
                console.log(`[MCP插件] No UI prefabs found, retrying in ${attempt * 3}s...`);
                (0, builtin_prefab_loader_1.destroyPrefabLoader)(); // clear empty cache so next attempt re-scans
                prefabTimer = setTimeout(() => initPrefabWithRetry(attempt + 1), attempt * 3000);
            }
        }
        catch (err) {
            console.warn(`[MCP插件] Failed to load built-in prefabs (attempt ${attempt}): ${err.message}`);
            if (attempt < 3) {
                prefabTimer = setTimeout(() => initPrefabWithRetry(attempt + 1), attempt * 3000);
            }
        }
    };
    prefabTimer = setTimeout(() => initPrefabWithRetry(1), 2000);
    toolManager = new tool_manager_1.ToolManager();
    const settings = (0, settings_1.readSettings)();
    mcpServer = new mcp_server_1.MCPServer(settings);
    mcpServer.updateEnabledTools(toolManager.getEnabledTools());
    if (settings.autoStart)
        void startServer();
}
function unload() {
    if (prefabTimer)
        clearTimeout(prefabTimer);
    (0, version_detector_1.destroyVersionDetector)();
    (0, builtin_prefab_loader_1.destroyPrefabLoader)();
    exports.methods.stopServer();
    mcpServer = null;
    // Clear require cache for all extension modules so reload picks up new code
    const extDir = __dirname;
    Object.keys(require.cache).forEach(key => {
        if (key.startsWith(extDir)) {
            delete require.cache[key];
        }
    });
    console.log('[MCP插件] Module cache cleared for hot reload');
}
