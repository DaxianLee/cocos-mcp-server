import { MCPServer } from './mcp-server';
import { checkForUpdate } from './update-checker';
import { readSettings, saveSettings, normalizeSettings } from './settings';
import { MCPServerSettings } from './types';
import { ToolManager } from './tools/tool-manager';
import { MCPConfigManager } from './mcp-config-manager';
import { MCP_CLIENTS, ClientType, getConfigFilePath } from './mcp-client-configs';
import { initVersionDetector, destroyVersionDetector } from './compat/version-detector';
import { loadBuiltinPrefabMap, destroyPrefabLoader } from './tools/cocos/utils/builtin-prefab-loader';

let prefabTimer: NodeJS.Timeout | undefined;
let mcpServer: MCPServer | null = null;
let toolManager: ToolManager;
let portFallbackNotice: { requestedPort: number; actualPort: number; resyncedClients: string[] } | null = null;

// Content capture launches a second, headless Creator process for the same project.
function isCliBuildProcess(): boolean {
    // Explicit signal from our own runCliBuild(), immune to any argv reshaping by the editor.
    if (process.env.MCP_SKIP_AUTOSTART === '1') return true;
    // A build the user started by hand carries no such variable; the editor's argv is the fallback.
    return process.argv.includes('--build');
}

function syncClients(previousPort: number, port: number): string[] {
    if (previousPort === port) return [];
    const config = MCPConfigManager.generateCocosServerConfig(port, MCPConfigManager.projectServerName(Editor.Project.path));
    return Array.from(MCPConfigManager.resyncAllClients(config, previousPort).entries())
        .filter(([, result]) => result.success)
        .map(([client]) => MCP_CLIENTS[client].name);
}

async function startServer() {
    const server = mcpServer;
    if (!server) return { success: false, message: 'Server not initialized' };
    try {
        server.updateEnabledTools(toolManager.getEnabledTools());
        await server.start();
        if (server !== mcpServer || !server.getStatus().running) {
            return { success: false, message: 'Server stopped during startup' };
        }
        const settings = server.getSettings();
        const actualPort = server.getStatus().port;
        const previousPort = settings.activePort ?? settings.port;
        const resyncedClients = syncClients(previousPort, actualPort);
        portFallbackNotice = actualPort === settings.port
            ? null : { requestedPort: settings.port, actualPort, resyncedClients };
        if (previousPort !== actualPort) {
            const updated = { ...settings, activePort: actualPort };
            server.setSettings(updated);
            saveSettings(updated);
        }
        return { success: true, resyncedClients };
    } catch (error: any) {
        console.error('[MCPServer] Start failed:', error.message);
        return { success: false, message: error.message };
    }
}

/**
 * @en Registration method for the main process of Extension
 * @zh 为扩展的主进程的注册方法
 */
