/**
 * MCP客户端配置文件管理器
 * 负责读取、合并、添加、删除各个AI编辑器的MCP配置
 */

import * as fs from 'fs';
import * as path from 'path';
import { projectKey, ownedUrl, rememberEntry, forgetEntry } from './client-ownership';
import * as toml from '@iarna/toml';
import {
    ClientType,
    MCPServerConfig,
    MCP_CLIENTS,
    getConfigFilePath,
    generateJSONConfig,
    generateTOMLConfig,
    generateCLICommand,
    buildServerEntry
} from './mcp-client-configs';

/**
 * 支持自动写入配置文件的客户端 (IDE JSON + Codex TOML)
 * 其余 (claude-cli / gemini-cli) 仅提供命令供手动复制
 */
const AUTO_CONFIG_CLIENTS: ClientType[] = ['cursor', 'windsurf', 'trae', 'codex-cli', 'vscode', 'kiro', 'qoder', 'devin'];

/**
 * 旧版本一键配置写死的条目名。多个项目都用它时会互相覆盖端口，
 * 现在新配置按项目命名，这个名字只在确认属于本项目时才继续维护。
 */
export const LEGACY_SERVER_NAME = 'cocos-creator';

/**
 * 计算某客户端的 JSON 顶层键 (json → configKey ?? 'mcpServers', toml → 'mcp_servers')
 */
function resolveServersKey(clientType: ClientType): string {
    const client = MCP_CLIENTS[clientType];
    return client.configFormat === 'json' ? (client.configKey ?? 'mcpServers') : 'mcp_servers';
}

export interface ConfigOperationResult {
    success: boolean;
    message: string;
    messageKey?: string;
    messageArgs?: any[];
    configPath?: string;
}

/**
 * MCP配置管理器
 */
export class MCPConfigManager {
    private static readonly snapshots = new WeakMap<object, { file: string; raw: string }>();

    /**
     * 检查配置文件是否存在
     */
    public static configFileExists(clientType: ClientType): boolean {
        try {
            const configPath = getConfigFilePath(clientType);
            return fs.existsSync(configPath);
        } catch (error) {
            return false;
        }
    }

    /**
     * 读取现有配置文件
     */
    public static readConfig(clientType: ClientType): any {
        const client = MCP_CLIENTS[clientType];
        const configPath = getConfigFilePath(clientType);

        if (!fs.existsSync(configPath)) {
            // 配置文件不存在，返回空配置
            if (client.configFormat === 'json') {
                return { [resolveServersKey(clientType)]: {} };
            } else {
                return { mcp_servers: {} };
            }
        }

        // Discovery is read-only. A parse error must never turn a populated file into an empty config.
        const content = fs.readFileSync(configPath, 'utf-8');
        let config;
        try {
            config = client.configFormat === 'json' ? JSON.parse(content) : toml.parse(content);
        } catch {
            // Parser errors may quote the contents of unrelated client entries.
            throw new Error(`Invalid configuration for ${client.name}`);
        }
        const entries = config?.[resolveServersKey(clientType)];
        if (!config || typeof config !== 'object' || Array.isArray(config)
            || (entries !== undefined && (!entries || typeof entries !== 'object' || Array.isArray(entries)))) {
            throw new Error(`Invalid configuration for ${client.name}`);
        }
        this.snapshots.set(config, { file: fs.realpathSync(configPath), raw: content });
        return config;
    }

    // Replace the file only after serialization and a complete write. Never retain a second
    // copy of the user's entire client profile or replace a symbolic link itself.
    private static writeConfig(clientType: ClientType, config: any): void {
        const file = fs.realpathSync(getConfigFilePath(clientType));
        const content = MCP_CLIENTS[clientType].configFormat === 'json'
            ? JSON.stringify(config, null, 2)
            : toml.stringify(config);
        const dir = fs.mkdtempSync(path.join(path.dirname(file), '.cocos-mcp-'));
        const pending = path.join(dir, 'config');
        try {
            fs.writeFileSync(pending, content, { encoding: 'utf8', mode: 0o600, flag: 'wx' });
            const original = this.snapshots.get(config);
            if (original?.file !== file || fs.readFileSync(file, 'utf8') !== original.raw) {
                throw new Error('Client configuration changed. Refresh and retry.');
            }
            fs.renameSync(pending, file);
        } finally {
            fs.rmSync(dir, { recursive: true, force: true });
        }
    }

