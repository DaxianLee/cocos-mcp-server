import * as http from 'http';
import * as url from 'url';
import * as path from 'path';
import * as fs from 'fs';
import { MCPServerSettings, ServerStatus, ToolDefinition } from './types';
import { fixCommonJsonIssues } from './utils/json-utils';
import { SceneTools } from './tools/scene-tools';
import { NodeTools } from './tools/node-tools';
import { ComponentTools } from './tools/component-tools';
import { PrefabTools } from './tools/prefab-tools';
import { ProjectTools } from './tools/project-tools';
import { DebugTools } from './tools/debug-tools';
import { PreferencesTools } from './tools/preferences-tools';
import { ServerTools } from './tools/server-tools';
import { BroadcastTools } from './tools/broadcast-tools';
import { SceneViewTools } from './tools/scene-view-tools';
import { ReferenceImageTools } from './tools/reference-image-tools';
import { AssetAdvancedTools } from './tools/asset-advanced-tools';
import { ValidationTools } from './tools/validation-tools';
import { BatchTools } from './tools/batch-tools';

export class MCPServer {
    private settings: MCPServerSettings;
    private httpServer: http.Server | null = null;
    private tools: Record<string, any> = {};
    private toolsList: ToolDefinition[] = [];
    private enabledTools: any[] = []; // 存储启用的工具列表
    // A4: 内部短名 -> {category, method} 的索引，懒加载构建；initializeTools() 重新赋值 this.tools 时需置空以便重建
    private innerToolIndex: Map<string, { category: string; method: string }> | null = null;

    constructor(settings: MCPServerSettings) {
        this.settings = settings;
        this.initializeTools();
    }

    private getVersion(): string {
        try {
            const pkgPath = path.join(__dirname, '..', 'package.json');
            const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
            return pkg.version || '0.0.0';
        } catch {
            return '0.0.0';
        }
    }

    private initializeTools(): void {
        try {
            console.log('[MCPServer] Initializing tools...');
            this.tools.scene = new SceneTools();
            this.tools.node = new NodeTools();
            this.tools.component = new ComponentTools();
            this.tools.prefab = new PrefabTools();
            this.tools.project = new ProjectTools();
            this.tools.debug = new DebugTools();
            this.tools.preferences = new PreferencesTools();
            this.tools.server = new ServerTools();
            this.tools.broadcast = new BroadcastTools();
            this.tools.sceneView = new SceneViewTools();
            this.tools.referenceImage = new ReferenceImageTools();
            this.tools.assetAdvanced = new AssetAdvancedTools();
            this.tools.validation = new ValidationTools();
            const batch = new BatchTools();
            batch.setRunner((name, args) => this.executeToolCall(name, args));
            this.tools.batch = batch;
            this.innerToolIndex = null; // 工具集重建，内部短名索引需要重新构建
            console.log('[MCPServer] Tools initialized successfully');
        } catch (error) {
            console.error('[MCPServer] Error initializing tools:', error);
            throw error;
        }
    }

    public async start(): Promise<void> {
        if (this.httpServer) {
            console.log('[MCPServer] Server is already running');
            return;
        }

        try {
            console.log(`[MCPServer] Starting HTTP server on port ${this.settings.port}...`);
            this.httpServer = http.createServer(this.handleHttpRequest.bind(this));

            await new Promise<void>((resolve, reject) => {
                this.httpServer!.listen(this.settings.port, '127.0.0.1', () => {
                    console.log(`[MCPServer] ✅ HTTP server started successfully on http://127.0.0.1:${this.settings.port}`);
                    console.log(`[MCPServer] Health check: http://127.0.0.1:${this.settings.port}/health`);
                    console.log(`[MCPServer] MCP endpoint: http://127.0.0.1:${this.settings.port}/mcp`);
                    resolve();
                });
                this.httpServer!.on('error', (err: any) => {
                    console.error('[MCPServer] ❌ Failed to start server:', err);
                    if (err.code === 'EADDRINUSE') {
                        console.error(`[MCPServer] Port ${this.settings.port} is already in use. Please change the port in settings.`);
                    }
                    // A5: listen 失败时清空 httpServer，否则 getStatus() 误报 running:true，之后的 start() 也会直接 return
                    this.httpServer = null;
                    reject(err);
                });
            });

            this.setupTools();
            console.log('[MCPServer] 🚀 MCP Server is ready for connections');
        } catch (error) {
            console.error('[MCPServer] ❌ Failed to start server:', error);
            throw error;
        }
    }

