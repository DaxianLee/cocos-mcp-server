/**
 * Component Knowledge — Dev-only component research utilities.
 *
 * Provides cc.d.ts parsing, API doc parsing, dump conversion,
 * and knowledge file I/O for the component research system.
 */

import * as fs from 'fs';
import * as path from 'path';
import { getCreatorAppBundlePaths, buildVersionedApiDocUrl } from '../../../compat/api-adapter';

// ---------------------------------------------------------------------------
// Interfaces
// ---------------------------------------------------------------------------

export interface DtsPropertyInfo {
    type: string;
    readonly: boolean;
    description_en: string;
    description_zh: string;
    deprecated?: boolean;
}

export interface DtsMethodInfo {
    name: string;
    signature: string;
    description_en: string;
    description_zh: string;
    deprecated?: boolean;
}

export interface DtsClassInfo {
    className: string;
    extends: string;
    properties: Record<string, DtsPropertyInfo>;
    methods: DtsMethodInfo[];
    deprecated: string[];
    rawBlock?: string;
}

export interface RawProperty {
    type: string;
    value: any;
    readonly: boolean;
    enumList?: { name: string; value: number }[];
}

export interface ComponentKnowledge {
    description: string;
    inherits?: string;
    creatorVersion?: string;
    properties: Record<string, { type: string; description: string; default?: any }>;
    usage?: {
        requires?: string[];
        typical_setup?: string[];
        notes?: string[];
    };
    methods?: string[];
    events?: string[];
}

export interface ParsedWebApi {
    properties: { name: string; type: string; description: string }[];
    methods: { name: string; signature: string; description: string }[];
}

// ---------------------------------------------------------------------------
// Path helpers
// ---------------------------------------------------------------------------

/**
 * Returns the plugin root directory (where package.json lives).
 * Works both in source (source/tools/cocos/utils/) and dist (dist/tools/cocos/utils/).
 */
export function getPluginRoot(): string {
    return path.resolve(__dirname, '../../../..');
}

/**
 * Returns the Cocos Creator project root directory.
 * Uses Editor.Project.path when running inside the editor,
 * falls back to plugin root for standalone/test usage.
 */
export function getProjectRoot(): string {
    try {
        const projectPath = (globalThis as any).Editor?.Project?.path;
        if (projectPath && fs.existsSync(projectPath)) {
            return projectPath;
        }
    } catch {}
    return getPluginRoot();
}

/**
 * Returns the knowledge storage directory and ensures it exists.
 */
function getKnowledgeDir(): string {
    const dir = path.join(getPluginRoot(), 'dev-knowledge', 'components');
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
    return dir;
}

/**
 * Returns the path to the cc.d.ts file from @cocos/creator-types.
 * Searches multiple candidate locations:
 * 1. Project node_modules/@cocos/creator-types/engine/cc.d.ts
 * 2. Plugin node_modules/@cocos/creator-types/engine/cc.d.ts
 * 3. Project temp/declarations/cc.d.ts (follows /// <reference> pointer)
 * 4. Cocos Creator app bundle (macOS)
 */
function getDtsPath(): string {
    const projectRoot = getProjectRoot();
    const pluginRoot = getPluginRoot();
    const candidates: string[] = [
        path.join(projectRoot, 'node_modules', '@cocos', 'creator-types', 'engine', 'cc.d.ts'),
        path.join(pluginRoot, 'node_modules', '@cocos', 'creator-types', 'engine', 'cc.d.ts'),
    ];

    // Check temp/declarations/cc.d.ts for a /// <reference> pointer to the real file
    const tempDts = path.join(projectRoot, 'temp', 'declarations', 'cc.d.ts');
    if (fs.existsSync(tempDts)) {
        try {
            const content = fs.readFileSync(tempDts, 'utf-8');
            const refMatch = content.match(/\/\/\/\s*<reference\s+path="([^"]+)"/);
            if (refMatch && fs.existsSync(refMatch[1])) {
                candidates.unshift(refMatch[1]);
            }
        } catch {}
    }

    // Cocos Creator app bundle (macOS) — version-adaptive paths
    candidates.push(...getCreatorAppBundlePaths());

    for (const candidate of candidates) {
        if (fs.existsSync(candidate)) {
            return candidate;
        }
    }
    return candidates[0]; // fallback
}

// ---------------------------------------------------------------------------
// cc.d.ts parser
// ---------------------------------------------------------------------------

/**
 * Extract the class block for `className` from cc.d.ts using brace counting.
 * Returns the raw text between `export class Foo ... {` and its matching `}`.
 */
