import { redactLog } from './privacy';
export { redactLog };

// Keep diagnostics local and bounded. Never serialize request bodies or write a debug file.
export type LogLevel = 'DEBUG' | 'INFO' | 'WARN' | 'ERROR';

class MCPLoggerImpl {
    private readonly lines: string[] = [];

    private log(level: LogLevel, source: string, message: string): void {
        const line = redactLog(message).replace(/[\r\n]+/g, ' ').slice(0, 512);
        this.lines.push(`[${new Date().toISOString()}] [${level}] [${redactLog(source)}] ${line}`);
        if (this.lines.length > 500) this.lines.shift();
    }

    debug(source: string, message: string) { this.log('DEBUG', source, message); }
    info(source: string, message: string) { this.log('INFO', source, message); }
    warn(source: string, message: string) { this.log('WARN', source, message); }
    error(source: string, message: string) { this.log('ERROR', source, message); }
    entries(): string[] { return this.lines.slice(); }
    clear(): void { this.lines.length = 0; }
}

export const MCPLogger = new MCPLoggerImpl();