    private setupTools(): void {
        this.toolsList = [];
        
        // 如果没有启用工具配置，返回所有工具
        if (!this.enabledTools || this.enabledTools.length === 0) {
            for (const [category, toolSet] of Object.entries(this.tools)) {
                const tools = toolSet.getTools();
                for (const tool of tools) {
                    this.toolsList.push({
                        name: `${category}_${tool.name}`,
                        description: tool.description,
                        inputSchema: tool.inputSchema
                    });
                }
            }
        } else {
            // 根据启用的工具配置过滤
            const enabledToolNames = new Set(this.enabledTools.map(tool => `${tool.category}_${tool.name}`));
            
            for (const [category, toolSet] of Object.entries(this.tools)) {
                const tools = toolSet.getTools();
                for (const tool of tools) {
                    const toolName = `${category}_${tool.name}`;
                    if (enabledToolNames.has(toolName)) {
                        this.toolsList.push({
                            name: toolName,
                            description: tool.description,
                            inputSchema: tool.inputSchema
                        });
                    }
                }
            }
        }
        
        console.log(`[MCPServer] Setup tools: ${this.toolsList.length} tools available`);
    }

    // A4: 从 this.tools 构建一次性的内部短名索引（工具类自身 name: 字段，未加 category 前缀）。
    // 懒加载 + 缓存，initializeTools() 会把 innerToolIndex 置空以触发重建。
    private getInnerToolIndex(): Map<string, { category: string; method: string }> {
        if (!this.innerToolIndex) {
            const index = new Map<string, { category: string; method: string }>();
            for (const [category, toolSet] of Object.entries(this.tools)) {
                for (const tool of toolSet.getTools()) {
                    // 内部短名在所有工具间唯一（已验证），首次出现的注册优先
                    if (!index.has(tool.name)) {
                        index.set(tool.name, { category, method: tool.name });
                    }
                }
            }
            this.innerToolIndex = index;
        }
        return this.innerToolIndex;
    }

    // A3: enabledTools 非空时校验 wireName 是否在启用列表中；空列表=放行所有（保留既有行为）
    private checkToolEnabled(wireName: string): void {
        if (!this.enabledTools || this.enabledTools.length === 0) {
            return;
        }
        const enabledToolNames = new Set(this.enabledTools.map(tool => `${tool.category}_${tool.name}`));
        if (!enabledToolNames.has(wireName)) {
            throw new Error(`Tool ${wireName} is disabled`);
        }
    }

    // Reject an unknown `action` up front and list the valid ones, so a client that
    // guessed a name ("get_all" vs "list") sees the real options instead of a bare error.
    private assertValidAction(toolSchema: any, wireName: string, args: any): void {
        const allowed: string[] | undefined = toolSchema?.properties?.action?.enum;
        if (!allowed || !Array.isArray(allowed)) {
            return;
        }
        const action = args?.action;
        if (action === undefined || action === null || action === '') {
            throw new Error(`Tool ${wireName} requires "action". Valid actions: ${allowed.join(', ')}`);
        }
        if (!allowed.includes(action)) {
            throw new Error(`Unknown action "${action}" for ${wireName}. Valid actions: ${allowed.join(', ')}`);
        }
    }

