/**
 * Label Handler — cocos_label
 * Manage cc.Label, cc.RichText, cc.EditBox text/font properties.
 * Query, set text, font style, outline, shadow, batch operations.
 */

import { ToolResponse } from '../../../types';
import { validateArgs, ActionDef } from '../utils/param-validator';
import { safeResolveNode } from '../utils/node-resolver';

declare const Editor: any;

const ACTION_PARAMS: Record<string, ActionDef> = {
    // Query
    info: { required: ['node'] },
    list: {},

    // Text content
    set_text: { required: ['node', 'text'] },

    // Font resource
    set_font: { required: ['node'], optional: ['font', 'useSystemFont', 'fontFamily'] },

    // Typography
    set_style: { required: ['node'], optional: [
        'fontSize', 'lineHeight', 'horizontalAlign', 'verticalAlign',
        'overflow', 'enableWrapText', 'isBold', 'isItalic', 'isUnderline',
        'underlineHeight', 'cacheMode', 'color',
    ]},

    // Outline
    set_outline: { required: ['node'], optional: ['enabled', 'color', 'width'] },

    // Shadow
    set_shadow: { required: ['node'], optional: ['enabled', 'color', 'offset', 'blur'] },

    // Batch: find all Labels and optionally replace font (font="" or useSystemFont=true to clear custom font)
    batch_set_font: { required: [], optional: ['font', 'useSystemFont', 'fontFamily', 'filter'] },
    batch_set_style: { required: [], optional: ['fontSize', 'isBold', 'color', 'filter'] },
};

const ALIGN_H: Record<string, number> = { LEFT: 0, CENTER: 1, RIGHT: 2, left: 0, center: 1, right: 2 };
const ALIGN_V: Record<string, number> = { TOP: 0, CENTER: 1, BOTTOM: 2, top: 0, center: 1, bottom: 2 };
const OVERFLOW: Record<string, number> = { NONE: 0, CLAMP: 1, SHRINK: 2, RESIZE_HEIGHT: 3, none: 0, clamp: 1, shrink: 2, resize_height: 3 };
const CACHE_MODE: Record<string, number> = { NONE: 0, BITMAP: 1, CHAR: 2, none: 0, bitmap: 1, char: 2 };

export class FontHandler {
    getToolDefinition() {
        return {
            name: 'label',
            description: 'Label & Text — manage cc.Label, cc.RichText, cc.EditBox. Query/set text, font, style, outline, shadow. Batch operations.\n'
                + 'Actions: info, list, set_text, set_font, set_style, set_outline, set_shadow, batch_set_font, batch_set_style.\n'
                + 'Supports: cc.Label (full), cc.RichText (text/font/fontSize/color), cc.EditBox (text/placeholder).\n'
                + 'Example: {action:"set_text", node:"Title", text:"Hello"}\n'
                + '{action:"set_style", node:"Title", fontSize:32, isBold:true, color:{r:255,g:0,b:0,a:255}}\n'
                + '{action:"batch_set_font", font:"db://assets/fonts/myfont.ttf"}',
            inputSchema: {
                type: 'object',
                properties: {
                    action: {
                        type: 'string',
                        enum: Object.keys(ACTION_PARAMS),
                        description: 'Font/Label operation'
                    },
                    node: { type: 'string', description: 'Node path or UUID with cc.Label' },
                    text: { type: 'string', description: 'Text content (set_text)' },
                    font: { type: 'string', description: 'Font asset path (db://...) or UUID. Empty string = clear custom font' },
                    useSystemFont: { type: 'boolean', description: 'Use system font instead of custom font' },
                    fontFamily: { type: 'string', description: 'System font family name (e.g. "Arial", "SimHei")' },
                    fontSize: { type: 'number', description: 'Font size in pixels' },
                    lineHeight: { type: 'number', description: 'Line height in pixels' },
                    horizontalAlign: { type: 'string', description: 'Horizontal alignment: LEFT, CENTER, RIGHT' },
                    verticalAlign: { type: 'string', description: 'Vertical alignment: TOP, CENTER, BOTTOM' },
                    overflow: { type: 'string', description: 'Overflow mode: NONE, CLAMP, SHRINK, RESIZE_HEIGHT' },
                    enableWrapText: { type: 'boolean', description: 'Enable text wrapping' },
                    isBold: { type: 'boolean', description: 'Bold text' },
                    isItalic: { type: 'boolean', description: 'Italic text' },
                    isUnderline: { type: 'boolean', description: 'Underline text' },
                    underlineHeight: { type: 'number', description: 'Underline thickness in pixels' },
                    cacheMode: { type: 'string', description: 'Cache mode: NONE, BITMAP, CHAR' },
                    color: { description: 'Text/outline/shadow color {r,g,b,a}' },
                    enabled: { type: 'boolean', description: 'Enable/disable outline or shadow' },
                    width: { type: 'number', description: 'Outline width in pixels' },
                    offset: { description: 'Shadow offset {x, y}' },
                    blur: { type: 'number', description: 'Shadow blur radius' },
                    filter: { type: 'string', description: 'Batch filter: node name pattern (substring match)' },
                },
                required: ['action']
            }
        };
    }

