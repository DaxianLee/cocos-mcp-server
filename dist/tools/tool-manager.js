"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ToolManager = void 0;
const cocos_tools_1 = require("./cocos/cocos-tools");
const uuid_1 = require("uuid");
const settings_1 = require("../settings");
const LEGACY_GROUPS = {
    editor: ['project', 'debug', 'preferences', 'server'],
    asset: ['assetAdvanced'], view: ['sceneView', 'referenceImage'],
    validate: ['validation'], scene: ['sceneAdvanced']
};
class ToolManager {
    constructor() {
        this.recovering = false;
        this.availableTools = [];
        this.availableTools = new cocos_tools_1.CocosTools().getTools().map(({ name, description }) => ({
            category: 'cocos', name, description, enabled: true
        }));
        try {
            this.settings = (0, settings_1.readToolManagerSettings)();
            this.validateCatalogue(this.settings.configurations);
        }
        catch (_a) {
            // Keep a corrupt file untouched until the user explicitly saves a replacement.
            const safe = this.newProfile('Recovery', undefined, false);
            this.settings = Object.assign(Object.assign({}, settings_1.DEFAULT_TOOL_MANAGER_SETTINGS), { configurations: [safe], currentConfigId: safe.id });
            this.recovering = true;
            console.warn('[MCP] Invalid tool profiles. Tools are disabled until a configuration is selected.');
        }
        if (!this.settings.configurations.length)
            this.createConfiguration('默认配置', '自动创建的默认工具配置');
    }
    newProfile(name, description, enabled = true) {
        return (0, settings_1.toolProfile)({ id: (0, uuid_1.v4)(), name, description, tools: this.availableTools.map(t => (Object.assign(Object.assign({}, t), { enabled }))) });
    }
    validateCatalogue(configurations) {
        const names = new Set(this.availableTools.map(tool => tool.name));
        // Broadcast was retired. Keep old entries when reading and exporting a legacy profile.
        const legacy = new Set(['broadcast', ...names, ...Object.values(LEGACY_GROUPS).flat()]);
        for (const config of configurations) {
            for (const tool of config.tools) {
                if (tool.category === 'cocos' ? !names.has(tool.name) : !legacy.has(tool.category)) {
                    throw new Error('Unknown tool in profile');
                }
            }
        }
    }
    // Disk and memory must always refer to the same validated snapshot.
    commit(configurations, currentConfigId = this.settings.currentConfigId) {
        if (!configurations.some(c => c.id === currentConfigId))
            throw new Error('配置不存在');
        if (configurations.length > this.settings.maxConfigSlots)
            throw new Error('已达到最大配置槽位数量');
        this.validateCatalogue(configurations);
        const next = Object.assign(Object.assign({}, this.settings), { configurations, currentConfigId });
        (0, settings_1.saveToolManagerSettings)(next, this.recovering);
        this.settings = next;
        this.recovering = false;
    }
    // Project old profiles onto the current catalogue without deleting the saved profile.
    // A legacy action group with any disabled entries needs an explicit opt-in after merging.
    currentTools() {
        var _a, _b;
        const saved = (_b = (_a = this.getCurrentConfiguration()) === null || _a === void 0 ? void 0 : _a.tools) !== null && _b !== void 0 ? _b : [];
        return this.availableTools.map(tool => {
            var _a, _b;
            const exact = saved.find(t => t.category === tool.category && t.name === tool.name);
            const legacy = [tool.name, ...((_a = LEGACY_GROUPS[tool.name]) !== null && _a !== void 0 ? _a : [])];
            const enabled = (_b = exact === null || exact === void 0 ? void 0 : exact.enabled) !== null && _b !== void 0 ? _b : !saved.some(t => legacy.includes(t.category) && !t.enabled);
            return Object.assign(Object.assign({}, tool), { enabled });
        });
    }
    getAvailableTools() {
        return [...this.availableTools];
    }
    getConfigurations() {
        return [...this.settings.configurations];
    }
    getCurrentConfiguration() {
        if (!this.settings.currentConfigId) {
            return null;
        }
        return this.settings.configurations.find(config => config.id === this.settings.currentConfigId) || null;
    }
    createConfiguration(name, description) {
        const config = this.newProfile(name, description);
        this.commit([...this.settings.configurations, config], config.id);
        return config;
    }
    updateConfiguration(configId, updates) {
        const config = this.settings.configurations.find(c => c.id === configId);
        if (!config)
            throw new Error('配置不存在');
        const updated = (0, settings_1.toolProfile)(Object.assign(Object.assign(Object.assign({}, config), updates), { id: configId, createdAt: config.createdAt, updatedAt: new Date().toISOString() }));
        this.commit(this.settings.configurations.map(c => c === config ? updated : c));
        return updated;
    }
    deleteConfiguration(configId) {
        const configs = this.settings.configurations.filter(c => c.id !== configId);
        if (configs.length === this.settings.configurations.length)
            throw new Error('配置不存在');
        if (!configs.length)
            configs.push(this.newProfile('默认配置', '自动创建的默认工具配置', false));
        this.commit(configs, configId === this.settings.currentConfigId ? configs[0].id : this.settings.currentConfigId);
    }
    setCurrentConfiguration(configId) {
        this.commit(this.settings.configurations, configId);
    }
    updateToolStatus(configId, category, toolName, enabled) {
        this.updateToolStatusBatch(configId, [{ category, name: toolName, enabled }]);
    }
    updateToolStatusBatch(configId, updates) {
        const config = this.settings.configurations.find(c => c.id === configId);
        if (!config)
            throw new Error('配置不存在');
        const draft = (0, settings_1.toolProfile)(config);
        for (const update of updates)
            this.setTool(draft, update.category, update.name, update.enabled);
        this.updateConfiguration(configId, { tools: draft.tools });
    }
    exportConfiguration(configId) {
        const config = this.settings.configurations.find(config => config.id === configId);
        if (!config) {
            throw new Error('配置不存在');
        }
        return (0, settings_1.exportToolConfiguration)(config);
    }
    importConfiguration(configJson) {
        const config = (0, settings_1.importToolConfiguration)(configJson);
        // 生成新的ID和时间戳
        config.id = (0, uuid_1.v4)();
        config.createdAt = new Date().toISOString();
        config.updatedAt = new Date().toISOString();
        this.commit([...this.settings.configurations, config]);
        return config;
    }
    setTool(config, category, name, enabled) {
        const definition = this.availableTools.find(t => t.category === category && t.name === name);
        if (!definition)
            throw new Error('工具不存在');
        const tool = config.tools.find(t => t.category === category && t.name === name);
        if (tool)
            tool.enabled = enabled;
        else
            config.tools.push(Object.assign(Object.assign({}, definition), { enabled }));
    }
    getEnabledTools() {
        return this.currentTools().filter(tool => tool.enabled);
    }
    getToolManagerState() {
        const currentConfig = this.getCurrentConfiguration();
        const availableTools = this.currentTools();
        return {
            success: true,
            recovering: this.recovering,
            currentConfiguration: currentConfig && Object.assign(Object.assign({}, currentConfig), { tools: availableTools }),
            availableTools,
            selectedConfigId: this.settings.currentConfigId,
            configurations: this.getConfigurations(),
            maxConfigSlots: this.settings.maxConfigSlots
        };
    }
}
exports.ToolManager = ToolManager;
