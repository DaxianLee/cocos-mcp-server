/* eslint-disable vue/one-component-per-file */

import { readFileSync } from 'fs';
import { join } from 'path';
import { McpIcon } from './icons';
import type { UpdateResult } from '../../update-checker';
import * as os from 'os';
import { createApp, App, defineComponent, ref, computed, onMounted, onUnmounted, watch } from 'vue';

const brandIcon: string = require(join(__dirname, '../../../static/brand-icon'));
const wechatImage = 'data:image/jpeg;base64,' +
    readFileSync(join(__dirname, '../../../static/contact/wechat.jpg')).toString('base64');
const serverArt = 'data:image/svg+xml;base64,' +
    readFileSync(join(__dirname, '../../../static/server-art.svg')).toString('base64');
const studioImages = ['lobby-original', 'lobby-tropical'].map(file =>
    'data:image/webp;base64,' + readFileSync(join(__dirname, '../../../static/studio', file + '.webp')).toString('base64')
);
const panelI18n = require(join(__dirname, '../../../static/panel-i18n'));
panelI18n.configureStorage(() => join(os.homedir(), '.cocos-mcp'));

const panelDataMap = new WeakMap<any, App>();
const i18nMessages = panelI18n.messages;
// Grouped by region rather than appended in the order they were added — at twenty
// entries the dropdown is only usable if related languages sit next to each other.
const localeOrder = [
    'zh', 'zh-TW', 'en', 'ja', 'ko',
    'vi', 'th', 'id', 'ms', 'fil', 'hi',
    'fr', 'de', 'es', 'it', 'pt',
    'pl', 'ru', 'tr',
    'ar',
];
/**
 * Locales written right-to-left. Only `ar` ships a translation today; he/fa/ur are
 * listed up front so that dropping in their i18n file is the only work needed later.
 * The panel root gets dir="rtl" from this, which is what makes flexbox rows, text
 * alignment and the CSS logical properties (margin-inline-*, border-inline-*) mirror.
 */
const RTL_LOCALES = ['ar', 'he', 'fa', 'ur'];
function detectPanelLang(): string {
    try {
        const raw = String((globalThis as any).Editor?.I18n?.language || '').toLowerCase();
        if (raw.startsWith('zh')) return (raw.includes('tw') || raw.includes('hk')) ? 'zh-TW' : 'zh';
        // Match the full tag first: 'fil'.slice(0, 2) is 'fi', which is Finnish, not Filipino.
        if (localeOrder.includes(raw)) return raw;
        const short = raw.slice(0, 2);
        return localeOrder.includes(short) ? short : 'zh';
    } catch {
        return 'zh';
    }
}

// 定义工具配置接口
interface ToolConfig {
    category: string;
    name: string;
    enabled: boolean;
    description: string;
}

// 定义服务器设置接口
interface ServerSettings {
    port: number;
    autoStart: boolean;
    maxConnections: number;
    allowLanAccess: boolean;
}

/**
 * First non-internal IPv4 address — the address other machines would use to reach us.
 * Null when there is none (offline / loopback only), in which case the panel just
 * omits the LAN URL line rather than showing a bogus one.
 */
function getLanAddress(): string | null {
    try {
        const ifaces = os.networkInterfaces();
        for (const name of Object.keys(ifaces)) {
            for (const ni of ifaces[name] || []) {
                if (ni.family === 'IPv4' && !ni.internal) return ni.address;
            }
        }
    } catch { /* fall through */ }
    return null;
}