    async execute(args: any): Promise<ToolResponse> {
        if (args.nodePath && !args.node) args.node = args.nodePath;
        if (args.string && !args.text) args.text = args.string;
        if (args.content && !args.text) args.text = args.content;

        const validationError = validateArgs(args, 'label', ACTION_PARAMS);
        if (validationError) return validationError;

        try {
            switch (args.action) {
                case 'info': return await this.handleInfo(args);
                case 'list': return await this.handleList();
                case 'set_text': return await this.handleSetText(args);
                case 'set_font': return await this.handleSetFont(args);
                case 'set_style': return await this.handleSetStyle(args);
                case 'set_outline': return await this.handleSetOutline(args);
                case 'set_shadow': return await this.handleSetShadow(args);
                case 'batch_set_font': return await this.handleBatchSetFont(args);
                case 'batch_set_style': return await this.handleBatchSetStyle(args);
                default: return { success: false, error: `Unknown font action: ${args.action}` };
            }
        } catch (err: any) {
            return { success: false, error: err.message };
        }
    }

    // ─── Helpers ──────────────────────────────────────

    private static readonly TEXT_COMPONENTS = ['cc.Label', 'cc.RichText', 'cc.EditBox'];

    /**
     * Resolve node → find text component (cc.Label, cc.RichText, or cc.EditBox).
     * Returns compType so handlers can branch on component type.
     */
    private async resolveTextNode(args: any): Promise<
        { nodeUuid: string; compIndex: number; compType: string; props: any } | ToolResponse
    > {
        const resolved = await safeResolveNode(args.node);
        if (typeof resolved !== 'string') return resolved;
        const nodeUuid = resolved;

        const nodeDump = await Editor.Message.request('scene', 'query-node', nodeUuid);
        if (!nodeDump?.__comps__) {
            return { success: false, error: `Node has no components.` };
        }

        const comps = nodeDump.__comps__;
        let compIndex = -1;
        let compType = '';
        for (const type of FontHandler.TEXT_COMPONENTS) {
            const idx = comps.findIndex((c: any) => c.cid === type || c.type === type);
            if (idx >= 0) { compIndex = idx; compType = type; break; }
        }

        if (compIndex < 0) {
            const types = comps.map((c: any) => c.cid || c.type || 'unknown');
            return {
                success: false,
                error: `No text component (Label/RichText/EditBox) found on "${args.node}". Components: [${types.join(', ')}]`
            };
        }

        const props = comps[compIndex].value || {};
        return { nodeUuid, compIndex, compType, props };
    }

    private pv(props: any, key: string): any {
        return props?.[key]?.value;
    }

    private async setProp(nodeUuid: string, compIndex: number, path: string, dump: any): Promise<void> {
        await Editor.Message.request('scene', 'set-property', {
            uuid: nodeUuid,
            path: `__comps__.${compIndex}.${path}`,
            dump
        });
    }

