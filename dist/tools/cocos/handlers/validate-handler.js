"use strict";
/**
 * Validate Handler — cocos_validate
 * Layout checks, reference verification and hierarchy analysis.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.ValidateHandler = void 0;
const node_tree_cache_1 = require("../utils/node-tree-cache");
const param_validator_1 = require("../utils/param-validator");
const ACTION_PARAMS = {
    layout: { optional: ['rootNode'] },
    references: { optional: ['rootNode'] },
    hierarchy: { optional: ['rootNode'] }
};
class ValidateHandler {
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
    async execute(args) {
        const validationError = (0, param_validator_1.validateArgs)(args, 'validate', ACTION_PARAMS);
        if (validationError)
            return validationError;
        const { action } = args;
        switch (action) {
            case 'layout':
                return await this.validateLayout();
            case 'references':
                return await this.validateReferences();
            case 'hierarchy':
                return await this.validateHierarchy();
            default:
                return { success: false, error: `Unknown validation action: ${action}`, instruction: (0, param_validator_1.guideHint)('validate') };
        }
    }
    async validateLayout() {
        const tree = await node_tree_cache_1.NodeTreeCache.getTree();
        if (!tree)
            return { success: false, error: 'No scene loaded', instruction: (0, param_validator_1.guideHint)('validate', 'layout') };
        const issues = [];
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
    async walkTreeForLayout(node, issues) {
        if (!node)
            return;
        // Check this node for layout issues
        if (node.uuid && node.uuid !== 'scene') {
            try {
                const nodeData = await Editor.Message.request('scene', 'query-node', node.uuid);
                if (nodeData && nodeData.__comps__) {
                    this.checkNodeLayout(nodeData, node.name, issues);
                }
            }
            catch (_a) { }
        }
        // Recurse into children (limit depth for performance)
        if (node.children) {
            for (const child of node.children) {
                await this.walkTreeForLayout(child, issues);
            }
        }
    }
    checkNodeLayout(nodeData, name, issues) {
        var _a, _b, _c, _d;
        const comps = nodeData.__comps__ || [];
        for (const comp of comps) {
            const type = comp.__type__ || comp.cid || '';
            const value = comp.value || comp;
            // Check Button touch target size
            if (type === 'cc.Button') {
                const uiTransform = comps.find((c) => (c.__type__ || c.cid) === 'cc.UITransform');
                if (uiTransform) {
                    const size = (_b = (_a = uiTransform.value) === null || _a === void 0 ? void 0 : _a.contentSize) === null || _b === void 0 ? void 0 : _b.value;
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
                const fontSize = (_c = value === null || value === void 0 ? void 0 : value.fontSize) === null || _c === void 0 ? void 0 : _c.value;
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
                const sf = (_d = value === null || value === void 0 ? void 0 : value.spriteFrame) === null || _d === void 0 ? void 0 : _d.value;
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
    async validateReferences() {
        const tree = await node_tree_cache_1.NodeTreeCache.getTree();
        if (!tree)
            return { success: false, error: 'No scene loaded', instruction: (0, param_validator_1.guideHint)('validate', 'references') };
        const issues = [];
        await this.walkTreeForRefs(tree, issues);
        return {
            success: true,
            data: { issues, issueCount: issues.length },
            message: issues.length === 0 ? 'No broken references found.' : `Found ${issues.length} reference issues.`
        };
    }
    async walkTreeForRefs(node, issues) {
        var _a;
        if (!node || !node.uuid)
            return;
        // Check each node for missing prefab or component references
        try {
            const nodeData = await Editor.Message.request('scene', 'query-node', node.uuid);
            if (nodeData && nodeData.__comps__) {
                for (const comp of nodeData.__comps__) {
                    const compData = comp;
                    if (compData.__type__ === 'cc.MissingScript' || ((_a = compData.cid) === null || _a === void 0 ? void 0 : _a.includes('Missing'))) {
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
        }
        catch (_b) { }
        if (node.children) {
            for (const child of node.children) {
                await this.walkTreeForRefs(child, issues);
            }
        }
    }
    async validateHierarchy() {
        const tree = await node_tree_cache_1.NodeTreeCache.getTree();
        if (!tree)
            return { success: false, error: 'No scene loaded', instruction: (0, param_validator_1.guideHint)('validate', 'hierarchy') };
        const issues = [];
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
    analyzeHierarchy(node, depth, issues, stats) {
        var _a;
        stats.totalNodes++;
        if (depth > stats.maxDepth)
            stats.maxDepth = depth;
        const childCount = ((_a = node.children) === null || _a === void 0 ? void 0 : _a.length) || 0;
        if (childCount > stats.maxChildren)
            stats.maxChildren = childCount;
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
exports.ValidateHandler = ValidateHandler;
