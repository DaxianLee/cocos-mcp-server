/**
 * MCP客户端配置模板
 * 支持主流AI编辑器和CLI工具的一键配置
 */

import * as fs from 'fs';
import * as path from 'path';

export type TransportType = 'streamable-http'; // 当前项目只支持streamable-http
export type ClientType = 'cursor' | 'windsurf' | 'trae' | 'codex-cli' | 'claude-cli' | 'gemini-cli' | 'vscode' | 'kiro' | 'qoder' | 'devin';
export type ConfigScope = 'global' | 'project' | 'user' | 'local';

/**
 * MCP客户端配置信息
 */
export interface MCPClientInfo {
    id: ClientType;
    name: string;
    description: string;
    configFileLocation: {
        macOS?: string;
        windows?: string;
        linux?: string;
    };
    // 可选的多候选路径列表 (按优先级排序)。存在时 getConfigFilePath 优先使用,
    // 返回第一个真实存在的文件; 若都不存在则返回第一个候选。
    // 约定: 每个平台的候选 #1 必须等于对应的 configFileLocation 单路径, 以保证行为不回归。
    configFileCandidates?: {
        macOS?: string[];
        windows?: string[];
        linux?: string[];
    };
    // 目录扫描兜底配置 (仅 AppData 型客户端)。当所有已知候选都不存在时,
    // getConfigFilePath 在当前平台的已知父目录中扫描名称匹配 name 的子目录,
    // 并检查 join(root, subdir, rel) 是否真实存在, 命中则返回该路径。
    scanConfig?: {
        name: string;
        rel: string;
    };
    supportedTransports: TransportType[];
    isIDE: boolean; // true表示IDE编辑器，false表示CLI工具
    configFormat: 'json' | 'toml';
    configKey?: 'mcpServers' | 'servers'; // JSON配置顶层键，缺省为mcpServers（vscode/devin使用servers）
}

/**
 * MCP服务器配置参数
 */
export interface MCPServerConfig {
    serverName: string;
    serverUrl: string;
}

/**
 * 命令生成配置
 */
export interface CLICommandConfig {
    clientType: 'codex-cli' | 'claude-cli' | 'gemini-cli';
    serverConfig: MCPServerConfig;
    scope?: ConfigScope;
}

/**
 * 主流AI编辑器和CLI工具配置信息
 */
