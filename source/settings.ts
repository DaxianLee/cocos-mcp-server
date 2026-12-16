import * as fs from 'fs';
import * as path from 'path';
import { MCPServerSettings, ToolManagerSettings, ToolConfiguration, ToolConfig } from './types';

const DEFAULT_SETTINGS: MCPServerSettings = {
    port: 3000,
    autoStart: false,
    maxConnections: 10,
    allowLanAccess: false
};

const DEFAULT_TOOL_MANAGER_SETTINGS: ToolManagerSettings = {
    configurations: [],
    currentConfigId: '',
    maxConfigSlots: 5
};

function getSettingsPath(): string {
    return path.join(Editor.Project.path, 'settings', 'mcp-server.json');
}

function getToolManagerSettingsPath(): string {
    return path.join(Editor.Project.path, 'settings', 'tool-manager.json');
}

function ensureSettingsDir(): void {
    const settingsDir = path.dirname(getSettingsPath());
    if (!fs.existsSync(settingsDir)) {
        fs.mkdirSync(settingsDir, { recursive: true });
    }
}

// Only pass known local server preferences to the panel or back to disk on upgrade.
export function normalizeSettings(value: Partial<MCPServerSettings> | null): MCPServerSettings {
    const port = (n: unknown): n is number =>
        typeof n === 'number' && Number.isInteger(n) && n >= 1024 && n <= 65535;
    const limit = value?.maxConnections;
    return {
        port: port(value?.port) ? value.port : DEFAULT_SETTINGS.port,
        ...(port(value?.activePort) ? { activePort: value.activePort } : {}),
        autoStart: value?.autoStart === true,
        allowLanAccess: value?.allowLanAccess === true,
        maxConnections: typeof limit === 'number' && Number.isInteger(limit) && limit >= 1 && limit <= 100
            ? limit : DEFAULT_SETTINGS.maxConnections
    };
}

export function readSettings(): MCPServerSettings {
    try {
        ensureSettingsDir();
        const settingsFile = getSettingsPath();
        if (fs.existsSync(settingsFile)) {
            const content = fs.readFileSync(settingsFile, 'utf8');
            return normalizeSettings(JSON.parse(content));
        }
    } catch {
        console.warn('[Settings] Could not read local preferences. Using defaults.');
    }
    return { ...DEFAULT_SETTINGS };
}

export function saveSettings(settings: MCPServerSettings): void {
    try {
        ensureSettingsDir();
        const settingsFile = getSettingsPath();
        fs.writeFileSync(settingsFile, JSON.stringify(normalizeSettings(settings), null, 2));
    } catch (e) {
        console.error('Failed to save settings:', e);
        throw e;
    }
}

function nonempty(value: unknown): value is string {
    return typeof value === 'string' && value.trim().length > 0;
}

// Validate each row and project onto the public schema. Keep legacy categories for migration.
export function toolProfile(value: unknown): ToolConfiguration {
    const input = value as Partial<ToolConfiguration> | null;
    if (!input || !nonempty(input.id) || !nonempty(input.name) || !Array.isArray(input.tools) ||
        !input.tools.length || (input.description !== undefined && typeof input.description !== 'string')) {
        throw new Error('Invalid tool profile');
    }
    const seen = new Set<string>();
    const tools = input.tools.map((item): ToolConfig => {
        if (!item || !nonempty(item.category) || !nonempty(item.name) || typeof item.enabled !== 'boolean') {
            throw new Error('Invalid tool entry');
        }
        const key = JSON.stringify([item.category, item.name]);
        if (seen.has(key)) throw new Error('Duplicate tool entry');
        seen.add(key);
        return { category: item.category, name: item.name, enabled: item.enabled,
            description: typeof item.description === 'string' ? item.description : '' };
    });
    const date = (v?: string) => v && typeof v === 'string' && Number.isFinite(Date.parse(v))
        ? new Date(v).toISOString() : new Date().toISOString();
    return { id: input.id, name: input.name, description: input.description, tools,
        createdAt: date(input.createdAt), updatedAt: date(input.updatedAt) };
}

export function readToolManagerSettings(): ToolManagerSettings {
    const file = getToolManagerSettingsPath();
    if (!fs.existsSync(file)) return { ...DEFAULT_TOOL_MANAGER_SETTINGS, configurations: [] };
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!Array.isArray(data?.configurations) || !data.configurations.length) throw new Error('Missing tool profiles');
    const configurations: ToolConfiguration[] = data.configurations.map(toolProfile);
    const ids = new Set(configurations.map(c => c.id));
    if (ids.size !== configurations.length || !ids.has(data.currentConfigId)) throw new Error('Invalid selection');
    const maxConfigSlots = Number.isSafeInteger(data.maxConfigSlots) && data.maxConfigSlots > 0
        ? data.maxConfigSlots : DEFAULT_TOOL_MANAGER_SETTINGS.maxConfigSlots;
    return { configurations, currentConfigId: data.currentConfigId, maxConfigSlots };
}

export function saveToolManagerSettings(settings: ToolManagerSettings, preserveOriginal = false): void {
    ensureSettingsDir();
    const file = getToolManagerSettingsPath();
    const temp = fs.mkdtempSync(path.join(path.dirname(file), '.tool-manager-'));
    const pending = path.join(temp, 'profiles');
    try {
        fs.writeFileSync(pending, JSON.stringify(settings, null, 2), { mode: 0o600, flag: 'wx' });
        if (preserveOriginal && fs.existsSync(file)) {
            const backup = file + '.' + Date.now() + '.bak';
            fs.copyFileSync(file, backup, fs.constants.COPYFILE_EXCL);
            fs.chmodSync(backup, 0o600);
        }
        fs.renameSync(pending, file);
    } finally {
        fs.rmSync(temp, { recursive: true, force: true });
    }
}

export function exportToolConfiguration(config: ToolConfiguration): string {
    return JSON.stringify(toolProfile(config), null, 2);
}

export function importToolConfiguration(configJson: string): ToolConfiguration {
    return toolProfile(JSON.parse(configJson));
}

export { DEFAULT_SETTINGS, DEFAULT_TOOL_MANAGER_SETTINGS };