    public async executeToolCall(toolName: string, args: any): Promise<any> {
        const parts = toolName.split('_');
        const category = parts[0];
        const toolMethodName = parts.slice(1).join('_');

        // (1) 现有解析：按第一个下划线切分，category 必须存在且其 getTools() 包含该方法名
        const direct = this.tools[category]?.getTools().find((t: any) => t.name === toolMethodName);
        if (direct) {
            this.checkToolEnabled(toolName);
            this.assertValidAction(direct.inputSchema, toolName, args);
            return await this.tools[category].execute(toolMethodName, args);
        }

        // (2) 否则把整串当作工具类内部短名查找（AI 常按工具描述里的短名调用，而非双前缀的 wire name）
        const innerMatch = this.getInnerToolIndex().get(toolName);
        if (innerMatch) {
            const wireName = `${innerMatch.category}_${innerMatch.method}`;
            this.checkToolEnabled(wireName);
            const inner = this.tools[innerMatch.category].getTools().find((t: any) => t.name === innerMatch.method);
            this.assertValidAction(inner?.inputSchema, wireName, args);
            return await this.tools[innerMatch.category].execute(innerMatch.method, args);
        }

        // (3) 两者都未命中
        throw new Error(`Tool ${toolName} not found`);
    }

    public getAvailableTools(): ToolDefinition[] {
        return this.toolsList;
    }

    public updateEnabledTools(enabledTools: any[]): void {
        console.log(`[MCPServer] Updating enabled tools: ${enabledTools.length} tools`);
        this.enabledTools = enabledTools;
        this.setupTools(); // 重新设置工具列表
    }

    public getSettings(): MCPServerSettings {
        return this.settings;
    }

    private async handleHttpRequest(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
        const parsedUrl = url.parse(req.url || '', true);
        const pathname = parsedUrl.pathname;
        
        // Set CORS headers
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
        res.setHeader('Content-Type', 'application/json');
        
        if (req.method === 'OPTIONS') {
            res.writeHead(200);
            res.end();
            return;
        }
        
        try {
            if (pathname === '/mcp' && req.method === 'POST') {
                await this.handleMCPRequest(req, res);
            } else if (pathname === '/health' && req.method === 'GET') {
                res.writeHead(200);
                res.end(JSON.stringify({ status: 'ok', tools: this.toolsList.length }));
            } else if (pathname?.startsWith('/api/') && req.method === 'POST') {
                await this.handleSimpleAPIRequest(req, res, pathname);
            } else if (pathname === '/api/tools' && req.method === 'GET') {
                res.writeHead(200);
                res.end(JSON.stringify({ tools: this.getSimplifiedToolsList() }));
            } else {
                res.writeHead(404);
                res.end(JSON.stringify({ error: 'Not found' }));
            }
        } catch (error) {
            console.error('HTTP request error:', error);
            res.writeHead(500);
            res.end(JSON.stringify({ error: 'Internal server error' }));
        }
    }
    
    private async handleMCPRequest(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
        // A2: 按 Buffer 累积后一次性 decode，避免多字节 UTF-8 字符被 TCP 分片切断导致乱码
        const chunks: Buffer[] = [];

        req.on('data', (chunk) => {
            chunks.push(chunk);
        });

        req.on('error', (err) => {
            console.error('Error reading MCP request body:', err);
            res.writeHead(400);
            res.end(JSON.stringify({ error: 'Request stream error' }));
        });

        req.on('end', async () => {
            const body = Buffer.concat(chunks).toString('utf8');
            try {
                // Enhanced JSON parsing with better error handling
                let message;
                try {
                    message = JSON.parse(body);
                } catch (parseError: any) {
                    // Try to fix common JSON issues
                    const fixedBody = fixCommonJsonIssues(body);
                    try {
                        message = JSON.parse(fixedBody);
                        console.log('[MCPServer] Fixed JSON parsing issue');
                    } catch (secondError) {
                        throw new Error(`JSON parsing failed: ${parseError.message}. Original body: ${body.substring(0, 500)}...`);
                    }
                }
                
                const response = await this.handleMessage(message);
                // JSON-RPC notifications (no `id`) must not receive a response body.
                // 规范要求：通知（无 id）不能返回响应体
                if (response === null) {
                    res.writeHead(202);
                    res.end();
                    return;
                }
                res.writeHead(200);
                res.end(JSON.stringify(response));
            } catch (error: any) {
                console.error('Error handling MCP request:', error);
                res.writeHead(400);
                res.end(JSON.stringify({
                    jsonrpc: '2.0',
                    id: null,
                    error: {
                        code: -32700,
                        message: `Parse error: ${error.message}`
                    }
                }));
            }
        });
    }