    /** Get all text component nodes in scene via query-node-tree */
    private async getAllTextNodes(typeFilter?: string): Promise<{ uuid: string; name: string; compType: string; compIndex: number }[]> {
        const results: { uuid: string; name: string; compType: string; compIndex: number }[] = [];
        try {
            const tree = await Editor.Message.request('scene', 'query-node-tree');
            const uuids = this.collectUuids(tree);

            for (const uuid of uuids) {
                try {
                    const dump = await Editor.Message.request('scene', 'query-node', uuid);
                    if (!dump?.__comps__) continue;
                    for (const type of FontHandler.TEXT_COMPONENTS) {
                        if (typeFilter && type !== typeFilter) continue;
                        const idx = dump.__comps__.findIndex((c: any) => c.cid === type || c.type === type);
                        if (idx >= 0) {
                            results.push({ uuid, name: dump.name?.value || '', compType: type, compIndex: idx });
                            break;
                        }
                    }
                } catch { /* skip */ }
            }
        } catch { /* ignore */ }
        return results;
    }

    private collectUuids(node: any): string[] {
        const uuids: string[] = [];
        if (!node) return uuids;
        if (node.uuid) uuids.push(node.uuid);
        const children = node.children || node.__children__;
        if (Array.isArray(children)) {
            for (const child of children) {
                uuids.push(...this.collectUuids(child));
            }
        }
        return uuids;
    }

    // ─── Action Handlers ──────────────────────────────

    private async handleInfo(args: any): Promise<ToolResponse> {
        const r = await this.resolveTextNode(args);
        if ('success' in r) return r;
        const { nodeUuid, compIndex, compType, props } = r;

        const fontUuid = this.pv(props, 'font')?.uuid || this.pv(props, '_N$file')?.uuid;
        let fontPath = '';
        if (fontUuid) {
            try {
                const info = await Editor.Message.request('asset-db', 'query-asset-info', fontUuid);
                fontPath = info?.url || '';
            } catch { /* ignore */ }
        }

        // Common fields
        const data: any = {
            node: args.node, nodeUuid, componentIndex: compIndex,
            componentType: compType,
            text: this.pv(props, 'string') ?? '',
        };

        if (compType === 'cc.Label') {
            Object.assign(data, {
                fontSize: this.pv(props, 'fontSize') ?? 40,
                lineHeight: this.pv(props, 'lineHeight') ?? 40,
                horizontalAlign: this.pv(props, 'horizontalAlign') ?? 0,
                verticalAlign: this.pv(props, 'verticalAlign') ?? 0,
                overflow: this.pv(props, 'overflow') ?? 0,
                enableWrapText: this.pv(props, 'enableWrapText') ?? true,
                useSystemFont: this.pv(props, '_isSystemFontUsed') ?? this.pv(props, 'useSystemFont') ?? true,
                fontFamily: this.pv(props, '_N$fontFamily') ?? this.pv(props, 'fontFamily') ?? 'Arial',
                font: fontPath || fontUuid || null,
                color: this.pv(props, 'color') ?? this.pv(props, '_color') ?? { r: 255, g: 255, b: 255, a: 255 },
                isBold: this.pv(props, 'isBold') ?? false,
                isItalic: this.pv(props, 'isItalic') ?? false,
                isUnderline: this.pv(props, '_isUnderline') ?? this.pv(props, 'isUnderline') ?? false,
                underlineHeight: this.pv(props, '_underlineHeight') ?? this.pv(props, 'underlineHeight') ?? 2,
                cacheMode: this.pv(props, 'cacheMode') ?? 0,
                outline: {
                    enabled: this.pv(props, '_enableOutline') ?? this.pv(props, 'enableOutline') ?? false,
                    color: this.pv(props, '_outlineColor') ?? this.pv(props, 'outlineColor') ?? { r: 0, g: 0, b: 0, a: 255 },
                    width: this.pv(props, '_outlineWidth') ?? this.pv(props, 'outlineWidth') ?? 2,
                },
                shadow: {
                    enabled: this.pv(props, '_enableShadow') ?? this.pv(props, 'enableShadow') ?? false,
                    color: this.pv(props, '_shadowColor') ?? this.pv(props, 'shadowColor') ?? { r: 0, g: 0, b: 0, a: 255 },
                    offset: this.pv(props, '_shadowOffset') ?? this.pv(props, 'shadowOffset') ?? { x: 2, y: 2 },
                    blur: this.pv(props, '_shadowBlur') ?? this.pv(props, 'shadowBlur') ?? 2,
                },
            });
        } else if (compType === 'cc.RichText') {
            Object.assign(data, {
                fontSize: this.pv(props, 'fontSize') ?? 40,
                lineHeight: this.pv(props, 'lineHeight') ?? 40,
                maxWidth: this.pv(props, 'maxWidth') ?? 0,
                horizontalAlign: this.pv(props, 'horizontalAlign') ?? 0,
                verticalAlign: this.pv(props, 'verticalAlign') ?? 0,
                fontColor: this.pv(props, 'fontColor') ?? { r: 255, g: 255, b: 255, a: 255 },
                useSystemFont: this.pv(props, 'useSystemFont') ?? true,
                fontFamily: this.pv(props, 'fontFamily') ?? 'Arial',
                font: fontPath || fontUuid || null,
                cacheMode: this.pv(props, 'cacheMode') ?? 0,
                handleTouchEvent: this.pv(props, 'handleTouchEvent') ?? true,
                imageAtlas: this.pv(props, 'imageAtlas')?.uuid || null,
            });
        } else if (compType === 'cc.EditBox') {
            Object.assign(data, {
                placeholder: this.pv(props, 'placeholder') ?? '',
                inputFlag: this.pv(props, 'inputFlag') ?? 5,
                inputMode: this.pv(props, 'inputMode') ?? 0,
                returnType: this.pv(props, 'returnType') ?? 0,
                maxLength: this.pv(props, 'maxLength') ?? 20,
                tabIndex: this.pv(props, 'tabIndex') ?? 0,
            });
        }

        return {
            success: true,
            message: `✅ ${compType} info`,
            data
        };
    }

