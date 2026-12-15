/**
 * Validate Handler — cocos_validate
 * Layout checks, reference verification and hierarchy analysis.
 */

import { ToolResponse } from '../../../types';
import { NodeTreeCache } from '../utils/node-tree-cache';
import { validateArgs, ActionDef, guideHint } from '../utils/param-validator';

const ACTION_PARAMS: Record<string, ActionDef> = {
    layout: { optional: ['rootNode'] },
    references: { optional: ['rootNode'] },
    hierarchy: { optional: ['rootNode'] }
};

export class ValidateHandler {
    getToolDefinition() {
        return {
            name: 'validate',
            description: 'Advanced validation rules — layout checks, reference consistency, hierarchy depth.\nNote: Use this for deep inspection (NOT scene.validate_scene which only checks broken refs).\nActions: layout (small labels/buttons, missing sprites), references (broken asset refs), hierarchy (depth/naming).\nExample: {action:"layout"} or {action:"references"}',
            inputSchema: {
                type: 'object',
                properties: {
                    action: {
                        type: 'string',
                        enum: ['layout', 'references', 'hierarchy'],
                        description: 'Validation type: layout, references, hierarchy'
                    },
                    rootNode: { type: 'string', description: 'Root node to validate. Default: entire scene' }
                },
                required: ['action']
            }
        };
    }

    async execute(args: any): Promise<ToolResponse> {
        const validationError = validateArgs(args, 'validate', ACTION_PARAMS);
        if (validationError) return validationError;

        const { action } = args;

        switch (action) {
            case 'layout':
                return await this.validateLayout();
            case 'references':
                return await this.validateReferences();
            case 'hierarchy':
                return await this.validateHierarchy();
            default:
                return { success: false, error: `Unknown validation action: ${action}`, instruction: guideHint('validate') };
        }
    }

    private async validateLayout(): Promise<ToolResponse> {
        const tree = await NodeTreeCache.getTree();
        if (!tree) return { success: false, error: 'No scene loaded', instruction: guideHint('validate', 'layout') };

        const issues: any[] = [];
        await this.walkTreeForLayout(tree, issues);

        return {
            success: true,
            data: {
                issues,
                issueCount: issues.length,
                categories: {
                    size: issues.filter(i => i.category === 'size').length,
                    font: issues.filter(i => i.category === 'font').length,
                    sprite: issues.filter(i => i.category === 'sprite').length,
                    touch: issues.filter(i => i.category === 'touch').length
                }
            },
            message: issues.length === 0
                ? 'No layout issues found.'
                : `Found ${issues.length} layout issues.`
        };
    }

    private async walkTreeForLayout(node: any, issues: any[]): Promise<void> {
        if (!node) return;

        // Check this node for layout issues
        if (node.uuid && node.uuid !== 'scene') {
            try {
                const nodeData = await Editor.Message.request('scene', 'query-node', node.uuid);
                if (nodeData && nodeData.__comps__) {
                    this.checkNodeLayout(nodeData, node.name, issues);
                }
            } catch {}
        }

        // Recurse into children (limit depth for performance)
        if (node.children) {
            for (const child of node.children) {
                await this.walkTreeForLayout(child, issues);
            }
        }
    }