export const MCP_CLIENTS: Record<ClientType, MCPClientInfo> = {
    // ========== IDE编辑器 ==========
    'cursor': {
        id: 'cursor',
        name: 'Cursor',
        description: 'Cursor IDE - AI代码编辑器',
        configFileLocation: {
            macOS: '~/.cursor/mcp.json',
            windows: '%USERPROFILE%\\.cursor\\mcp.json',
            linux: '~/.cursor/mcp.json'
        },
        supportedTransports: ['streamable-http'],
        isIDE: true,
        configFormat: 'json'
    },
    'windsurf': {
        id: 'windsurf',
        name: 'Windsurf',
        description: 'Windsurf IDE - Codeium的AI编辑器',
        configFileLocation: {
            macOS: '~/.codeium/windsurf/mcp_config.json',
            windows: '%USERPROFILE%\\.codeium\\windsurf\\mcp_config.json',
            linux: '~/.codeium/windsurf/mcp_config.json'
        },
        supportedTransports: ['streamable-http'],
        isIDE: true,
        configFormat: 'json'
    },
    'trae': {
        id: 'trae',
        name: 'Trae CN',
        description: 'Trae CN - AI编辑器中文版',
        configFileLocation: {
            macOS: '~/Library/Application Support/Trae CN/User/mcp.json',
            windows: '%APPDATA%\\Trae CN\\User\\mcp.json',
            linux: '~/.config/Trae CN/User/mcp.json'
        },
        configFileCandidates: {
            // 候选 #1 = 国内版目录 (Trae CN); 追加国际版目录名 Trae
            macOS: [
                '~/Library/Application Support/Trae CN/User/mcp.json',
                '~/Library/Application Support/Trae/User/mcp.json'
            ],
            windows: [
                '%APPDATA%\\Trae CN\\User\\mcp.json',
                '%APPDATA%\\Trae\\User\\mcp.json'
            ],
            linux: [
                '~/.config/Trae CN/User/mcp.json',
                '~/.config/Trae/User/mcp.json'
            ]
        },
        scanConfig: { name: 'Trae', rel: 'User/mcp.json' },
        supportedTransports: ['streamable-http'],
        isIDE: true,
        configFormat: 'json'
    },

    'vscode': {
        id: 'vscode',
        name: 'VS Code',
        description: 'Visual Studio Code - 内置MCP支持',
        configFileLocation: {
            macOS: '~/Library/Application Support/Code/User/mcp.json',
            windows: '%APPDATA%\\Code\\User\\mcp.json',
            linux: '~/.config/Code/User/mcp.json'
        },
        configFileCandidates: {
            // 候选 #1 = 现有单路径 (Code); 追加 Insiders 版本目录
            macOS: [
                '~/Library/Application Support/Code/User/mcp.json',
                '~/Library/Application Support/Code - Insiders/User/mcp.json'
            ],
            windows: [
                '%APPDATA%\\Code\\User\\mcp.json',
                '%APPDATA%\\Code - Insiders\\User\\mcp.json'
            ],
            linux: [
                '~/.config/Code/User/mcp.json',
                '~/.config/Code - Insiders/User/mcp.json'
            ]
        },
        scanConfig: { name: 'Code', rel: 'User/mcp.json' },
        supportedTransports: ['streamable-http'],
        isIDE: true,
        configFormat: 'json',
        configKey: 'servers'
    },
    'kiro': {
        id: 'kiro',
        name: 'Kiro',
        description: 'Kiro IDE - AI代码编辑器',
        configFileLocation: {
            macOS: '~/.kiro/settings/mcp.json',
            windows: '%USERPROFILE%\\.kiro\\settings\\mcp.json',
            linux: '~/.kiro/settings/mcp.json'
        },
        supportedTransports: ['streamable-http'],
        isIDE: true,
        configFormat: 'json'
    },
    'qoder': {
        id: 'qoder',
        name: 'Qoder',
        description: 'Qoder IDE - AI代码编辑器',
        configFileLocation: {
            macOS: '~/Library/Application Support/Qoder/SharedClientCache/mcp.json',
            windows: '%APPDATA%\\Qoder\\SharedClientCache\\mcp.json',
            linux: '~/.config/Qoder/SharedClientCache/mcp.json'
        },
        configFileCandidates: {
            // 候选 #1 = 现有单路径 (Roaming/%APPDATA%); Windows 追加 %LOCALAPPDATA% 变体
            // mac/linux 的 LOCAL 与 ROAMING 相同, 故仅保留单候选
            macOS: [
                '~/Library/Application Support/Qoder/SharedClientCache/mcp.json'
            ],
            windows: [
                '%APPDATA%\\Qoder\\SharedClientCache\\mcp.json',
                '%LOCALAPPDATA%\\Qoder\\SharedClientCache\\mcp.json'
            ],
            linux: [
                '~/.config/Qoder/SharedClientCache/mcp.json'
            ]
        },
        scanConfig: { name: 'Qoder', rel: 'SharedClientCache/mcp.json' },
        supportedTransports: ['streamable-http'],
        isIDE: true,
        configFormat: 'json'
    },
    'devin': {
        id: 'devin',
        name: 'Devin',
        description: 'Devin - AI软件工程师',
        configFileLocation: {
            macOS: '~/Library/Application Support/Devin/User/mcp.json',
            windows: '%APPDATA%\\Devin\\User\\mcp.json',
            linux: '~/.config/Devin/User/mcp.json'
        },
        configFileCandidates: {
            // 候选 #1 = 现有单路径 (Roaming/%APPDATA%); Windows 追加 %LOCALAPPDATA% 变体
            // mac/linux 的 LOCAL 与 ROAMING 相同, 故仅保留单候选
            macOS: [
                '~/Library/Application Support/Devin/User/mcp.json'
            ],
            windows: [
                '%APPDATA%\\Devin\\User\\mcp.json',
                '%LOCALAPPDATA%\\Devin\\User\\mcp.json'
            ],
            linux: [
                '~/.config/Devin/User/mcp.json'
            ]
        },
        scanConfig: { name: 'Devin', rel: 'User/mcp.json' },
        supportedTransports: ['streamable-http'],
        isIDE: true,
        configFormat: 'json',
        configKey: 'servers'
    },

    // ========== CLI工具 ==========
    'codex-cli': {
        id: 'codex-cli',
        name: 'Codex CLI',
        description: 'OpenAI Codex命令行工具',
        configFileLocation: {
            macOS: '~/.codex/config.toml',
            windows: '%USERPROFILE%\\.codex\\config.toml',
            linux: '~/.codex/config.toml'
        },
        supportedTransports: ['streamable-http'],
        isIDE: false,
        configFormat: 'toml'
    },
    'claude-cli': {
        id: 'claude-cli',
        name: 'Claude CLI',
        description: 'Anthropic Claude命令行工具',
        configFileLocation: {
            macOS: '~/.claude/config.json',
            windows: '%USERPROFILE%\\.claude\\config.json',
            linux: '~/.claude/config.json'
        },
        supportedTransports: ['streamable-http'],
        isIDE: false,
        configFormat: 'json'
    },
    'gemini-cli': {
        id: 'gemini-cli',
        name: 'Gemini CLI',
        description: 'Google Gemini命令行工具',
        configFileLocation: {
            macOS: '~/.gemini/settings.json',
            windows: '%USERPROFILE%\\.gemini\\settings.json',
            linux: '~/.gemini/settings.json'
        },
        supportedTransports: ['streamable-http'],
        isIDE: false,
        configFormat: 'json'
    }
};

