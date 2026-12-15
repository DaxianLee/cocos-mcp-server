/**
 * Tool Guide Index — aggregates all guides and provides query functions.
 * Supports 3-level query: index → tool overview → action detail
 */

import { ToolGuide, ActionGuide } from './types';
import { sceneGuide } from './scene-guide';
import { nodeGuide } from './node-guide';
import { componentGuide } from './component-guide';
import { prefabGuide } from './prefab-guide';
import { assetGuide } from './asset-guide';
import { editorGuide } from './editor-guide';
import { viewGuide } from './view-guide';
import { compositeGuide } from './composite-guide';
import { validateGuide } from './validate-guide';
import { templateGuide } from './template-guide';
import { captureGuide } from './capture-guide';
import { builderGuide } from './builder-guide';
import { animationGuide } from './animation-guide';

const ALL_GUIDES: Record<string, ToolGuide> = {
    animation: animationGuide,
    scene: sceneGuide,
    node: nodeGuide,
    component: componentGuide,
    prefab: prefabGuide,
    asset: assetGuide,
    editor: editorGuide,
    view: viewGuide,
    composite: compositeGuide,
    validate: validateGuide,
    template: templateGuide,
    capture: captureGuide,
    builder: builderGuide,
};

/**
 * Level 1: Return tool index (all tools + action names)
 */
export function getToolIndex(): Record<string, { desc: string; actions: string[] }> {
    const index: Record<string, { desc: string; actions: string[] }> = {};
    for (const [name, guide] of Object.entries(ALL_GUIDES)) {
        index[name] = {
            desc: guide.desc,
            actions: Object.keys(guide.actions),
        };
    }
    return index;
}

/**
 * Level 2: Return tool overview (all action summaries for one tool)
 */
export function getToolGuide(toolName: string): { desc: string; actions: Record<string, string> } | null {
    const guide = ALL_GUIDES[toolName];
    if (!guide) return null;

    const actions: Record<string, string> = {};
    for (const [name, action] of Object.entries(guide.actions)) {
        actions[name] = action.desc;
    }
    return { desc: guide.desc, actions };
}

/**
 * Level 3: Return single action detail
 */
export function getActionGuide(toolName: string, actionName: string): ActionGuide | null {
    const guide = ALL_GUIDES[toolName];
    if (!guide) return null;
    return guide.actions[actionName] || null;
}

/**
 * Get list of available tool names
 */
export function getToolNames(): string[] {
    return Object.keys(ALL_GUIDES);
}

/**
 * Get list of action names for a tool
 */
export function getActionNames(toolName: string): string[] | null {
    const guide = ALL_GUIDES[toolName];
    if (!guide) return null;
    return Object.keys(guide.actions);
}
