"use strict";
/**
 * Label Handler — cocos_label
 * Manage cc.Label, cc.RichText, cc.EditBox text/font properties.
 * Query, set text, font style, outline, shadow, batch operations.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.FontHandler = void 0;
const param_validator_1 = require("../utils/param-validator");
const node_resolver_1 = require("../utils/node-resolver");
const ACTION_PARAMS = {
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
        ] },
    // Outline
    set_outline: { required: ['node'], optional: ['enabled', 'color', 'width'] },
    // Shadow
    set_shadow: { required: ['node'], optional: ['enabled', 'color', 'offset', 'blur'] },
    // Batch: find all Labels and optionally replace font (font="" or useSystemFont=true to clear custom font)
    batch_set_font: { required: [], optional: ['font', 'useSystemFont', 'fontFamily', 'filter'] },
    batch_set_style: { required: [], optional: ['fontSize', 'isBold', 'color', 'filter'] },
};
const ALIGN_H = { LEFT: 0, CENTER: 1, RIGHT: 2, left: 0, center: 1, right: 2 };
const ALIGN_V = { TOP: 0, CENTER: 1, BOTTOM: 2, top: 0, center: 1, bottom: 2 };
const OVERFLOW = { NONE: 0, CLAMP: 1, SHRINK: 2, RESIZE_HEIGHT: 3, none: 0, clamp: 1, shrink: 2, resize_height: 3 };
const CACHE_MODE = { NONE: 0, BITMAP: 1, CHAR: 2, none: 0, bitmap: 1, char: 2 };
class FontHandler {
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
    async execute(args) {
        if (args.nodePath && !args.node)
            args.node = args.nodePath;
        if (args.string && !args.text)
            args.text = args.string;
        if (args.content && !args.text)
            args.text = args.content;
        const validationError = (0, param_validator_1.validateArgs)(args, 'label', ACTION_PARAMS);
        if (validationError)
            return validationError;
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
        }
        catch (err) {
            return { success: false, error: err.message };
        }
    }
    /**
     * Resolve node → find text component (cc.Label, cc.RichText, or cc.EditBox).
     * Returns compType so handlers can branch on component type.
     */
    async resolveTextNode(args) {
        const resolved = await (0, node_resolver_1.safeResolveNode)(args.node);
        if (typeof resolved !== 'string')
            return resolved;
        const nodeUuid = resolved;
        const nodeDump = await Editor.Message.request('scene', 'query-node', nodeUuid);
        if (!(nodeDump === null || nodeDump === void 0 ? void 0 : nodeDump.__comps__)) {
            return { success: false, error: `Node has no components.` };
        }
        const comps = nodeDump.__comps__;
        let compIndex = -1;
        let compType = '';
        for (const type of FontHandler.TEXT_COMPONENTS) {
            const idx = comps.findIndex((c) => c.cid === type || c.type === type);
            if (idx >= 0) {
                compIndex = idx;
                compType = type;
                break;
            }
        }
        if (compIndex < 0) {
            const types = comps.map((c) => c.cid || c.type || 'unknown');
            return {
                success: false,
                error: `No text component (Label/RichText/EditBox) found on "${args.node}". Components: [${types.join(', ')}]`
            };
        }
        const props = comps[compIndex].value || {};
        return { nodeUuid, compIndex, compType, props };
    }
    pv(props, key) {
        var _a;
        return (_a = props === null || props === void 0 ? void 0 : props[key]) === null || _a === void 0 ? void 0 : _a.value;
    }
    async setProp(nodeUuid, compIndex, path, dump) {
        await Editor.Message.request('scene', 'set-property', {
            uuid: nodeUuid,
            path: `__comps__.${compIndex}.${path}`,
            dump
        });
    }
    /** Get all text component nodes in scene via query-node-tree */
    async getAllTextNodes(typeFilter) {
        var _a;
        const results = [];
        try {
            const tree = await Editor.Message.request('scene', 'query-node-tree');
            const uuids = this.collectUuids(tree);
            for (const uuid of uuids) {
                try {
                    const dump = await Editor.Message.request('scene', 'query-node', uuid);
                    if (!(dump === null || dump === void 0 ? void 0 : dump.__comps__))
                        continue;
                    for (const type of FontHandler.TEXT_COMPONENTS) {
                        if (typeFilter && type !== typeFilter)
                            continue;
                        const idx = dump.__comps__.findIndex((c) => c.cid === type || c.type === type);
                        if (idx >= 0) {
                            results.push({ uuid, name: ((_a = dump.name) === null || _a === void 0 ? void 0 : _a.value) || '', compType: type, compIndex: idx });
                            break;
                        }
                    }
                }
                catch ( /* skip */_b) { /* skip */ }
            }
        }
        catch ( /* ignore */_c) { /* ignore */ }
        return results;
    }
    collectUuids(node) {
        const uuids = [];
        if (!node)
            return uuids;
        if (node.uuid)
            uuids.push(node.uuid);
        const children = node.children || node.__children__;
        if (Array.isArray(children)) {
            for (const child of children) {
                uuids.push(...this.collectUuids(child));
            }
        }
        return uuids;
    }
    // ─── Action Handlers ──────────────────────────────
    async handleInfo(args) {
        var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q, _r, _s, _t, _u, _v, _w, _x, _y, _z, _0, _1, _2, _3, _4, _5, _6, _7, _8, _9, _10, _11, _12, _13, _14, _15, _16, _17, _18, _19, _20, _21, _22, _23, _24, _25, _26, _27, _28;
        const r = await this.resolveTextNode(args);
        if ('success' in r)
            return r;
        const { nodeUuid, compIndex, compType, props } = r;
        const fontUuid = ((_a = this.pv(props, 'font')) === null || _a === void 0 ? void 0 : _a.uuid) || ((_b = this.pv(props, '_N$file')) === null || _b === void 0 ? void 0 : _b.uuid);
        let fontPath = '';
        if (fontUuid) {
            try {
                const info = await Editor.Message.request('asset-db', 'query-asset-info', fontUuid);
                fontPath = (info === null || info === void 0 ? void 0 : info.url) || '';
            }
            catch ( /* ignore */_29) { /* ignore */ }
        }
        // Common fields
        const data = {
            node: args.node, nodeUuid, componentIndex: compIndex,
            componentType: compType,
            text: (_c = this.pv(props, 'string')) !== null && _c !== void 0 ? _c : '',
        };
        if (compType === 'cc.Label') {
            Object.assign(data, {
                fontSize: (_d = this.pv(props, 'fontSize')) !== null && _d !== void 0 ? _d : 40,
                lineHeight: (_e = this.pv(props, 'lineHeight')) !== null && _e !== void 0 ? _e : 40,
                horizontalAlign: (_f = this.pv(props, 'horizontalAlign')) !== null && _f !== void 0 ? _f : 0,
                verticalAlign: (_g = this.pv(props, 'verticalAlign')) !== null && _g !== void 0 ? _g : 0,
                overflow: (_h = this.pv(props, 'overflow')) !== null && _h !== void 0 ? _h : 0,
                enableWrapText: (_j = this.pv(props, 'enableWrapText')) !== null && _j !== void 0 ? _j : true,
                useSystemFont: (_l = (_k = this.pv(props, '_isSystemFontUsed')) !== null && _k !== void 0 ? _k : this.pv(props, 'useSystemFont')) !== null && _l !== void 0 ? _l : true,
                fontFamily: (_o = (_m = this.pv(props, '_N$fontFamily')) !== null && _m !== void 0 ? _m : this.pv(props, 'fontFamily')) !== null && _o !== void 0 ? _o : 'Arial',
                font: fontPath || fontUuid || null,
                color: (_q = (_p = this.pv(props, 'color')) !== null && _p !== void 0 ? _p : this.pv(props, '_color')) !== null && _q !== void 0 ? _q : { r: 255, g: 255, b: 255, a: 255 },
                isBold: (_r = this.pv(props, 'isBold')) !== null && _r !== void 0 ? _r : false,
                isItalic: (_s = this.pv(props, 'isItalic')) !== null && _s !== void 0 ? _s : false,
                isUnderline: (_u = (_t = this.pv(props, '_isUnderline')) !== null && _t !== void 0 ? _t : this.pv(props, 'isUnderline')) !== null && _u !== void 0 ? _u : false,
                underlineHeight: (_w = (_v = this.pv(props, '_underlineHeight')) !== null && _v !== void 0 ? _v : this.pv(props, 'underlineHeight')) !== null && _w !== void 0 ? _w : 2,
                cacheMode: (_x = this.pv(props, 'cacheMode')) !== null && _x !== void 0 ? _x : 0,
                outline: {
                    enabled: (_z = (_y = this.pv(props, '_enableOutline')) !== null && _y !== void 0 ? _y : this.pv(props, 'enableOutline')) !== null && _z !== void 0 ? _z : false,
                    color: (_1 = (_0 = this.pv(props, '_outlineColor')) !== null && _0 !== void 0 ? _0 : this.pv(props, 'outlineColor')) !== null && _1 !== void 0 ? _1 : { r: 0, g: 0, b: 0, a: 255 },
                    width: (_3 = (_2 = this.pv(props, '_outlineWidth')) !== null && _2 !== void 0 ? _2 : this.pv(props, 'outlineWidth')) !== null && _3 !== void 0 ? _3 : 2,
                },
                shadow: {
                    enabled: (_5 = (_4 = this.pv(props, '_enableShadow')) !== null && _4 !== void 0 ? _4 : this.pv(props, 'enableShadow')) !== null && _5 !== void 0 ? _5 : false,
                    color: (_7 = (_6 = this.pv(props, '_shadowColor')) !== null && _6 !== void 0 ? _6 : this.pv(props, 'shadowColor')) !== null && _7 !== void 0 ? _7 : { r: 0, g: 0, b: 0, a: 255 },
                    offset: (_9 = (_8 = this.pv(props, '_shadowOffset')) !== null && _8 !== void 0 ? _8 : this.pv(props, 'shadowOffset')) !== null && _9 !== void 0 ? _9 : { x: 2, y: 2 },
                    blur: (_11 = (_10 = this.pv(props, '_shadowBlur')) !== null && _10 !== void 0 ? _10 : this.pv(props, 'shadowBlur')) !== null && _11 !== void 0 ? _11 : 2,
                },
            });
        }
        else if (compType === 'cc.RichText') {
            Object.assign(data, {
                fontSize: (_12 = this.pv(props, 'fontSize')) !== null && _12 !== void 0 ? _12 : 40,
                lineHeight: (_13 = this.pv(props, 'lineHeight')) !== null && _13 !== void 0 ? _13 : 40,
                maxWidth: (_14 = this.pv(props, 'maxWidth')) !== null && _14 !== void 0 ? _14 : 0,
                horizontalAlign: (_15 = this.pv(props, 'horizontalAlign')) !== null && _15 !== void 0 ? _15 : 0,
                verticalAlign: (_16 = this.pv(props, 'verticalAlign')) !== null && _16 !== void 0 ? _16 : 0,
                fontColor: (_17 = this.pv(props, 'fontColor')) !== null && _17 !== void 0 ? _17 : { r: 255, g: 255, b: 255, a: 255 },
                useSystemFont: (_18 = this.pv(props, 'useSystemFont')) !== null && _18 !== void 0 ? _18 : true,
                fontFamily: (_19 = this.pv(props, 'fontFamily')) !== null && _19 !== void 0 ? _19 : 'Arial',
                font: fontPath || fontUuid || null,
                cacheMode: (_20 = this.pv(props, 'cacheMode')) !== null && _20 !== void 0 ? _20 : 0,
                handleTouchEvent: (_21 = this.pv(props, 'handleTouchEvent')) !== null && _21 !== void 0 ? _21 : true,
                imageAtlas: ((_22 = this.pv(props, 'imageAtlas')) === null || _22 === void 0 ? void 0 : _22.uuid) || null,
            });
        }
        else if (compType === 'cc.EditBox') {
            Object.assign(data, {
                placeholder: (_23 = this.pv(props, 'placeholder')) !== null && _23 !== void 0 ? _23 : '',
                inputFlag: (_24 = this.pv(props, 'inputFlag')) !== null && _24 !== void 0 ? _24 : 5,
                inputMode: (_25 = this.pv(props, 'inputMode')) !== null && _25 !== void 0 ? _25 : 0,
                returnType: (_26 = this.pv(props, 'returnType')) !== null && _26 !== void 0 ? _26 : 0,
                maxLength: (_27 = this.pv(props, 'maxLength')) !== null && _27 !== void 0 ? _27 : 20,
                tabIndex: (_28 = this.pv(props, 'tabIndex')) !== null && _28 !== void 0 ? _28 : 0,
            });
        }
        return {
            success: true,
            message: `✅ ${compType} info`,
            data
        };
    }
    async handleList() {
        var _a, _b, _c, _d, _e;
        const textNodes = await this.getAllTextNodes();
        const details = [];
        for (const tn of textNodes) {
            try {
                const dump = await Editor.Message.request('scene', 'query-node', tn.uuid);
                const props = ((_b = (_a = dump === null || dump === void 0 ? void 0 : dump.__comps__) === null || _a === void 0 ? void 0 : _a[tn.compIndex]) === null || _b === void 0 ? void 0 : _b.value) || {};
                const entry = {
                    name: tn.name,
                    uuid: tn.uuid,
                    type: tn.compType,
                    text: (_c = this.pv(props, 'string')) !== null && _c !== void 0 ? _c : '',
                };
                if (tn.compType !== 'cc.EditBox') {
                    entry.fontSize = (_d = this.pv(props, 'fontSize')) !== null && _d !== void 0 ? _d : 40;
                }
                if (tn.compType === 'cc.EditBox') {
                    entry.placeholder = (_e = this.pv(props, 'placeholder')) !== null && _e !== void 0 ? _e : '';
                }
                details.push(entry);
            }
            catch ( /* skip */_f) { /* skip */ }
        }
        return {
            success: true,
            message: `✅ Found ${details.length} text nodes (Label: ${details.filter(d => d.type === 'cc.Label').length}, RichText: ${details.filter(d => d.type === 'cc.RichText').length}, EditBox: ${details.filter(d => d.type === 'cc.EditBox').length})`,
            data: { labels: details }
        };
    }
    async handleSetText(args) {
        const r = await this.resolveTextNode(args);
        if ('success' in r)
            return r;
        await this.setProp(r.nodeUuid, r.compIndex, 'string', { value: args.text });
        return { success: true, message: `✅ Text set to "${args.text.length > 30 ? args.text.substring(0, 30) + '...' : args.text}"` };
    }
    async handleSetFont(args) {
        const r = await this.resolveTextNode(args);
        if ('success' in r)
            return r;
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
            }
            else {
                // Resolve font asset
                let fontUuid = args.font;
                if (fontUuid.startsWith('db://')) {
                    try {
                        const info = await Editor.Message.request('asset-db', 'query-asset-info', fontUuid);
                        if (!info)
                            return { success: false, error: `Font asset not found: ${fontUuid}` };
                        fontUuid = info.uuid;
                    }
                    catch (e) {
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
    async handleSetStyle(args) {
        var _a, _b, _c, _d;
        const r = await this.resolveTextNode(args);
        if ('success' in r)
            return r;
        const { nodeUuid, compIndex } = r;
        const changes = [];
        if (args.fontSize !== undefined) {
            await this.setProp(nodeUuid, compIndex, 'fontSize', { value: args.fontSize });
            changes.push(`fontSize=${args.fontSize}`);
        }
        if (args.lineHeight !== undefined) {
            await this.setProp(nodeUuid, compIndex, 'lineHeight', { value: args.lineHeight });
            changes.push(`lineHeight=${args.lineHeight}`);
        }
        if (args.horizontalAlign !== undefined) {
            const val = typeof args.horizontalAlign === 'string' ? ((_a = ALIGN_H[args.horizontalAlign]) !== null && _a !== void 0 ? _a : 0) : args.horizontalAlign;
            await this.setProp(nodeUuid, compIndex, 'horizontalAlign', { type: 'Enum', value: val });
            changes.push(`hAlign=${args.horizontalAlign}`);
        }
        if (args.verticalAlign !== undefined) {
            const val = typeof args.verticalAlign === 'string' ? ((_b = ALIGN_V[args.verticalAlign]) !== null && _b !== void 0 ? _b : 0) : args.verticalAlign;
            await this.setProp(nodeUuid, compIndex, 'verticalAlign', { type: 'Enum', value: val });
            changes.push(`vAlign=${args.verticalAlign}`);
        }
        if (args.overflow !== undefined) {
            const val = typeof args.overflow === 'string' ? ((_c = OVERFLOW[args.overflow]) !== null && _c !== void 0 ? _c : 0) : args.overflow;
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
            const val = typeof args.cacheMode === 'string' ? ((_d = CACHE_MODE[args.cacheMode]) !== null && _d !== void 0 ? _d : 0) : args.cacheMode;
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
    async handleSetOutline(args) {
        const r = await this.resolveTextNode(args);
        if ('success' in r)
            return r;
        const { nodeUuid, compIndex } = r;
        const changes = [];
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
    async handleSetShadow(args) {
        const r = await this.resolveTextNode(args);
        if ('success' in r)
            return r;
        const { nodeUuid, compIndex } = r;
        const changes = [];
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
    async handleBatchSetFont(args) {
        var _a;
        const useSystemFont = args.useSystemFont === true || args.font === '' || args.font === undefined;
        // Resolve font asset (if custom font specified)
        let fontUuid = null;
        if (!useSystemFont && args.font) {
            fontUuid = args.font;
            if (fontUuid.startsWith('db://')) {
                try {
                    const info = await Editor.Message.request('asset-db', 'query-asset-info', fontUuid);
                    if (!info)
                        return { success: false, error: `Font asset not found: ${fontUuid}` };
                    fontUuid = info.uuid;
                }
                catch (e) {
                    return { success: false, error: `Failed to resolve font: ${e.message}` };
                }
            }
        }
        // Batch font only applies to cc.Label and cc.RichText
        const allNodes = await this.getAllTextNodes();
        const fontTargets = allNodes.filter(n => n.compType === 'cc.Label' || n.compType === 'cc.RichText');
        const filter = (_a = args.filter) === null || _a === void 0 ? void 0 : _a.toLowerCase();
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
                }
                else {
                    // Set custom font
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: label.uuid,
                        path: `__comps__.${label.compIndex}.font`,
                        dump: { type: 'cc.Font', value: { uuid: fontUuid } }
                    });
                    const sysPath = label.compType === 'cc.Label' ? '_isSystemFontUsed' : 'useSystemFont';
                    await Editor.Message.request('scene', 'set-property', {
                        uuid: label.uuid,
                        path: `__comps__.${label.compIndex}.${sysPath}`,
                        dump: { value: false }
                    });
                }
                updated++;
            }
            catch ( /* skip */_b) { /* skip */ }
        }
        const mode = useSystemFont ? 'system font' : 'custom font';
        return {
            success: true,
            message: `✅ Font updated to ${mode} on ${updated}/${targets.length} text nodes${filter ? ` (filter: "${args.filter}")` : ''}`,
            data: { updated, total: targets.length }
        };
    }
    async handleBatchSetStyle(args) {
        var _a;
        // Batch style applies to cc.Label and cc.RichText (both have fontSize)
        const allNodes = await this.getAllTextNodes();
        const styleTargets = allNodes.filter(n => n.compType === 'cc.Label' || n.compType === 'cc.RichText');
        const filter = (_a = args.filter) === null || _a === void 0 ? void 0 : _a.toLowerCase();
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
            }
            catch ( /* skip */_b) { /* skip */ }
        }
        return {
            success: true,
            message: `✅ Style updated on ${updated}/${targets.length} Label nodes`,
            data: { updated, total: targets.length }
        };
    }
    /** Parse color from hex string or RGBA object */
    parseColor(color) {
        var _a, _b, _c, _d;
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
            return { r: (_a = color.r) !== null && _a !== void 0 ? _a : 255, g: (_b = color.g) !== null && _b !== void 0 ? _b : 255, b: (_c = color.b) !== null && _c !== void 0 ? _c : 255, a: (_d = color.a) !== null && _d !== void 0 ? _d : 255 };
        }
        return { r: 255, g: 255, b: 255, a: 255 };
    }
}
exports.FontHandler = FontHandler;
// ─── Helpers ──────────────────────────────────────
FontHandler.TEXT_COMPONENTS = ['cc.Label', 'cc.RichText', 'cc.EditBox'];