function extractClassBlock(content: string, className: string): { block: string; extendsClause: string } | null {
    // Match `export class ClassName` or `export abstract class ClassName`
    const pattern = new RegExp(
        `(?:^|\\n)(\\s*export\\s+(?:abstract\\s+)?class\\s+${escapeRegex(className)}\\s+(?:extends\\s+[\\w.]+\\s*)?(?:implements\\s+[\\w.,\\s]+\\s*)?\\{)`,
    );
    const match = content.match(pattern);
    if (!match) return null;

    const header = match[1];
    const startIndex = content.indexOf(header);
    if (startIndex === -1) return null;

    // Extract extends clause
    const extendsMatch = header.match(/extends\s+([\w.]+)/);
    const extendsClause = extendsMatch ? extendsMatch[1] : '';

    // Find the opening brace in the header
    const braceStart = content.indexOf('{', startIndex);
    if (braceStart === -1) return null;

    // Count braces to find the matching close
    let depth = 1;
    let i = braceStart + 1;
    while (i < content.length && depth > 0) {
        const ch = content[i];
        if (ch === '{') depth++;
        else if (ch === '}') depth--;
        i++;
    }

    if (depth !== 0) return null;

    const block = content.substring(braceStart + 1, i - 1);
    return { block, extendsClause };
}

