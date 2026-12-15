import { CocosTools } from './cocos/cocos-tools';
import { v4 as uuidv4 } from 'uuid';
import { ToolConfig, ToolConfiguration, ToolManagerSettings } from '../types';
import {
    readToolManagerSettings,
    saveToolManagerSettings,
    exportToolConfiguration,
    importToolConfiguration
} from '../settings';

export class ToolManager {
    private settings: ToolManagerSettings;
    private availableTools: ToolConfig[] = [];

    constructor() {
        this.settings = readToolManagerSettings();
        this.availableTools = new CocosTools().getTools().map(({ name, description }) => ({
            category: 'cocos', name, description, enabled: true
        }));
        if (!this.settings.configurations.length) {
            this.createConfiguration('默认配置', '自动创建的默认工具配置');
        } else if (!this.getCurrentConfiguration()) {
            this.settings.currentConfigId = this.settings.configurations[0].id;
        }
    }

    // Project old profiles onto the current catalogue without deleting the saved profile.
    // A legacy action group with any disabled entries needs an explicit opt-in after merging.
    private currentTools(): ToolConfig[] {
        const saved = this.getCurrentConfiguration()?.tools ?? [];
        const groups: Record<string, string[]> = {
            editor: ['project', 'debug', 'preferences', 'server'],
            asset: ['assetAdvanced'], view: ['sceneView', 'referenceImage'],
            validate: ['validation'], scene: ['scene', 'sceneAdvanced']
        };
        return this.availableTools.map(tool => {
            const exact = saved.find(t => t.category === tool.category && t.name === tool.name);
            const legacy = groups[tool.name] ?? [tool.name];
            const enabled = exact?.enabled ?? !saved.some(t => legacy.includes(t.category) && !t.enabled);
            return { ...tool, enabled };
        });
    }

    public getAvailableTools(): ToolConfig[] {
        return [...this.availableTools];
    }

    public getConfigurations(): ToolConfiguration[] {
        return [...this.settings.configurations];
    }

    public getCurrentConfiguration(): ToolConfiguration | null {
        if (!this.settings.currentConfigId) {
            return null;
        }
        return this.settings.configurations.find(config => config.id === this.settings.currentConfigId) || null;
    }

    public createConfiguration(name: string, description?: string): ToolConfiguration {
        if (this.settings.configurations.length >= this.settings.maxConfigSlots) {
            throw new Error(`已达到最大配置槽位数量 (${this.settings.maxConfigSlots})`);
        }

        const config: ToolConfiguration = {
            id: uuidv4(),
            name,
            description,
            tools: this.availableTools.map(tool => ({ ...tool })),
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        this.settings.configurations.push(config);
        this.settings.currentConfigId = config.id;
        this.saveSettings();

        return config;
    }

    public updateConfiguration(configId: string, updates: Partial<ToolConfiguration>): ToolConfiguration {
        const configIndex = this.settings.configurations.findIndex(config => config.id === configId);
        if (configIndex === -1) {
            throw new Error('配置不存在');
        }

        const config = this.settings.configurations[configIndex];
        const updatedConfig: ToolConfiguration = {
            ...config,
            ...updates,
            updatedAt: new Date().toISOString()
        };

        this.settings.configurations[configIndex] = updatedConfig;
        this.saveSettings();

        return updatedConfig;
    }

    public deleteConfiguration(configId: string): void {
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

    public setCurrentConfiguration(configId: string): void {
        const config = this.settings.configurations.find(config => config.id === configId);
        if (!config) {
            throw new Error('配置不存在');
        }

        this.settings.currentConfigId = configId;
        this.saveSettings();
    }

    public updateToolStatus(configId: string, category: string, toolName: string, enabled: boolean): void {
        const config = this.settings.configurations.find(config => config.id === configId);
        if (!config) {
            throw new Error('配置不存在');
        }

        this.setTool(config, category, toolName, enabled);
        config.updatedAt = new Date().toISOString();

        this.saveSettings();
    }

    public updateToolStatusBatch(configId: string, updates: { category: string; name: string; enabled: boolean }[]): void {
        const config = this.settings.configurations.find(config => config.id === configId);
        if (!config) {
            throw new Error('配置不存在');
        }

        for (const update of updates) this.setTool(config, update.category, update.name, update.enabled);

        config.updatedAt = new Date().toISOString();
        this.saveSettings();
    }

    public exportConfiguration(configId: string): string {
        const config = this.settings.configurations.find(config => config.id === configId);
        if (!config) {
            throw new Error('配置不存在');
        }

        return exportToolConfiguration(config);
    }

    public importConfiguration(configJson: string): ToolConfiguration {
        const config = importToolConfiguration(configJson);

        // 生成新的ID和时间戳
        config.id = uuidv4();
        config.createdAt = new Date().toISOString();
        config.updatedAt = new Date().toISOString();

        if (this.settings.configurations.length >= this.settings.maxConfigSlots) {
            throw new Error(`已达到最大配置槽位数量 (${this.settings.maxConfigSlots})`);
        }

        this.settings.configurations.push(config);
        this.saveSettings();

        return config;
    }

    private setTool(config: ToolConfiguration, category: string, name: string, enabled: boolean): void {
        const definition = this.availableTools.find(t => t.category === category && t.name === name);
        if (!definition) throw new Error('工具不存在');
        const tool = config.tools.find(t => t.category === category && t.name === name);
        if (tool) tool.enabled = enabled;
        else config.tools.push({ ...definition, enabled });
    }

    public getEnabledTools(): ToolConfig[] {
        return this.currentTools().filter(tool => tool.enabled);
    }

    public getToolManagerState() {
        const currentConfig = this.getCurrentConfiguration();
        const availableTools = this.currentTools();
        return {
            success: true,
            currentConfiguration: currentConfig && { ...currentConfig, tools: availableTools },
            availableTools,
            selectedConfigId: this.settings.currentConfigId,
            configurations: this.getConfigurations(),
            maxConfigSlots: this.settings.maxConfigSlots
        };
    }

    private saveSettings(): void {
        saveToolManagerSettings(this.settings);
    }
}
