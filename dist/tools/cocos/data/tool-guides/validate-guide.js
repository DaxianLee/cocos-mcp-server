"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateGuide = void 0;
exports.validateGuide = {
    desc: 'Scene validation: check layout issues, broken references, hierarchy problems',
    actions: {
        layout: {
            desc: 'Validate UI layout (overlaps, out-of-bounds, sizing issues)',
            params: {
                rootNode: { type: 'string', desc: 'Root node to validate (default: entire scene)' }
            },
            returns: 'Array of layout issues with severity and fix suggestions',
            example: { input: { action: 'layout' } }
        },
        references: {
            desc: 'Check for broken asset/node references',
            params: {
                rootNode: { type: 'string', desc: 'Root node to validate (default: entire scene)' }
            },
            returns: 'Array of broken references with affected nodes',
            example: { input: { action: 'references', rootNode: 'Canvas' } }
        },
        hierarchy: {
            desc: 'Validate node hierarchy (depth, naming, structure)',
            params: {
                rootNode: { type: 'string', desc: 'Root node to validate (default: entire scene)' }
            },
            returns: 'Array of hierarchy issues',
            example: { input: { action: 'hierarchy' } }
        }
    }
};
