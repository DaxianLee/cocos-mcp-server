"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BatchTools = void 0;
class BatchTools {
    constructor() {
        // Set by MCPServer; BatchTools has no access to the other tools on its own.
        this.runner = null;
    }
    setRunner(runner) {
        this.runner = runner;
    }
    getTools() {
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
    async execute(toolName, args) {
        if (toolName !== 'batch_execute') {
            throw new Error(`Unknown tool: ${toolName}`);
        }
        if (!this.runner) {
            return { success: false, error: 'Batch runner not attached' };
        }
        const steps = args === null || args === void 0 ? void 0 : args.steps;
        if (!Array.isArray(steps) || steps.length === 0 || steps.length > 50) {
            return { success: false, error: 'steps must be a non-empty array with at most 50 items' };
        }
        const results = [];
        let failed = 0;
        for (let i = 0; i < steps.length; i++) {
            const step = steps[i];
            if (!step || typeof step.tool !== 'string') {
                return { success: false, error: `Step ${i}: "tool" (string) is required`, data: { results } };
            }
            if (/(^|_)batch_execute$/.test(step.tool)) {
                return { success: false, error: `Step ${i}: nested batch_execute is not allowed`, data: { results } };
            }
            let result;
            try {
                result = await this.runner(step.tool, step.args || {});
            }
            catch (err) {
                result = { success: false, error: err.message };
            }
            results.push({ step: i, tool: step.tool, result });
            if (!result || result.success === false) {
                failed++;
                if (!args.continueOnError) {
                    return {
                        success: false,
                        error: `Step ${i} (${step.tool}) failed: ${(result === null || result === void 0 ? void 0 : result.error) || 'unknown error'}. Later steps were not run.`,
                        data: { completed: i, failed: 1, results }
                    };
                }
            }
        }
        return { success: failed === 0, data: { completed: results.length, failed, results } };
    }
}
exports.BatchTools = BatchTools;
//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiYmF0Y2gtdG9vbHMuanMiLCJzb3VyY2VSb290IjoiIiwic291cmNlcyI6WyIuLi8uLi9zb3VyY2UvdG9vbHMvYmF0Y2gtdG9vbHMudHMiXSwibmFtZXMiOltdLCJtYXBwaW5ncyI6Ijs7O0FBSUEsTUFBYSxVQUFVO0lBQXZCO1FBQ0ksNEVBQTRFO1FBQ3BFLFdBQU0sR0FBa0IsSUFBSSxDQUFDO0lBZ0Z6QyxDQUFDO0lBOUVHLFNBQVMsQ0FBQyxNQUFjO1FBQ3BCLElBQUksQ0FBQyxNQUFNLEdBQUcsTUFBTSxDQUFDO0lBQ3pCLENBQUM7SUFFRCxRQUFRO1FBQ0osT0FBTztZQUNIO2dCQUNJLElBQUksRUFBRSxlQUFlO2dCQUNyQixXQUFXLEVBQUUsNFRBQTRUO2dCQUN6VSxXQUFXLEVBQUU7b0JBQ1QsSUFBSSxFQUFFLFFBQVE7b0JBQ2QsVUFBVSxFQUFFO3dCQUNSLEtBQUssRUFBRTs0QkFDSCxJQUFJLEVBQUUsT0FBTzs0QkFDYixXQUFXLEVBQUUsK0tBQStLOzRCQUM1TCxLQUFLLEVBQUU7Z0NBQ0gsSUFBSSxFQUFFLFFBQVE7Z0NBQ2QsVUFBVSxFQUFFO29DQUNSLElBQUksRUFBRSxFQUFFLElBQUksRUFBRSxRQUFRLEVBQUUsV0FBVyxFQUFFLFdBQVcsRUFBRTtvQ0FDbEQsSUFBSSxFQUFFLEVBQUUsSUFBSSxFQUFFLFFBQVEsRUFBRSxXQUFXLEVBQUUsZ0JBQWdCLEVBQUU7aUNBQzFEO2dDQUNELFFBQVEsRUFBRSxDQUFDLE1BQU0sQ0FBQzs2QkFDckI7eUJBQ0o7d0JBQ0QsZUFBZSxFQUFFOzRCQUNiLElBQUksRUFBRSxTQUFTOzRCQUNmLFdBQVcsRUFBRSwwRUFBMEU7NEJBQ3ZGLE9BQU8sRUFBRSxLQUFLO3lCQUNqQjtxQkFDSjtvQkFDRCxRQUFRLEVBQUUsQ0FBQyxPQUFPLENBQUM7aUJBQ3RCO2FBQ0o7U0FDSixDQUFDO0lBQ04sQ0FBQztJQUVELEtBQUssQ0FBQyxPQUFPLENBQUMsUUFBZ0IsRUFBRSxJQUFTO1FBQ3JDLElBQUksUUFBUSxLQUFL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LE9BQU8sQ0FBQyxNQUFNLEVBQUUsTUFBTSxFQUFFLE9BQU8sRUFBRSxFQUFFLENBQUM7SUFDM0YsQ0FBQztDQUNKO0FBbEZELGdDQWtGQyIsInNvdXJjZXNDb250ZW50IjpbImltcG9ydCB7IFRvb2xEZWZpbml0aW9uLCBUb29sUmVzcG9uc2UsIFRvb2xFeGVjdXRvciB9IGZyb20gJy4uL3R5cGVzJztcblxudHlwZSBSdW5uZXIgPSAodG9vbE5hbWU6IHN0cmluZywgYXJnczogYW55KSA9PiBQcm9taXNlPGFueT47XG5cbmV4cG9ydCBjbGFzcyBCYXRjaFRvb2xzIGltcGxlbWVudHMgVG9vbEV4ZWN1dG9yIHtcbiAgICAvLyBTZXQgYnkgTUNQU2VydmVyOyBCYXRjaFRvb2xzIGhhcyBubyBhY2Nlc3MgdG8gdGhlIG90aGVyIHRvb2xzIG9uIGl0cyBvd24uXG4gICAgcHJpdmF0ZSBydW5uZXI6IFJ1bm5lciB8IG51bGwgPSBudWxsO1xuXG4gICAgc2V0UnVubmVyKHJ1bm5lcjogUnVubmVyKTogdm9pZCB7XG4gICAgICAgIHRoaXMucnVubmVyID0gcnVubmVyO1xuICAgIH1cblxuICAgIGdldFRvb2xzKCk6IFRvb2xEZWZpbml0aW9uW10ge1xuICAgICAgICByZXR1cm4gW1xuICAgICAgICAgICAge1xuICAgICAgICAgICAgICAgIG5hbWU6ICdiYXRjaF9leGVjdXRlJyxcbiAgICAgICAgICAgICAgICBkZXNjcmlwdGlvbjogJ0JBVENIIEVYRUNVVEU6IFJ1biBzZXZlcmFsIHRvb2wgY2FsbHMgaW4gT05FIHJlcXVlc3QsIGluIG9yZGVyLiBVc2UgaXQgdG8gY3V0IHJvdW5kIHRyaXBzLCBlLmcuIGNyZWF0ZSBub2RlICsgYWRkIGNvbXBvbmVudCArIHNldCBwcm9wZXJ0eS4gU3RvcHMgYXQgdGhlIGZpcnN0IGZhaWx1cmUgYnkgZGVmYXVsdCBhbmQgcmVwb3J0cyB3aGljaCBzdGVwIGZhaWxlZC4gU3RlcHMgY2Fubm90IHJlZmVyZW5jZSBlYXJsaWVyIHJlc3VsdHM7IHVzZSBVVUlEcyB5b3UgYWxyZWFkeSBoYXZlLiBOZXN0aW5nIGJhdGNoX2V4ZWN1dGUgaXMgbm90IGFsbG93ZWQuJyxcbiAgICAgICAgICAgICAgICBpbnB1dFNjaGVtYToge1xuICAgICAgICAgICAgICAgICAgICB0eXBlOiAnb2JqZWN0JyxcbiAgICAgICAgICAgICAgICAgICAgcHJvcGVydGllczoge1xuICAgICAgICAgICAgICAgICAgICAgICAgc3RlcHM6IHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICB0eXBlOiAnYXJyYXknLFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIGRlc2NyaXB0aW9uOiAnT3JkZXJlZCBsaXN0IG9mIGNhbGxzIChSRVFVSVJFRCwgbWF4IDUwKS4gRWFjaCBpdGVtOiB7XCJ0b29sXCI6IFwibm9kZV9saWZlY3ljbGVcIiwgXCJhcmdzXCI6IHtcImFjdGlvblwiOiBcImNyZWF0ZVwiLCBcIm5hbWVcIjogXCJGb29cIn19LiBcInRvb2xcIiBhY2NlcHRzIHRoZSBzYW1lIG5hbWVzIGFzIGEgbm9ybWFsIGNhbGwuJyxcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICBpdGVtczoge1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICB0eXBlOiAnb2JqZWN0JyxcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgcHJvcGVydGllczoge1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgdG9vbDogeyB0eXBlOiAnc3RyaW5nJywgZGVzY3JpcHRpb246ICdUb29sIG5hbWUnIH0sXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICBhcmdzOiB7IHR5cGU6ICdvYmplY3QnLCBkZXNjcmlwdGlvbjogJ1Rvb2wgYXJndW1lbnRzJyB9XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIH0sXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIHJlcXVpcmVkOiBbJ3Rvb2wnXVxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICAgICAgICAgIH0sXG4gICAgICAgICAgICAgICAgICAgICAgICBjb250aW51ZU9uRXJyb3I6IHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICB0eXBlOiAnYm9vbGVhbicsXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgZGVzY3JpcHRpb246ICdLZWVwIHJ1bm5pbmcgYWZ0ZXIgYSBmYWlsZWQgc3RlcC4gRGVmYXVsdCBmYWxzZSAoc3RvcCBhdCBmaXJzdCBmYWlsdXJlKS4nLFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIGRlZmF1bHQ6IGZhbHNlXG4gICAgICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgICAgIH0sXG4gICAgICAgICAgICAgICAgICAgIHJlcXVpcmVkOiBbJ3N0ZXBzJ11cbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9XG4gICAgICAgIF07XG4gICAgfVxuXG4gICAgYXN5bmMgZXhlY3V0ZSh0b29sTmFtZTogc3RyaW5nLCBhcmdzOiBhbnkpOiBQcm9taXNlPFRvb2xSZXNwb25zZT4ge1xuICAgICAgICBpZiAodG9vbE5hbWUgIT09ICdiYXRjaF9leGVjdXRlJykge1xuICAgICAgICAgICAgdGhyb3cgbmV3IEVycm9yKGBVbmtub3duIHRvb2w6ICR7dG9vbE5hbWV9YCk7XG4gICAgICAgIH1cbiAgICAgICAgaWYgKCF0aGlzLnJ1bm5lcikge1xuICAgICAgICAgICAgcmV0dXJuIHsgc3VjY2VzczogZmFsc2UsIGVycm9yOiAnQmF0Y2ggcnVubmVyIG5vdCBhdHRhY2hlZCcgfTtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBzdGVwcyA9IGFyZ3M/LnN0ZXBzO1xuICAgICAgICBpZiAoIUFycmF5LmlzQXJyYXkoc3RlcHMpIHx8IHN0ZXBzLmxlbmd0aCA9PT0gMCB8fCBzdGVwcy5sZW5ndGggPiA1MCkge1xuICAgICAgICAgICAgcmV0dXJuIHsgc3VjY2VzczogZmFsc2UsIGVycm9yOiAnc3RlcHMgbXVzdCBiZSBhIG5vbi1lbXB0eSBhcnJheSB3aXRoIGF0IG1vc3QgNTAgaXRlbXMnIH07XG4gICAgICAgIH1cblxuICAgICAgICBjb25zdCByZXN1bHRzOiBhbnlbXSA9IFtdO1xuICAgICAgICBsZXQgZmFpbGVkID0gMDtcbiAgICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCBzdGVwcy5sZW5ndGg7IGkrKykge1xuICAgICAgICAgICAgY29uc3Qgc3RlcCA9IHN0ZXBzW2ldO1xuICAgICAgICAgICAgaWYgKCFzdGVwIHx8IHR5cGVvZiBzdGVwLnRvb2wgIT09ICdzdHJpbmcnKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuIHsgc3VjY2VzczogZmFsc2UsIGVycm9yOiBgU3RlcCAke2l9OiBcInRvb2xcIiAoc3RyaW5nKSBpcyByZXF1aXJlZGAsIGRhdGE6IHsgcmVzdWx0cyB9IH07XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBpZiAoLyhefF8pYmF0Y2hfZXhlY3V0ZSQvLnRlc3Qoc3RlcC50b29sKSkge1xuICAgICAgICAgICAgICAgIHJldHVybiB7IHN1Y2Nlc3M6IGZhbHNlLCBlcnJvcjogYFN0ZXAgJHtpfTogbmVzdGVkIGJhdGNoX2V4ZWN1dGUgaXMgbm90IGFsbG93ZWRgLCBkYXRhOiB7IHJlc3VsdHMgfSB9O1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgbGV0IHJlc3VsdDogYW55O1xuICAgICAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgICAgICByZXN1bHQgPSBhd2FpdCB0aGlzLnJ1bm5lcihzdGVwLnRvb2wsIHN0ZXAuYXJncyB8fCB7fSk7XG4gICAgICAgICAgICB9IGNhdGNoIChlcnI6IGFueSkge1xuICAgICAgICAgICAgICAgIHJlc3VsdCA9IHsgc3VjY2VzczogZmFsc2UsIGVycm9yOiBlcnIubWVzc2FnZSB9O1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmVzdWx0cy5wdXNoKHsgc3RlcDogaSwgdG9vbDogc3RlcC50b29sLCByZXN1bHQgfSk7XG4gICAgICAgICAgICBpZiAoIXJlc3VsdCB8fCByZXN1bHQuc3VjY2VzcyA9PT0gZmFsc2UpIHtcbiAgICAgICAgICAgICAgICBmYWlsZWQrKztcbiAgICAgICAgICAgICAgICBpZiAoIWFyZ3MuY29udGludWVPbkVycm9yKSB7XG4gICAgICAgICAgICAgICAgICAgIHJldHVybiB7XG4gICAgICAgICAgICAgICAgICAgICAgICBzdWNjZXNzOiBmYWxzZSxcbiAgICAgICAgICAgICAgICAgICAgICAgIGVycm9yOiBgU3RlcCAke2l9ICgke3N0ZXAudG9vbH0pIGZhaWxlZDogJHtyZXN1bHQ/LmVycm9yIHx8ICd1bmtub3duIGVycm9yJ30uIExhdGVyIHN0ZXBzIHdlcmUgbm90IHJ1bi5gLFxuICAgICAgICAgICAgICAgICAgICAgICAgZGF0YTogeyBjb21wbGV0ZWQ6IGksIGZhaWxlZDogMSwgcmVzdWx0cyB9XG4gICAgICAgICAgICAgICAgICAgIH07XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICAgIHJldHVybiB7IHN1Y2Nlc3M6IGZhaWxlZCA9PT0gMCwgZGF0YTogeyBjb21wbGV0ZWQ6IHJlc3VsdHMubGVuZ3RoLCBmYWlsZWQsIHJlc3VsdHMgfSB9O1xuICAgIH1cbn1cbiJdfQ==