    private async handleList(): Promise<ToolResponse> {
        const textNodes = await this.getAllTextNodes();
        const details: any[] = [];
        for (const tn of textNodes) {
            try {
                const dump = await Editor.Message.request('scene', 'query-node', tn.uuid);
                const props = dump?.__comps__?.[tn.compIndex]?.value || {};
                const entry: any = {
                    name: tn.name,
                    uuid: tn.uuid,
                    type: tn.compType,
                    text: this.pv(props, 'string') ?? '',
                };
                if (tn.compType !== 'cc.EditBox') {
                    entry.fontSize = this.pv(props, 'fontSize') ?? 40;
                }
                if (tn.compType === 'cc.EditBox') {
                    entry.placeholder = this.pv(props, 'placeholder') ?? '';
                }
                details.push(entry);
            } catch { /* skip */ }
        }
        return {
            success: true,
            message: `✅ Found ${details.length} text nodes (Label: ${details.filter(d=>d.type==='cc.Label').length}, RichText: ${details.filter(d=>d.type==='cc.RichText').length}, EditBox: ${details.filter(d=>d.type==='cc.EditBox').length})`,
            data: { labels: details }
        };
    }

    private async handleSetText(args: any): Promise<ToolResponse> {
        const r = await this.resolveTextNode(args);
        if ('success' in r) return r;
        await this.setProp(r.nodeUuid, r.compIndex, 'string', { value: args.text });
        return { success: true, message: `✅ Text set to "${args.text.length > 30 ? args.text.substring(0, 30) + '...' : args.text}"` };
    }