function escapeRegex(str: string): string {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Parse JSDoc comment above a member.  Extracts @en and @zh descriptions
 * and detects @deprecated markers.
 */
function parseJsDoc(comment: string): { en: string; zh: string; deprecated: boolean } {
    let en = '';
    let zh = '';
    let deprecated = false;

    if (!comment) return { en, zh, deprecated };

    // Strip comment delimiters
    const cleaned = comment
        .replace(/\/\*\*?/g, '')
        .replace(/\*\//g, '')
        .replace(/^\s*\*\s?/gm, '')
        .trim();

    // Detect @deprecated
    if (/@deprecated/i.test(cleaned)) {
        deprecated = true;
    }

    // Extract @en ... (until next @ tag or end)
    const enMatch = cleaned.match(/@en\s+([\s\S]*?)(?=@\w|$)/);
    if (enMatch) {
        en = enMatch[1].replace(/\n/g, ' ').trim();
    }

    // Extract @zh ... (until next @ tag or end)
    const zhMatch = cleaned.match(/@zh\s+([\s\S]*?)(?=@\w|$)/);
    if (zhMatch) {
        zh = zhMatch[1].replace(/\n/g, ' ').trim();
    }

    // If no @en/@zh tags, use the whole comment as English description
    if (!en && !zh && !deprecated) {
        const plain = cleaned.replace(/@\w+[\s\S]*$/, '').trim();
        if (plain) en = plain.replace(/\n/g, ' ').trim();
    }

    return { en, zh, deprecated };
}

/**
 * Parse a class block to extract properties, methods, and deprecated items.
 */
function parseClassBlock(block: string): {
    properties: Record<string, DtsPropertyInfo>;
    methods: DtsMethodInfo[];
    deprecated: string[];
} {
    const properties: Record<string, DtsPropertyInfo> = {};
    const methods: DtsMethodInfo[] = [];
    const deprecated: string[] = [];

    const lines = block.split('\n');

    for (let idx = 0; idx < lines.length; idx++) {
        const line = lines[idx].trim();

        // Collect JSDoc: look backwards from the current line
        // We process forward, so we look for getter/setter/method lines
        // and gather the preceding JSDoc block.

        // --- getter ---
        const getMatch = line.match(/^(?:get\s+)(\w+)\s*\(\s*\)\s*:\s*(.+?)\s*;/);
        if (getMatch) {
            const name = getMatch[1];
            const type = getMatch[2];
            const jsdoc = gatherJsDoc(lines, idx);
            const { en, zh, deprecated: dep } = parseJsDoc(jsdoc);

            if (!properties[name]) {
                properties[name] = { type, readonly: true, description_en: en, description_zh: zh };
            } else {
                // Merge: already had setter → not readonly; update descriptions if richer
                properties[name].type = type;
                if (en) properties[name].description_en = en;
                if (zh) properties[name].description_zh = zh;
            }
            if (dep) {
                properties[name].deprecated = true;
                deprecated.push(name);
            }
            continue;
        }

        // --- setter ---
        const setMatch = line.match(/^set\s+(\w+)\s*\(/);
        if (setMatch) {
            const name = setMatch[1];
            if (properties[name]) {
                properties[name].readonly = false;
            } else {
                // Setter seen before getter — fill in later
                const jsdoc = gatherJsDoc(lines, idx);
                const { en, zh, deprecated: dep } = parseJsDoc(jsdoc);
                properties[name] = { type: 'unknown', readonly: false, description_en: en, description_zh: zh };
                if (dep) {
                    properties[name].deprecated = true;
                    deprecated.push(name);
                }
            }
            continue;
        }

        // --- plain property declaration (no get/set) ---
        const propMatch = line.match(/^(?:readonly\s+)?(\w+)\s*(?:\??\s*):\s*(.+?)\s*;/);
        if (propMatch && !line.startsWith('static') && !line.includes('(')) {
            const name = propMatch[1];
            const type = propMatch[2];
            const isReadonly = line.startsWith('readonly');
            const jsdoc = gatherJsDoc(lines, idx);
            const { en, zh, deprecated: dep } = parseJsDoc(jsdoc);

            if (!properties[name]) {
                properties[name] = { type, readonly: isReadonly, description_en: en, description_zh: zh };
                if (dep) {
                    properties[name].deprecated = true;
                    deprecated.push(name);
                }
            }
            continue;
        }

        // --- method ---
        const methodMatch = line.match(/^(\w+)\s*(<[^>]*>)?\s*\(([^)]*)\)\s*:\s*(.+?)\s*;/);
        if (methodMatch) {
            const name = methodMatch[1];
            // Skip constructors
            if (name === 'constructor') continue;
            const signature = line.replace(/;$/, '').trim();
            const jsdoc = gatherJsDoc(lines, idx);
            const { en, zh, deprecated: dep } = parseJsDoc(jsdoc);

            methods.push({
                name,
                signature,
                description_en: en,
                description_zh: zh,
                ...(dep ? { deprecated: true } : {}),
            });
            if (dep) deprecated.push(name);
            continue;
        }

        // --- method with no return type (void implicit) or complex signatures ---
        const methodMatch2 = line.match(/^(\w+)\s*\(([^)]*)\)\s*;/);
        if (methodMatch2) {
            const name = methodMatch2[1];
            if (name === 'constructor') continue;
            const signature = line.replace(/;$/, '').trim();
            const jsdoc = gatherJsDoc(lines, idx);
            const { en, zh, deprecated: dep } = parseJsDoc(jsdoc);

            methods.push({
                name,
                signature,
                description_en: en,
                description_zh: zh,
                ...(dep ? { deprecated: true } : {}),
            });
            if (dep) deprecated.push(name);
        }
    }

    return { properties, methods, deprecated };
}

/**
 * Gather the JSDoc comment block immediately preceding line at `targetIdx`.
 */
function gatherJsDoc(lines: string[], targetIdx: number): string {
    // Walk backwards to find */ then continue to /**
    let end = -1;
    for (let i = targetIdx - 1; i >= 0; i--) {
        const trimmed = lines[i].trim();
        if (trimmed === '') continue; // skip blank lines
        if (trimmed.endsWith('*/')) {
            end = i;
            break;
        }
        // If it's not blank and not end of comment, stop
        break;
    }
    if (end === -1) return '';

    // Now find the start of the comment
    let start = end;
    for (let i = end; i >= 0; i--) {
        if (lines[i].trim().startsWith('/**') || lines[i].trim().startsWith('/*')) {
            start = i;
            break;
        }
    }

    return lines.slice(start, end + 1).join('\n');
}

/**
 * Class name aliases: maps component short names to actual d.ts class names.
 * Some components use "XxxComponent" naming in d.ts (legacy pattern).
 */
const CLASS_NAME_ALIASES: Record<string, string[]> = {
    'RichText': ['RichText', 'RichTextComponent'],
    'Graphics': ['Graphics', 'GraphicsComponent'],
    'Mask': ['Mask', 'MaskComponent'],
    // Sub-namespace components — strip prefix and try variations
    'sp.Skeleton': ['Skeleton'],  // handled via namespace-aware search
    'dragonBones.ArmatureDisplay': ['ArmatureDisplay'],
};

/**
 * Strip component type prefix to get d.ts class name.
 * Handles: "cc.Button" → "Button", "sp.Skeleton" → "sp.Skeleton", "dragonBones.X" → "dragonBones.X"
 */
export function componentTypeToClassName(componentType: string): string {
    if (componentType.startsWith('cc.')) return componentType.slice(3);
    return componentType; // sp.Skeleton, dragonBones.ArmatureDisplay keep as-is for alias lookup
}

/** Cached d.ts content to avoid re-reading the large file */
let _dtsContentCache: string | null = null;
let _dtsPathCache: string | null = null;

function getDtsContent(): string | null {
    const dtsPath = getDtsPath();
    if (_dtsPathCache === dtsPath && _dtsContentCache) {
        return _dtsContentCache;
    }
    if (!fs.existsSync(dtsPath)) return null;
    try {
        _dtsContentCache = fs.readFileSync(dtsPath, 'utf-8');
        _dtsPathCache = dtsPath;
        return _dtsContentCache;
    } catch {
        return null;
    }
}

/**
 * Parse a class definition from cc.d.ts by class name (without `cc.` prefix).
 * Supports class name aliases and optional parent class recursion.
 *
 * @param className - Short class name, e.g. "Button", "Sprite", "Label"
 * @param options - { recursive: boolean } - if true, merge parent class properties
 * @returns Parsed class info or null if not found
 */
export function parseDtsClass(className: string, options?: { recursive?: boolean }): DtsClassInfo | null {
    const content = getDtsContent();
    if (!content) return null;

    // Try aliases first, then the original name
    const candidates = CLASS_NAME_ALIASES[className] || [className];
    let result: { block: string; extendsClause: string } | null = null;
    let matchedName = className;

    for (const candidate of candidates) {
        result = extractClassBlock(content, candidate);
        if (result) {
            matchedName = candidate;
            break;
        }
    }
    if (!result) return null;

    const { block, extendsClause } = result;
    const { properties, methods, deprecated } = parseClassBlock(block);

    const info: DtsClassInfo = {
        className: matchedName,
        extends: extendsClause,
        properties,
        methods,
        deprecated,
        rawBlock: block.length < 50000 ? block : undefined,
    };

    // Recursive parent class merging — stop at base engine classes
    const STOP_CLASSES = new Set([
        'Component', 'UIRenderer', 'ModelRenderer', 'Renderer',
        'CCObject', 'EventTarget', 'Node', 'Scene', 'BaseNode',
        'Asset', 'RenderRoot2D', 'Eventified',
    ]);
    if (options?.recursive && extendsClause && !extendsClause.startsWith('__private.') && !STOP_CLASSES.has(extendsClause)) {
        const parentInfo = parseDtsClass(extendsClause, { recursive: true });
        if (parentInfo) {
            // Merge parent properties (child overrides parent)
            for (const [name, prop] of Object.entries(parentInfo.properties)) {
                if (!(name in info.properties)) {
                    info.properties[name] = prop;
                }
            }
            // Merge parent methods (deduplicate by name)
            const existingMethodNames = new Set(info.methods.map(m => m.name));
            for (const method of parentInfo.methods) {
                if (!existingMethodNames.has(method.name)) {
                    info.methods.push(method);
                }
            }
        }
    }

    return info;
}

// ---------------------------------------------------------------------------
// URL builder
// ---------------------------------------------------------------------------

/**
 * Build a Cocos Creator API documentation URL for a given class.
 *
 * @param className - e.g. "Button", "Sprite"
 * @param version - e.g. "3.8" (default)
 * @param lang - "en" or "zh" (default "en")
 */
export function buildApiDocUrl(className: string, version?: string, lang: string = 'en'): string {
    if (version) {
        const base = `https://docs.cocos.com/creator/${version}/api/${lang}`;
        return `${base}/class/${className}`;
    }
    return buildVersionedApiDocUrl(className, lang);
}

// ---------------------------------------------------------------------------
// API HTML parser
// ---------------------------------------------------------------------------

/**
 * Parse TypeDoc-generated HTML to extract property and method tables.
 * This is a best-effort extraction — HTML structure may vary across versions.
 */
export function parseApiHtml(html: string): ParsedWebApi {
    const properties: ParsedWebApi['properties'] = [];
    const methods: ParsedWebApi['methods'] = [];

    // Extract property entries — TypeDoc typically renders:
    // <section class="tsd-panel tsd-member ...">
    //   <h3 class="tsd-anchor-link">propertyName</h3>
    //   <div class="tsd-signature">name: Type</div>
    //   <div class="tsd-comment">description</div>
    // </section>
    const propPattern = /<section[^>]*tsd-member[^>]*>[\s\S]*?<h3[^>]*>([\s\S]*?)<\/h3>[\s\S]*?(?:<div[^>]*tsd-signature[^>]*>([\s\S]*?)<\/div>)?[\s\S]*?(?:<div[^>]*tsd-comment[^>]*>([\s\S]*?)<\/div>)?[\s\S]*?<\/section>/gi;

    let m: RegExpExecArray | null;
    while ((m = propPattern.exec(html)) !== null) {
        const rawName = stripHtml(m[1]).trim();
        const rawSig = m[2] ? stripHtml(m[2]).trim() : '';
        const rawDesc = m[3] ? stripHtml(m[3]).trim() : '';

        // Determine if it's a method (has parentheses in signature)
        if (rawSig.includes('(') && rawSig.includes(')')) {
            methods.push({
                name: rawName,
                signature: rawSig,
                description: rawDesc,
            });
        } else {
            const typeMatch = rawSig.match(/:\s*(.+)/);
            properties.push({
                name: rawName,
                type: typeMatch ? typeMatch[1].trim() : 'unknown',
                description: rawDesc,
            });
        }
    }

    return { properties, methods };
}

/**
 * Strip HTML tags from a string.
 */
function stripHtml(html: string): string {
    return html
        .replace(/<[^>]+>/g, '')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/\s+/g, ' ')
        .trim();
}

