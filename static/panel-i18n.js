const path = require('path');
const fs = require('fs');
const messages = {};
for (const file of fs.readdirSync(path.join(__dirname, '../i18n'))) {
    if (file.endsWith('.js')) messages[file.slice(0, -3)] = require(path.join(__dirname, '../i18n', file));
}
const key = 'cocos-mcp-server.language';
const eventName = 'cocos-mcp-server:language-changed';
let resolveDataDirectory = null;
const isLanguage = language => typeof language === 'string' && Object.prototype.hasOwnProperty.call(messages, language);

// A webview's localStorage can disappear or change origin when the editor restarts.
// Keep the authoritative preference outside the plugin installation and project.
function configureStorage(directoryResolver) {
    if (typeof directoryResolver !== 'function') throw new TypeError('An application-data directory resolver is required.');
    resolveDataDirectory = directoryResolver;
}
function preferencesPath() {
    if (!resolveDataDirectory) throw new Error('Language preference storage has not been configured.');
    return path.join(resolveDataDirectory(), 'ui-preferences.json');
}
function readPreferences() {
    try {
        const value = JSON.parse(fs.readFileSync(preferencesPath(), 'utf8'));
        return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    } catch (error) {
        if (error.code !== 'ENOENT') console.warn('[MCP] Could not read language preferences.', error);
        return {};
    }
}
function persistLanguage(language) {
    let temporary = '';
    try {
        const filename = preferencesPath();
        const preferences = readPreferences();
        preferences.language = language;
        fs.mkdirSync(path.dirname(filename), { recursive: true });
        temporary = filename + '.' + process.pid + '.tmp';
        fs.writeFileSync(temporary, JSON.stringify(preferences, null, 2) + '\n', { encoding: 'utf8', mode: 0o600 });
        fs.renameSync(temporary, filename);
        return true;
    } catch (error) {
        console.warn('[MCP] Language selection could not be saved.', error);
        return false;
    } finally {
        if (temporary) {
            try { fs.unlinkSync(temporary); } catch (_) { /* Already renamed or not created. */ }
        }
    }
}
function getLanguage(fallback) {
    const saved = readPreferences().language;
    if (isLanguage(saved)) return saved;
    // One-time migration from earlier panel versions; disk always wins afterwards.
    try {
        const legacy = localStorage.getItem(key);
        if (isLanguage(legacy)) {
            persistLanguage(legacy);
            return legacy;
        }
    } catch (_) { /* Web storage is optional, not the persistence backend. */ }
    return isLanguage(fallback) ? fallback : 'en';
}
function setLanguage(language) {
    if (!isLanguage(language)) return false;
    // Synchronous atomic save completes before a user can close the panel/editor.
    const saved = persistLanguage(language);
    try { localStorage.setItem(key, language); } catch (_) { /* Disk storage does not depend on web storage. */ }
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(eventName, { detail: language }));
    return saved;
}
function subscribe(listener) {
    const onLocal = event => listener(event.detail);
    const onStorage = event => { if (event.key === key && isLanguage(event.newValue)) listener(getLanguage('en')); };
    window.addEventListener(eventName, onLocal); window.addEventListener('storage', onStorage);
    return () => { window.removeEventListener(eventName, onLocal); window.removeEventListener('storage', onStorage); };
}
function translate(language, name, ...args) {
    let text = (messages[language] || messages.en)[name] || messages.en[name] || name;
    args.forEach((value, index) => { text = text.split('{' + index + '}').join(String(value)); });
    return text;
}
module.exports = { messages, configureStorage, getLanguage, setLanguage, subscribe, translate };
