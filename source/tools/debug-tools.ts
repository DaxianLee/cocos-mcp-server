import { ToolDefinition, ToolResponse, ToolExecutor } from '../types';
import * as fs from 'fs';
import * as path from 'path';
import { lastKeyMarker, redactLog } from './cocos/utils/privacy';

declare const Editor: any;

export class DebugTools implements ToolExecutor {
    private clearedAt?: { inode: number; offset: number };

    getTools(): ToolDefinition[] {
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

    async execute(toolName: string, args: any): Promise<ToolResponse> {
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
    private async handleDebugConsole(args: any): Promise<ToolResponse> {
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

    private async handleDebugLogs(args: any): Promise<ToolResponse> {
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

    private async handleDebugSystem(args: any): Promise<ToolResponse> {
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
    private async getConsoleLogs(limit: number = 100, filter: string = 'all'): Promise<ToolResponse> {
        const file = this.findLogFilePath();
        if (!file) return { success: true, data: { total: 0, returned: 0, logs: [] } };
        try {
            const fd = await fs.promises.open(file, 'r');
            let lines: string[];
            try {
                const { ino, size } = await fd.stat();
                const cleared = this.clearedAt;
                const offset = cleared && cleared.inode === ino && cleared.offset <= size ? cleared.offset : 0;
                const start = Math.max(offset, size - 1024 * 1024);
                if (start === size) return { success: true, data: { total: 0, returned: 0, logs: [] } };
                // Keep discarded bytes out of the returned text, including the line crossing
                // a clear or size boundary. Only pass the key-block state into the scrubber.
                const context = Math.max(0, start - 1);
                const buffer = Buffer.alloc(size - context);
                const { bytesRead } = await fd.read(buffer, 0, buffer.length, context);
                const data = buffer.subarray(0, bytesRead);
                const first = start === 0 ? 0 : data.indexOf(10) + 1;
                if (start && !first) return { success: true, data: { total: 0, returned: 0, logs: [] } };
                const insideKey = await this.insideKeyAt(fd, context + first);
                lines = redactLog(data.subarray(first).toString('utf8'), insideKey).split(/\r?\n/);
            } finally { await fd.close(); }
            const logs = lines.filter(line => line.trim()).map(line => {
                const level = line.match(/\b(ERROR|WARN(?:ING)?|INFO|LOG|DEBUG)\b/i)?.[1].toLowerCase();
                const type = level === 'warning' ? 'warn' : level || 'log';
                return { type, message: line };
            }).filter(log => filter === 'all' || log.type === filter);
            const recent = logs.slice(-Math.max(1, Math.min(1000, limit || 100)));
            return { success: true, data: { total: logs.length, returned: recent.length, logs: recent } };
        } catch {
            return { success: false, error: 'Unable to read the current project log.' };
        }
    }

    // An unfinished block may begin far before the visible tail. Scan backwards
    // in fixed-size chunks, overlapping enough bytes to recognize a split marker.
    private async insideKeyAt(fd: fs.promises.FileHandle, end: number): Promise<boolean> {
        if (!end) return false;
        const chunk = Buffer.alloc(64 * 1024);
        while (end > 0) {
            const start = Math.max(0, end - chunk.length);
            const { bytesRead } = await fd.read(chunk, 0, end - start, start);
            if (bytesRead !== end - start) throw new Error('Log changed while reading');
            const data = chunk.subarray(0, bytesRead);
            if (data.includes('-----')) {
                const last = lastKeyMarker(data.toString('latin1'));
                if (last) return last === 'BEGIN';
            }
            if (start === 0) break;
            end = start + 128;
        }
        return false;
    }

    private async clearConsole(): Promise<ToolResponse> {
        try {
            Editor.Message.send('console', 'clear');
            const file = this.findLogFilePath();
            if (file) {
                const { ino, size } = fs.statSync(file);
                this.clearedAt = { inode: ino, offset: size };
            }
            return { success: true, message: 'Console cleared.' };
        } catch {
            return { success: false, error: 'Could not clear the editor console.' };
        }
    }

    private readProjectCreatorVersion(): string | null {
        try {
            const pkgPath = path.join(Editor.Project.path, 'package.json');
            if (fs.existsSync(pkgPath)) {
                const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
                return pkg?.creator?.version || null;
            }
        } catch {}
        return null;
    }

    private async getEditorInfo(): Promise<ToolResponse> {
        const creatorVer = this.readProjectCreatorVersion();
        const info = {
            editor: {
                version: Editor.App?.version || Editor.versions?.editor || creatorVer || 'Unknown',
                cocosVersion: Editor.versions?.cocos || creatorVer || 'Unknown',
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

    private async getPerformanceStats(): Promise<ToolResponse> {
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
        } catch {
            return {
                success: true,
                message: '⚠️ Performance stats not available in edit mode',
                data: {
                    message: 'Performance statistics are only available during runtime/preview mode'
                }
            };
        }
    }

    private async getProjectLogs(lines: number = 100, filterKeyword?: string, logLevel: string = 'ALL'): Promise<ToolResponse> {
        try {
            const logFilePath = this.findLogFilePath();

            if (!logFilePath) {
                return {
                    success: false,
                    error: 'Project log file not found. Make sure the project is properly initialized.'
                };
            }

            const logContent = redactLog(fs.readFileSync(logFilePath, 'utf8'));
            const logLines = logContent.split('\n').filter(line => line.trim() !== '');

            const recentLines = logLines.slice(-lines);
            let filteredLines = recentLines;

            if (logLevel !== 'ALL') {
                filteredLines = filteredLines.filter(line =>
                    line.includes(`[${logLevel}]`) || line.includes(logLevel.toLowerCase())
                );
            }

            if (filterKeyword) {
                filteredLines = filteredLines.filter(line =>
                    line.toLowerCase().includes(filterKeyword.toLowerCase())
                );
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
        } catch {
            return {
                success: false,
                error: 'Failed to read project logs.'
            };
        }
    }

    private async getLogFileInfo(): Promise<ToolResponse> {
        try {
            const logFilePath = this.findLogFilePath();

            if (!logFilePath) {
                return {
                    success: false,
                    error: 'Project log file not found. Make sure the project is properly initialized.'
                };
            }

            const stats = fs.statSync(logFilePath);
            const logContent = redactLog(fs.readFileSync(logFilePath, 'utf8'));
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
        } catch {
            return {
                success: false,
                error: 'Failed to get log file info.'
            };
        }
    }

    private async searchProjectLogs(pattern: string, maxResults: number = 20, contextLines: number = 2): Promise<ToolResponse> {
        try {
            const logFilePath = this.findLogFilePath();

            if (!logFilePath) {
                return {
                    success: false,
                    error: 'Project log file not found. Make sure the project is properly initialized.'
                };
            }

            const logContent = redactLog(fs.readFileSync(logFilePath, 'utf8'));
            const logLines = logContent.split('\n');

            let regex: RegExp;
            try {
                regex = new RegExp(pattern, 'gi');
            } catch {
                regex = new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
            }

            const matches: any[] = [];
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
        } catch {
            return {
                success: false,
                error: 'Failed to search project logs.'
            };
        }
    }

    // Helper methods
    private findLogFilePath(): string | null {
        const project = Editor.Project?.path;
        if (!project) return null;
        const file = path.join(project, 'temp', 'logs', 'project.log');
        return fs.existsSync(file) ? file : null;
    }

    private formatFileSize(bytes: number): string {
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
