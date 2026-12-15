"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ToolManager = void 0;
const cocos_tools_1 = require("./cocos/cocos-tools");
const uuid_1 = require("uuid");
const settings_1 = require("../settings");
class ToolManager {
    constructor() {
        this.availableTools = [];
        this.settings = (0, settings_1.readToolManagerSettings)();
        this.availableTools = new cocos_tools_1.CocosTools().getTools().map(({ name, description }) => ({
            category: 'cocos', name, description, enabled: true
        }));
        if (!this.settings.configurations.length) {
            this.createConfiguration('默认配置', '自动创建的默认工具配置');
        }
        else if (!this.getCurrentConfiguration()) {
            this.settings.currentConfigId = this.settings.configurations[0].id;
        }
    }
    // Project old profiles onto the current catalogue without deleting the saved profile.
    // A legacy action group with any disabled entries needs an explicit opt-in after merging.
    currentTools() {
        var _a, _b;
        const saved = (_b = (_a = this.getCurrentConfiguration()) === null || _a === void 0 ? void 0 : _a.tools) !== null && _b !== void 0 ? _b : [];
        const groups = {
            editor: ['project', 'debug', 'preferences', 'server'],
            asset: ['assetAdvanced'], view: ['sceneView', 'referenceImage'],
            validate: ['validation'], scene: ['scene', 'sceneAdvanced']
        };
        return this.availableTools.map(tool => {
            var _a, _b;
            const exact = saved.find(t => t.category === tool.category && t.name === tool.name);
            const legacy = (_a = groups[tool.name]) !== null && _a !== void 0 ? _a : [tool.name];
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
        if (this.settings.configurations.length >= this.settings.maxConfigSlots) {
            throw new Error(`已达到最大配置槽位数量 (${this.settings.maxConfigSlots})`);
        }
        const config = {
            id: (0, uuid_1.v4)(),
            name,
            description,
            tools: this.availableTools.map(tool => (Object.assign({}, tool))),
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        this.settings.configurations.push(config);
        this.settings.currentConfigId = config.id;
        this.saveSettings();
        return config;
    }
    updateConfiguration(configId, updates) {
        const configIndex = this.settings.configurations.findIndex(config => config.id === configId);
        if (configIndex === -1) {
            throw new Error('配置不存在');
        }
        const config = this.settings.configurations[configIndex];
        const updatedConfig = Object.assign(Object.assign(Object.assign({}, config), updates), { updatedAt: new Date().toISOString() });
        this.settings.configurations[configIndex] = updatedConfig;
        this.saveSettings();
        return updatedConfig;
    }
    deleteConfiguration(configId) {
        const configIndex = this.settings.configurations.findIndex(config => config.id === configId);
        if (configIndex === -1) {
            throw new Error('配置不存在');
        }
        this.settings.configurations.splice(configIndex, 1);
        if (!this.settings.configurations.length) {
            this.createConfiguration('默认配置', '自动创建的默认工具配置');
            return;
        }
        // 如果删除的是当前配置，选中剩下的首项
        if (this.settings.currentConfigId === configId) {
            this.settings.currentConfigId = this.settings.configurations[0].id;
        }
        this.saveSettings();
    }
    setCurrentConfiguration(configId) {
        const config = this.settings.configurations.find(config => config.id === configId);
        if (!config) {
            throw new Error('配置不存在');
        }
        this.settings.currentConfigId = configId;
        this.saveSettings();
    }
    updateToolStatus(configId, category, toolName, enabled) {
        const config = this.settings.configurations.find(config => config.id === configId);
        if (!config) {
            throw new Error('配置不存在');
        }
        this.setTool(config, category, toolName, enabled);
        config.updatedAt = new Date().toISOString();
        this.saveSettings();
    }
    updateToolStatusBatch(configId, updates) {
        const config = this.settings.configurations.find(config => config.id === configId);
        if (!config) {
            throw new Error('配置不存在');
        }
        for (const update of updates)
            this.setTool(config, update.category, update.name, update.enabled);
        config.updatedAt = new Date().toISOString();
        this.saveSettings();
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
        if (this.settings.configurations.length >= this.settings.maxConfigSlots) {
            throw new Error(`已达到最大配置槽位数量 (${this.settings.maxConfigSlots})`);
        }
        this.settings.configurations.push(config);
        this.saveSettings();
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
            currentConfiguration: currentConfig && Object.assign(Object.assign({}, currentConfig), { tools: availableTools }),
            availableTools,
            selectedConfigId: this.settings.currentConfigId,
            configurations: this.getConfigurations(),
            maxConfigSlots: this.settings.maxConfigSlots
        };
    }
    saveSettings() {
        (0, settings_1.saveToolManagerSettings)(this.settings);
    }
}
exports.ToolManager = ToolManager;
