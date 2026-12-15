/**
 * File Guard — Detects dangerous file paths in tool arguments.
 * Prevents AI from directly editing .scene/.prefab/.anim/.meta files.
 */

export interface FileGuardResult {
    detected: boolean;
    paths: string[];
    extensions: string[];
    guidance: string;
}

const DANGEROUS_EXTENSIONS = /\.(scene|prefab|anim|meta)$/i;

const EXTENSION_TOOL_MAP: Record<string, string> = {
    '.scene': 'cocos_scene',
    '.prefab': 'cocos_prefab',
    '.anim': 'cocos_animation',
    '.meta': 'cocos_asset (read-only query)',
};

/**
 * Recursively scan all string values in args for dangerous file extensions.
 */
export function scanForDangerousFiles(args: any): FileGuardResult {
    const paths: string[] = [];
    const extSet = new Set<string>();

    function scan(val: any): void {
        if (typeof val === 'string') {
            const match = val.match(DANGEROUS_EXTENSIONS);
            if (match) {
                paths.push(val);
                extSet.add(match[0].toLowerCase());
            }
        } else if (Array.isArray(val)) {
            for (const item of val) scan(item);
        } else if (val && typeof val === 'object') {
            for (const v of Object.values(val)) scan(v);
        }
    }

    scan(args);

    const extensions = Array.from(extSet);
    return {
        detected: paths.length > 0,
        paths,
        extensions,
        guidance: paths.length > 0 ? buildGuidanceMessage(extensions) : '',
    };
}

/**
 * Build a guidance message mapping extensions to the correct MCP tools.
 */
export function buildGuidanceMessage(extensions: string[]): string {
    const lines = extensions.map(ext => {
        const tool = EXTENSION_TOOL_MAP[ext] || 'cocos_asset';
        return `  ${ext} → use ${tool}`;
    });
    return (
        '⚠️ DANGEROUS FILE DETECTED — Do NOT directly edit these files:\n'
        + lines.join('\n')
        + '\nDirect editing corrupts UUID references. Use the corresponding cocos_* MCP tool instead.'
    );
}
