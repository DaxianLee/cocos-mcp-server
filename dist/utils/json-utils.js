"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.fixCommonJsonIssues = fixCommonJsonIssues;
/**
 * Fix common JSON string issues before parsing.
 * Handles unescaped characters, trailing commas, single quotes, and control characters.
 */
function fixCommonJsonIssues(jsonStr) {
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
function escapeControlCharsInStrings(str) {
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
        if (ch === '\n') {
            result += '\\n';
            continue;
        }
        if (ch === '\r') {
            result += '\\r';
            continue;
        }
        if (ch === '\t') {
            result += '\\t';
            continue;
        }
        result += ch;
    }
    return result;
}
//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoianNvbi11dGlscy5qcyIsInNvdXJjZVJvb3QiOiIiLCJzb3VyY2VzIjpbIi4uLy4uL3NvdXJjZS91dGlscy9qc29uLXV0aWxzLnRzIl0sIm5hbWVzIjpbXSwibWFwcGluZ3MiOiI7O0FBSUEsa0RBaUJDO0FBckJEOzs7R0FHRztBQUNILFNBQWdCLG1CQUFtQixDQUFDLE9BQWU7SUFDL0MsSUFBSSxLQUFLLEdBQUcsT0FBTyxDQUFDO0lBRXBCLEtBQUssR0FBRyxLQUFLO1FBQ1QsNEJBQTRCO1NBQzNCLE9BQU8sQ0FBQyw0QkFBNEIsRUFBRSxVQUFVLENBQUM7UUFDbEQsc0JBQXNCO1NBQ3JCLE9BQU8sQ0FBQyxjQUFjLEVBQUUsSUFBSSxDQUFDO1FBQzlCLHFDQUFxQztTQUNwQyxPQUFPLENBQUMsSUFBSSxFQUFFLEdBQUcsQ0FBQyxDQUFDO0lBRXhCLHlDQUF5QztJQUN6QyxzREFBc0Q7SUFDdEQsNkNBQTZDO0lBQzdDLEtBQUssR0FBRywyQkFBMkIsQ0FBQyxLQUFLLENBQUMsQ0FBQztJQUUzQyxPQUFPLEtBQUssQ0FBQztBQUNqQixDQUFDO0FBRUQsU0FBUywyQkFBMkIsQ0FBQyxHQUFXO0lBQzVDLElBQUksTUFBTSxHQUFHLEVBQUUsQ0FBQztJQUNoQixJQUFJLFFBQVEsR0FBRyxLQUFLLENBQUM7SUFDckIsSUFBSSxXQUFXLEdBQUcsS0FBSyxDQUFDO0lBRXhCLEtBQUssSUFBSSxDQUFDLEdBQUcsQ0FBQyxFQUFFLENBQUMsR0FBRyxHQUFHLENBQUMsTUFBTSxFQUFFLENBQUMsRUFBRSxFQUFFLENBQUM7UUFDbEMsTUFBTSxFQUFFLEdBQUcsR0FBRyxDQUFDLENBQUMsQ0FBQyxDQUFDO1FBRWxCLElBQUksQ0FBQyxRQUFRLEVBQUUsQ0FBQztZQUNaLElBQUksRUFBRSxLQUFLLEdBQUcsRUFBRSxDQUFDO2dCQUNiLFFBQVEsR0FBRyxJQUFJLENBQUM7WUFDcEIsQ0FBQztZQUNELE1BQU0sSUFBSSxFQUFFLENBQUM7WUFDYixTQUFTO1FBQ2IsQ0FBQztRQUVELElBQUksV0FBVyxFQUFFLENBQUM7WUFDZCxNQUFNLElBQUksRUFBRSxDQUFDO1lBQ2IsV0FBVyxHQUFHLEtBQUssQ0FBQztZQUNwQixTQUFTO1FBQ2IsQ0FBQztRQUVELElBQUksRUFBRSxLQUFLLElBQUksRUFBRSxDQUFDO1lBQ2QsTUFBTSxJQUFJLEVBQUUsQ0FBQztZQUNiLFdBQVcsR0FBRyxJQUFJLENBQUM7WUFDbkIsU0FBUztRQUNiLENBQUM7UUFFRCxJQUFJLEVBQUUsS0FBSyxHQUFHLEVBQUUsQ0FBQztZQUNiLFFBQVEsR0FBRyxLQUFLLENBQUM7WUFDakIsTUFBTSxJQUFJLEVBQUUsQ0FBQztZQUNiLFNBQVM7UUFDYixDQUFDO1FBRUQsSUFBSSxFQUFFLEtBQUssSUFBSSxFQUFFLENBQUM7WUFBQyxNQUFNLElBQUksS0FBSyxDQUFDO1lBQUMsU0FBUztRQUFDLENBQUM7UUFDL0MsSUFBSSxFQUFFLEtBQUssSUFBSSxFQUFFLENBQUM7WUFBQyxNQUFNLElBQUksS0FBSyxDQUFDO1lBQUMsU0FBUztRQUFDLENBQUM7UUFDL0MsSUFBSSxFQUFFLEtBQUssSUFBSSxFQUFFLENBQUM7WUFBQyxNQUFNLElBQUksS0FBSyxDQUFDO1lBQUMsU0FBUztRQUFDLENBQUM7UUFFL0MsTUFBTSxJQUFJLEVBQUUsQ0FBQztJQUNqQixDQUFDO0lBRUQsT0FBTyxNQUFNLENBQUM7QUFDbEIsQ0FBQyIsInNvdXJjZXNDb250ZW50IjpbIi8qKlxyXG4gKiBGaXggY29tbW9uIEpTT04gc3RyaW5nIGlzc3VlcyBiZWZvcmUgcGFyc2luZy5cclxuICogSGFuZGxlcyB1bmVzY2FwZWQgY2hhcmFjdGVycywgdHJhaWxpbmcgY29tbWFzLCBzaW5nbGUgcXVvdGVzLCBhbmQgY29udHJvbCBjaGFyYWN0ZXJzLlxyXG4gKi9cclxuZXhwb3J0IGZ1bmN0aW9uIGZpeENvbW1vbkpzb25Jc3N1ZXMoanNvblN0cjogc3RyaW5nKTogc3RyaW5nIHtcclxuICAgIGxldCBmaXhlZCA9IGpzb25TdHI7XHJcblxyXG4gICAgZml4ZWQgPSBmaXhlZFxyXG4gICAgICAgIC8vIEZpeCB1bmVzY2FwZWQgYmFja3NsYXNoZXNcclxuICAgICAgICAucmVwbGFjZSgvKFteXFxcXF0pXFxcXChbXlwiXFxcXFxcL2JmbnJ0dV0pL2csICckMVxcXFxcXFxcJDInKVxyXG4gICAgICAgIC8vIEZpeCB0cmFpbGluZyBjb21tYXNcclxuICAgICAgICAucmVwbGFjZSgvLChcXHMqW31cXF1dKS9nLCAnJDEnKVxyXG4gICAgICAgIC8vIEZpeCBzaW5nbGUgcXVvdGVzIHRvIGRvdWJsZSBxdW90ZXNcclxuICAgICAgICAucmVwbGFjZSgvJy9nLCAnXCInKTtcclxuXHJcbiAgICAvLyDlj6rovazkuYnlrZfnrKbkuLLlrZfpnaLph4/lhoXpg6jnmoTmjqfliLblrZfnrKbvvJvkuYvliY3lr7nmlbTkuKrmlofmnKzlgZrlhajlsYAgcmVwbGFjZSDkvJrmiopcclxuICAgIC8vIOe7k+aehOaAp+aNouihjO+8iOWmgiBwcmV0dHktcHJpbnQg57yp6L+b77yJ5Lmf6L2s5oiQ5a2X6Z2iIFwiXFxuXCIg5Lik5Liq5a2X56ym77yM56C05Z2PIEpTT04g6K+t5rOV77yMXHJcbiAgICAvLyDlr7zoh7QgdmFsaWRhdGVfanNvbl9wYXJhbXMg55qE5L+u5aSN6YeN6K+V5a+55aSa6KGMIEpTT04g5rC46L+c5aSx6LSlXHJcbiAgICBmaXhlZCA9IGVzY2FwZUNvbnRyb2xDaGFyc0luU3RyaW5ncyhmaXhlZCk7XHJcblxyXG4gICAgcmV0dXJuIGZpeGVkO1xyXG59XHJcblxyXG5mdW5jdGlvbiBlc2NhcGVDb250cm9sQ2hhcnNJblN0cmluZ3Moc3RyOiBzdHJpbmcpOiBzdHJpbmcge1xyXG4gICAgbGV0IHJlc3VsdCA9ICcnO1xyXG4gICAgbGV0IGluU3RyaW5nID0gZmFsc2U7XHJcbiAgICBsZXQgZXNjYXBlZE5leHQgPSBmYWxzZTtcclxuXHJcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHN0ci5sZW5ndGg7IGkrKykge1xyXG4gICAgICAgIGNvbnN0IGNoID0gc3RyW2ldO1xyXG5cclxuICAgICAgICBpZiAoIWluU3RyaW5nKSB7XHJcbiAgICAgICAgICAgIGlmIChjaCA9PT0gJ1wiJykge1xyXG4gICAgICAgICAgICAgICAgaW5TdHJpbmcgPSB0cnVlO1xyXG4gICAgICAgICAgICB9XHJcbiAgICAgICAgICAgIHJlc3VsdCArPSBjaDtcclxuICAgICAgICAgICAgY29udGludWU7XHJcbiAgICAgICAgfVxyXG5cclxuICAgICAgICBpZiAoZXNjYXBlZE5leHQpIHtcclxuICAgICAgICAgICAgcmVzdWx0ICs9IGNoO1xyXG4gICAgICAgICAgICBlc2NhcGVkTmV4dCA9IGZhbHNlO1xyXG4gICAgICAgICAgICBjb250aW51ZTtcclxuICAgICAgICB9XHJcblxyXG4gICAgICAgIGlmIChjaCA9PT0gJ1xcXFwnKSB7XHJcbiAgICAgICAgICAgIHJlc3VsdCArPSBjaDtcclxuICAgICAgICAgICAgZXNjYXBlZE5leHQgPSB0cnVlO1xyXG4gICAgICAgICAgICBjb250aW51ZTtcclxuICAgICAgICB9XHJcblxyXG4gICAgICAgIGlmIChjaCA9PT0gJ1wiJykge1xyXG4gICAgICAgICAgICBpblN0cmluZyA9IGZhbHNlO1xyXG4gICAgICAgICAgICByZXN1bHQgKz0gY2g7XHJcbiAgICAgICAgICAgIGNvbnRpbnVlO1xyXG4gICAgICAgIH1cclxuXHJcbiAgICAgICAgaWYgKGNoID09PSAnXFxuJykgeyByZXN1bHQgKz0gJ1xcXFxuJzsgY29udGludWU7IH1cclxuICAgICAgICBpZiAoY2ggPT09ICdcXHInKSB7IHJlc3VsdCArPSAnXFxcXHInOyBjb250aW51ZTsgfVxyXG4gICAgICAgIGlmIChjaCA9PT0gJ1xcdCcpIHsgcmVzdWx0ICs9ICdcXFxcdCc7IGNvbnRpbnVlOyB9XHJcblxyXG4gICAgICAgIHJlc3VsdCArPSBjaDtcclxuICAgIH1cclxuXHJcbiAgICByZXR1cm4gcmVzdWx0O1xyXG59XHJcbiJdfQ==