    private async handleSetFont(args: any): Promise<ToolResponse> {
        const r = await this.resolveTextNode(args);
        if ('success' in r) return r;
        const { nodeUuid, compIndex } = r;

        if (args.useSystemFont !== undefined) {
            await this.setProp(nodeUuid, compIndex, '_isSystemFontUsed', { value: !!args.useSystemFont });
            if (args.useSystemFont) {
                await this.setProp(nodeUuid, compIndex, 'useSystemFont', { value: true });
            }
        }

        if (args.fontFamily) {
            await this.setProp(nodeUuid, compIndex, '_N$fontFamily', { value: args.fontFamily });
            await this.setProp(nodeUuid, compIndex, 'fontFamily', { value: args.fontFamily });
        }

        if (args.font !== undefined) {
            if (!args.font || args.font === '') {
                // Clear custom font
                await this.setProp(nodeUuid, compIndex, 'font', { type: 'cc.Font', value: { uuid: '' } });
            } else {
                // Resolve font asset
                let fontUuid = args.font;
                if (fontUuid.startsWith('db://')) {
                    try {
                        const info = await Editor.Message.request('asset-db', 'query-asset-info', fontUuid);
                        if (!info) return { success: false, error: `Font asset not found: ${fontUuid}` };
                        fontUuid = info.uuid;
                    } catch (e: any) {
                        return { success: false, error: `Failed to resolve font: ${e.message}` };
                    }
                }
                await this.setProp(nodeUuid, compIndex, 'font', { type: 'cc.Font', value: { uuid: fontUuid } });
                // Auto-switch to custom font mode
                await this.setProp(nodeUuid, compIndex, '_isSystemFontUsed', { value: false });
                await this.setProp(nodeUuid, compIndex, 'useSystemFont', { value: false });
            }
        }

        return { success: true, message: `✅ Font updated` };
    }

    private async handleSetStyle(args: any): Promise<ToolResponse> {
        const r = await this.resolveTextNode(args);
        if ('success' in r) return r;
        const { nodeUuid, compIndex } = r;
        const changes: string[] = [];

        if (args.fontSize !== undefined) {
            await this.setProp(nodeUuid, compIndex, 'fontSize', { value: args.fontSize });
            changes.push(`fontSize=${args.fontSize}`);
        }
        if (args.lineHeight !== undefined) {
            await this.setProp(nodeUuid, compIndex, 'lineHeight', { value: args.lineHeight });
            changes.push(`lineHeight=${args.lineHeight}`);
        }
        if (args.horizontalAlign !== undefined) {
            const val = typeof args.horizontalAlign === 'string' ? (ALIGN_H[args.horizontalAlign] ?? 0) : args.horizontalAlign;
            await this.setProp(nodeUuid, compIndex, 'horizontalAlign', { type: 'Enum', value: val });
            changes.push(`hAlign=${args.horizontalAlign}`);
        }
        if (args.verticalAlign !== undefined) {
            const val = typeof args.verticalAlign === 'string' ? (ALIGN_V[args.verticalAlign] ?? 0) : args.verticalAlign;
            await this.setProp(nodeUuid, compIndex, 'verticalAlign', { type: 'Enum', value: val });
            changes.push(`vAlign=${args.verticalAlign}`);
        }
        if (args.overflow !== undefined) {
            const val = typeof args.overflow === 'string' ? (OVERFLOW[args.overflow] ?? 0) : args.overflow;
            await this.setProp(nodeUuid, compIndex, 'overflow', { type: 'Enum', value: val });
            changes.push(`overflow=${args.overflow}`);
        }
        if (args.enableWrapText !== undefined) {
            await this.setProp(nodeUuid, compIndex, 'enableWrapText', { value: !!args.enableWrapText });
            changes.push(`wrap=${args.enableWrapText}`);
        }
        if (args.isBold !== undefined) {
            await this.setProp(nodeUuid, compIndex, 'isBold', { value: !!args.isBold });
            changes.push(`bold=${args.isBold}`);
        }
        if (args.isItalic !== undefined) {
            await this.setProp(nodeUuid, compIndex, 'isItalic', { value: !!args.isItalic });
            changes.push(`italic=${args.isItalic}`);
        }
        if (args.isUnderline !== undefined) {
            await this.setProp(nodeUuid, compIndex, '_isUnderline', { value: !!args.isUnderline });
            changes.push(`underline=${args.isUnderline}`);
        }
        if (args.underlineHeight !== undefined) {
            await this.setProp(nodeUuid, compIndex, '_underlineHeight', { value: args.underlineHeight });
            changes.push(`underlineH=${args.underlineHeight}`);
        }
        if (args.cacheMode !== undefined) {
            const val = typeof args.cacheMode === 'string' ? (CACHE_MODE[args.cacheMode] ?? 0) : args.cacheMode;
            await this.setProp(nodeUuid, compIndex, 'cacheMode', { type: 'Enum', value: val });
            changes.push(`cache=${args.cacheMode}`);
        }
        if (args.color !== undefined) {
            const colorVal = this.parseColor(args.color);
            await this.setProp(nodeUuid, compIndex, 'color', { type: 'cc.Color', value: colorVal });
            changes.push(`color`);
        }

        if (changes.length === 0) {
            return { success: false, error: 'No style properties provided. Available: fontSize, lineHeight, horizontalAlign, verticalAlign, overflow, enableWrapText, isBold, isItalic, isUnderline, underlineHeight, cacheMode, color' };
        }

        return { success: true, message: `✅ Style updated: ${changes.join(', ')}` };
    }