    private async handleMessage(message: any): Promise<any> {
        const { id, method, params } = message;

        // A JSON-RPC notification has no `id`. Per spec the server must act on it
        // but send nothing back. Returning null tells the caller to reply 202 empty.
        // 通知（无 id）：处理但不返回响应
        const isNotification = id === undefined || id === null;

        try {
            let result: any;

            switch (method) {
                case 'tools/list':
                    result = { tools: this.getAvailableTools() };
                    break;
                case 'tools/call':
                    const { name, arguments: args } = params || {};
                    try {
                        const toolResult = await this.executeToolCall(name, args || {});
                        result = this.wrapToolResult(toolResult);
                    } catch (toolError: any) {
                        // A thrown tool error is still a tool-level failure, not a
                        // protocol error — report it as isError content.
                        // 工具抛出的异常属于工具级失败，而非协议错误
                        result = {
                            isError: true,
                            content: [{ type: 'text', text: `Error: ${toolError.message}` }]
                        };
                    }
                    break;
                case 'ping':
                    // MCP keep-alive: result must be an empty object
                    result = {};
                    break;
                case 'notifications/initialized':
                case 'notifications/cancelled':
                case 'notifications/progress':
                case 'notifications/roots/list_changed':
                    // Accepted, nothing to do and nothing to return.
                    result = {};
                    break;
                case 'initialize':
                    // MCP initialization
                    result = {
                        protocolVersion: '2024-11-05',
                        capabilities: {
                            tools: {}
                        },
                        serverInfo: {
                            name: 'cocos-mcp-server',
                            version: this.getVersion()
                        }
                    };
                    break;
                default:
                    if (isNotification) {
                        // Unknown notification: ignore it rather than erroring.
                        console.log(`[MCPServer] Ignoring unknown notification: ${method}`);
                        return null;
                    }
                    return {
                        jsonrpc: '2.0',
                        id,
                        error: {
                            code: -32601, // Method not found
                            message: `Unknown method: ${method}`
                        }
                    };
            }

            if (isNotification) {
                return null;
            }

            return {
                jsonrpc: '2.0',
                id,
                result
            };
        } catch (error: any) {
            if (isNotification) {
                console.error(`[MCPServer] Error handling notification ${method}:`, error);
                return null;
            }
            return {
                jsonrpc: '2.0',
                id,
                error: {
                    code: -32603,
                    message: error.message
                }
            };
        }
    }

    /**
     * @en Wrap a tool's return value as an MCP tools/call result, flagging failures
     *     with isError so the client can tell a failed operation from a successful one.
     * @zh 将工具返回值包装为 MCP tools/call 结果；失败时设置 isError，
     *     否则客户端会把 {success:false} 当成调用成功
     */
    private wrapToolResult(toolResult: any): any {
        const text = JSON.stringify(toolResult);
        const failed = !!toolResult && typeof toolResult === 'object' && toolResult.success === false;

        if (!failed) {
            return { content: [{ type: 'text', text }] };
        }

        // Surface the error message as the leading line so a client that only
        // renders text still shows why the call failed.
        const reason = toolResult.error || toolResult.message || 'tool reported success:false';
        return {
            isError: true,
            content: [{ type: 'text', text: `Error: ${reason}\n${text}` }]
        };
    }

    public stop(): void {
        if (this.httpServer) {
            this.httpServer.close();
            this.httpServer = null;
            console.log('[MCPServer] HTTP server stopped');
        }
    }

    public getStatus(): ServerStatus {
        return {
            running: !!this.httpServer,
            port: this.settings.port
        };
    }