module.exports = Editor.Panel.define({
    template: readFileSync(join(__dirname, '../../../static/template/default/index.html'), 'utf-8'),
    style: readFileSync(join(__dirname, '../../../static/style/default/index.css'), 'utf-8'),
    $: {
        app: '#app',
    },
    ready() {
        if (this.$.app) {
            const root = this.$.app;
            const app = createApp({});
            app.config.compilerOptions.isCustomElement = (tag) => tag.startsWith('ui-');
            app.component('McpIcon', McpIcon);
            app.component('McpServerApp', defineComponent({
                setup() {
                    const email = 'Aaron@vberai.com';
                    const language = ref(panelI18n.getLanguage(detectPanelLang()));
                    const unsubscribeLanguage = panelI18n.subscribe((next: string) => { language.value = next; });
                    onUnmounted(unsubscribeLanguage);
                    const currentPluginVersion = ref('');
                    try {
                        const pkg = require(join(__dirname, '../../../package.json'));
                        currentPluginVersion.value = pkg.version || '';
                    } catch (e) { /* ignore */ }

                    const t = (key: string, ...args: unknown[]): string => panelI18n.translate(language.value, key, ...args);
                    const openExternalUrl = async (url: string): Promise<void> => {
                        try {
                            await require(join(__dirname, '../../../static/external-links'))(url);
                        } catch (error) {
                            console.error('[MCP Panel] Could not open the system browser.', error);
                        }
                    };
                    const localeOptions = localeOrder.map(code => ({
                        code,
                        label: (i18nMessages[code] || {})['language_switch'] || code
                    }));

                    const onLangChange = (e: Event) => {
                        panelI18n.setLanguage((e.target as HTMLSelectElement).value);
                    };

                    // Bound to dir on the panel root — switching to Arabic mirrors the whole
                    // layout, switching back restores it, with no reload.
                    const panelDir = computed(() => RTL_LOCALES.includes(language.value) ? 'rtl' : 'ltr');

                    const rpc = (method: string, ...args: unknown[]) =>
                        Editor.Message.request('cocos-mcp-server', method, ...args);
                    let closed = false;

                    const autoCheck = ref(panelI18n.readPreferences().autoCheck !== false);
                    const checking = ref(false);
                    const update = ref<UpdateResult>();
                    const updateDialog = ref<HTMLDialogElement>();
                    const updateSaveFailed = ref(false);
                    const setAutoCheck = (enabled: boolean) => {
                        autoCheck.value = enabled;
                        updateSaveFailed.value = !panelI18n.savePreferences({ autoCheck: enabled });
                    };
                    const skipUpdate = () => {
                        if (update.value?.status !== 'available') return;
                        updateSaveFailed.value = !panelI18n.savePreferences({ skippedVersion: update.value.latestVersion });
                        updateDialog.value?.close();
                    };
                    const checkUpdates = async (manual: boolean) => {
                        if (checking.value || (!manual && !autoCheck.value)) return;
                        checking.value = true;
                        update.value = undefined;
                        if (manual && !updateDialog.value?.open) updateDialog.value?.showModal();
                        let result: UpdateResult;
                        try {
                            result = await rpc('check-update', language.value, manual);
                        } catch {
                            result = { status: 'error' };
                        } finally {
                            checking.value = false;
                        }
                        if (closed) return;
                        update.value = result;
                        if (!manual && autoCheck.value && result.status === 'available' &&
                            panelI18n.readPreferences().skippedVersion !== result.latestVersion) {
                            updateDialog.value?.showModal();
                        }
                    };

                    // 响应式数据
                    const activeTab = ref('server');
                    const serverRunning = ref(false);
                    const serverConnectionError = ref(false);
                    const serverStatus = computed(() => {
                        if (serverConnectionError.value) return t('status_error');
                        return serverRunning.value ? t('status_running') : t('status_stopped');
                    });
                    const connectedClients = ref(0);
                    const httpUrl = ref('');
                    const isProcessing = ref(false);

                    const settings = ref<ServerSettings>({
                        port: 3000,
                        autoStart: false,
                        maxConnections: 10,
                        allowLanAccess: false
                    });

                    const availableTools = ref<ToolConfig[]>([]);
                    const search = ref('');
                    const filteredTools = computed(() => {
                        const query = search.value.trim().toLowerCase();
                        return availableTools.value.filter(tool =>
                            ('cocos_' + tool.name + ' ' + tool.description).toLowerCase().includes(query));
                    });
                    const openManager = () => rpc('open-tool-manager');
                    const adjust = (field: 'port' | 'maxConnections', step: number) => {
                        const range = field === 'port' ? [1024, 65535] : [1, 100];
                        const value = Math.max(range[0], Math.min(range[1], Number(settings.value[field]) + step));
                        if (value !== settings.value[field]) {
                            settings.value[field] = value;
                            settingsChanged.value = true;
                        }
                    };
                    const configMode = ref('auto');

                    // 一键配置相关数据
                    const configServerName = ref('cocos-creator');
                    const cliScope = ref('user'); // CLI配置范围: user 或 project
                    const ideClients = ref<any[]>([]);
                    const cliCommands = ref({
                        claude: '',
                        gemini: ''
                    });
                    const configLogs = ref<Array<{ time: string; message: string; type: string }>>([]);

                    // 计算属性

                    const totalTools = computed(() => availableTools.value.length);
                    const enabledTools = computed(() => availableTools.value.filter(t => t.enabled).length);
                    const settingsChanged = ref(false);
                    const portFallback = ref<any>(null);
                    const activePort = ref(0);
                    const configServerUrl = computed(() => {
                        return `http://127.0.0.1:${activePort.value || settings.value.port}/mcp`;
                    });

                    // 开了局域网访问时，别人要用的地址。IP 只在这里算一次展示用 ——
                    // 写进 AI 客户端配置的仍然是上面的 127.0.0.1，那是本机自己连自己。
                    const lanUrl = computed(() => {
                        if (!settings.value.allowLanAccess) return '';
                        const ip = getLanAddress();
                        return ip ? `http://${ip}:${activePort.value || settings.value.port}/mcp` : '';
                    });

                    // 方法
                    const switchTab = (tabName: string) => {
                        activeTab.value = tabName;
                        root.querySelector('main')?.scrollTo(0, 0);
                        if (tabName === 'tools') {
                            loadToolManagerState();
                        } else if (tabName === 'config') {
                            loadConfigStatus();
                        }
                    };

                    const serverError = ref('');
                    const copied = ref<string | null>(null);
                    let copyTimer: ReturnType<typeof setTimeout>;
                    const refreshStatus = async (initial = false) => {
                        try {
                            const state = await rpc('get-server-status');
                            serverRunning.value = state.running;
                            connectedClients.value = state.clients;
                            activePort.value = state.port;
                            portFallback.value = state.portFallback;
                            const nextUrl = state.running ? configServerUrl.value : '';
                            if (nextUrl !== httpUrl.value && copied.value === httpUrl.value) copied.value = null;
                            httpUrl.value = nextUrl;
                            serverConnectionError.value = false;
                            if (initial) settings.value = { ...settings.value, ...state.settings };
                        } catch {
                            serverConnectionError.value = true;
                        }
                    };

                    const saveSettings = async () => {
                        const data = { ...settings.value };
                        const result = await rpc('update-settings', data);
                        if (!result?.success) throw new Error(result?.message || t('failed_to_save'));
                        settingsChanged.value = false;
                    };

                    const changeServer = async (toggle: boolean) => {
                        if (isProcessing.value) return;
                        isProcessing.value = true;
                        serverError.value = '';
                        try {
                            if (toggle && serverRunning.value) await rpc('stop-server');
                            else {
                                if (settingsChanged.value) await saveSettings();
                                if (toggle) {
                                    const result = await rpc('start-server');
                                    if (!result?.success) throw new Error(result?.message || t('failed_to_start'));
                                }
                            }
                        } catch (error: any) {
                            serverError.value = error.message || t('status_error');
                        } finally {
                            await refreshStatus();
                            isProcessing.value = false;
                        }
                    };
                    const copyText = async (text: string) => {
                        if (!text) return;
                        try {
                            await navigator.clipboard.writeText(text);
                            if (closed || (text !== email && text !== httpUrl.value)) return;
                            copied.value = text;
                            clearTimeout(copyTimer);
                            copyTimer = setTimeout(() => { copied.value = null; }, 1600);
                        } catch (error: any) { serverError.value = error.message; }
                    };

                    const loadToolManagerState = async () => {
                        const state = await rpc('getToolManagerState');
                        if (state?.success) availableTools.value = state.availableTools;
                    };
                    const setTools = async (enabled: boolean, tool?: ToolConfig) => {
                        try {
                            const changes = (tool ? [tool] : filteredTools.value).map(({category, name}) => ({category, name, enabled}));
                            const result = await rpc('updateToolStatusBatch', changes);
                            if (!result?.success) throw new Error(t('failed_to_save'));
                        } catch (error: any) {
                            serverError.value = error.message;
                        } finally { await loadToolManagerState(); }
                    };

                    // ========== 一键配置相关方法 ==========
                    const addLog = (message: string, type: string = 'info') => {
                        const now = new Date();
                        const time = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}`;
                        configLogs.value.unshift({ time, message, type });
                        // 只保留最近50条日志
                        if (configLogs.value.length > 50) {
                            configLogs.value = configLogs.value.slice(0, 50);
                        }
                    };

                    const formatConfigResultMessage = (result: any): string => {
                        if (result?.messageKey) {
                            return t(result.messageKey, ...((result.messageArgs || []) as any[]));
                        }
                        return result?.message || t('config_operation_failed');
                    };

                    const loadConfigStatus = async () => {
                        try {
                            const result = await Editor.Message.request('cocos-mcp-server', 'get-config-status', configServerName.value);

                            if (result && result.success) {
                                // 分离自动配置和手动配置的客户端
                                ideClients.value = result.clients.filter((c: any) => c.isAutoConfig);

                                refreshCLICommands();
                            } else {
                                console.warn('[Vue App] Config status request failed or returned no data');
                            }
                        } catch (error) {
                            console.error('[Vue App] Failed to load config status:', error);
                            addLog(t('log_load_config_failed', error), 'error');
                        }
                    };

                    const refreshCLICommands = async () => {
                        try {
                            const serverConfig = {
                                serverName: configServerName.value,
                                serverUrl: configServerUrl.value,
                                scope: cliScope.value
                            };
                            const result = await Editor.Message.request('cocos-mcp-server', 'generate-cli-commands', serverConfig);
                            if (result && result.success) {
                                cliCommands.value = result.commands;
                            }
                        } catch (error) {
                            console.error('[Vue App] Failed to generate CLI commands:', error);
                            addLog(t('log_gen_cli_failed', error), 'error');
                        }
                    };

                    const addToClient = async (clientId: string) => {
                        try {
                            const serverConfig = {
                                serverName: configServerName.value,
                                serverUrl: configServerUrl.value
                            };
                            const result = await Editor.Message.request('cocos-mcp-server', 'add-to-client', clientId, serverConfig);
                            if (result && result.success) {
                                addLog(formatConfigResultMessage(result), 'success');
                                await loadConfigStatus();
                            } else {
                                const message = formatConfigResultMessage(result);
                                addLog(message, 'error');
                                // 醒目弹框提示失败(否则用户只看到点了没反应)
                                Editor.Dialog.warn(t('quick_config_dialog_title'), { detail: message });
                            }
                        } catch (error: any) {
                            console.error('[Vue App] Failed to add to client:', error);
                            addLog(t('log_add_client_failed', clientId, error), 'error');
                            Editor.Dialog.error(t('quick_config_dialog_title'), { detail: error?.message || String(error) });
                        }
                    };

                    const removeFromClient = async (clientId: string) => {
                        try {
                            const result = await Editor.Message.request('cocos-mcp-server', 'remove-from-client', clientId, configServerName.value);
                            if (result && result.success) {
                                addLog(formatConfigResultMessage(result), 'success');
                                await loadConfigStatus();
                            } else {
                                const message = formatConfigResultMessage(result);
                                addLog(message, 'error');
                                Editor.Dialog.warn(t('delete_config'), { detail: message });
                            }
                        } catch (error: any) {
                            console.error('[Vue App] Failed to remove from client:', error);
                            addLog(t('log_remove_client_failed', clientId, error), 'error');
                            Editor.Dialog.error(t('delete_config'), { detail: error?.message || String(error) });
                        }
                    };

                    const addToAllIDE = async () => {
                        try {
                            const serverConfig = {
                                serverName: configServerName.value,
                                serverUrl: configServerUrl.value
                            };
                            const result = await Editor.Message.request('cocos-mcp-server', 'add-to-all-clients', serverConfig);
                            if (result && result.success) {
                                for (const [clientType, item] of Object.entries(result.results)) {
                                    const message = typeof item === 'string' ? item : formatConfigResultMessage(item);
                                    addLog(`${clientType}: ${message}`, 'info');
                                }
                                await loadConfigStatus();
                            }
                        } catch (error) {
                            console.error('[Vue App] Failed to add to all IDE:', error);
                            addLog(t('log_batch_add_failed', error), 'error');
                        }
                    };

                    const removeFromAllIDE = async () => {
                        try {
                            const result = await Editor.Message.request('cocos-mcp-server', 'remove-from-all-clients', configServerName.value);
                            if (result && result.success) {
                                for (const [clientType, item] of Object.entries(result.results)) {
                                    const message = typeof item === 'string' ? item : formatConfigResultMessage(item);
                                    addLog(`${clientType}: ${message}`, 'info');
                                }
                                await loadConfigStatus();
                            }
                        } catch (error) {
                            console.error('[Vue App] Failed to remove from all IDE:', error);
                            addLog(t('log_batch_remove_failed', error), 'error');
                        }
                    };

                    const copyClientConfig = async (clientType: string) => {
                        try {
                            const serverConfig = {
                                serverName: configServerName.value,
                                serverUrl: configServerUrl.value
                            };
                            const result = await Editor.Message.request('cocos-mcp-server', 'generate-client-config', clientType, serverConfig);
                            if (result && result.success) {
                                await navigator.clipboard.writeText(result.content);
                                addLog(t('log_copied_config', clientType), 'success');
                            } else {
                                addLog(result.message || t('log_gen_config_failed'), 'error');
                            }
                        } catch (error) {
                            console.error('[Vue App] Failed to copy config:', error);
                            addLog(t('log_copy_config_failed', error), 'error');
                        }
                    };

                    const copyCLICommand = async (cli: 'claude' | 'gemini') => {
                        try {
                            await navigator.clipboard.writeText(cliCommands.value[cli]);
                            addLog(t('log_copied_command', cli), 'success');
                        } catch (error) {
                            console.error('[Vue App] Failed to copy command:', error);
                            addLog(t('log_copy_command_failed', error), 'error');
                        }
                    };

                    const openConfigFile = async (configPath: string) => {
                        try {
                            const result = await Editor.Message.request('cocos-mcp-server', 'open-config-file', configPath);
                            if (result && result.success) {
                                addLog(t('log_opened_config_file', configPath), 'success');
                            } else {
                                addLog(result.message || t('log_open_config_failed'), 'error');
                            }
                        } catch (error) {
                            console.error('[Vue App] Failed to open config file:', error);
                            addLog(t('log_open_config_error', error), 'error');
                        }
                    };

                    // 监听cliScope变化，自动刷新CLI命令
                    watch([cliScope, configServerUrl], () => {
                        if (activeTab.value === 'config') void refreshCLICommands();
                    });

                    // Profiles can be edited in a separate Creator panel.
                    const refreshTools = () => {
                        void loadToolManagerState().catch(() => { serverError.value = t('config_operation_failed'); });
                    };
                    const refreshOnPanelEntry = (event: FocusEvent) => {
                        if (!root.contains(event.relatedTarget as Node | null)) refreshTools();
                    };
                    let poll: ReturnType<typeof setInterval>;
                    onMounted(async () => {
                        void checkUpdates(false);
                        try {
                            await loadToolManagerState();
                            configServerName.value = await rpc('get-default-server-name') || 'cocos-creator';
                        } catch (error) { console.warn('[MCP Panel] Initialization failed', error); }
                        await refreshStatus(true);
                        if (!closed) {
                            poll = setInterval(() => refreshStatus(), 3000);
                            window.addEventListener('focus', refreshTools);
                            root.addEventListener('focusin', refreshOnPanelEntry);
                        }
                    });
                    onUnmounted(() => {
                        closed = true;
                        window.removeEventListener('focus', refreshTools);
                        root.removeEventListener('focusin', refreshOnPanelEntry);
                        clearInterval(poll);
                        clearTimeout(copyTimer);
                    });
                    return {
                        autoCheck, setAutoCheck, checking, checkUpdates, update, updateDialog, skipUpdate, updateSaveFailed,
                        t, brandIcon, serverArt, studioImages, email, wechatImage, language, localeOptions, panelDir, onLangChange, openExternalUrl, currentPluginVersion,
                        activeTab, switchTab, serverRunning, serverStatus, serverError, changeServer,
                        connectedClients, httpUrl, copyText, copied, isProcessing, settings, settingsChanged,
                        search, filteredTools, openManager, configMode, adjust,
                        availableTools, setTools, totalTools, enabledTools, portFallback, lanUrl,
                        configServerName, configServerUrl, cliScope, ideClients, cliCommands, configLogs,
                        loadConfigStatus, refreshCLICommands, addToClient, removeFromClient, addToAllIDE,
                        removeFromAllIDE, copyClientConfig, copyCLICommand, openConfigFile
                    };
                },
                template: readFileSync(join(__dirname, '../../../static/template/vue/mcp-server-app.html'), 'utf-8'),
            }));

            app.mount(this.$.app);
            panelDataMap.set(this, app);

        }
    },
    beforeClose() { },
    close() {
        const app = panelDataMap.get(this);
        if (app) {
            app.unmount();
        }
    },
    methods: {
        onPreviewPlay() {
            const vm = (window as any).xxx;
            if (!vm?.gameView || typeof vm.play !== 'function') return;
            if (vm.currPlatform !== 'gameView') {
                vm.currPlatform = 'gameView';
                Editor.Profile.setConfig('preview', 'preview.current.platform', 'gameView', 'local');
                Editor.Message.send('preview', 'change-platform', 'gameView');
            }
            if (!vm.gameView.isPlay) {
                vm.play();
            }
        },
        onPreviewStop() {
            const vm = (window as any).xxx;
            if (!vm?.gameView || typeof vm.play !== 'function') return;
            if (vm.currPlatform === 'gameView' && vm.gameView.isPlay) {
                vm.play(); // toggle off
            }
        },
    },
} as any);