// ---------------------------------------------------------------------------
// Dump converter
// ---------------------------------------------------------------------------

/**
 * Convert a Cocos Creator component dump (from Editor.Message query-node)
 * to a clean record of raw properties.
 *
 * The dump format typically looks like:
 * ```json
 * {
 *   "value": {
 *     "__type__": "cc.Sprite",
 *     "spriteFrame": { "value": { "uuid": "..." }, "type": "cc.SpriteFrame", "readonly": false },
 *     "sizeMode": { "value": 0, "type": "Enum", "readonly": false, "enumList": [...] }
 *   }
 * }
 * ```
 */
export function convertDumpToRawProperties(compDump: Record<string, any>): Record<string, RawProperty> {
    const result: Record<string, RawProperty> = {};

    // The dump may have a top-level "value" wrapper or may be flat
    const entries = compDump.value && typeof compDump.value === 'object'
        ? compDump.value
        : compDump;

    for (const [key, val] of Object.entries(entries)) {
        // Skip internal/meta fields
        if (key.startsWith('__') && key.endsWith('__')) continue;
        if (key === 'node' || key === 'uuid' || key === 'name' || key === 'enabled') continue;

        if (val && typeof val === 'object' && 'type' in val) {
            const prop = val as any;
            const raw: RawProperty = {
                type: prop.type ?? 'unknown',
                value: prop.value ?? null,
                readonly: prop.readonly ?? false,
            };
            if (prop.enumList && Array.isArray(prop.enumList)) {
                raw.enumList = prop.enumList;
            }
            result[key] = raw;
        }
    }

    return result;
}