/**
 * 根据客户端类型构建单个服务器配置项 (streamable-http)
 * 不同客户端使用不同的字段形状，供 generateJSONConfig 与 MCPConfigManager 复用
 */
export function buildServerEntry(clientType: ClientType, serverConfig: MCPServerConfig): any {
    // Streamable HTTP配置
    if (!serverConfig.serverUrl) {
        throw new Error('Streamable HTTP transport requires serverUrl');
    }

    const serverEntry: any = {};

    // 不同客户端使用不同的字段名/形状
    switch (clientType) {
        case 'windsurf':
            // Windsurf使用serverUrl
            serverEntry.serverUrl = serverConfig.serverUrl;
            break;
        case 'gemini-cli':
            // Gemini CLI使用httpUrl
            serverEntry.httpUrl = serverConfig.serverUrl;
            break;
        case 'vscode':
        case 'devin':
            // VS Code / Devin: { type: 'http', url }
            serverEntry.type = 'http';
            serverEntry.url = serverConfig.serverUrl;
            break;
        case 'kiro':
            // Kiro: { type: 'streamable-http', url, disabled, autoApprove }
            serverEntry.type = 'streamable-http';
            serverEntry.url = serverConfig.serverUrl;
            serverEntry.disabled = false;
            serverEntry.autoApprove = [];
            break;
        case 'qoder':
            // Qoder: { url }
            serverEntry.url = serverConfig.serverUrl;
            break;
        default:
            // Cursor, Trae, Claude CLI, Codex CLI都使用url
            serverEntry.url = serverConfig.serverUrl;
            break;
    }

    return serverEntry;
}

/**
 * 生成JSON格式的配置内容
 */
export function generateJSONConfig(
    clientType: ClientType,
    serverConfig: MCPServerConfig
): string {
    const client = MCP_CLIENTS[clientType];

    if (client.configFormat !== 'json') {
        throw new Error(`Client ${clientType} does not use JSON format`);
    }

    const serverEntry = buildServerEntry(clientType, serverConfig);

    // 顶层键: 默认mcpServers, vscode/devin使用servers
    const serversKey = client.configKey ?? 'mcpServers';

    const config: any = {
        [serversKey]: {
            [serverConfig.serverName]: serverEntry
        }
    };

    return JSON.stringify(config, null, 2);
}

/**
 * 生成TOML格式的配置内容 (用于Codex CLI)
 */
export function generateTOMLConfig(
    serverConfig: MCPServerConfig
): string {
    if (!/^[a-z0-9_][a-z0-9_-]*$/i.test(serverConfig.serverName)) throw new Error('Invalid server name.');
    let toml = `[mcp_servers.${serverConfig.serverName}]\n`;

    // Streamable HTTP配置
    if (!serverConfig.serverUrl) {
        throw new Error('Streamable HTTP transport requires serverUrl');
    }
    toml += `url = "${serverConfig.serverUrl}"\n`;

    return toml;
}

/**
 * 生成CLI命令
 */
export function generateCLICommand(config: CLICommandConfig): string {
    const { clientType, serverConfig, scope } = config;
    const { serverName, serverUrl } = serverConfig;
    if (!/^[a-z0-9_][a-z0-9_-]*$/i.test(serverName) ||
        !/^http:\/\/127\.0\.0\.1:\d{1,5}\/mcp$/.test(serverUrl) ||
        (scope && !['user', 'project', 'local', 'global'].includes(scope))) {
        throw new Error('Invalid MCP command parameters.');
    }
    if (clientType === 'codex-cli') return generateTOMLConfig(serverConfig);
    if (clientType !== 'claude-cli' && clientType !== 'gemini-cli') throw new Error('Unknown CLI client.');
    const command = clientType === 'claude-cli' ? 'claude' : 'gemini';
    return [command, 'mcp', 'add', ...(scope ? ['--scope', scope] : []),
        '--transport', 'http', serverName, serverUrl].join(' ');
}

