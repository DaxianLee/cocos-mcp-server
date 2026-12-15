"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.templateGuide = void 0;
exports.templateGuide = {
    desc: 'UI templates: list and apply pre-built UI patterns (dialog, scroll list, nav bar, settings)',
    actions: {
        list: {
            desc: 'List available UI templates',
            returns: 'Array of template names and descriptions',
            example: { input: { action: 'list' } }
        },
        apply: {
            desc: 'Apply a UI template (creates complete node hierarchy via builder engine)',
            params: {
                template: { type: 'string', req: true, desc: 'Template name', enum: ['dialog', 'scroll_list', 'nav_bar', 'settings_page'] },
                parent: { type: 'string', desc: 'Parent node: UUID, path, or name (default: Canvas)' },
                name: { type: 'string', desc: 'Root node name override' }
            },
            returns: '{ rootUuid, rootName, totalCreated, nodes[], errors[], warnings[], postBuildActions?[] }',
            notes: [
                'Templates now use the builder engine — all builder features (UIRenderer conflict detection, default sprite, postBuildActions) apply automatically',
                'After apply, check postBuildActions for required property linking (e.g. ScrollView.content)',
                'Template nodes come with sensible defaults (sizes, colors, text). Customize with set_component_property after creation.'
            ],
            example: { input: { action: 'apply', template: 'dialog', parent: 'Canvas', name: 'ConfirmDialog' } }
        }
    }
};
