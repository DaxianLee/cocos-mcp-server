"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.hideLocalPaths = hideLocalPaths;
exports.lastKeyMarker = lastKeyMarker;
exports.redactLog = redactLog;
exports.redactConfig = redactConfig;
// Keep local identifiers and credentials out of diagnostics and exported settings.
// Match nested preference paths, environment variables, HTTP headers and camelCase keys.
const MASK = '[redacted]';
const sensitiveName = /(?:authorization|auth|bearer|cookies?|password|passwd|passphrase|pwd|tokens?|secret(?:accesskey|key)?|apikey|accesskey(?:id)?|privatekey|signingkey|credentials?|databaseurl|dburl|connectionstring|sessionid|clientkey|keystorepass)$/i;
function isSensitive(path) {
    return path.split(/[.[\]/\\:]+/).some(key => sensitiveName.test(key.replace(/[^a-z0-9]/gi, '')));
}
function hideLocalPaths(text) {
    var _a, _b;
    const root = (_b = (_a = globalThis.Editor) === null || _a === void 0 ? void 0 : _a.Project) === null || _b === void 0 ? void 0 : _b.path;
    if (typeof root === 'string' && root.length > 1) {
        for (const spelling of new Set([root, root.replace(/\\/g, '/'), root.replace(/\\/g, '\\\\')])) {
            text = text.split(spelling).join('.');
        }
    }
    return text.replace(/(?:\/(?:Users|home)\/|[a-z]:[\\/]+Users[\\/]+)[^/\\\r\n"']+/gi, '~');
}
// The tail may start in the middle of a block. Never expose a fragment up to an orphan end marker.
const keyMarker = /-----(BEGIN|END) [A-Z0-9 ]{0,64}PRIVATE KEY(?: BLOCK)?-----/gi;
function lastKeyMarker(text) {
    let last;
    for (const match of text.matchAll(keyMarker))
        last = match[1].toUpperCase() === 'BEGIN' ? 'BEGIN' : 'END';
    return last;
}
function redactKeyBlocks(text, hidden) {
    let start = 0;
    let clean = hidden ? MASK : '';
    for (const match of text.matchAll(keyMarker)) {
        const index = match.index;
        if (match[1].toUpperCase() === 'BEGIN') {
            if (!hidden)
                clean += text.slice(start, index) + MASK;
            hidden = true;
        }
        else {
            if (!hidden)
                clean += MASK;
            hidden = false;
            start = index + match[0].length;
        }
    }
    return hidden ? clean : clean + text.slice(start);
}
// Scrub before splitting, truncating, filtering or searching a log. A private key may span lines.
function redactLog(text, insideKey = false) {
    return hideLocalPaths(redactKeyBlocks(text, insideKey)
        .replace(/\b(?:Bearer|Basic)[ \t]+[^\s"',;]+/gi, MASK)
        .replace(/(\b[a-z][a-z0-9+.-]{0,31}:\/\/)[^/\s@"']+@/gi, '$1' + MASK + '@')
        .replace(/\b(?:gh[pousr]_|github_pat_|sk-(?:proj-)?|npm_|xox[baprs]-)[a-z0-9_-]{16,}\b/gi, MASK)
        .replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]+/g, MASK)
        .replace(/\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g, MASK)
        .replace(/[^\r\n]+/g, line => {
        // Drop the rest of a sensitive line, including quotes, spaces and escaped JSON.
        const keys = /\b[\w.-]{1,128}(?:\\?["'])?[ \t]*[:=][ \t]*/g;
        let match;
        while ((match = keys.exec(line))) {
            if (isSensitive(match[0]))
                return line.slice(0, keys.lastIndex) + MASK;
        }
        return line;
    }));
}
// Create a detached, JSON-safe view. Never change the live Creator configuration.
// A scalar query may return a value without its original key, so check its path too.
function redactConfig(value, path = '', depth = 0) {
    if (depth > 32 || isSensitive(path))
        return MASK;
    if (typeof value === 'string')
        return redactLog(value);
    if (Array.isArray(value))
        return value.map(item => redactConfig(item, '', depth + 1));
    if (value === null || typeof value !== 'object')
        return value;
    const record = value;
    const result = Object.create(null);
    const namedSecret = [record.name, record.key].some(key => typeof key === 'string' && isSensitive(key));
    for (const [key, entry] of Object.entries(record)) {
        result[hideLocalPaths(key)] = namedSecret && key === 'value' ? MASK : redactConfig(entry, key, depth + 1);
    }
    return result;
}
