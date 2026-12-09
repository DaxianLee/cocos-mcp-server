/**
 * Fix common JSON string issues before parsing.
 * Handles unescaped characters, trailing commas, single quotes, and control characters.
 */
export function fixCommonJsonIssues(jsonStr: string): string {
    let fixed = jsonStr;

    fixed = fixed
        // Fix unescaped backslashes
        .replace(/([^\\])\\([^"\\\/bfnrtu])/g, '$1\\\\$2')
        // Fix trailing commas
        .replace(/,(\s*[}\]])/g, '$1')
        // Fix single quotes to double quotes
        .replace(/'/g, '"');

    // 只转义字符串字面量内部的控制字符；之前对整个文本做全局 replace 会把
    // 结构性换行（如 pretty-print 缩进）也转成字面 "\n" 两个字符，破坏 JSON 语法，
    // 导致 validate_json_params 的修复重试对多行 JSON 永远失败
    fixed = escapeControlCharsInStrings(fixed);

    return fixed;
}

function escapeControlCharsInStrings(str: string): string {
    let result = '';
    let inString = false;
    let escapedNext = false;

    for (let i = 0; i < str.length; i++) {
        const ch = str[i];

        if (!inString) {
            if (ch === '"') {
                inString = true;
            }
            result += ch;
            continue;
        }

        if (escapedNext) {
            result += ch;
            escapedNext = false;
            continue;
        }

        if (ch === '\\') {
            result += ch;
            escapedNext = true;
            continue;
        }

        if (ch === '"') {
            inString = false;
            result += ch;
            continue;
        }

        if (ch === '\n') { result += '\\n'; continue; }
        if (ch === '\r') { result += '\\r'; continue; }
        if (ch === '\t') { result += '\\t'; continue; }

        result += ch;
    }

    return result;
}
