"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.editorGuide = void 0;
exports.editorGuide = {
    desc: 'Editor operations: project info, build, preview, console logs, preferences, server status',
    actions: {
        // Project
        project_info: {
            desc: 'Get project info (name, path, engine version)',
            returns: 'Project name, path, engine version, settings',
            example: { input: { action: 'project_info' } }
        },
        project_settings: {
            desc: 'Get project settings by category',
            params: {
                category: { type: 'string', desc: 'Settings category (e.g. "general", "physics")' }
            },
            returns: 'Settings object for category',
            example: { input: { action: 'project_settings', category: 'general' } }
        },
        run: {
            desc: 'Run/preview the project',
            example: { input: { action: 'run' } }
        },
        build: {
            desc: 'Build the project',
            params: {
                platform: { type: 'string', desc: 'Build platform (e.g. "web-mobile", "android")' }
            },
            example: { input: { action: 'build', platform: 'web-mobile' } }
        },
        build_settings: {
            desc: 'Get current build settings',
            returns: 'Build configuration',
            example: { input: { action: 'build_settings' } }
        },
        open_build_panel: {
            desc: 'Open the Build panel in editor',
            example: { input: { action: 'open_build_panel' } }
        },
        builder_status: {
            desc: 'Check builder/compile status',
            returns: 'Builder status info',
            example: { input: { action: 'builder_status' } }
        },
        start_preview: {
            desc: 'Start Game View in the current editor. Creator manages the preview HTTP server.',
            params: {
                port: { type: 'number', desc: 'Optional expected Creator preview port' }
            },
            example: { input: { action: 'start_preview' } }
        },
        stop_preview: {
            desc: 'Stop Game View in the current editor.',
            example: { input: { action: 'stop_preview' } }
        },
        // Debug
        console_logs: {
            desc: 'Read recent console entries from the current project log on demand',
            params: {
                limit: { type: 'number', desc: 'Max entries to return' },
                logType: { type: 'string', desc: 'Filter: "log", "warn", or "error"' }
            },
            returns: 'Array of log entries',
            example: { input: { action: 'console_logs', limit: 20, logType: 'error' } }
        },
        console_clear: {
            desc: 'Clear console logs',
            example: { input: { action: 'console_clear' } }
        },
        log_read: {
            desc: 'Read editor log file',
            params: {
                lines: { type: 'number', desc: 'Number of lines to read' },
                keyword: { type: 'string', desc: 'Filter by keyword' },
                logType: { type: 'string', desc: 'Log type filter' }
            },
            returns: 'Log file content',
            example: { input: { action: 'log_read', lines: 50, keyword: 'ERROR' } }
        },
        log_search: {
            desc: 'Search logs by keyword',
            params: {
                keyword: { type: 'string', req: true, desc: 'Search keyword' }
            },
            returns: 'Matching log entries',
            example: { input: { action: 'log_search', keyword: 'TypeError' } }
        },
        log_info: {
            desc: 'Get log file info (path, size)',
            returns: 'Log file metadata',
            example: { input: { action: 'log_info' } }
        },
        mcp_log_read: {
            desc: 'Read the current session’s MCP log (up to 500 entries)',
            params: {
                lines: { type: 'number', desc: 'Number of lines' },
                keyword: { type: 'string', desc: 'Filter keyword' }
            },
            example: { input: { action: 'mcp_log_read', lines: 30 } }
        },
        mcp_log_clear: {
            desc: 'Clear MCP server log',
            example: { input: { action: 'mcp_log_clear' } }
        },
        editor_info: {
            desc: 'Get editor info (version, platform, language)',
            returns: 'Editor version, platform, language',
            example: { input: { action: 'editor_info' } }
        },
        performance: {
            desc: 'Get editor performance metrics',
            returns: 'Memory, CPU, and timing info',
            example: { input: { action: 'performance' } }
        },
        // Preferences
        pref_open: {
            desc: 'Open Preferences panel',
            params: {
                tab: { type: 'string', desc: 'Tab to open' }
            },
            example: { input: { action: 'pref_open', tab: 'general' } }
        },
        pref_get: {
            desc: 'Get preference value',
            params: {
                category: { type: 'string', req: true, desc: 'Registered package name, e.g. console or preview' },
                scope: { type: 'string', desc: 'local for this project or global for all projects' },
                path: { type: 'string', desc: 'Config path within category' }
            },
            returns: 'Preference value',
            example: { input: { action: 'pref_get', category: 'console', path: 'panel.displayDate', scope: 'local' } }
        },
        pref_set: {
            desc: 'Set preference value',
            params: {
                category: { type: 'string', req: true, desc: 'Registered package name, e.g. console or preview' },
                scope: { type: 'string', desc: 'local for this project or global for all projects' },
                path: { type: 'string', req: true, desc: 'Config path' },
                value: { type: 'any', req: true, desc: 'Value to set' }
            },
            example: { input: { action: 'pref_set', category: 'console', path: 'panel.displayDate', value: true, scope: 'local' } }
        },
        pref_reset: {
            desc: 'Reset preference category to defaults',
            params: {
                category: { type: 'string', req: true, desc: 'Category to reset' },
                scope: { type: 'string', desc: 'local for this project or global for all projects' }
            },
            example: { input: { action: 'pref_reset', category: 'console', scope: 'local' } }
        },
        pref_all: {
            desc: 'Get all preferences',
            returns: 'All preference categories and values',
            example: { input: { action: 'pref_all' } }
        },
        pref_categories: {
            desc: 'List available preference categories',
            returns: 'Array of category names',
            example: { input: { action: 'pref_categories' } }
        },
        pref_search: {
            desc: 'Search preferences by keyword',
            params: {
                query: { type: 'string', req: true, desc: 'Search query' }
            },
            returns: 'Matching preference entries',
            example: { input: { action: 'pref_search', query: 'font' } }
        },
        pref_export: {
            desc: 'Export all preferences as JSON',
            returns: 'Full preferences JSON',
            example: { input: { action: 'pref_export' } }
        },
        // Server
        server_ips: {
            desc: 'Get server IP addresses',
            returns: 'Array of IP addresses',
            example: { input: { action: 'server_ips' } }
        },
        server_port: {
            desc: 'Get MCP server port',
            returns: 'Port number',
            example: { input: { action: 'server_port' } }
        },
        server_status: {
            desc: 'Get MCP server status',
            returns: 'Server running state and info',
            example: { input: { action: 'server_status' } }
        },
        server_test: {
            desc: 'Test server connectivity',
            params: {
                timeout: { type: 'number', desc: 'Timeout in ms' }
            },
            returns: 'Connection test result',
            example: { input: { action: 'server_test', timeout: 5000 } }
        },
        server_interfaces: {
            desc: 'List network interfaces',
            returns: 'Network interface details',
            example: { input: { action: 'server_interfaces' } }
        },
        // Editor window
        reload: {
            desc: 'Reload editor window (equivalent to Developer → 重新加载)',
            example: { input: { action: 'reload' } }
        }
    }
};