export function getConfigFilePath(clientType: ClientType): string {
    const client = MCP_CLIENTS[clientType];
    const platform = process.platform;

    // 选取当前平台的候选路径列表: 优先 configFileCandidates, 否则回退到单路径 configFileLocation
    let candidates: string[] | undefined;
    let fallback: string | undefined;
    if (platform === 'darwin') {
        candidates = client.configFileCandidates?.macOS;
        fallback = client.configFileLocation.macOS;
    } else if (platform === 'win32') {
        candidates = client.configFileCandidates?.windows;
        fallback = client.configFileLocation.windows;
    } else {
        candidates = client.configFileCandidates?.linux;
        fallback = client.configFileLocation.linux;
    }

    const list = (candidates && candidates.length > 0)
        ? candidates
        : (fallback ? [fallback] : []);

    if (list.length === 0) {
        throw new Error(`Platform ${platform} is not supported for client ${clientType}`);
    }

    // 逐个展开环境变量, 返回第一个真实存在的文件; 若都不存在, 返回第一个候选 (默认路径)
    const expanded = list.map(expandPath);
    for (const candidate of expanded) {
        try {
            if (fs.existsSync(candidate)) {
                return candidate;
            }
        } catch {
            // 忽略 fs 访问错误, 继续尝试下一个候选
        }
    }

    // 目录扫描兜底: 所有已知候选都不存在时, 若配置了 scanConfig,
    // 在已知父目录中扫描名称匹配且真实包含配置文件的子目录 (最后兜底)
    if (client.scanConfig) {
        const scanned = scanForConfigFile(client.scanConfig);
        if (scanned) {
            return scanned;
        }
    }

    return expanded[0];
}

/**
 * 目录扫描兜底: 在当前平台已知父目录下, 查找名称匹配 scan.name 的子目录,
 * 并检查其中的 scan.rel 配置文件是否真实存在。仅在所有已知候选都缺失时调用。
 * 任一 fs 调用失败都不会抛出, 保证兜底安全。
 */
function scanForConfigFile(scan: { name: string; rel: string }): string | undefined {
    // 当前平台的扫描根目录 (与各客户端 AppData 型路径一致)
    let roots: string[];
    if (process.platform === 'win32') {
        roots = ['%APPDATA%', '%LOCALAPPDATA%'];
    } else if (process.platform === 'darwin') {
        roots = ['~/Library/Application Support'];
    } else {
        roots = ['~/.config'];
    }

    const want = scan.name.toLowerCase();
    // rel 以 '/' 分隔, 拆分后逐段 join, 保证跨平台
    const relParts = scan.rel.split('/');

    for (const rawRoot of roots) {
        let root: string;
        try {
            root = expandPath(rawRoot);
        } catch {
            continue;
        }
        try {
            if (!fs.existsSync(root)) {
                continue;
            }
            const entries = fs.readdirSync(root, { withFileTypes: true });
            for (const entry of entries) {
                if (!entry.isDirectory()) {
                    continue;
                }
                const lower = entry.name.toLowerCase();
                // 精确匹配, 或 "want " / "want-" 前缀 (捕获 "Code - Insiders"/"Trae CN", 排除 "CodeHelper")
                const matched = lower === want
                    || lower.startsWith(want + ' ')
                    || lower.startsWith(want + '-');
                if (!matched) {
                    continue;
                }
                const candidate = path.join(root, entry.name, ...relParts);
                if (fs.existsSync(candidate)) {
                    return candidate;
                }
            }
        } catch {
            // 忽略缺失/不可读的根目录, 继续下一个
        }
    }

    return undefined;
}

/**
 * 展开路径中的环境变量和~
 */
function expandPath(path: string): string {
    // 展开~为home目录
    if (path.startsWith('~')) {
        const home = process.env.HOME || process.env.USERPROFILE;
        if (!home) {
            throw new Error('Cannot determine home directory');
        }
        path = path.replace('~', home);
    }

    // 展开Windows环境变量
    if (process.platform === 'win32') {
        path = path.replace(/%([^%]+)%/g, (_, key) => {
            return process.env[key] || '';
        });
    }

    return path;
}