// ---------------------------------------------------------------------------
// Knowledge file I/O
// ---------------------------------------------------------------------------

/**
 * Convert a component type string to a safe filename.
 * e.g. "cc.Button" → "cc.Button.json"
 */
function toFilename(componentType: string): string {
    return `${componentType}.json`;
}

/**
 * Save component knowledge to a JSON file.
 */
export function saveKnowledgeFile(componentType: string, knowledge: ComponentKnowledge): void {
    const dir = getKnowledgeDir();
    const filePath = path.join(dir, toFilename(componentType));
    fs.writeFileSync(filePath, JSON.stringify(knowledge, null, 2), 'utf-8');
}

/**
 * Load component knowledge from a JSON file. Returns null if not found.
 */
export function loadKnowledgeFile(componentType: string): ComponentKnowledge | null {
    const dir = getKnowledgeDir();
    const filePath = path.join(dir, toFilename(componentType));

    if (!fs.existsSync(filePath)) return null;

    try {
        const raw = fs.readFileSync(filePath, 'utf-8');
        return JSON.parse(raw) as ComponentKnowledge;
    } catch {
        return null;
    }
}

/**
 * Load all knowledge files from the knowledge directory.
 * Returns a map of componentType → knowledge.
 */
export function loadAllKnowledge(): Record<string, ComponentKnowledge> {
    const dir = getKnowledgeDir();
    const result: Record<string, ComponentKnowledge> = {};

    if (!fs.existsSync(dir)) return result;

    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
    for (const file of files) {
        const componentType = file.replace(/\.json$/, '');
        try {
            const raw = fs.readFileSync(path.join(dir, file), 'utf-8');
            result[componentType] = JSON.parse(raw) as ComponentKnowledge;
        } catch {
            // Skip malformed files
        }
    }

    return result;
}

/**
 * Delete a knowledge file. Returns true if deleted, false if not found.
 */
export function deleteKnowledgeFile(componentType: string): boolean {
    const dir = getKnowledgeDir();
    const filePath = path.join(dir, toFilename(componentType));

    if (!fs.existsSync(filePath)) return false;

    try {
        fs.unlinkSync(filePath);
        return true;
    } catch {
        return false;
    }
}

/**
 * List all knowledge files. Returns an array of component type strings.
 */
export function listKnowledgeFiles(): string[] {
    const dir = getKnowledgeDir();

    if (!fs.existsSync(dir)) return [];

    return fs
        .readdirSync(dir)
        .filter((f) => f.endsWith('.json'))
        .map((f) => f.replace(/\.json$/, ''));
}

