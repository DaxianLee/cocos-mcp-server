/**
 * Parameter Validator — Shared validation for all handler execute() entry points.
 * Provides clear, actionable error messages when parameters are missing or invalid.
 */

import { ToolResponse } from '../../../types';

export interface ActionDef {
    required?: string[];
    optional?: string[];
    enums?: Record<string, string[]>;
}

/**
 * Generate a tool_guide hint for error messages.
 * Reminds AI to query the knowledge base for correct usage.
 */
export function guideHint(handlerName: string, actionName?: string): string {
    const query = actionName ? `${handlerName}.${actionName}` : handlerName;
    return `Tip: Use cocos_knowledge(topic:"tool_guide", query:"${query}") to view detailed parameter definitions, value formats, and examples.`;
}

/**
 * Validate handler arguments against an action parameter map.
 * Returns a ToolResponse error if validation fails, or null if args are valid.
 */
/**
 * Common action name aliases — auto-correct AI's guessed action names.
 * Maps "wrong_name" → "correct_name" per handler.
 */
/**
 * Common parameter name aliases — AI 经常按别的工具的习惯猜参数名
 * （如给 cocos_node.create 传 parentUuid，而这里叫 parent）。
 *
 * 未声明的参数会被静默忽略：调用返回 success，节点却建到了场景根，
 * 错误要到很后面才暴露。这里把明确的近义名改写成规范名。
 *
 * 改写只在三条同时满足时发生，避免影响本来就合法的参数：
 *   1. 调用方传了别名；2. 规范名没被赋值；
 *   3. 该 action 声明了规范名、且没有声明这个别名
 * （所以 cocos_prefab 里合法的 nodeUuid 不会被动。）
 */
const PARAM_ALIASES: Record<string, string> = {
    parentUuid: 'parent',
    parentNode: 'parent',
    nodeUuid: 'node',
    uuid: 'node',
    componentName: 'componentType',
    compType: 'componentType',
};

const ACTION_ALIASES: Record<string, Record<string, string>> = {
    node: {
        get_info: 'info',
        get_node: 'info',
        reset_transform: 'reset',
        get_type: 'detect_type',
        node_info: 'info',
        node_tree: 'tree',
        set_sibling_index: 'reorder',
        set_order: 'reorder',
        sort: 'reorder',
    },
    component: {
        get_properties: 'info',
        get_info: 'info',
        properties: 'info',
        component_info: 'info',
    },
    scene: {
        get_info: 'get_info', // scene actually has get_info
    },
    editor: {
        execute: 'run',
        run_script: 'run',
        exec: 'run',
    },
    spine: {
        get_info: 'info',
        query: 'info',
        animations: 'list_animations',
        get_animations: 'list_animations',
        skins: 'list_skins',
        get_skins: 'list_skins',
        play: 'set_animation',
        play_animation: 'set_animation',
        change_animation: 'set_animation',
        change_skin: 'set_skin',
        switch_skin: 'set_skin',
        set_skeleton: 'set_data',
        change_data: 'set_data',
    },
    label: {
        get_info: 'info',
        query: 'info',
        list_labels: 'list',
        labels: 'list',
        change_text: 'set_text',
        update_text: 'set_text',
        change_font: 'set_font',
        update_font: 'set_font',
        style: 'set_style',
        change_style: 'set_style',
        outline: 'set_outline',
        shadow: 'set_shadow',
        batch_font: 'batch_set_font',
        replace_font: 'batch_set_font',
        batch_style: 'batch_set_style',
    },
};

