import { CocosTools } from './cocos/cocos-tools';
import { v4 as uuidv4 } from 'uuid';
import { ToolConfig, ToolConfiguration, ToolManagerSettings } from '../types';
import {
    DEFAULT_TOOL_MANAGER_SETTINGS,
    toolProfile,
    readToolManagerSettings,
    saveToolManagerSettings,
    exportToolConfiguration,
    importToolConfiguration
} from '../settings';

const LEGACY_GROUPS: Record<string, string[]> = {
    editor: ['project', 'debug', 'preferences', 'server'],
    asset: ['assetAdvanced'], view: ['sceneView', 'referenceImage'],
    validate: ['validation'], scene: ['sceneAdvanced']
};

export class ToolManager {
    private settings: ToolManagerSettings;
    private recovering = false;
    private availableTools: ToolConfig[] = [];

    constructor() {
        this.availableTools = new CocosTools().getTools().map(({ name, description }) => ({
            category: 'cocos', name, description, enabled: true
        }));
        try {
            this.settings = readToolManagerSettings();
            this.validateCatalogue(this.settings.configurations);
        } catch {
            // Keep a corrupt file untouched until the user explicitly saves a replacement.
            const safe = this.newProfile('Recovery', undefined, false);
            this.settings = { ...DEFAULT_TOOL_MANAGER_SETTINGS, configurations: [safe], currentConfigId: safe.id };
            this.recovering = true;
            console.warn('[MCP] Invalid tool profiles. Tools are disabled until a configuration is selected.');
        }
        if (!this.settings.configurations.length) this.createConfiguration('默认配置', '自动创建的默认工具配置');
    }

    private newProfile(name: string, description?: string, enabled = true): ToolConfiguration {
        return toolProfile({ id: uuidv4(), name, description, tools: this.availableTools.map(t => ({ ...t, enabled })) });
    }

    private validateCatalogue(configurations: ToolConfiguration[]): void {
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
    private commit(configurations: ToolConfiguration[], currentConfigId = this.settings.currentConfigId): void {
        if (!configurations.some(c => c.id === currentConfigId)) throw new Error('配置不存在');
        if (configurations.length > this.settings.maxConfigSlots) throw new Error('已达到最大配置槽位数量');
        this.validateCatalogue(configurations);
        const next = { ...this.settings, configurations, currentConfigId };
        saveToolManagerSettings(next, this.recovering);
        this.settings = next;
        this.recovering = false;
    }

    // Project old profiles onto the current catalogue without deleting the saved profile.
    // A legacy action group with any disabled entries needs an explicit opt-in after merging.
    private currentTools(): ToolConfig[] {
        const saved = this.getCurrentConfiguration()?.tools ?? [];
        return this.availableTools.map(tool => {
            const exact = saved.find(t => t.category === tool.category && t.name === tool.name);
            const legacy = [tool.name, ...(LEGACY_GROUPS[tool.name] ?? [])];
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
        const config = this.newProfile(name, description);
        this.commit([...this.settings.configurations, config], config.id);
        return config;
    }

    public updateConfiguration(configId: string, updates: Partial<ToolConfiguration>): ToolConfiguration {
        const config = this.settings.configurations.find(c => c.id === configId);
        if (!config) throw new Error('配置不存在');
        const updated = toolProfile({ ...config, ...updates, id: configId,
            createdAt: config.createdAt, updatedAt: new Date().toISOString() });
        this.commit(this.settings.configurations.map(c => c === config ? updated : c));
        return updated;
    }

    public deleteConfiguration(configId: string): void {
        const configs = this.settings.configurations.filter(c => c.id !== configId);
        if (configs.length === this.settings.configurations.length) throw new Error('配置不存在');
        if (!configs.length) configs.push(this.newProfile('默认配置', '自动创建的默认工具配置', false));
        this.commit(configs, configId === this.settings.currentConfigId ? configs[0].id : this.settings.currentConfigId);
    }

    public setCurrentConfiguration(configId: string): void {
        this.commit(this.settings.configurations, configId);
    }

    public updateToolStatus(configId: string, category: string, toolName: string, enabled: boolean): void {
        this.updateToolStatusBatch(configId, [{ category, name: toolName, enabled }]);
    }

    public updateToolStatusBatch(configId: string, updates: { category: string; name: string; enabled: boolean }[]): void {
        const config = this.settings.configurations.find(c => c.id === configId);
        if (!config) throw new Error('配置不存在');
        const draft = toolProfile(config);
        for (const update of updates) this.setTool(draft, update.category, update.name, update.enabled);
        this.updateConfiguration(configId, { tools: draft.tools });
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

        this.commit([...this.settings.configurations, config]);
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
            recovering: this.recovering,
            currentConfiguration: currentConfig && { ...currentConfig, tools: availableTools },
            availableTools,
            selectedConfigId: this.settings.currentConfigId,
            configurations: this.getConfigurations(),
            maxConfigSlots: this.settings.maxConfigSlots
        };
    }
}