// ---------------------------------------------------------------------------
// Promote — generate TypeScript snippet
// ---------------------------------------------------------------------------

/**
 * Generate a TypeScript code snippet in the format used by COMPONENT_PROPERTIES.
 *
 * Output example:
 * ```
 * 'cc.ProgressBar': {
 *     description: 'Progress bar component...',
 *     properties: {
 *         progress: { type: 'Float', description: '...', default: 0.5 },
 *     },
 * },
 * ```
 */
export function generateTsSnippet(componentType: string, knowledge: ComponentKnowledge): string {
    const lines: string[] = [];
    const indent = '    ';

    lines.push(`'${componentType}': {`);
    lines.push(`${indent}description: ${quote(knowledge.description)},`);
    lines.push(`${indent}properties: {`);

    for (const [propName, propInfo] of Object.entries(knowledge.properties)) {
        const parts: string[] = [];
        parts.push(`type: ${quote(propInfo.type)}`);
        parts.push(`description: ${quote(propInfo.description)}`);
        if (propInfo.default !== undefined) {
            parts.push(`default: ${JSON.stringify(propInfo.default)}`);
        }
        lines.push(`${indent}${indent}${propName}: { ${parts.join(', ')} },`);
    }

    lines.push(`${indent}},`);
    lines.push(`},`);

    return lines.join('\n');
}

/**
 * Quote a string for TypeScript source output, escaping single quotes.
 */
function quote(str: string): string {
    const escaped = str.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    return `'${escaped}'`;
}

// ---------------------------------------------------------------------------
// Property classification — smart filtering for knowledge base
// ---------------------------------------------------------------------------

export type PropertyTier = 'essential' | 'important' | 'skip';

export interface ClassifiedProperty {
    tier: PropertyTier;
    reason: string;
    name: string;
    type: string;
    knowledgeType: string;       // normalized type for knowledge base
    description: string;
    default?: any;
    readonly: boolean;
    deprecated: boolean;
    visible?: boolean;           // from runtime dump, if available
    enumList?: { name: string; value: number }[];
    min?: number;
    max?: number;
}

export interface ClassificationResult {
    componentType: string;
    inherits: string;
    essential: ClassifiedProperty[];
    important: ClassifiedProperty[];
    skip: ClassifiedProperty[];
    summary: {
        total: number;
        essential: number;
        important: number;
        skip: number;
    };
    recommendedKnowledge: ComponentKnowledge;
}

/** Meta / internal property names to always skip */
const SKIP_PROPS = new Set([
    'uuid', 'name', 'enabled', 'node', '__scriptAsset', '__prefab',
    '_name', '_objFlags', '_enabled',
    // Static constants (not settable properties — class-level enum values)
    'TYPE', 'GRAVITY', 'RADIUS', 'FREE', 'RELATIVE', 'GROUPED',
    'LUMINOUS_FLUX', 'LUMINANCE', 'OFF', 'ON', 'REMOTE', 'LOCAL',
    // Internal implementation details
    'impl', 'processor',
]);

