import { ToolDefinition, ToolResponse, ToolExecutor } from '../types';

type Runner = (toolName: string, args: any) => Promise<any>;

export class BatchTools implements ToolExecutor {
    // Set by MCPServer; BatchTools has no access to the other tools on its own.
    private runner: Runner | null = null;

    setRunner(runner: Runner): void {
        this.runner = runner;
    }

    getTools(): ToolDefinition[] {
        return [
            {
                name: 'batch_execute',
                description: 'BATCH EXECUTE: Run several tool calls in ONE request, in order. Use it to cut round trips, e.g. create node + add component + set property. Stops at the first failure by default and reports which step failed. Steps cannot reference earlier results; use UUIDs you already have. Nesting batch_execute is not allowed.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        steps: {
                            type: 'array',
                            description: 'Ordered list of calls (REQUIRED, max 50). Each item: {"tool": "node_lifecycle", "args": {"action": "create", "name": "Foo"}}. "tool" accepts the same names as a normal call.',
                            items: {
                                type: 'object',
                                properties: {
                                    tool: { type: 'string', description: 'Tool name' },
                                    args: { type: 'object', description: 'Tool arguments' }
                                },
                                required: ['tool']
                            }
                        },
                        continueOnError: {
                            type: 'boolean',
                            description: 'Keep running after a failed step. Default false (stop at first failure).',
                            default: false
                        }
                    },
                    required: ['steps']
                }
            }
        ];
    }

    async execute(toolName: string, args: any): Promise<ToolResponse> {
        if (toolName !== 'batch_execute') {
            throw new Error(`Unknown tool: ${toolName}`);
        }
        if (!this.runner) {
            return { success: false, error: 'Batch runner not attached' };
        }
        const steps = args?.steps;
        if (!Array.isArray(steps) || steps.length === 0 || steps.length > 50) {
            return { success: false, error: 'steps must be a non-empty array with at most 50 items' };
        }

        const results: any[] = [];
        let failed = 0;
        for (let i = 0; i < steps.length; i++) {
            const step = steps[i];
            if (!step || typeof step.tool !== 'string') {
                return { success: false, error: `Step ${i}: "tool" (string) is required`, data: { results } };
            }
            if (/(^|_)batch_execute$/.test(step.tool)) {
                return { success: false, error: `Step ${i}: nested batch_execute is not allowed`, data: { results } };
            }
            let result: any;
            try {
                result = await this.runner(step.tool, step.args || {});
            } catch (err: any) {
                result = { success: false, error: err.message };
            }
            results.push({ step: i, tool: step.tool, result });
            if (!result || result.success === false) {
                failed++;
                if (!args.continueOnError) {
                    return {
                        success: false,
                        error: `Step ${i} (${step.tool}) failed: ${result?.error || 'unknown error'}. Later steps were not run.`,
                        data: { completed: i, failed: 1, results }
                    };
                }
            }
        }
        return { success: failed === 0, data: { completed: results.length, failed, results } };
    }
}