    private async handleSetOutline(args: any): Promise<ToolResponse> {
        const r = await this.resolveTextNode(args);
        if ('success' in r) return r;
        const { nodeUuid, compIndex } = r;
        const changes: string[] = [];

        if (args.enabled !== undefined) {
            await this.setProp(nodeUuid, compIndex, '_enableOutline', { value: !!args.enabled });
            changes.push(`enabled=${args.enabled}`);
        }
        if (args.color !== undefined) {
            await this.setProp(nodeUuid, compIndex, '_outlineColor', { type: 'cc.Color', value: this.parseColor(args.color) });
            changes.push('color');
        }
        if (args.width !== undefined) {
            await this.setProp(nodeUuid, compIndex, '_outlineWidth', { value: args.width });
            changes.push(`width=${args.width}`);
        }

        if (changes.length === 0) {
            // Default: enable outline
            await this.setProp(nodeUuid, compIndex, '_enableOutline', { value: true });
            changes.push('enabled=true');
        }

        return { success: true, message: `✅ Outline updated: ${changes.join(', ')}` };
    }

    private async handleSetShadow(args: any): Promise<ToolResponse> {
        const r = await this.resolveTextNode(args);
        if ('success' in r) return r;
        const { nodeUuid, compIndex } = r;
        const changes: string[] = [];

        if (args.enabled !== undefined) {
            await this.setProp(nodeUuid, compIndex, '_enableShadow', { value: !!args.enabled });
            changes.push(`enabled=${args.enabled}`);
        }
        if (args.color !== undefined) {
            await this.setProp(nodeUuid, compIndex, '_shadowColor', { type: 'cc.Color', value: this.parseColor(args.color) });
            changes.push('color');
        }
        if (args.offset !== undefined) {
            // Vec2 needs x/y sub-properties set individually
            if (args.offset.x !== undefined) {
                await this.setProp(nodeUuid, compIndex, '_shadowOffset.x', { value: args.offset.x });
            }
            if (args.offset.y !== undefined) {
                await this.setProp(nodeUuid, compIndex, '_shadowOffset.y', { value: args.offset.y });
            }
            changes.push(`offset=${JSON.stringify(args.offset)}`);
        }
        if (args.blur !== undefined) {
            await this.setProp(nodeUuid, compIndex, '_shadowBlur', { value: args.blur });
            changes.push(`blur=${args.blur}`);
        }

        if (changes.length === 0) {
            await this.setProp(nodeUuid, compIndex, '_enableShadow', { value: true });
            changes.push('enabled=true');
        }

        return { success: true, message: `✅ Shadow updated: ${changes.join(', ')}` };
    }

