"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_TOOL_MANAGER_SETTINGS = exports.DEFAULT_SETTINGS = void 0;
exports.normalizeSettings = normalizeSettings;
exports.readSettings = readSettings;
exports.saveSettings = saveSettings;
exports.toolProfile = toolProfile;
exports.readToolManagerSettings = readToolManagerSettings;
exports.saveToolManagerSettings = saveToolManagerSettings;
exports.exportToolConfiguration = exportToolConfiguration;
exports.importToolConfiguration = importToolConfiguration;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const DEFAULT_SETTINGS = {
    port: 3000,
    autoStart: false,
    maxConnections: 10,
    allowLanAccess: false
};
exports.DEFAULT_SETTINGS = DEFAULT_SETTINGS;
const DEFAULT_TOOL_MANAGER_SETTINGS = {
    configurations: [],
    currentConfigId: '',
    maxConfigSlots: 5
};
exports.DEFAULT_TOOL_MANAGER_SETTINGS = DEFAULT_TOOL_MANAGER_SETTINGS;
function getSettingsPath() {
    return path.join(Editor.Project.path, 'settings', 'mcp-server.json');
}
function getToolManagerSettingsPath() {
    return path.join(Editor.Project.path, 'settings', 'tool-manager.json');
}
function ensureSettingsDir() {
    const settingsDir = path.dirname(getSettingsPath());
    if (!fs.existsSync(settingsDir)) {
        fs.mkdirSync(settingsDir, { recursive: true });
    }
}
// Only pass known local server preferences to the panel or back to disk on upgrade.
function normalizeSettings(value) {
    const port = (n) => typeof n === 'number' && Number.isInteger(n) && n >= 1024 && n <= 65535;
    const limit = value === null || value === void 0 ? void 0 : value.maxConnections;
    return Object.assign(Object.assign({ port: port(value === null || value === void 0 ? void 0 : value.port) ? value.port : DEFAULT_SETTINGS.port }, (port(value === null || value === void 0 ? void 0 : value.activePort) ? { activePort: value.activePort } : {})), { autoStart: (value === null || value === void 0 ? void 0 : value.autoStart) === true, allowLanAccess: (value === null || value === void 0 ? void 0 : value.allowLanAccess) === true, maxConnections: typeof limit === 'number' && Number.isInteger(limit) && limit >= 1 && limit <= 100
            ? limit : DEFAULT_SETTINGS.maxConnections });
}
function readSettings() {
    try {
        ensureSettingsDir();
        const settingsFile = getSettingsPath();
        if (fs.existsSync(settingsFile)) {
            const content = fs.readFileSync(settingsFile, 'utf8');
            return normalizeSettings(JSON.parse(content));
        }
    }
    catch (_a) {
        console.warn('[Settings] Could not read local preferences. Using defaults.');
    }
    return Object.assign({}, DEFAULT_SETTINGS);
}
function saveSettings(settings) {
    try {
        ensureSettingsDir();
        const settingsFile = getSettingsPath();
        fs.writeFileSync(settingsFile, JSON.stringify(normalizeSettings(settings), null, 2));
    }
    catch (e) {
        console.error('Failed to save settings:', e);
        throw e;
    }
}
function nonempty(value) {
    return typeof value === 'string' && value.trim().length > 0;
}
// Validate each row and project onto the public schema. Keep legacy categories for migration.
function toolProfile(value) {
    const input = value;
    if (!input || !nonempty(input.id) || !nonempty(input.name) || !Array.isArray(input.tools) ||
        !input.tools.length || (input.description !== undefined && typeof input.description !== 'string')) {
        throw new Error('Invalid tool profile');
    }
    const seen = new Set();
    const tools = input.tools.map((item) => {
        if (!item || !nonempty(item.category) || !nonempty(item.name) || typeof item.enabled !== 'boolean') {
            throw new Error('Invalid tool entry');
        }
        const key = JSON.stringify([item.category, item.name]);
        if (seen.has(key))
            throw new Error('Duplicate tool entry');
        seen.add(key);
        return { category: item.category, name: item.name, enabled: item.enabled,
            description: typeof item.description === 'string' ? item.description : '' };
    });
    const date = (v) => v && typeof v === 'string' && Number.isFinite(Date.parse(v))
        ? new Date(v).toISOString() : new Date().toISOString();
    return { id: input.id, name: input.name, description: input.description, tools,
        createdAt: date(input.createdAt), updatedAt: date(input.updatedAt) };
}
function readToolManagerSettings() {
    const file = getToolManagerSettingsPath();
    if (!fs.existsSync(file))
        return Object.assign(Object.assign({}, DEFAULT_TOOL_MANAGER_SETTINGS), { configurations: [] });
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!Array.isArray(data === null || data === void 0 ? void 0 : data.configurations) || !data.configurations.length)
        throw new Error('Missing tool profiles');
    const configurations = data.configurations.map(toolProfile);
    const ids = new Set(configurations.map(c => c.id));
    if (ids.size !== configurations.length || !ids.has(data.currentConfigId))
        throw new Error('Invalid selection');
    const maxConfigSlots = Number.isSafeInteger(data.maxConfigSlots) && data.maxConfigSlots > 0
        ? data.maxConfigSlots : DEFAULT_TOOL_MANAGER_SETTINGS.maxConfigSlots;
    return { configurations, currentConfigId: data.currentConfigId, maxConfigSlots };
}
function saveToolManagerSettings(settings, preserveOriginal = false) {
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
    }
    finally {
        fs.rmSync(temp, { recursive: true, force: true });
    }
}
function exportToolConfiguration(config) {
    return JSON.stringify(toolProfile(config), null, 2);
}
function importToolConfiguration(configJson) {
    return toolProfile(JSON.parse(configJson));
}
