"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MCPLogger = exports.redactLog = void 0;
const privacy_1 = require("./privacy");
Object.defineProperty(exports, "redactLog", { enumerable: true, get: function () { return privacy_1.redactLog; } });
class MCPLoggerImpl {
    constructor() {
        this.lines = [];
    }
    log(level, source, message) {
        const line = (0, privacy_1.redactLog)(message).replace(/[\r\n]+/g, ' ').slice(0, 512);
        this.lines.push(`[${new Date().toISOString()}] [${level}] [${(0, privacy_1.redactLog)(source)}] ${line}`);
        if (this.lines.length > 500)
            this.lines.shift();
    }
    debug(source, message) { this.log('DEBUG', source, message); }
    info(source, message) { this.log('INFO', source, message); }
    warn(source, message) { this.log('WARN', source, message); }
    error(source, message) { this.log('ERROR', source, message); }
    entries() { return this.lines.slice(); }
    clear() { this.lines.length = 0; }
}
exports.MCPLogger = new MCPLoggerImpl();
