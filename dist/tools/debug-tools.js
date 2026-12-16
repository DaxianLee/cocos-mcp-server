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
exports.DebugTools = void 0;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const privacy_1 = require("./cocos/utils/privacy");
class DebugTools {
    getTools() {
        return [
            {
                name: 'debug_console',
                description: 'CONSOLE MANAGEMENT: Get console logs or clear console. Use this for monitoring editor output and debugging messages.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        action: {
                            type: 'string',
                            enum: ['get_logs', 'clear'],
                            description: 'Action: "get_logs" = retrieve recent console messages | "clear" = clear console history'
                        },
                        limit: {
                            type: 'number',
                            description: 'Number of recent logs to retrieve (get_logs action only)',
                            default: 100,
                            minimum: 1,
                            maximum: 1000
                        },
                        filter: {
                            type: 'string',
                            description: 'Filter logs by type (get_logs action only)',
                            enum: ['all', 'log', 'warn', 'error', 'info'],
                            default: 'all'
                        }
                    },
                    required: ['action']
                }
            },
            {
                name: 'debug_logs',
                description: 'PROJECT LOG ANALYSIS: Read, search, and analyze project log files. Use this for troubleshooting errors and monitoring system activity.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        action: {
                            type: 'string',
                            enum: ['read', 'search', 'info'],
                            description: 'Action: "read" = get recent log entries | "search" = find specific patterns/errors | "info" = get log file information'
                        },
                        // For read action
                        lines: {
                            type: 'number',
                            description: 'Number of recent lines to read (read action only)',
                            default: 100,
                            minimum: 1,
                            maximum: 10000
                        },
                        filterKeyword: {
                            type: 'string',
                            description: 'Filter logs containing specific keyword (read action only)'
                        },
                        logLevel: {
                            type: 'string',
                            description: 'Filter by log level (read action only)',
                            enum: ['ERROR', 'WARN', 'INFO', 'DEBUG', 'TRACE', 'ALL'],
                            default: 'ALL'
                        },
                        // For search action
                        pattern: {
                            type: 'string',
                            description: 'Search pattern - supports regex (search action only)'
                        },
                        maxResults: {
                            type: 'number',
                            description: 'Maximum number of search results (search action only)',
                            default: 20,
                            minimum: 1,
                            maximum: 100
                        },
                        contextLines: {
                            type: 'number',
                            description: 'Context lines around each match (search action only)',
                            default: 2,
                            minimum: 0,
                            maximum: 10
                        }
                    },
                    required: ['action']
                }
            },
            {
                name: 'debug_system',
                description: 'SYSTEM INFORMATION: Get editor version, project details, memory usage, and performance stats. Use this for environment debugging and system monitoring.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        action: {
                            type: 'string',
                            enum: ['editor_info', 'performance'],
                            description: 'Action: "editor_info" = get editor and project information | "performance" = get performance statistics'
                        }
                    },
                    required: ['action']
                }
            }
            // NOTE: Node tree functionality moved to node-tools.ts as it's more appropriate there
        ];
    }
    async execute(toolName, args) {
        switch (toolName) {
            case 'debug_console':
                return await this.handleDebugConsole(args);
            case 'debug_logs':
                return await this.handleDebugLogs(args);
            case 'debug_system':
                return await this.handleDebugSystem(args);
            // Backward compatibility
            case 'get_console_logs':
                return await this.getConsoleLogs(args.limit, args.filter);
            case 'clear_console':
                return await this.clearConsole();
            case 'get_project_logs':
                return await this.getProjectLogs(args.lines, args.filterKeyword, args.logLevel);
            case 'get_log_file_info':
                return await this.getLogFileInfo();
            case 'search_project_logs':
                return await this.searchProjectLogs(args.pattern, args.maxResults, args.contextLines);
            case 'get_editor_info':
                return await this.getEditorInfo();
            case 'get_performance_stats':
                return await this.getPerformanceStats();
            case 'get_node_tree':
                return { success: false, error: 'Node tree functionality moved to node-tools.ts. Use node_query with action "tree" instead.' };
            // COMMENTED OUT - APIs don't exist
            // case 'execute_script':
            //     return { success: false, error: 'Script execution APIs not available in current Cocos Creator MCP implementation' };
            // case 'validate_scene':
            //     return { success: false, error: 'Scene validation APIs not available in current Cocos Creator MCP implementation' };
            default:
                throw new Error(`Unknown tool: ${toolName}`);
        }
    }
    // New integrated handlers
    async handleDebugConsole(args) {
        const { action } = args;
        switch (action) {
            case 'get_logs':
                return await this.getConsoleLogs(args.limit, args.filter);
            case 'clear':
                return await this.clearConsole();
            default:
                return { success: false, error: `Unknown debug console action: ${action}` };
        }
    }
    async handleDebugLogs(args) {
        const { action } = args;
        switch (action) {
            case 'read':
                return await this.getProjectLogs(args.lines, args.filterKeyword, args.logLevel);
            case 'search':
                return await this.searchProjectLogs(args.pattern, args.maxResults, args.contextLines);
            case 'info':
                return await this.getLogFileInfo();
            default:
                return { success: false, error: `Unknown debug logs action: ${action}` };
        }
    }
    async handleDebugSystem(args) {
        const { action } = args;
        switch (action) {
            case 'editor_info':
                return await this.getEditorInfo();
            case 'performance':
                return await this.getPerformanceStats();
            default:
                return { success: false, error: `Unknown debug system action: ${action}` };
        }
    }
    // Read only when requested. Never patch the editor's global console.
    async getConsoleLogs(limit = 100, filter = 'all') {
        const file = this.findLogFilePath();
        if (!file)
            return { success: true, data: { total: 0, returned: 0, logs: [] } };
        try {
            const fd = await fs.promises.open(file, 'r');
            let lines;
            try {
                const { ino, size } = await fd.stat();
                const cleared = this.clearedAt;
                const offset = cleared && cleared.inode === ino && cleared.offset <= size ? cleared.offset : 0;
                const start = Math.max(offset, size - 1024 * 1024);
                if (start === size)
                    return { success: true, data: { total: 0, returned: 0, logs: [] } };
                // Keep discarded bytes out of the returned text, including the line crossing
                // a clear or size boundary. Only pass the key-block state into the scrubber.
                const context = Math.max(0, start - 1);
                const buffer = Buffer.alloc(size - context);
                const { bytesRead } = await fd.read(buffer, 0, buffer.length, context);
                const data = buffer.subarray(0, bytesRead);
                const first = start === 0 ? 0 : data.indexOf(10) + 1;
                if (start && !first)
                    return { success: true, data: { total: 0, returned: 0, logs: [] } };
                const insideKey = await this.insideKeyAt(fd, context + first);
                lines = (0, privacy_1.redactLog)(data.subarray(first).toString('utf8'), insideKey).split(/\r?\n/);
            }
            finally {
                await fd.close();
            }
            const logs = lines.filter(line => line.trim()).map(line => {
                var _a;
                const level = (_a = line.match(/\b(ERROR|WARN(?:ING)?|INFO|LOG|DEBUG)\b/i)) === null || _a === void 0 ? void 0 : _a[1].toLowerCase();
                const type = level === 'warning' ? 'warn' : level || 'log';
                return { type, message: line };
            }).filter(log => filter === 'all' || log.type === filter);
            const recent = logs.slice(-Math.max(1, Math.min(1000, limit || 100)));
            return { success: true, data: { total: logs.length, returned: recent.length, logs: recent } };
        }
        catch (_a) {
            return { success: false, error: 'Unable to read the current project log.' };
        }
    }
    // An unfinished block may begin far before the visible tail. Scan backwards
    // in fixed-size chunks, overlapping enough bytes to recognize a split marker.
    async insideKeyAt(fd, end) {
        if (!end)
            return false;
        const chunk = Buffer.alloc(64 * 1024);
        while (end > 0) {
            const start = Math.max(0, end - chunk.length);
            const { bytesRead } = await fd.read(chunk, 0, end - start, start);
            if (bytesRead !== end - start)
                throw new Error('Log changed while reading');
            const data = chunk.subarray(0, bytesRead);
            if (data.includes('-----')) {
                const last = (0, privacy_1.lastKeyMarker)(data.toString('latin1'));
                if (last)
                    return last === 'BEGIN';
            }
            if (start === 0)
                break;
            end = start + 128;
        }
        return false;
    }
    async clearConsole() {
        try {
            Editor.Message.send('console', 'clear');
            const file = this.findLogFilePath();
            if (file) {
                const { ino, size } = fs.statSync(file);
                this.clearedAt = { inode: ino, offset: size };
            }
            return { success: true, message: 'Console cleared.' };
        }
        catch (_a) {
            return { success: false, error: 'Could not clear the editor console.' };
        }
    }
    readProjectCreatorVersion() {
        var _a;
        try {
            const pkgPath = path.join(Editor.Project.path, 'package.json');
            if (fs.existsSync(pkgPath)) {
                const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
                return ((_a = pkg === null || pkg === void 0 ? void 0 : pkg.creator) === null || _a === void 0 ? void 0 : _a.version) || null;
            }
        }
        catch (_b) { }
        return null;
    }
    async getEditorInfo() {
        var _a, _b, _c;
        const creatorVer = this.readProjectCreatorVersion();
        const info = {
            editor: {
                version: ((_a = Editor.App) === null || _a === void 0 ? void 0 : _a.version) || ((_b = Editor.versions) === null || _b === void 0 ? void 0 : _b.editor) || creatorVer || 'Unknown',
                cocosVersion: ((_c = Editor.versions) === null || _c === void 0 ? void 0 : _c.cocos) || creatorVer || 'Unknown',
                platform: process.platform,
                arch: process.arch,
                nodeVersion: process.version
            },
            project: {
                name: Editor.Project.name,
            },
            memory: process.memoryUsage(),
            uptime: process.uptime()
        };
        return {
            success: true,
            message: '✅ Editor information retrieved',
            data: info
        };
    }
    async getPerformanceStats() {
        try {
            const stats = await Editor.Message.request('scene', 'query-performance');
            return {
                success: true,
                message: '✅ Performance statistics retrieved',
                data: {
                    nodeCount: stats.nodeCount || 0,
                    componentCount: stats.componentCount || 0,
                    drawCalls: stats.drawCalls || 0,
                    triangles: stats.triangles || 0,
                    memory: stats.memory || {}
                }
            };
        }
        catch (_a) {
            return {
                success: true,
                message: '⚠️ Performance stats not available in edit mode',
                data: {
                    message: 'Performance statistics are only available during runtime/preview mode'
                }
            };
        }
    }
    async getProjectLogs(lines = 100, filterKeyword, logLevel = 'ALL') {
        try {
            const logFilePath = this.findLogFilePath();
            if (!logFilePath) {
                return {
                    success: false,
                    error: 'Project log file not found. Make sure the project is properly initialized.'
                };
            }
            const logContent = (0, privacy_1.redactLog)(fs.readFileSync(logFilePath, 'utf8'));
            const logLines = logContent.split('\n').filter(line => line.trim() !== '');
            const recentLines = logLines.slice(-lines);
            let filteredLines = recentLines;
            if (logLevel !== 'ALL') {
                filteredLines = filteredLines.filter(line => line.includes(`[${logLevel}]`) || line.includes(logLevel.toLowerCase()));
            }
            if (filterKeyword) {
                filteredLines = filteredLines.filter(line => line.toLowerCase().includes(filterKeyword.toLowerCase()));
            }
            return {
                success: true,
                message: `✅ Retrieved ${filteredLines.length} log entries`,
                data: {
                    totalLines: logLines.length,
                    requestedLines: lines,
                    filteredLines: filteredLines.length,
                    logLevel: logLevel,
                    filterKeyword: filterKeyword || null,
                    logs: filteredLines,
                    logFilePath: 'temp/logs/project.log'
                }
            };
        }
        catch (_a) {
            return {
                success: false,
                error: 'Failed to read project logs.'
            };
        }
    }
    async getLogFileInfo() {
        try {
            const logFilePath = this.findLogFilePath();
            if (!logFilePath) {
                return {
                    success: false,
                    error: 'Project log file not found. Make sure the project is properly initialized.'
                };
            }
            const stats = fs.statSync(logFilePath);
            const logContent = (0, privacy_1.redactLog)(fs.readFileSync(logFilePath, 'utf8'));
            const lineCount = logContent.split('\n').filter(line => line.trim() !== '').length;
            return {
                success: true,
                message: '✅ Log file information retrieved',
                data: {
                    filePath: 'temp/logs/project.log',
                    fileSize: stats.size,
                    fileSizeFormatted: this.formatFileSize(stats.size),
                    lastModified: stats.mtime.toISOString(),
                    lineCount: lineCount,
                    created: stats.birthtime.toISOString(),
                    accessible: true
                }
            };
        }
        catch (_a) {
            return {
                success: false,
                error: 'Failed to get log file info.'
            };
        }
    }
    async searchProjectLogs(pattern, maxResults = 20, contextLines = 2) {
        try {
            const logFilePath = this.findLogFilePath();
            if (!logFilePath) {
                return {
                    success: false,
                    error: 'Project log file not found. Make sure the project is properly initialized.'
                };
            }
            const logContent = (0, privacy_1.redactLog)(fs.readFileSync(logFilePath, 'utf8'));
            const logLines = logContent.split('\n');
            let regex;
            try {
                regex = new RegExp(pattern, 'gi');
            }
            catch (_a) {
                regex = new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
            }
            const matches = [];
            let resultCount = 0;
            for (let i = 0; i < logLines.length && resultCount < maxResults; i++) {
                const line = logLines[i];
                if (regex.test(line)) {
                    const contextStart = Math.max(0, i - contextLines);
                    const contextEnd = Math.min(logLines.length - 1, i + contextLines);
                    const contextLinesArray = [];
                    for (let j = contextStart; j <= contextEnd; j++) {
                        contextLinesArray.push({
                            lineNumber: j + 1,
                            content: logLines[j],
                            isMatch: j === i
                        });
                    }
                    matches.push({
                        lineNumber: i + 1,
                        matchedLine: line,
                        context: contextLinesArray
                    });
                    resultCount++;
                    regex.lastIndex = 0;
                }
            }
            return {
                success: true,
                message: `✅ Found ${matches.length} matches for pattern "${pattern}"`,
                data: {
                    pattern: pattern,
                    totalMatches: matches.length,
                    maxResults: maxResults,
                    contextLines: contextLines,
                    logFilePath: 'temp/logs/project.log',
                    matches: matches
                }
            };
        }
        catch (_b) {
            return {
                success: false,
                error: 'Failed to search project logs.'
            };
        }
    }
    // Helper methods
    findLogFilePath() {
        var _a;
        const project = (_a = Editor.Project) === null || _a === void 0 ? void 0 : _a.path;
        if (!project)
            return null;
        const file = path.join(project, 'temp', 'logs', 'project.log');
        return fs.existsSync(file) ? file : null;
    }
    formatFileSize(bytes) {
        const units = ['B', 'KB', 'MB', 'GB'];
        let size = bytes;
        let unitIndex = 0;
        while (size >= 1024 && unitIndex < units.length - 1) {
            size /= 1024;
            unitIndex++;
        }
        return `${size.toFixed(2)} ${units[unitIndex]}`;
    }
}
exports.DebugTools = DebugTools;
