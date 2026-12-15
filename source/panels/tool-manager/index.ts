import { readFileSync } from 'fs';
import { join } from 'path';
import { homedir } from 'os';

const panelI18n = require(join(__dirname, '../../../static/panel-i18n'));
panelI18n.configureStorage(() => join(homedir(), '.cocos-mcp'));

module.exports = Editor.Panel.define({
    listeners: {
        show() { console.log('Tool Manager panel shown'); },
        hide() { console.log('Tool Manager panel hidden'); }
    },
    template: readFileSync(join(__dirname, '../../../static/template/default/tool-manager.html'), 'utf-8'),
    style: readFileSync(join(__dirname, '../../../static/style/default/index.css'), 'utf-8'),
    $: {
        panelTitle: '#panelTitle',
        brandImage: '#brandImage',
        languageSelector: '#languageSelector',
        createConfigBtn: '#createConfigBtn',
        importConfigBtn: '#importConfigBtn',
        exportConfigBtn: '#exportConfigBtn',
        configSelector: '#configSelector',
        editConfigBtn: '#editConfigBtn',
        deleteConfigBtn: '#deleteConfigBtn',
        toolsContainer: '#toolsContainer',
        selectAllBtn: '#selectAllBtn',
        deselectAllBtn: '#deselectAllBtn',
        totalToolsCount: '#totalToolsCount',
        enabledToolsCount: '#enabledToolsCount',
        disabledToolsCount: '#disabledToolsCount',
        configModal: '#configModal',
        modalTitle: '#modalTitle',
        configForm: '#configForm',
        configName: '#configName',
        configDescription: '#configDescription',
        closeModal: '#closeModal',
        cancelConfigBtn: '#cancelConfigBtn',
        saveConfigBtn: '#saveConfigBtn',
        importModal: '#importModal',
        importConfigJson: '#importConfigJson',
        closeImportModal: '#closeImportModal',
        cancelImportBtn: '#cancelImportBtn',
        confirmImportBtn: '#confirmImportBtn'
    },
    methods: {
        t(this: any, key: string, ...args: any[]): string {
            return panelI18n.translate(this.language || 'en', key, ...args);
        },
        translateUI(this: any) {
            const scope = this.$.panelTitle.closest('.profiles-app');
            scope.querySelectorAll('[data-i18n]').forEach((element: any) => {
                element.textContent = this.t(element.dataset.i18n);
            });
            scope.querySelectorAll('[data-i18n-placeholder]').forEach((element: any) => {
                element.placeholder = this.t(element.dataset.i18nPlaceholder);
            });
            const direction = this.language === 'ar' ? 'rtl' : 'ltr';
            this.$.panelTitle.closest('.profiles-app').dir = direction;
            this.$.configModal.dir = direction;
            this.$.importModal.dir = direction;
            this.$.languageSelector.value = this.language;
            this.$.modalTitle.textContent = this.t(this.editingConfig ? 'edit_config' : 'create_config');
        },

        async loadToolManagerState(this: any) {
            try {
                this.toolManagerState = await Editor.Message.request('cocos-mcp-server', 'getToolManagerState');
                this.currentConfiguration = this.toolManagerState.currentConfiguration;
                this.configurations = this.toolManagerState.configurations;
                this.availableTools = this.toolManagerState.availableTools;
                this.updateUI();
            } catch (error) {
                console.error('Failed to load tool manager state:', error);
                this.showError(this.t('tool_manager') + ': ' + this.t('config_operation_failed'));
            }
        },

        updateUI(this: any) {
            this.updateConfigSelector();
            this.updateToolsDisplay();
            this.updateStatusBar();
            this.updateButtons();
        },

        updateConfigSelector(this: any) {
            const selector = this.$.configSelector;
            selector.innerHTML = '';
            const placeholder = document.createElement('option');
            placeholder.value = '';
            placeholder.disabled = true;
            placeholder.textContent = this.t('select_config_first');
            selector.appendChild(placeholder);

            this.configurations.forEach((config: any) => {
                const option = document.createElement('option');
                option.value = config.id;
                option.textContent = config.name === '默认配置' && config.description === '自动创建的默认工具配置' ? this.t('default_configuration') : config.name;
                if (this.currentConfiguration && config.id === this.currentConfiguration.id) {
                    option.selected = true;
                }
                selector.appendChild(option);
            });
        },

        updateToolsDisplay(this: any) {
            const container = this.$.toolsContainer;

            if (!this.currentConfiguration) {
                container.innerHTML = `
                    <div class="empty-state">
                        <h3>${this.t('no_config_selected')}</h3>
                        <p>${this.t('select_config_first')}</p>
                    </div>
                `;
                return;
            }

            const toolsByCategory: any = {};
            this.currentConfiguration.tools.forEach((tool: any) => {
                if (!toolsByCategory[tool.category]) {
                    toolsByCategory[tool.category] = [];
                }
                toolsByCategory[tool.category].push(tool);
            });

            container.innerHTML = '';

            Object.entries(toolsByCategory).forEach(([category, tools]: [string, any]) => {
                const categoryDiv = document.createElement('div');
                categoryDiv.className = 'tool-category';

                const enabledCount = tools.filter((t: any) => t.enabled).length;
                const totalCount = tools.length;

                categoryDiv.innerHTML = `
                    <div class="category-header">
                        <div class="category-name">${this.getCategoryDisplayName(category)}</div>
                        <div class="category-toggle">
                            <span>${enabledCount}/${totalCount}</span>
                            <input type="checkbox" class="checkbox category-checkbox"
                                   data-category="${category}"
                                   ${enabledCount === totalCount ? 'checked' : ''}>
                        </div>
                    </div>
                    <div class="tool-list">
                        ${tools.map((tool: any) => `
                            <div class="tool-item">
                                <div class="tool-info">
                                    <details><summary class="tool-name">cocos_${tool.name}</summary>
                                        <div class="tool-description"></div>
                                    </details>
                                </div>
                                <div class="tool-toggle">
                                    <input type="checkbox" class="checkbox tool-checkbox"
                                           data-category="${tool.category}"
                                           data-name="${tool.name}"
                                           ${tool.enabled ? 'checked' : ''}>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                `;

                categoryDiv.querySelectorAll('.tool-description').forEach((el, i) => {
                    el.textContent = tools[i].description;
                });
                categoryDiv.querySelectorAll('.tool-checkbox').forEach((el, i) => {
                    el.setAttribute('aria-label', 'cocos_' + tools[i].name);
                });
                container.appendChild(categoryDiv);
            });

            this.bindToolEvents();
        },

        bindToolEvents(this: any) {
            this.$.toolsContainer.querySelectorAll('.category-checkbox').forEach((checkbox: any) => {
                checkbox.addEventListener('change', (e: any) => {
                    const category = e.target.dataset.category;
                    const checked = e.target.checked;
                    this.toggleCategoryTools(category, checked);
                });
            });

            this.$.toolsContainer.querySelectorAll('.tool-checkbox').forEach((checkbox: any) => {
                checkbox.addEventListener('change', (e: any) => {
                    const category = e.target.dataset.category;
                    const name = e.target.dataset.name;
                    const enabled = e.target.checked;
                    this.updateToolStatus(category, name, enabled);
                });
            });
        },

        async toggleCategoryTools(this: any, category: string, enabled: boolean) {
            if (!this.currentConfiguration) return;

            console.log(`Toggling category tools: ${category} = ${enabled}`);

            const categoryTools = this.currentConfiguration.tools.filter((tool: any) => tool.category === category);
            if (categoryTools.length === 0) return;

            const updates = categoryTools.map((tool: any) => ({
                category: tool.category,
                name: tool.name,
                enabled: enabled
            }));

            try {
                // 先更新本地状态
                categoryTools.forEach((tool: any) => {
                    tool.enabled = enabled;
                });
                console.log(`Updated local category state: ${category} = ${enabled}`);

                // 立即更新UI
                this.updateStatusBar();
                this.updateCategoryCounts();
                this.updateToolCheckboxes(category, enabled);

                // 然后发送到后端
                await Editor.Message.request('cocos-mcp-server', 'updateToolStatusBatch',
                    updates);

            } catch (error) {
                console.error('Failed to toggle category tools:', error);
                this.showError(this.t('tool_management') + ': ' + this.t('config_operation_failed'));

                // 如果后端更新失败，回滚本地状态
                categoryTools.forEach((tool: any) => {
                    tool.enabled = !enabled;
                });
                this.updateStatusBar();
                this.updateCategoryCounts();
                this.updateToolCheckboxes(category, !enabled);
            }
        },

        async updateToolStatus(this: any, category: string, name: string, enabled: boolean) {
            if (!this.currentConfiguration) return;

            console.log(`Updating tool status: ${category}.${name} = ${enabled}`);

            // 先更新本地状态
            const tool = this.currentConfiguration.tools.find((t: any) =>
                t.category === category && t.name === name);
            if (!tool) {
                console.error(`Tool not found: ${category}.${name}`);
                return;
            }

            try {
                tool.enabled = enabled;
                console.log(`Updated local tool state: ${tool.name} = ${tool.enabled}`);

                // 立即更新UI（只更新统计信息，不重新渲染工具列表）
                this.updateStatusBar();
                this.updateCategoryCounts();

                // 然后发送到后端
                await Editor.Message.request('cocos-mcp-server', 'updateToolStatus',
                    category, name, enabled);

            } catch (error) {
                console.error('Failed to update tool status:', error);
                this.showError(this.t('tool_management') + ': ' + this.t('config_operation_failed'));

                // 如果后端更新失败，回滚本地状态
                tool.enabled = !enabled;
                this.updateStatusBar();
                this.updateCategoryCounts();
            }
        },

        updateStatusBar(this: any) {
            if (!this.currentConfiguration) {
                this.$.totalToolsCount.textContent = '0';
                this.$.enabledToolsCount.textContent = '0';
                this.$.disabledToolsCount.textContent = '0';
                return;
            }

            const total = this.currentConfiguration.tools.length;
            const enabled = this.currentConfiguration.tools.filter((t: any) => t.enabled).length;
            const disabled = total - enabled;

            console.log(`Status bar update: total=${total}, enabled=${enabled}, disabled=${disabled}`);

            this.$.totalToolsCount.textContent = total.toString();
            this.$.enabledToolsCount.textContent = enabled.toString();
            this.$.disabledToolsCount.textContent = disabled.toString();
        },

        updateCategoryCounts(this: any) {
            if (!this.currentConfiguration) return;

            // 更新每个类别的计数显示
            this.$.toolsContainer.querySelectorAll('.category-checkbox').forEach((checkbox: any) => {
                const category = checkbox.dataset.category;
                const categoryTools = this.currentConfiguration.tools.filter((t: any) => t.category === category);
                const enabledCount = categoryTools.filter((t: any) => t.enabled).length;
                const totalCount = categoryTools.length;

                // 更新计数显示
                const countSpan = checkbox.parentElement.querySelector('span');
                if (countSpan) {
                    countSpan.textContent = `${enabledCount}/${totalCount}`;
                }

                // 更新类别复选框状态
                checkbox.checked = enabledCount === totalCount;
            });
        },

        updateToolCheckboxes(this: any, category: string, enabled: boolean) {
            // 更新特定类别的所有工具复选框
            this.$.toolsContainer.querySelectorAll(`.tool-checkbox[data-category="${category}"]`).forEach((checkbox: any) => {
                checkbox.checked = enabled;
            });
        },

        updateButtons(this: any) {
            const hasCurrentConfig = !!this.currentConfiguration;
            this.$.editConfigBtn.disabled = !hasCurrentConfig;
            this.$.deleteConfigBtn.disabled = !hasCurrentConfig || this.configurations.length < 2;
            this.$.exportConfigBtn.disabled = !hasCurrentConfig;
        },

        async createConfiguration(this: any) {
            this.editingConfig = null;
            this.$.modalTitle.textContent = this.t('create_config');
            this.$.configName.value = '';
            this.$.configDescription.value = '';
            this.showModal('configModal');
        },

        async editConfiguration(this: any) {
            if (!this.currentConfiguration) return;

            this.editingConfig = this.currentConfiguration;
            this.$.modalTitle.textContent = this.t('edit_config');
            this.$.configName.value = this.currentConfiguration.name;
            this.$.configDescription.value = this.currentConfiguration.description || '';
            this.showModal('configModal');
        },

        async saveConfiguration(this: any) {
            const name = this.$.configName.value.trim();
            const description = this.$.configDescription.value.trim();

            if (!name) {
                this.showError(this.t('config_name') + ': ' + this.t('invalid_config_format'));
                return;
            }

            try {
                if (this.editingConfig) {
                    await Editor.Message.request('cocos-mcp-server', 'updateToolConfiguration',
                        this.editingConfig.id, { name, description });
                } else {
                    await Editor.Message.request('cocos-mcp-server', 'createToolConfiguration', name, description);
                }

                this.hideModal('configModal');
                await this.loadToolManagerState();
            } catch (error) {
                console.error('Failed to save configuration:', error);
                this.showError(this.t('save_changes') + ': ' + this.t('config_operation_failed'));
            }
        },

        async deleteConfiguration(this: any) {
            if (!this.currentConfiguration) return;

            const confirmed = await Editor.Dialog.warn(this.t('confirm_delete'), {
                detail: this.t('delete_config_confirm', this.currentConfiguration.name),
                buttons: [this.t('delete_config'), this.t('cancel')],
                default: 1,
                cancel: 1
            });

            if (confirmed.response === 0) {
                try {
                    await Editor.Message.request('cocos-mcp-server', 'deleteToolConfiguration',
                        this.currentConfiguration.id);
                    await this.loadToolManagerState();
                } catch (error) {
                    console.error('Failed to delete configuration:', error);
                    this.showError(this.t('delete_config') + ': ' + this.t('config_operation_failed'));
                }
            }
        },

        async applyConfiguration(this: any) {
            const configId = this.$.configSelector.value;
            if (!configId) return;

            try {
                await Editor.Message.request('cocos-mcp-server', 'setCurrentToolConfiguration', configId);
                await this.loadToolManagerState();
            } catch (error) {
                console.error('Failed to apply configuration:', error);
                this.showError(this.t('apply_config') + ': ' + this.t('config_operation_failed'));
            }
        },

        async exportConfiguration(this: any) {
            if (!this.currentConfiguration) return;

            try {
                const result = await Editor.Message.request('cocos-mcp-server', 'exportToolConfiguration',
                    this.currentConfiguration.id);

                await navigator.clipboard.writeText(result.configJson);
                Editor.Dialog.info(this.t('export_config'), { detail: this.t('config_exported') });
            } catch (error) {
                console.error('Failed to export configuration:', error);
                this.showError(this.t('export_config') + ': ' + this.t('config_operation_failed'));
            }
        },

        async importConfiguration(this: any) {
            this.$.importConfigJson.value = '';
            this.showModal('importModal');
        },

        async confirmImport(this: any) {
            const configJson = this.$.importConfigJson.value.trim();
            if (!configJson) {
                this.showError(this.t('import_config'));
                return;
            }

            try {
                await Editor.Message.request('cocos-mcp-server', 'importToolConfiguration', configJson);
                this.hideModal('importModal');
                await this.loadToolManagerState();
                Editor.Dialog.info(this.t('import_config'), { detail: this.t('config_imported') });
            } catch (error) {
                console.error('Failed to import configuration:', error);
                this.showError(this.t('import_config') + ': ' + this.t('config_operation_failed'));
            }
        },

        async selectAllTools(this: any) {
            if (!this.currentConfiguration) return;

            console.log('Selecting all tools');

            const updates = this.currentConfiguration.tools.map((tool: any) => ({
                category: tool.category,
                name: tool.name,
                enabled: true
            }));

            try {
                // 先更新本地状态
                this.currentConfiguration.tools.forEach((tool: any) => {
                    tool.enabled = true;
                });
                console.log('Updated local state: all tools enabled');

                // 立即更新UI
                this.updateStatusBar();
                this.updateToolsDisplay();

                // 然后发送到后端
                await Editor.Message.request('cocos-mcp-server', 'updateToolStatusBatch',
                    updates);

            } catch (error) {
                console.error('Failed to select all tools:', error);
                this.showError(this.t('select_all') + ': ' + this.t('config_operation_failed'));

                // 如果后端更新失败，回滚本地状态
                this.currentConfiguration.tools.forEach((tool: any) => {
                    tool.enabled = false;
                });
                this.updateStatusBar();
                this.updateToolsDisplay();
            }
        },

        async deselectAllTools(this: any) {
            if (!this.currentConfiguration) return;

            console.log('Deselecting all tools');

            const updates = this.currentConfiguration.tools.map((tool: any) => ({
                category: tool.category,
                name: tool.name,
                enabled: false
            }));

            try {
                // 先更新本地状态
                this.currentConfiguration.tools.forEach((tool: any) => {
                    tool.enabled = false;
                });
                console.log('Updated local state: all tools disabled');

                // 立即更新UI
                this.updateStatusBar();
                this.updateToolsDisplay();

                // 然后发送到后端
                await Editor.Message.request('cocos-mcp-server', 'updateToolStatusBatch',
                    updates);

            } catch (error) {
                console.error('Failed to deselect all tools:', error);
                this.showError(this.t('deselect_all') + ': ' + this.t('config_operation_failed'));

                // 如果后端更新失败，回滚本地状态
                this.currentConfiguration.tools.forEach((tool: any) => {
                    tool.enabled = true;
                });
                this.updateStatusBar();
                this.updateToolsDisplay();
            }
        },

        getCategoryDisplayName(this: any, category: string): string {
            const categoryKeys: Record<string, string> = {"scene": "scene_tools", "node": "node_tools", "component": "component_tools", "prefab": "prefab_tools", "project": "project_tools", "debug": "debug_tools", "preferences": "preferences_tools", "server": "server_tools", "broadcast": "broadcast_tools", "sceneAdvanced": "scene_advanced_tools", "sceneView": "scene_view_tools", "referenceImage": "reference_image_tools", "assetAdvanced": "asset_advanced_tools", "validation": "validation_tools"};
            if (category === 'cocos') return 'Cocos MCP';
            return categoryKeys[category] ? this.t(categoryKeys[category]) : category;
        },

        showModal(this: any, modalId: string) {
            const modal = this.$[modalId];
            modal.style.display = 'grid';
            modal.querySelector('input, textarea')?.focus();
        },

        hideModal(this: any, modalId: string) {
            this.$[modalId].style.display = 'none';
        },

        showError(this: any, message: string) {
            Editor.Dialog.error(this.t('config_operation_failed'), { detail: message });
        },

        bindEvents(this: any) {
            for (const modalId of ['configModal', 'importModal']) {
                this.$[modalId].addEventListener('keydown', (e: KeyboardEvent) => {
                    if (e.key === 'Escape') this.hideModal(modalId);
                });
            }
            this.$.languageSelector.addEventListener('change', (event: any) => panelI18n.setLanguage(event.target.value));
            this.$.createConfigBtn.addEventListener('click', this.createConfiguration.bind(this));
            this.$.editConfigBtn.addEventListener('click', this.editConfiguration.bind(this));
            this.$.deleteConfigBtn.addEventListener('click', this.deleteConfiguration.bind(this));
            this.$.exportConfigBtn.addEventListener('click', this.exportConfiguration.bind(this));
            this.$.importConfigBtn.addEventListener('click', this.importConfiguration.bind(this));

            this.$.selectAllBtn.addEventListener('click', this.selectAllTools.bind(this));
            this.$.deselectAllBtn.addEventListener('click', this.deselectAllTools.bind(this));

            this.$.closeModal.addEventListener('click', () => this.hideModal('configModal'));
            this.$.cancelConfigBtn.addEventListener('click', () => this.hideModal('configModal'));
            this.$.configForm.addEventListener('submit', (e: any) => {
                e.preventDefault();
                this.saveConfiguration();
            });

            this.$.closeImportModal.addEventListener('click', () => this.hideModal('importModal'));
            this.$.cancelImportBtn.addEventListener('click', () => this.hideModal('importModal'));
            this.$.confirmImportBtn.addEventListener('click', this.confirmImport.bind(this));

            this.$.configSelector.addEventListener('change', this.applyConfiguration.bind(this));
        }
    },
    ready() {
        (this as any).toolManagerState = null;
        (this as any).currentConfiguration = null;
        (this as any).configurations = [];
        (this as any).availableTools = [];
        (this as any).editingConfig = null;

        const panel = this as any;
        panel.$.brandImage.src = require(join(__dirname, '../../../static/brand-icon'));
        const editorLanguage = String((Editor as any).I18n?.language || 'en').toLowerCase();
        panel.language = panelI18n.getLanguage(editorLanguage.startsWith('zh') ? 'zh' : 'en');
        for (const language of ['zh', 'zh-TW', 'en', 'ja', 'ko', 'vi', 'th', 'id', 'ms', 'fil', 'hi', 'fr', 'de', 'es', 'it', 'pt', 'pl', 'ru', 'tr', 'ar']) {
            const option = document.createElement('option');
            option.value = language;
            option.textContent = panelI18n.messages[language].language_switch;
            panel.$.languageSelector.appendChild(option);
        }
        panel.translateUI();
        panel.unsubscribeLanguage = panelI18n.subscribe((language: string) => {
            panel.language = language;
            panel.translateUI();
            panel.updateUI();
        });
        (this as any).bindEvents();
        (this as any).loadToolManagerState();
    },
    beforeClose() {
        // 清理工作
    },
    close() {
        (this as any).unsubscribeLanguage?.();
    }
} as any);