    private checkNodeLayout(nodeData: any, name: string, issues: any[]): void {
        const comps = nodeData.__comps__ || [];

        for (const comp of comps) {
            const type = (comp as any).__type__ || (comp as any).cid || '';
            const value = (comp as any).value || comp;

            // Check Button touch target size
            if (type === 'cc.Button') {
                const uiTransform = comps.find((c: any) =>
                    ((c as any).__type__ || (c as any).cid) === 'cc.UITransform'
                );
                if (uiTransform) {
                    const size = (uiTransform as any).value?.contentSize?.value;
                    if (size && size.width < 44 && size.height < 44) {
                        issues.push({
                            category: 'touch',
                            severity: 'warning',
                            node: name,
                            message: `Button "${name}" touch area too small (${size.width}x${size.height}). Minimum recommended: at least one dimension >= 44px.`,
                            suggestion: 'Increase UITransform contentSize so width or height is at least 44px for reliable touch targets.'
                        });
                    }
                }
            }

            // Check Label font size
            if (type === 'cc.Label') {
                const fontSize = value?.fontSize?.value;
                if (fontSize !== undefined && fontSize < 16) {
                    issues.push({
                        category: 'font',
                        severity: 'warning',
                        node: name,
                        message: `Label "${name}" has very small font (${fontSize}px). May be hard to read on mobile.`,
                        suggestion: 'Consider using fontSize >= 18 for mobile readability.'
                    });
                }
            }

            // Check empty Sprite (no spriteFrame)
            if (type === 'cc.Sprite') {
                const sf = value?.spriteFrame?.value;
                if (!sf || !sf.uuid) {
                    issues.push({
                        category: 'sprite',
                        severity: 'info',
                        node: name,
                        message: `Sprite "${name}" has no spriteFrame assigned. It will be invisible.`,
                        suggestion: 'Assign a spriteFrame or use cocos_composite(action:"create_image") which auto-assigns a default.'
                    });
                }
            }
        }
    }

    private async validateReferences(): Promise<ToolResponse> {
        const tree = await NodeTreeCache.getTree();
        if (!tree) return { success: false, error: 'No scene loaded', instruction: guideHint('validate', 'references') };

        const issues: any[] = [];
        await this.walkTreeForRefs(tree, issues);

        return {
            success: true,
            data: { issues, issueCount: issues.length },
            message: issues.length === 0 ? 'No broken references found.' : `Found ${issues.length} reference issues.`
        };
    }

    private async walkTreeForRefs(node: any, issues: any[]): Promise<void> {
        if (!node || !node.uuid) return;

        // Check each node for missing prefab or component references
        try {
            const nodeData = await Editor.Message.request('scene', 'query-node', node.uuid);
            if (nodeData && nodeData.__comps__) {
                for (const comp of nodeData.__comps__) {
                    const compData = comp as any;
                    if (compData.__type__ === 'cc.MissingScript' || compData.cid?.includes('Missing')) {
                        issues.push({
                            category: 'missing_script',
                            severity: 'error',
                            node: node.name,
                            uuid: node.uuid,
                            message: `Node "${node.name}" has a missing script component.`
                        });
                    }
                }
            }
        } catch {}

        if (node.children) {
            for (const child of node.children) {
                await this.walkTreeForRefs(child, issues);
            }
        }
    }

    private async validateHierarchy(): Promise<ToolResponse> {
        const tree = await NodeTreeCache.getTree();
        if (!tree) return { success: false, error: 'No scene loaded', instruction: guideHint('validate', 'hierarchy') };

        const issues: any[] = [];
        const stats = { totalNodes: 0, maxDepth: 0, maxChildren: 0 };
        this.analyzeHierarchy(tree, 0, issues, stats);

        return {
            success: true,
            data: {
                issues,
                issueCount: issues.length,
                stats: {
                    totalNodes: stats.totalNodes,
                    maxDepth: stats.maxDepth,
                    maxChildrenInSingleNode: stats.maxChildren
                }
            },
            message: `Scene has ${stats.totalNodes} nodes, max depth ${stats.maxDepth}. ${issues.length} hierarchy issues.`
        };
    }

    private analyzeHierarchy(node: any, depth: number, issues: any[], stats: any): void {
        stats.totalNodes++;
        if (depth > stats.maxDepth) stats.maxDepth = depth;

        const childCount = node.children?.length || 0;
        if (childCount > stats.maxChildren) stats.maxChildren = childCount;

        // Warn about deep nesting
        if (depth > 10) {
            issues.push({
                category: 'deep_nesting',
                severity: 'warning',
                node: node.name,
                depth,
                message: `Node "${node.name}" is nested ${depth} levels deep. Consider flattening.`
            });
        }

        // Warn about too many children
        if (childCount > 30) {
            issues.push({
                category: 'many_children',
                severity: 'warning',
                node: node.name,
                childCount,
                message: `Node "${node.name}" has ${childCount} children. Consider using ScrollView or pagination.`
            });
        }

        if (node.children) {
            for (const child of node.children) {
                this.analyzeHierarchy(child, depth + 1, issues, stats);
            }
        }
    }
}