    private async handleSimpleAPIRequest(req: http.IncomingMessage, res: http.ServerResponse, pathname: string): Promise<void> {
        // A2: 同上，避免多字节字符被分片截断
        const chunks: Buffer[] = [];

        req.on('data', (chunk) => {
            chunks.push(chunk);
        });

        req.on('error', (err) => {
            console.error('Error reading API request body:', err);
            res.writeHead(400);
            res.end(JSON.stringify({ error: 'Request stream error' }));
        });

        req.on('end', async () => {
            const body = Buffer.concat(chunks).toString('utf8');
            try {
                // Extract tool name from path like /api/node/set_position
                const pathParts = pathname.split('/').filter(p => p);
                if (pathParts.length < 3) {
                    res.writeHead(400);
                    res.end(JSON.stringify({ error: 'Invalid API path. Use /api/{category}/{tool_name}' }));
                    return;
                }
                
                const category = pathParts[1];
                const toolName = pathParts[2];
                const fullToolName = `${category}_${toolName}`;
                
                // Parse parameters with enhanced error handling
                let params;
                try {
                    params = body ? JSON.parse(body) : {};
                } catch (parseError: any) {
                    // Try to fix JSON issues
                    const fixedBody = fixCommonJsonIssues(body);
                    try {
                        params = JSON.parse(fixedBody);
                        console.log('[MCPServer] Fixed API JSON parsing issue');
                    } catch (secondError: any) {
                        res.writeHead(400);
                        res.end(JSON.stringify({
                            error: 'Invalid JSON in request body',
                            details: parseError.message,
                            receivedBody: body.substring(0, 200)
                        }));
                        return;
                    }
                }
                
                // Execute tool
                const result = await this.executeToolCall(fullToolName, params);

                // A1: 顶层 success 必须反映工具实际结果，否则客户端把失败当成功
                const toolFailed = !!result && typeof result === 'object' && result.success === false;
                const responseBody: any = {
                    success: !toolFailed,
                    tool: fullToolName,
                    result: result
                };
                if (toolFailed) {
                    responseBody.error = result.error || result.message || 'tool reported success:false';
                }
                res.writeHead(200);
                res.end(JSON.stringify(responseBody));
                
            } catch (error: any) {
                console.error('Simple API error:', error);
                res.writeHead(500);
                res.end(JSON.stringify({
                    success: false,
                    error: error.message,
                    tool: pathname
                }));
            }
        });
    }

    private getSimplifiedToolsList(): any[] {
        return this.toolsList.map(tool => {
            const parts = tool.name.split('_');
            const category = parts[0];
            const toolName = parts.slice(1).join('_');
            
            return {
                name: tool.name,
                category: category,
                toolName: toolName,
                description: tool.description,
                apiPath: `/api/${category}/${toolName}`,
                curlExample: this.generateCurlExample(category, toolName, tool.inputSchema)
            };
        });
    }

    private generateCurlExample(category: string, toolName: string, schema: any): string {
        // Generate sample parameters based on schema
        const sampleParams = this.generateSampleParams(schema);
        const jsonString = JSON.stringify(sampleParams, null, 2);
        
        return `curl -X POST http://127.0.0.1:${this.settings.port}/api/${category}/${toolName} \\
  -H "Content-Type: application/json" \\
  -d '${jsonString}'`;
    }

    private generateSampleParams(schema: any): any {
        if (!schema || !schema.properties) return {};
        
        const sample: any = {};
        for (const [key, prop] of Object.entries(schema.properties as any)) {
            const propSchema = prop as any;
            switch (propSchema.type) {
                case 'string':
                    sample[key] = propSchema.default || 'example_string';
                    break;
                case 'number':
                    sample[key] = propSchema.default || 42;
                    break;
                case 'boolean':
                    sample[key] = propSchema.default || true;
                    break;
                case 'object':
                    sample[key] = propSchema.default || { x: 0, y: 0, z: 0 };
                    break;
                default:
                    sample[key] = 'example_value';
            }
        }
        return sample;
    }

    public updateSettings(settings: MCPServerSettings) {
        this.settings = settings;
        if (this.httpServer) {
            this.stop();
            // A6: start() 是异步的，未 await/catch 会在失败时产生未处理的 rejection，
            // 而调用方（同步返回）却被告知已成功；这里补上 catch 记录日志，保持同步返回形状
            this.start().catch((err) => {
                console.error('[MCPServer] Failed to restart server after updateSettings:', err);
            });
        }
    }
}