export const methods: { [key: string]: (...any: any) => any } = {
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
    checkUpdate: checkForUpdate,

    stopServer() {
        portFallbackNotice = null;
        mcpServer?.stop();
        return { success: true };
    },

    /**
     * @en Get server status
     * @zh 获取服务器状态
     */
    getServerStatus() {
        const status = mcpServer ? mcpServer.getStatus() : { running: false, port: 0, clients: 0, protocol: 'http' };
        const settings = mcpServer ? mcpServer.getSettings() : readSettings();
        return {
            ...status,
            settings: settings,
            portFallback: portFallbackNotice
        };
    },

    async updateSettings(settings: MCPServerSettings) {
        if (!Number.isInteger(settings.port) || settings.port < 1024 || settings.port > 65535) {
            return { success: false, message: 'Port must be between 1024 and 65535' };
        }
        if (!Number.isInteger(settings.maxConnections) || settings.maxConnections < 1 || settings.maxConnections > 100) {
            return { success: false, message: 'Connection limit must be between 1 and 100' };
        }
        const previous = mcpServer?.getSettings() ?? readSettings();
        const previousPort = previous.activePort ?? previous.port;
        const portChanged = settings.port !== previous.port;
        const restart = portChanged || !!settings.allowLanAccess !== !!previous.allowLanAccess;
        const running = mcpServer?.getStatus().running;
        const shouldStart = (restart && running) || (!running && settings.autoStart && !previous.autoStart);
        const updated = normalizeSettings({ ...previous, ...settings, activePort: previousPort });
        saveSettings(updated);
        if (restart) {
            methods.stopServer();
        }
        if (!mcpServer || restart) {
            mcpServer = new MCPServer(updated);
            mcpServer.updateEnabledTools(toolManager.getEnabledTools());
        } else {
            mcpServer.setSettings(updated);
        }
        if (shouldStart) {
            const result = await startServer();
            return { ...result, settings: mcpServer?.getSettings() };
        }
        const resyncedClients = portChanged ? syncClients(previousPort, updated.port) : [];
        if (portChanged) {
            updated.activePort = updated.port;
            saveSettings(updated);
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
        if (!mcpServer) return [];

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
        return mcpServer ? mcpServer.getSettings() : readSettings();
    },

    /**
     * @en Get server settings (alternative method)
     * @zh 获取服务器设置（替代方法）
     */
    async getSettings() {
        return mcpServer ? mcpServer.getSettings() : readSettings();
    },

    // 工具管理器相关方法
    async getToolManagerState() {
        return toolManager.getToolManagerState();
    },

    async createToolConfiguration(name: string, description?: string) {
        try {
            const config = toolManager.createConfiguration(name, description);
            mcpServer?.updateEnabledTools(toolManager.getEnabledTools());
            return { success: true, id: config.id, config };
        } catch (error: any) {
            throw new Error(`创建配置失败: ${error.message}`);
        }
    },

    async updateToolConfiguration(configId: string, updates: any) {
        try {
            const config = toolManager.updateConfiguration(configId, updates);
            mcpServer?.updateEnabledTools(toolManager.getEnabledTools());
            return config;
        } catch (error: any) {
            throw new Error(`更新配置失败: ${error.message}`);
        }
    },

    async deleteToolConfiguration(configId: string) {
        try {
            toolManager.deleteConfiguration(configId);
            mcpServer?.updateEnabledTools(toolManager.getEnabledTools());
            return { success: true };
        } catch (error: any) {
            throw new Error(`删除配置失败: ${error.message}`);
        }
    },

    async setCurrentToolConfiguration(configId: string) {
        try {
            toolManager.setCurrentConfiguration(configId);
            mcpServer?.updateEnabledTools(toolManager.getEnabledTools());
            return { success: true };
        } catch (error: any) {
            throw new Error(`设置当前配置失败: ${error.message}`);
        }
    },

    async updateToolStatus(category: string, toolName: string, enabled: boolean) {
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
        } catch (error: any) {
            throw new Error(`更新工具状态失败: ${error.message}`);
        }
    },

    async updateToolStatusBatch(updates: any[]) {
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
        } catch (error: any) {
            throw new Error(`批量更新工具状态失败: ${error.message}`);
        }
    },

    async exportToolConfiguration(configId: string) {
        try {
            return { configJson: toolManager.exportConfiguration(configId) };
        } catch (error: any) {
            throw new Error(`导出配置失败: ${error.message}`);
        }
    },

    async importToolConfiguration(configJson: string) {
        try {
            return toolManager.importConfiguration(configJson);
        } catch (error: any) {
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
        try {
            const settings = mcpServer ? mcpServer.getSettings() : readSettings();
            return MCPConfigManager.defaultServerName(Editor.Project.path, settings.activePort ?? settings.port);
        } catch (error: any) {
            console.error('[MCP插件] getDefaultServerName failed:', error?.message || error);
            return MCPConfigManager.projectServerName(Editor.Project.path);
        }
    },

    /**
     * @en Get configuration status for all clients
     * @zh 获取所有客户端的配置状态
     */
    async getConfigStatus(serverName: string) {
        try {
            return { success: true, clients: MCPConfigManager.getConfigStatus(serverName) };
        } catch (error: any) {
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
    async generateCLICommands(serverConfig: any) {
        try {
            const commands = MCPConfigManager.generateCLICommands(serverConfig);
            return {
                success: true,
                commands: commands
            };
        } catch (error: any) {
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
    async generateClientConfig(clientType: ClientType, serverConfig: any) {
        try {
            const configContent = MCPConfigManager.generateConfigContent(clientType, serverConfig);
            return {
                success: true,
                content: configContent
            };
        } catch (error: any) {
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
    async addToClient(clientType: ClientType, serverConfig: any) {
        try {
            const result = MCPConfigManager.addServer(clientType, serverConfig);
            return result;
        } catch (error: any) {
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
    async removeFromClient(clientType: ClientType, serverName: string) {
        try {
            const result = MCPConfigManager.removeServer(clientType, serverName);
            return result;
        } catch (error: any) {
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
    async addToAllClients(serverConfig: any) {
        try {
            const results = MCPConfigManager.addToAllClients(serverConfig);

            const formattedResults: Record<string, any> = {};
            for (const [clientType, result] of results.entries()) {
                const clientName = MCP_CLIENTS[clientType].name;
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
        } catch (error: any) {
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
    async removeFromAllClients(serverName: string) {
        try {
            const results = MCPConfigManager.removeFromAllClients(serverName);

            const formattedResults: Record<string, any> = {};
            for (const [clientType, result] of results.entries()) {
                const clientName = MCP_CLIENTS[clientType].name;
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
        } catch (error: any) {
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
    async openConfigFile(configPath: string) {
        try {
            const allowed = (Object.keys(MCP_CLIENTS) as ClientType[]).some(type => {
                if (type === 'claude-cli' || type === 'gemini-cli') return false;
                try { return getConfigFilePath(type) === configPath; }
                catch { return false; }
            });
            if (!allowed || !configPath) throw new Error('Unknown client configuration path.');
            const message = await require('electron').shell.openPath(configPath);
            return { success: !message, message };
        } catch (error: any) {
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
export function load() {
    if (isCliBuildProcess()) return;
    console.log('[vberAI] Cocos MCP loaded');
    // ========== Version Detection ==========
    initVersionDetector();

    // ========== Built-in Prefab Cache ==========
    // Deferred init with retry — Editor.App.path/version may not be ready during early load
    const initPrefabWithRetry = (attempt: number = 1) => {
        try {
            const map = loadBuiltinPrefabMap();
            const uiCount = Object.keys(map).filter(k =>
                ['Button','Label','Sprite','EditBox','ScrollView','Slider','ProgressBar','Toggle'].includes(k)
            ).length;
            console.log(`[MCP插件] Loaded ${Object.keys(map).length} built-in prefab UUIDs (${uiCount} UI types) [attempt ${attempt}]`);
            if (uiCount === 0 && attempt < 3) {
                // No UI prefabs found — Editor.App may not be ready yet, retry
                console.log(`[MCP插件] No UI prefabs found, retrying in ${attempt * 3}s...`);
                destroyPrefabLoader(); // clear empty cache so next attempt re-scans
                prefabTimer = setTimeout(() => initPrefabWithRetry(attempt + 1), attempt * 3000);
            }
        } catch (err: any) {
            console.warn(`[MCP插件] Failed to load built-in prefabs (attempt ${attempt}): ${err.message}`);
            if (attempt < 3) {
                prefabTimer = setTimeout(() => initPrefabWithRetry(attempt + 1), attempt * 3000);
            }
        }
    };
    prefabTimer = setTimeout(() => initPrefabWithRetry(1), 2000);

    toolManager = new ToolManager();
    const settings = readSettings();
    mcpServer = new MCPServer(settings);
    mcpServer.updateEnabledTools(toolManager.getEnabledTools());
    if (settings.autoStart) void startServer();
}

export function unload() {
    if (prefabTimer) clearTimeout(prefabTimer);
    destroyVersionDetector();
    destroyPrefabLoader();
    methods.stopServer();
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