export function validateArgs(
    args: any,
    handlerName: string,
    actionParamMap: Record<string, ActionDef>
): ToolResponse | null {
    let actionField = args.action ?? args.topic;

    // Missing action/topic
    if (actionField === undefined || actionField === null || actionField === '') {
        const validActions = Object.keys(actionParamMap);
        return {
            success: false,
            error: `Missing "action". Valid actions: ${validActions.join(', ')}`,
            instruction: `Usage: cocos_${handlerName}(action:<action_name>, ...params). ${guideHint(handlerName)}`
        };
    }

    if (typeof actionField !== 'string') {
        return { success: false, error: 'Expected an action or topic name.' };
    }

    // Auto-correct aliased action names
    const aliases = ACTION_ALIASES[handlerName];
    if (aliases && aliases[actionField] && !actionParamMap[actionField]) {
        const corrected = aliases[actionField];
        if (actionParamMap[corrected]) {
            actionField = corrected;
            if (args.action) args.action = corrected;
            if (args.topic) args.topic = corrected;
        }
    }

    // Unknown action
    const def = Object.prototype.hasOwnProperty.call(actionParamMap, actionField) ? actionParamMap[actionField] : undefined;
    if (!def) {
        const validActions = Object.keys(actionParamMap);
        const suggestion = suggestTool(actionField, handlerName);
        return {
            success: false,
            error: `Unknown action "${actionField}". Valid actions: ${validActions.join(', ')}`,
            instruction: suggestion || `Usage: cocos_${handlerName}(action:<valid_action>, ...params). ${guideHint(handlerName)}`
        };
    }

    // Apply parameter aliases before the required/enum checks
    const declared = new Set([...(def.required || []), ...(def.optional || [])]);
    for (const [alias, canonical] of Object.entries(PARAM_ALIASES)) {
        if (args[alias] === undefined || args[alias] === null || args[alias] === '') continue;
        if (args[canonical] !== undefined && args[canonical] !== null && args[canonical] !== '') continue;
        if (!declared.has(canonical) || declared.has(alias)) continue;
        args[canonical] = args[alias];
        console.warn(`[MCP] cocos_${handlerName}(action:"${actionField}") 收到 "${alias}"，`
            + `该 action 的参数名是 "${canonical}"，已自动改写`);
    }

    // Check required parameters
    if (def.required && def.required.length > 0) {
        const missing = def.required.filter(p => args[p] === undefined || args[p] === null || args[p] === '');
        if (missing.length > 0) {
            const paramList = def.required.map(p => {
                const enumValues = def.enums?.[p];
                return enumValues ? `${p}:<${enumValues.join('|')}>` : `${p}:<value>`;
            }).join(', ');

            const missingDesc = missing.map(p => {
                const enumValues = def.enums?.[p];
                return enumValues ? `"${p}" (valid values: ${enumValues.join(', ')})` : `"${p}"`;
            }).join(', ');

            return {
                success: false,
                error: `Missing required parameter ${missingDesc} for action "${actionField}".`,
                instruction: `Usage: cocos_${handlerName}(action:"${actionField}", ${paramList}). ${guideHint(handlerName, actionField)}`
            };
        }
    }

    // Check enum values
    if (def.enums) {
        for (const [param, validValues] of Object.entries(def.enums)) {
            const val = args[param];
            if (val !== undefined && val !== null && val !== '' && !validValues.includes(String(val))) {
                return {
                    success: false,
                    error: `Invalid value "${val}" for "${param}". Valid values: ${validValues.join(', ')}`,
                    instruction: `Usage: cocos_${handlerName}(action:"${actionField}", ${param}:<${validValues.join('|')}>). ${guideHint(handlerName, actionField)}`
                };
            }
        }
    }

    return null; // Validation passed
}

/**
 * Suggest the correct tool when an action doesn't match the current tool.
 * Returns a suggestion string or null if no match.
 */
export function suggestTool(action: string, currentTool: string): string | null {
    const SUGGESTIONS: Record<string, { pattern: RegExp; tool: string; action: string }[]> = {
        node: [
            { pattern: /set_property|property/i, tool: 'cocos_component', action: 'set_property' },
            { pattern: /query.*asset|find.*asset/i, tool: 'cocos_asset', action: 'query_uuid' },
        ],
        scene: [
            { pattern: /create.*button|create.*label|create.*image/i, tool: 'cocos_composite', action: 'create_button' },
            { pattern: /animation|keyframe|clip/i, tool: 'cocos_animation', action: 'info' },
        ],
        component: [
            { pattern: /create.*node|delete.*node/i, tool: 'cocos_node', action: 'create' },
            { pattern: /remove.*script|mount.*script/i, tool: 'cocos_node', action: 'remove_script' },
            { pattern: /get_properties/i, tool: 'cocos_component', action: 'info' },
        ],
        asset: [
            { pattern: /modify.*node|set.*transform/i, tool: 'cocos_node', action: 'modify' },
            { pattern: /prefab|\.prefab/i, tool: 'cocos_prefab', action: 'delete' },
        ],
        validate: [
            { pattern: /validate_scene|broken.*ref|断裂/i, tool: 'cocos_scene', action: 'validate_scene' },
        ],
    };
    const rules = SUGGESTIONS[currentTool];
    if (!rules) return null;
    for (const rule of rules) {
        if (rule.pattern.test(action)) {
            return `Did you mean ${rule.tool}(action:"${rule.action}")? This tool (cocos_${currentTool}) doesn't handle this operation.`;
        }
    }
    return null;
}