    private async handleBatchSetFont(args: any): Promise<ToolResponse> {
        const useSystemFont = args.useSystemFont === true || args.font === '' || args.font === undefined;

        // Resolve font asset (if custom font specified)
        let fontUuid: string | null = null;
        if (!useSystemFont && args.font) {
            fontUuid = args.font;
            if (fontUuid!.startsWith('db://')) {
                try {
                    const info = await Editor.Message.request('asset-db', 'query-asset-info', fontUuid);
                    if (!info) return { success: false, error: `Font asset not found: ${fontUuid}` };
                    fontUuid = info.uuid;
                } catch (e: any) {
                    return { success: false, error: `Failed to resolve font: ${e.message}` };
                }
            }
        }

        // Batch font only applies to cc.Label and cc.RichText
        const allNodes = await this.getAllTextNodes();
        const fontTargets = allNodes.filter(n => n.compType === 'cc.Label' || n.compType === 'cc.RichText');
        const filter = args.filter?.toLowerCase();
        const targets = filter ? fontTargets.filter(l => l.name.toLowerCase().includes(filter)) : fontTargets;

        let updated = 0;
        for (const label of targets) {
            try {
                if (useSystemFont) {
                    // Switch to system font: clear custom font, enable system font
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: label.uuid,
                        path: `__comps__.${label.compIndex}.font`,
                        dump: { type: 'cc.Font', value: { uuid: '' } }
                    });
                    const sysPath = label.compType === 'cc.Label' ? '_isSystemFontUsed' : 'useSystemFont';
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: label.uuid,
                        path: `__comps__.${label.compIndex}.${sysPath}`,
                        dump: { value: true }
                    });
                    if (args.fontFamily) {
                        const famPath = label.compType === 'cc.Label' ? '_N$fontFamily' : 'fontFamily';
                        await Editor.Message.request('scene', 'set-property', {
                            uuid: label.uuid,
                            path: `__comps__.${label.compIndex}.${famPath}`,
                            dump: { value: args.fontFamily }
                        });
                    }
                } else {
                    // Set custom font
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: label.uuid,
                        path: `__comps__.${label.compIndex}.font`,
                        dump: { type: 'cc.Font', value: { uuid: fontUuid! } }
                    });
                    const sysPath = label.compType === 'cc.Label' ? '_isSystemFontUsed' : 'useSystemFont';
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: label.uuid,
                        path: `__comps__.${label.compIndex}.${sysPath}`,
                        dump: { value: false }
                    });
                }
                updated++;
            } catch { /* skip */ }
        }

        const mode = useSystemFont ? 'system font' : 'custom font';
        return {
            success: true,
            message: `✅ Font updated to ${mode} on ${updated}/${targets.length} text nodes${filter ? ` (filter: "${args.filter}")` : ''}`,
            data: { updated, total: targets.length }
        };
    }

    private async handleBatchSetStyle(args: any): Promise<ToolResponse> {
        // Batch style applies to cc.Label and cc.RichText (both have fontSize)
        const allNodes = await this.getAllTextNodes();
        const styleTargets = allNodes.filter(n => n.compType === 'cc.Label' || n.compType === 'cc.RichText');
        const filter = args.filter?.toLowerCase();
        const targets = filter ? styleTargets.filter(l => l.name.toLowerCase().includes(filter)) : styleTargets;

        let updated = 0;
        for (const label of targets) {
            try {
                if (args.fontSize !== undefined) {
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: label.uuid,
                        path: `__comps__.${label.compIndex}.fontSize`,
                        dump: { value: args.fontSize }
                    });
                }
                if (args.isBold !== undefined) {
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: label.uuid,
                        path: `__comps__.${label.compIndex}.isBold`,
                        dump: { value: !!args.isBold }
                    });
                }
                if (args.color !== undefined) {
                    const colorVal = this.parseColor(args.color);
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: label.uuid,
                        path: `__comps__.${label.compIndex}.color`,
                        dump: { type: 'cc.Color', value: colorVal }
                    });
                }
                updated++;
            } catch { /* skip */ }
        }

        return {
            success: true,
            message: `✅ Style updated on ${updated}/${targets.length} Label nodes`,
            data: { updated, total: targets.length }
        };
    }

    /** Parse color from hex string or RGBA object */
    private parseColor(color: any): { r: number; g: number; b: number; a: number } {
        if (typeof color === 'string' && color.startsWith('#')) {
            const hex = color.slice(1);
            return {
                r: parseInt(hex.substring(0, 2), 16) || 0,
                g: parseInt(hex.substring(2, 4), 16) || 0,
                b: parseInt(hex.substring(4, 6), 16) || 0,
                a: hex.length >= 8 ? parseInt(hex.substring(6, 8), 16) : 255
            };
        }
        if (typeof color === 'object' && color !== null) {
            return { r: color.r ?? 255, g: color.g ?? 255, b: color.b ?? 255, a: color.a ?? 255 };
        }
        return { r: 255, g: 255, b: 255, a: 255 };
    }
}