/** Normalize d.ts types like `__private._cocos_ui_button__Transition` → `Enum` */
function normalizeType(dtsType: string): string {
    if (dtsType.includes('__private.')) return 'Enum';
    if (dtsType.startsWith('Readonly<math.Color>') || dtsType === 'math.Color') return 'cc.Color';
    if (dtsType.startsWith('Readonly<math.Vec2>') || dtsType === 'math.Vec2') return 'cc.Vec2';
    if (dtsType.startsWith('Readonly<math.Vec3>') || dtsType === 'math.Vec3') return 'cc.Vec3';
    if (dtsType.startsWith('Readonly<math.Size>') || dtsType === 'math.Size') return 'cc.Size';
    if (dtsType.includes('math.IVec3Like') || dtsType.includes('math.IVec4Like')) return 'cc.Vec3';
    if (dtsType.includes('math.Rect')) return 'cc.Rect';
    if (dtsType === 'boolean') return 'Boolean';
    if (dtsType === 'number') return 'Float';
    if (dtsType === 'string') return 'String';
    if (dtsType === 'Node' || dtsType === 'Node | null') return 'cc.Node';
    if (dtsType === 'SpriteFrame | null') return 'cc.SpriteFrame';
    if (dtsType === 'Font | null') return 'cc.Font';
    if (dtsType.includes('SpriteAtlas')) return 'cc.SpriteAtlas';
    if (dtsType === 'EventHandler[]') return 'cc.Component.EventHandler[]';
    // Common component/asset references
    if (dtsType === 'Sprite | null') return 'cc.Sprite';
    if (dtsType === 'Label | null') return 'cc.Label';
    if (dtsType === 'Camera | null') return 'cc.Camera';
    if (dtsType === 'Mesh | null') return 'cc.Mesh';
    if (dtsType === 'Skeleton | null') return 'cc.Skeleton';
    if (dtsType === 'AnimationClip | null') return 'cc.AnimationClip';
    if (dtsType === 'AudioClip | null') return 'cc.AudioClip';
    if (dtsType === 'VideoClip | null') return 'cc.VideoClip';
    if (dtsType === 'Texture2D | null') return 'cc.Texture2D';
    if (dtsType === 'Material | null') return 'cc.Material';
    if (dtsType.includes('ScrollBar | null')) return 'cc.ScrollBar';
    if (dtsType.includes('PageViewIndicator | null')) return 'cc.PageViewIndicator';
    if (dtsType.includes('SkeletalAnimation | null')) return 'cc.SkeletalAnimation';
    if (dtsType.includes('EffectAsset | null')) return 'cc.EffectAsset';
    if (dtsType.includes('TextureCube | null')) return 'cc.TextureCube';
    if (dtsType.includes('ParticleAsset | null')) return 'cc.ParticleAsset';
    if (dtsType.includes('gfx.ClearFlags')) return 'Enum';
    if (dtsType.includes('geometry.Frustum')) return 'Object';
    if (dtsType.includes('postProcess.PostProcess')) return 'Object';
    if (dtsType.includes('renderer.scene.')) return 'Enum';
    // Physics
    if (dtsType.includes('PhysicsMaterial')) return 'cc.PhysicsMaterial';
    if (dtsType === 'RigidBody2D | null') return 'cc.RigidBody2D';
    // Font variants
    if (dtsType === 'TTFFont | null') return 'cc.Font';
    // Array types
    if (dtsType === '(AnimationClip | null)[]') return 'cc.AnimationClip[]';
    if (dtsType.includes('math.Vec2[]')) return 'cc.Vec2[]';
    if (dtsType.includes('math.Mat4[]')) return 'Object';
    if (dtsType === 'Socket[]' || dtsType.includes('DragonBoneSocket[]')) return 'Object';
    if (dtsType === 'Burst[]' || dtsType.includes('readonly LOD[]')) return 'Object';
    if (dtsType === 'string[]') return 'String[]';
    // DragonBones assets
    if (dtsType.includes('DragonBonesAsset')) return 'cc.DragonBonesAsset';
    if (dtsType.includes('DragonBonesAtlasAsset')) return 'cc.DragonBonesAtlasAsset';
    // Catch-all for generic types
    if (dtsType === 'any' || dtsType === 'object | null') return 'Object';
    // Enum type aliases (HorizontalTextAlignment, Overflow, CacheMode, etc.)
    if (/^[A-Z]\w+$/.test(dtsType) && !dtsType.startsWith('cc.')) return 'Enum';
    return dtsType;
}

/**
 * Classify properties from d.ts info + optional runtime dump into tiers.
 *
 * Tiers:
 * - **essential**: Visible, not deprecated, not readonly, commonly used in AI operations.
 *   These go into the knowledge base.
 * - **important**: Reference types (Node, SpriteFrame, EventHandler[]) needed for setup
 *   but harder to auto-set. Still included in knowledge base.
 * - **skip**: Deprecated, internal (_prefix), readonly computed, meta fields.
 *   Excluded from knowledge base.
 */
