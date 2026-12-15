"use strict";
/**
 * MCP客户端配置文件管理器
 * 负责读取、合并、添加、删除各个AI编辑器的MCP配置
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
exports.MCPConfigManager = exports.LEGACY_SERVER_NAME = void 0;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const toml = __importStar(require("@iarna/toml"));
const mcp_client_configs_1 = require("./mcp-client-configs");
/**
 * 支持自动写入配置文件的客户端 (IDE JSON + Codex TOML)
 * 其余 (claude-cli / gemini-cli) 仅提供命令供手动复制
 */
const AUTO_CONFIG_CLIENTS = ['cursor', 'windsurf', 'trae', 'codex-cli', 'vscode', 'kiro', 'qoder', 'devin'];
/**
 * 旧版本一键配置写死的条目名。多个项目都用它时会互相覆盖端口，
 * 现在新配置按项目命名，这个名字只在确认属于本项目时才继续维护。
 */
exports.LEGACY_SERVER_NAME = 'cocos-creator';
/**
 * 计算某客户端的 JSON 顶层键 (json → configKey ?? 'mcpServers', toml → 'mcp_servers')
 */
function resolveServersKey(clientType) {
    var _a;
    const client = mcp_client_configs_1.MCP_CLIENTS[clientType];
    return client.configFormat === 'json' ? ((_a = client.configKey) !== null && _a !== void 0 ? _a : 'mcpServers') : 'mcp_servers';
}
/**
 * MCP配置管理器
 */