    /**
     * 添加MCP服务器配置
     */
    public static addServer(
        clientType: ClientType,
        serverConfig: MCPServerConfig
    ): ConfigOperationResult {
        try {
            const client = MCP_CLIENTS[clientType];

            // 配置文件不存在 = 该客户端多半没装/没装在默认路径 → 不臆造文件,直接返回失败。
            const targetPath = getConfigFilePath(clientType);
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
            if (!AUTO_CONFIG_CLIENTS.includes(clientType) || !/^[a-z0-9_][a-z0-9_-]*$/i.test(serverConfig.serverName) ||
                !/^http:\/\/127\.0\.0\.1:\d{1,5}\/mcp$/.test(serverConfig.serverUrl)) throw new Error('Invalid local endpoint');
            if (serverConfig.serverName in config[serversKey]) {
                return {
                    success: false,
                    message: `服务器 "${serverConfig.serverName}" 已存在于配置文件中`,
                    messageKey: 'config_result_exists',
                    messageArgs: [serverConfig.serverName],
                    configPath: getConfigFilePath(clientType)
                };
            }

            // 生成服务器配置项 (字段形状按客户端类型区分)
            const serverEntry = buildServerEntry(clientType, serverConfig);

            // 添加到配置
            config[serversKey][serverConfig.serverName] = serverEntry;

            // 写入配置文件
            // Invalidate any stale receipt before a name is reused.
            forgetEntry(clientType, serverConfig.serverName);
            this.writeConfig(clientType, config);
            rememberEntry(clientType, serverConfig.serverName, serverConfig.serverUrl);

            return {
                success: true,
                message: `成功添加服务器 "${serverConfig.serverName}" 到 ${client.name}`,
                messageKey: 'config_result_added',
                messageArgs: [serverConfig.serverName, client.name],
                configPath: getConfigFilePath(clientType)
            };
        } catch {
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
    public static removeServer(
        clientType: ClientType,
        serverName: string
    ): ConfigOperationResult {
        try {
            const client = MCP_CLIENTS[clientType];

            const configPath = getConfigFilePath(clientType);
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
            if (!ownedUrl(clientType, serverName, config[serversKey]?.[serverName])) {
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
            forgetEntry(clientType, serverName);

            return {
                success: true,
                message: `成功从 ${client.name} 中删除服务器 "${serverName}"`,
                messageKey: 'config_result_removed',
                messageArgs: [serverName, client.name],
                configPath: configPath
            };
        } catch {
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
    public static serverExists(clientType: ClientType, serverName: string): boolean {
        try {
            const config = this.readConfig(clientType);
            const serversKey = resolveServersKey(clientType);
            return !!ownedUrl(clientType, serverName, config[serversKey]?.[serverName]);
        } catch (error) {
            return false;
        }
    }

    /**
     * 获取配置文件中的所有服务器名称
     */
    public static listServers(clientType: ClientType): string[] {
        try {
            const config = this.readConfig(clientType);
            const serversKey = resolveServersKey(clientType);

            if (!config[serversKey]) {
                return [];
            }

            return Object.keys(config[serversKey]);
        } catch {
            return [];
        }
    }

    /**
     * 生成当前Cocos MCP服务器的配置
     */
    public static generateCocosServerConfig(port: number = 3000, serverName: string = LEGACY_SERVER_NAME): MCPServerConfig {
        return {
            serverName,
            serverUrl: `http://127.0.0.1:${port}/mcp`
        };
    }

    // Bound the combined server/tool name for clients such as Trae.
    public static projectServerName(projectPath: string): string {
        if (!projectPath) return LEGACY_SERVER_NAME;
        const base = path.basename(projectPath).toLowerCase().replace(/[^a-z0-9_-]+/g, '-')
            .replace(/^-+|-+$/g, '').slice(0, 15);
        return 'cocos-' + (base ? base + '-' : '') + projectKey(projectPath).slice(0, 8);
    }

    public static defaultServerName(projectPath: string): string {
        const preferred = this.projectServerName(projectPath);
        for (const client of AUTO_CONFIG_CLIENTS) {
            try {
                const entries = this.readConfig(client)[resolveServersKey(client)] || {};
                for (const [name, entry] of Object.entries(entries)) {
                    if (ownedUrl(client, name, entry)) return name;
                }
            } catch { /* Keep other clients usable. */ }
        }
        return preferred;
    }

    /**
     * 一键添加到所有支持的客户端
     */
    public static addToAllClients(serverConfig: MCPServerConfig): Map<ClientType, ConfigOperationResult> {
        const results = new Map<ClientType, ConfigOperationResult>();

        // 添加到IDE编辑器和Codex CLI（Codex CLI支持自动配置）
        const autoConfigClients: ClientType[] = AUTO_CONFIG_CLIENTS;

        for (const clientType of autoConfigClients) {
            const result = this.addServer(clientType, serverConfig);
            results.set(clientType, result);
        }

        return results;
    }

    /** Only move this project's existing loopback entries. Preserve client-specific options. */
    public static resyncAllClients(serverConfig: MCPServerConfig, previousPort?: number): Map<ClientType, ConfigOperationResult> {
        const results = new Map<ClientType, ConfigOperationResult>();
        for (const clientType of AUTO_CONFIG_CLIENTS) {
            try {
                const config = this.readConfig(clientType);
                const entries = config[resolveServersKey(clientType)];
                const changed: string[] = [];
                for (const [name, entry] of Object.entries(entries || {})) {
                    const current = ownedUrl(clientType, name, entry);
                    if (!current || current !== 'http://127.0.0.1:' + previousPort + '/mcp' ||
                        current === serverConfig.serverUrl) continue;
                    entries[name] = buildServerEntry(clientType, { ...serverConfig, serverName: name });
                    changed.push(name);
                }
                if (changed.length) {
                    this.writeConfig(clientType, config);
                    for (const name of changed) rememberEntry(clientType, name, serverConfig.serverUrl);
                    results.set(clientType, { success: true, message: 'Updated local MCP port' });
                }
            } catch {
                results.set(clientType, { success: false, message: 'Could not update the local client configuration.' });
            }
        }
        return results;
    }

    /**
     * 从所有客户端删除
     */
    public static removeFromAllClients(serverName: string, confirmed: ClientType[]): Map<ClientType, ConfigOperationResult> {
        const results = new Map<ClientType, ConfigOperationResult>();

        const autoConfigClients: ClientType[] = AUTO_CONFIG_CLIENTS;

        for (const clientType of autoConfigClients) {
            if (confirmed.includes(clientType) && this.serverExists(clientType, serverName)) {
                const result = this.removeServer(clientType, serverName);
                results.set(clientType, result);
            }
        }

        return results;
    }

    /**
     * 生成CLI命令（用于显示给用户，仅手动配置的CLI）
     */
    public static generateCLICommands(serverConfig: MCPServerConfig & { scope?: 'user' | 'project' }): {
        claude: string;
        gemini: string;
    } {
        const scope = serverConfig.scope || 'user';
        return {
            claude: generateCLICommand({
                clientType: 'claude-cli',
                serverConfig,
                scope: scope
            }),
            gemini: generateCLICommand({
                clientType: 'gemini-cli',
                serverConfig,
                scope: scope
            })
        };
    }

    /**
     * 生成指定客户端的配置内容（用于复制）
     */
    public static generateConfigContent(clientType: ClientType, serverConfig: MCPServerConfig): string {
        const client = MCP_CLIENTS[clientType];

        if (client.configFormat === 'json') {
            return generateJSONConfig(clientType, serverConfig);
        } else {
            // TOML格式
            return generateTOMLConfig(serverConfig);
        }
    }

    /**
     * 获取配置状态摘要
     */
    public static getConfigStatus(serverName: string): {
        clientType: ClientType;
        clientName: string;
        exists: boolean;
        conflict: boolean;
        configPath: string;
        isIDE: boolean;
        isAutoConfig: boolean;
    }[] {
        // 动态枚举所有已定义客户端，新增客户端自动纳入
        const allClients: ClientType[] = Object.keys(MCP_CLIENTS) as ClientType[];

        const results = allClients.map(clientType => {
            try {
                const client = MCP_CLIENTS[clientType];

                // 自动配置的客户端: 可直接写入配置文件的 IDE / Codex CLI
                const isAutoConfig = AUTO_CONFIG_CLIENTS.includes(clientType);

                const configPath = getConfigFilePath(clientType);
                const entries = isAutoConfig ? this.readConfig(clientType)[resolveServersKey(clientType)] : null;
                const exists = !!ownedUrl(clientType, serverName, entries?.[serverName]);

                return {
                    clientType,
                    clientName: client.name,
                    exists,
                    conflict: !exists && !!entries && serverName in entries,
                    configPath: configPath,
                    isIDE: client.isIDE,
                    isAutoConfig: isAutoConfig
                };
            } catch {
                const client = MCP_CLIENTS[clientType];
                const isAutoConfig = AUTO_CONFIG_CLIENTS.includes(clientType);
                return {
                    clientType,
                    clientName: client.name,
                    exists: false,
                    conflict: true,
                    configPath: 'Error loading path',
                    isIDE: client.isIDE,
                    isAutoConfig: isAutoConfig
                };
            }
        });

        return results;
    }
}