export function classifyProperties(
    dtsInfo: DtsClassInfo,
    runtimeProps?: Record<string, any>,
): ClassifiedProperty[] {
    const results: ClassifiedProperty[] = [];

    for (const [name, info] of Object.entries(dtsInfo.properties)) {
        // Always skip internal/meta
        if (SKIP_PROPS.has(name)) {
            results.push(makeClassified(name, info, 'skip', 'internal/meta field'));
            continue;
        }
        if (name.startsWith('_')) {
            results.push(makeClassified(name, info, 'skip', 'private field (underscore prefix)'));
            continue;
        }

        // Skip deprecated
        if (info.deprecated) {
            results.push(makeClassified(name, info, 'skip', 'deprecated'));
            continue;
        }

        // Check runtime visibility if available
        const rtProp = runtimeProps?.[name];
        const visible = rtProp?.visible;
        const enumList = rtProp?.enumList;
        const min = rtProp?.min;
        const max = rtProp?.max;
        const defaultValue = rtProp?.value;

        // Readonly properties — skip unless they're commonly queried
        if (info.readonly && !rtProp) {
            results.push(makeClassified(name, info, 'skip', 'readonly (no runtime data)'));
            continue;
        }

        const knowledgeType = normalizeType(info.type);

        // Skip complex module/config objects (e.g. ParticleSystem's shapeModule, trailModule)
        if (name.endsWith('Module') || name === 'renderer' || name === 'staticSettings'
            || name === 'bakeSettings' || name === 'baked') {
            results.push(makeClassified(name, info, 'skip', 'complex config object'));
            continue;
        }

        const isRefType = ['cc.Node', 'cc.SpriteFrame', 'cc.Font', 'cc.SpriteAtlas',
            'cc.Material', 'cc.AudioClip', 'cc.Mesh', 'cc.Skeleton'].includes(knowledgeType);
        const isEventArray = knowledgeType.includes('EventHandler[]') || knowledgeType.includes('ClickEvent');

        // Build classified entry
        const entry: ClassifiedProperty = {
            name,
            type: info.type,
            knowledgeType,
            description: info.description_en || info.description_zh || name,
            readonly: info.readonly,
            deprecated: !!info.deprecated,
            tier: 'essential',
            reason: '',
        };
        if (visible !== undefined) entry.visible = visible;
        if (enumList) entry.enumList = enumList;
        if (min !== undefined) entry.min = min;
        if (max !== undefined) entry.max = max;
        if (defaultValue !== undefined) entry.default = defaultValue;

        // Classify
        if (isEventArray) {
            entry.tier = 'important';
            entry.reason = 'event handler array — needed for interaction setup';
        } else if (isRefType) {
            entry.tier = 'important';
            entry.reason = 'asset/node reference — needed for setup but requires real asset';
        } else if (info.readonly) {
            entry.tier = 'skip';
            entry.reason = 'readonly computed property';
        } else if (visible === false && !rtProp?.animatable) {
            entry.tier = 'skip';
            entry.reason = 'hidden in Inspector and not animatable';
        } else {
            entry.tier = 'essential';
            entry.reason = 'settable property, commonly used';
        }

        results.push(entry);
    }

    return results;
}

function makeClassified(name: string, info: DtsPropertyInfo, tier: PropertyTier, reason: string): ClassifiedProperty {
    return {
        name, tier, reason,
        type: info.type,
        knowledgeType: normalizeType(info.type),
        description: info.description_en || info.description_zh || name,
        readonly: info.readonly,
        deprecated: !!info.deprecated,
    };
}

/**
 * Build a recommended ComponentKnowledge from classified properties.
 * Includes essential + important tiers only.
 */
export function buildRecommendedKnowledge(
    componentType: string,
    dtsInfo: DtsClassInfo,
    classified: ClassifiedProperty[],
): ComponentKnowledge {
    const included = classified.filter(p => p.tier === 'essential' || p.tier === 'important');

    const properties: ComponentKnowledge['properties'] = {};
    for (const p of included) {
        // Truncate long descriptions for cleaner knowledge
        const desc = p.description.length > 200 ? p.description.substring(0, 200) + '...' : p.description;
        const entry: { type: string; description: string; default?: any } = {
            type: p.knowledgeType,
            description: desc,
        };
        if (p.default !== undefined) {
            // Simplify node/asset references
            if (typeof p.default === 'object' && p.default?.uuid !== undefined) {
                entry.default = null;
            } else if (typeof p.default === 'object' && Array.isArray(p.default) && JSON.stringify(p.default).length > 200) {
                entry.default = []; // Simplify large default arrays (e.g. LOD configs)
            } else if (typeof p.default === 'object' && !Array.isArray(p.default) && JSON.stringify(p.default).length > 200) {
                // Skip overly complex default objects
            } else {
                entry.default = p.default;
            }
        }
        // Add enum info to description
        if (p.enumList && p.enumList.length > 0) {
            const enumDesc = p.enumList.map(e => `${e.value}=${e.name}`).join(' ');
            entry.type = 'Enum';
            entry.description += ` (${enumDesc})`;
        }
        properties[p.name] = entry;
    }

    // Useful methods (exclude lifecycle methods)
    const lifecycleMethods = new Set(['__preload', 'onEnable', 'onDisable', 'onDestroy', 'start', 'update', 'lateUpdate', 'onLoad', '_onPreDestroy']);
    const usefulMethods = dtsInfo.methods
        .filter(m => !m.deprecated && !lifecycleMethods.has(m.name) && !m.name.startsWith('_'))
        .map(m => m.name);

    const className = componentType.replace('cc.', '');
    return {
        description: `${className} component (extends ${dtsInfo.extends})`,
        inherits: dtsInfo.extends,
        properties,
        usage: {
            notes: [],
        },
        methods: usefulMethods.length > 0 ? usefulMethods : undefined,
    };
}
