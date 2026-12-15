"use strict";
/**
 * MCP客户端配置模板
 * 支持主流AI编辑器和CLI工具的一键配置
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
exports.MCP_CLIENTS = void 0;
exports.buildServerEntry = buildServerEntry;
exports.generateJSONConfig = generateJSONConfig;
exports.generateTOMLConfig = generateTOMLConfig;
exports.generateCLICommand = generateCLICommand;
exports.getConfigFilePath = getConfigFilePath;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
/**
 * 主流AI编辑器和CLI工具配置信息
 */
exports.MCP_CLIENTS = {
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
function buildServerEntry(clientType, serverConfig) {
    // Streamable HTTP配置
    if (!serverConfig.serverUrl) {
        throw new Error('Streamable HTTP transport requires serverUrl');
    }
    const serverEntry = {};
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
function generateJSONConfig(clientType, serverConfig) {
    var _a;
    const client = exports.MCP_CLIENTS[clientType];
    if (client.configFormat !== 'json') {
        throw new Error(`Client ${clientType} does not use JSON format`);
    }
    const serverEntry = buildServerEntry(clientType, serverConfig);
    // 顶层键: 默认mcpServers, vscode/devin使用servers
    const serversKey = (_a = client.configKey) !== null && _a !== void 0 ? _a : 'mcpServers';
    const config = {
        [serversKey]: {
            [serverConfig.serverName]: serverEntry
        }
    };
    return JSON.stringify(config, null, 2);
}
/**
 * 生成TOML格式的配置内容 (用于Codex CLI)
 */
function generateTOMLConfig(serverConfig) {
    if (!/^[a-z0-9_][a-z0-9_-]*$/i.test(serverConfig.serverName))
        throw new Error('Invalid server name.');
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
function generateCLICommand(config) {
    const { clientType, serverConfig, scope } = config;
    const { serverName, serverUrl } = serverConfig;
    if (!/^[a-z0-9_][a-z0-9_-]*$/i.test(serverName) ||
        !/^http:\/\/127\.0\.0\.1:\d{1,5}\/mcp$/.test(serverUrl) ||
        (scope && !['user', 'project', 'local', 'global'].includes(scope))) {
        throw new Error('Invalid MCP command parameters.');
    }
    if (clientType === 'codex-cli')
        return generateTOMLConfig(serverConfig);
    if (clientType !== 'claude-cli' && clientType !== 'gemini-cli')
        throw new Error('Unknown CLI client.');
    const command = clientType === 'claude-cli' ? 'claude' : 'gemini';
    return [command, 'mcp', 'add', ...(scope ? ['--scope', scope] : []),
        '--transport', 'http', serverName, serverUrl].join(' ');
}
function getConfigFilePath(clientType) {
    var _a, _b, _c;
    const client = exports.MCP_CLIENTS[clientType];
    const platform = process.platform;
    // 选取当前平台的候选路径列表: 优先 configFileCandidates, 否则回退到单路径 configFileLocation
    let candidates;
    let fallback;
    if (platform === 'darwin') {
        candidates = (_a = client.configFileCandidates) === null || _a === void 0 ? void 0 : _a.macOS;
        fallback = client.configFileLocation.macOS;
    }
    else if (platform === 'win32') {
        candidates = (_b = client.configFileCandidates) === null || _b === void 0 ? void 0 : _b.windows;
        fallback = client.configFileLocation.windows;
    }
    else {
        candidates = (_c = client.configFileCandidates) === null || _c === void 0 ? void 0 : _c.linux;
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
        }
        catch (_d) {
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
function scanForConfigFile(scan) {
    // 当前平台的扫描根目录 (与各客户端 AppData 型路径一致)
    let roots;
    if (process.platform === 'win32') {
        roots = ['%APPDATA%', '%LOCALAPPDATA%'];
    }
    else if (process.platform === 'darwin') {
        roots = ['~/Library/Application Support'];
    }
    else {
        roots = ['~/.config'];
    }
    const want = scan.name.toLowerCase();
    // rel 以 '/' 分隔, 拆分后逐段 join, 保证跨平台
    const relParts = scan.rel.split('/');
    for (const rawRoot of roots) {
        let root;
        try {
            root = expandPath(rawRoot);
        }
        catch (_a) {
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
        }
        catch (_b) {
            // 忽略缺失/不可读的根目录, 继续下一个
        }
    }
    return undefined;
}
/**
 * 展开路径中的环境变量和~
 */
function expandPath(path) {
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