class MCPConfigManager {
    /**
     * 检查配置文件是否存在
     */
    static configFileExists(clientType) {
        try {
            const configPath = (0, mcp_client_configs_1.getConfigFilePath)(clientType);
            return fs.existsSync(configPath);
        }
        catch (error) {
            return false;
        }
    }
    /**
     * 读取现有配置文件
     */
    static readConfig(clientType) {
        const client = mcp_client_configs_1.MCP_CLIENTS[clientType];
        const configPath = (0, mcp_client_configs_1.getConfigFilePath)(clientType);
        if (!fs.existsSync(configPath)) {
            // 配置文件不存在，返回空配置
            if (client.configFormat === 'json') {
                return { [resolveServersKey(clientType)]: {} };
            }
            else {
                return { mcp_servers: {} };
            }
        }
        // Discovery is read-only. A parse error must never turn a populated file into an empty config.
        const content = fs.readFileSync(configPath, 'utf-8');
        let config;
        try {
            config = client.configFormat === 'json' ? JSON.parse(content) : toml.parse(content);
        }
        catch (_a) {
            // Parser errors may quote the contents of unrelated client entries.
            throw new Error(`Invalid configuration for ${client.name}`);
        }
        const entries = config === null || config === void 0 ? void 0 : config[resolveServersKey(clientType)];
        if (!config || typeof config !== 'object' || Array.isArray(config)
            || (entries !== undefined && (!entries || typeof entries !== 'object' || Array.isArray(entries)))) {
            throw new Error(`Invalid configuration for ${client.name}`);
        }
        return config;
    }
    // Replace the file only after serialization and a complete write. Never retain a second
    // copy of the user's entire client profile or replace a symbolic link itself.
    static writeConfig(clientType, config) {
        const file = fs.realpathSync((0, mcp_client_configs_1.getConfigFilePath)(clientType));
        const content = mcp_client_configs_1.MCP_CLIENTS[clientType].configFormat === 'json'
            ? JSON.stringify(config, null, 2)
            : toml.stringify(config);
        const dir = fs.mkdtempSync(path.join(path.dirname(file), '.cocos-mcp-'));
        const pending = path.join(dir, 'config');
        try {
            fs.writeFileSync(pending, content, { encoding: 'utf8', mode: 0o600, flag: 'wx' });
            fs.renameSync(pending, file);
        }
        finally {
            fs.rmSync(dir, { recursive: true, force: true });
        }
    }
    /**
     * 添加MCP服务器配置
     */
    static addServer(clientType, serverConfig) {
        try {
            const client = mcp_client_configs_1.MCP_CLIENTS[clientType];
            // 配置文件不存在 = 该客户端多半没装/没装在默认路径 → 不臆造文件,直接返回失败。
            const targetPath = (0, mcp_client_configs_1.getConfigFilePath)(clientType);
            if (!fs.existsSync(targetPath)) {
                return {
                    success: false,
                    message: `配置失败：找不到配置文件，${client.name} 安装时可能更改了路径`,
                    messageKey: 'config_file_not_found_changed_path',
                    messageArgs: [client.name],
                    configPath: targetPath
                };
            }
            // 读取现有配置
            const config = this.readConfig(clientType);
            // 获取服务器配置对象
            const serversKey = resolveServersKey(clientType);
            if (!config[serversKey]) {
                config[serversKey] = {};
            }
            // 检查服务器是否已存在
            if (config[serversKey][serverConfig.serverName]) {
                return {
                    success: false,
                    message: `服务器 "${serverConfig.serverName}" 已存在于配置文件中`,
                    messageKey: 'config_result_exists',
                    messageArgs: [serverConfig.serverName],
                    configPath: (0, mcp_client_configs_1.getConfigFilePath)(clientType)
                };
            }
            // 生成服务器配置项 (字段形状按客户端类型区分)
            const serverEntry = (0, mcp_client_configs_1.buildServerEntry)(clientType, serverConfig);
            // 添加到配置
            config[serversKey][serverConfig.serverName] = serverEntry;
            // 写入配置文件
            this.writeConfig(clientType, config);
            return {
                success: true,
                message: `成功添加服务器 "${serverConfig.serverName}" 到 ${client.name}`,
                messageKey: 'config_result_added',
                messageArgs: [serverConfig.serverName, client.name],
                configPath: (0, mcp_client_configs_1.getConfigFilePath)(clientType)
            };
        }
        catch (_a) {
            return {
                success: false,
                message: '无法写入客户端配置，请检查文件格式和权限。',
                messageKey: 'config_operation_failed',
                messageArgs: []
            };
        }
    }
    /**
     * 删除MCP服务器配置
     */
    static removeServer(clientType, serverName) {
        try {
            const client = mcp_client_configs_1.MCP_CLIENTS[clientType];
            const configPath = (0, mcp_client_configs_1.getConfigFilePath)(clientType);
            if (!fs.existsSync(configPath)) {
                return {
                    success: false,
                    message: `配置文件不存在`,
                    messageKey: 'config_result_missing',
                    messageArgs: [configPath],
                    configPath: configPath
                };
            }
            // 读取现有配置
            const config = this.readConfig(clientType);
            // 获取服务器配置对象
            const serversKey = resolveServersKey(clientType);
            if (!config[serversKey] || !config[serversKey][serverName]) {
                return {
                    success: false,
                    message: `服务器 "${serverName}" 不存在于配置文件中`,
                    messageKey: 'config_result_missing',
                    messageArgs: [serverName],
                    configPath: configPath
                };
            }
            // 删除服务器
            delete config[serversKey][serverName];
            // 写入配置文件
            this.writeConfig(clientType, config);
            return {
                success: true,
                message: `成功从 ${client.name} 中删除服务器 "${serverName}"`,
                messageKey: 'config_result_removed',
                messageArgs: [serverName, client.name],
                configPath: configPath
            };
        }
        catch (_a) {
            return {
                success: false,
                message: '无法更新客户端配置，请检查文件格式和权限。',
                messageKey: 'config_operation_failed',
                messageArgs: []
            };
        }
    }
    /**
     * 检查服务器是否存在
     */
    static serverExists(clientType, serverName) {
        try {
            const config = this.readConfig(clientType);
            const serversKey = resolveServersKey(clientType);
            return config[serversKey] && config[serversKey][serverName] !== undefined;
        }
        catch (error) {
            return false;
        }
    }
    /**
     * 获取配置文件中的所有服务器名称
     */
    static listServers(clientType) {
        try {
            const config = this.readConfig(clientType);
            const serversKey = resolveServersKey(clientType);
            if (!config[serversKey]) {
                return [];
            }
            return Object.keys(config[serversKey]);
        }
        catch (_a) {
            return [];
        }
    }
    /**
     * 生成当前Cocos MCP服务器的配置
     */
    static generateCocosServerConfig(port = 3000, serverName = exports.LEGACY_SERVER_NAME) {
        return {
            serverName,
            serverUrl: `http://127.0.0.1:${port}/mcp`
        };
    }
    /**
     * 按项目生成条目名 (cocos-<项目目录名>)。多个项目同时打开时各占一个条目，
     * 不再共用 'cocos-creator' 而互相覆盖端口。
     */
    static projectServerName(projectPath) {
        const base = path.basename(projectPath || '')
            .toLowerCase()
            .replace(/[^a-z0-9_-]+/g, '-')
            .replace(/^-+|-+$/g, '');
        // Bound the combined server/tool name for clients such as Trae.
        if (base && base.length <= 24)
            return 'cocos-' + base;
        // A stable local suffix also distinguishes projects without an ASCII directory name.
        if (!projectPath)
            return exports.LEGACY_SERVER_NAME;
        let id = 0x811c9dc5;
        for (const byte of Buffer.from(projectPath))
            id = Math.imul(id ^ byte, 0x01000193);
        return 'cocos-' + (base ? base.slice(0, 15) + '-' : '') + (id >>> 0).toString(16).padStart(8, '0');
    }
    /**
     * 某客户端里指定条目指向的本机端口；条目不存在或认不出 URL 时返回 null。
     * 各客户端字段形状不同 (url / serverUrl / httpUrl / args)，直接在序列化文本里找。
     */
    static entryPort(clientType, serverName) {
        var _a;
        try {
            const config = this.readConfig(clientType);
            const entry = (_a = config[resolveServersKey(clientType)]) === null || _a === void 0 ? void 0 : _a[serverName];
            if (!entry)
                return null;
            const m = JSON.stringify(entry).match(/\/\/(?:127\.0\.0\.1|localhost):(\d+)\/mcp/);
            return m ? Number(m[1]) : null;
        }
        catch (_b) {
            return null;
        }
    }
    /**
     * 面板默认使用的条目名：旧版本已经用 'cocos-creator' 配好、且指向本项目端口的，
     * 沿用旧名 (避免重复添加、不改变 AI 看到的工具名)；否则用按项目生成的名字。
     */
    static defaultServerName(projectPath, clientPort) {
        const allClients = Object.keys(mcp_client_configs_1.MCP_CLIENTS);
        const ownsLegacy = allClients.some(c => this.entryPort(c, exports.LEGACY_SERVER_NAME) === clientPort);
        return ownsLegacy ? exports.LEGACY_SERVER_NAME : this.projectServerName(projectPath);
    }
    /**
     * 一键添加到所有支持的客户端
     */
    static addToAllClients(serverConfig) {
        const results = new Map();
        // 添加到IDE编辑器和Codex CLI（Codex CLI支持自动配置）
        const autoConfigClients = AUTO_CONFIG_CLIENTS;
        for (const clientType of autoConfigClients) {
            const result = this.addServer(clientType, serverConfig);
            results.set(clientType, result);
        }
        return results;
    }
    /** Only move this project's existing loopback entries. Preserve client-specific options. */
    static resyncAllClients(serverConfig, previousPort) {
        const results = new Map();
        for (const clientType of AUTO_CONFIG_CLIENTS) {
            try {
                const config = this.readConfig(clientType);
                const entries = config[resolveServersKey(clientType)];
                const urlKey = clientType === 'windsurf' ? 'serverUrl' : 'url';
                let changed = false;
                for (const name of new Set([serverConfig.serverName, exports.LEGACY_SERVER_NAME])) {
                    const entry = entries === null || entries === void 0 ? void 0 : entries[name];
                    const current = entry === null || entry === void 0 ? void 0 : entry[urlKey];
                    const match = typeof current === 'string' && current.match(/^http:\/\/(?:127\.0\.0\.1|localhost):(\d+)\/mcp\/?$/);
                    if (!match || Number(match[1]) !== previousPort || current === serverConfig.serverUrl)
                        continue;
                    entry[urlKey] = serverConfig.serverUrl;
                    changed = true;
                }
                if (changed) {
                    this.writeConfig(clientType, config);
                    results.set(clientType, { success: true, message: 'Updated local MCP port' });
                }
            }
            catch (_a) {
                results.set(clientType, { success: false, message: 'Could not update the local client configuration.' });
            }
        }
        return results;
    }
    /**
     * 从所有客户端删除
     */
    static removeFromAllClients(serverName) {
        const results = new Map();
        const autoConfigClients = AUTO_CONFIG_CLIENTS;
        for (const clientType of autoConfigClients) {
            if (this.serverExists(clientType, serverName)) {
                const result = this.removeServer(clientType, serverName);
                results.set(clientType, result);
            }
        }
        return results;
    }
    /**
     * 生成CLI命令（用于显示给用户，仅手动配置的CLI）
     */
    static generateCLICommands(serverConfig) {
        const scope = serverConfig.scope || 'user';
        return {
            claude: (0, mcp_client_configs_1.generateCLICommand)({
                clientType: 'claude-cli',
                serverConfig,
                scope: scope
            }),
            gemini: (0, mcp_client_configs_1.generateCLICommand)({
                clientType: 'gemini-cli',
                serverConfig,
                scope: scope
            })
        };
    }
    /**
     * 生成指定客户端的配置内容（用于复制）
     */
    static generateConfigContent(clientType, serverConfig) {
        const client = mcp_client_configs_1.MCP_CLIENTS[clientType];
        if (client.configFormat === 'json') {
            return (0, mcp_client_configs_1.generateJSONConfig)(clientType, serverConfig);
        }
        else {
            // TOML格式
            return (0, mcp_client_configs_1.generateTOMLConfig)(serverConfig);
        }
    }
    /**
     * 获取配置状态摘要
     */
    static getConfigStatus(serverName) {
        // 动态枚举所有已定义客户端，新增客户端自动纳入
        const allClients = Object.keys(mcp_client_configs_1.MCP_CLIENTS);
        const results = allClients.map(clientType => {
            try {
                const client = mcp_client_configs_1.MCP_CLIENTS[clientType];
                // 自动配置的客户端: 可直接写入配置文件的 IDE / Codex CLI
                const isAutoConfig = AUTO_CONFIG_CLIENTS.includes(clientType);
                const configPath = (0, mcp_client_configs_1.getConfigFilePath)(clientType);
                const exists = this.serverExists(clientType, serverName);
                return {
                    clientType,
                    clientName: client.name,
                    exists: exists,
                    configPath: configPath,
                    isIDE: client.isIDE,
                    isAutoConfig: isAutoConfig
                };
            }
            catch (_a) {
                const client = mcp_client_configs_1.MCP_CLIENTS[clientType];
                const isAutoConfig = AUTO_CONFIG_CLIENTS.includes(clientType);
                return {
                    clientType,
                    clientName: client.name,
                    exists: false,
                    configPath: 'Error loading path',
                    isIDE: client.isIDE,
                    isAutoConfig: isAutoConfig
                };
            }
        });
        return results;
    }
}
exports.MCPConfigManager = MCPConfigManager;
