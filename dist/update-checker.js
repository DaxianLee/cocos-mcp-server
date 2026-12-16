"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.checkForUpdate = checkForUpdate;
const https_1 = require("https");
const path_1 = require("path");
const product = 'https://api.vberai.com/api/v1/products/cocos-mcp/';
const { downloadPage } = require((0, path_1.join)(__dirname, '../static/external-links'));
const maxBytes = 512 * 1024;
// No browser session, client identifiers or local settings. Node does not follow redirects.
function readJson(url) {
    return new Promise((resolve, reject) => {
        const request = (0, https_1.get)(url, { headers: { Accept: 'application/json' } }, response => {
            response.on('error', reject);
            if (response.statusCode !== 200) {
                response.destroy();
                reject(new Error('Update service unavailable'));
                return;
            }
            const chunks = [];
            let size = 0;
            response.on('data', (chunk) => {
                size += chunk.length;
                if (size > maxBytes) {
                    response.destroy();
                    reject(new Error('Update response too large'));
                }
                else {
                    chunks.push(chunk);
                }
            });
            response.on('end', () => {
                try {
                    resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
                }
                catch (error) {
                    reject(error);
                }
            });
        });
        // Bound the whole request, including DNS and TLS rather than just socket inactivity.
        const timer = setTimeout(() => request.destroy(new Error('Update request timed out')), 5000);
        request.on('error', reject);
        request.on('close', () => clearTimeout(timer));
    });
}
function record(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function productData(response) {
    if (!record(response) || response.success !== true || !record(response.data) ||
        response.data.productCode !== 'cocos-mcp')
        throw new Error('Unexpected product response');
    return response.data;
}
function version(value) {
    const text = typeof value === 'string' ? value.trim().replace(/^v/, '') : '';
    if (!/^\d{1,9}\.\d{1,9}\.\d{1,9}$/.test(text))
        throw new Error('Invalid release version');
    return text;
}
function localized(notes, locale) {
    const choices = record(notes) ? [notes[locale], notes['en-US'], notes['zh-CN']] : [notes];
    for (const note of choices) {
        if (typeof note === 'string' && note.trim())
            return note.trim().slice(0, 16000);
    }
    return '';
}
async function checkForUpdate(language, manual = false) {
    try {
        const current = version(require('../package.json').version).split('.').map(Number);
        const data = productData(await readJson(product + 'version?edition=standalone'));
        const latestVersion = version(data.version);
        const latest = latestVersion.split('.').map(Number);
        const firstDifference = latest.findIndex((part, i) => part !== current[i]);
        const newer = firstDifference >= 0 && latest[firstDifference] > current[firstDifference];
        // The public release can lag behind locally distributed builds.
        if (!newer && (firstDifference !== -1 || !manual)) {
            return { status: 'current', latestVersion };
        }
        const locale = language === 'zh' ? 'zh-CN' : language === 'en' ? 'en-US'
            : typeof language === 'string' && /^(?:zh-TW|[a-z]{2,3})$/.test(language) ? language : 'en-US';
        let changelog = localized(data.releaseNotes, locale);
        try {
            const history = productData(await readJson(product + 'changelog?edition=standalone&locale=' + locale));
            const entry = Array.isArray(history.changelog) && history.changelog.find(item => record(item) && typeof item.version === 'string' && item.version.trim().replace(/^v/, '') === latestVersion);
            if (entry)
                changelog = localized(entry.releaseNotes, locale) || changelog;
        }
        catch ( /* The version response already contains localized release notes. */_a) { /* The version response already contains localized release notes. */ }
        if (!newer)
            return { status: 'current', latestVersion, changelog };
        return {
            status: 'available',
            latestVersion, changelog, downloadUrl: downloadPage(data.downloadUrl)
        };
    }
    catch (_b) {
        return { status: 'error' };
    }
}
