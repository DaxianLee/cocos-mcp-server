import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('../', import.meta.url));
const pkg = require('../package.json');
const read = file => readFileSync(join(root, file), 'utf8');
const platforms = ['windows', 'linux', 'macos'];

test('all README languages include the same installation paths, contacts and usable client examples', () => {
    const guides = readdirSync(root).filter(name => /^README(?:\.[\w-]+)?\.md$/.test(name));
    assert.equal(guides.length, 11);
    for (const file of guides) {
        const text = read(file);
        for (const marker of [pkg.name + '-' + pkg.version + '-universal.zip', 'npm run package:universal', 'settings/tool-manager.json', '.bak', 'Creator 3.8+', 'node --version', 'npm --version', 'git --version',
            'npm install', 'npm ci', '3.8.1', '3.8.6', 'npm run test:packages', 'npm run build', 'npm run package', 'https://vberai.com/',
            'https://www.vberai.com/zh-CN/studio', 'mailto:Aaron@vberai.com', 'static/contact/wechat.jpg',
            'static/studio/lobby-original.webp', 'static/studio/lobby-tropical.webp',
            'docs/images/cocos-mcp.png', 'https://github.com/DaxianLee/cocos-mcp-server/releases']) {
            assert.ok(text.includes(marker), file + ' missing ' + marker);
        }
        for (const os of platforms) {
            const ext = os === 'windows' ? 'ps1' : 'sh';
            for (const marker of [pkg.name + '-' + pkg.version + '-' + os + '.zip', 'npm run package:' + os,
                'scripts/package-' + os + '.' + ext]) {
                assert.ok(text.includes(marker), file + ' missing ' + marker);
            }
        }
        assert.ok(text.split(pkg.homepage).length >= 5, file + ' missing Studio links');
        assert.match(text, /导入扩展文件夹|匯入擴充功能資料夾|Import Extension Folder/, file);
        assert.match(text, /Dashboard[\s\S]+?package\.json[\s\S]+?ZIP[\s\S]+?vberAI · Cocos MCP/, file);
        assert.doesNotMatch(text, /install-(windows|macos|linux)\.|cd extensions\/cocos-mcp-server/, file);
        assert.doesNotMatch(text, /<module\s|file:\/\/|\/opt\/homebrew\/|3\.8\.6\+/);
        const json = JSON.parse(text.match(/```json\r?\n([\s\S]*?)\r?\n```/)[1]);
        const toml = require('@iarna/toml').parse(text.match(/```toml\r?\n([\s\S]*?)\r?\n```/)[1]);
        for (const servers of [json.mcpServers, toml.mcp_servers]) {
            assert.equal(servers['cocos-creator'].url, 'http://127.0.0.1:3000/mcp');
        }
        // Case-sensitive on GitHub even when the development volume is case-insensitive.
        for (const [,path] of text.matchAll(/(?:\]\(|<img[^>]*?src=")([^)"\s]+)/g)) {
            if (/^(?:https?:|mailto:|#)/.test(path)) continue;
            let dir = root;
            for (const entry of path.split('#')[0].split('/')) {
                assert.ok(readdirSync(dir).includes(entry), file + ' → ' + path);
                dir = join(dir, entry);
            }
        }
    }
});

test('the fourth panel tab shows local contact details and only opens trusted destinations', async () => {
    const template = read('static/template/vue/mcp-server-app.html');
    assert.match(template, /'server', 'tools', 'config', 'contact'/);
    assert.match(template, /:src="wechatImage"/);
    assert.match(read('source/panels/default/index.ts'), /Aaron@vberai\.com/);
    for (const lang of Object.values(require('../static/panel-i18n').messages)) assert.ok(lang.contact_tab);
    const open = require('../static/external-links');
    await assert.rejects(open('https://example.org/'), /Unsupported/);
    await assert.rejects(open('mailto:other@example.org'), /Unsupported/);
});

test('3.8.0 is the minimum Creator version and uses the 3.8 API path', () => {
    assert.equal(pkg.editor, '>=3.8.0');
    const detector = require('../dist/compat/version-detector');
    const saved = global.Editor;
    try {
        for (const version of ['3.7.5', '3.8.0', '3.8.1', '3.8.6', '3.9.0']) {
            detector.destroyVersionDetector();
            global.Editor = { App: { version } };
            assert.equal(detector.getCreatorVersion().raw, version);
            assert.equal(detector.isV38OrAbove(), version !== '3.7.5');
        }
    } finally {
        detector.destroyVersionDetector();
        global.Editor = saved;
    }
});

test('the extension only generates CLI commands for local MCP endpoints and valid names', () => {
    const { MCPConfigManager } = require('../dist/mcp-config-manager');
    const config = MCPConfigManager.generateCocosServerConfig(3000, 'cocos-game');
    const { claude, gemini } = MCPConfigManager.generateCLICommands(config);
    assert.equal(claude, 'claude mcp add --scope user --transport http cocos-game http://127.0.0.1:3000/mcp');
    assert.match(gemini, /^gemini mcp add /);
    assert.throws(() => MCPConfigManager.generateCLICommands({ ...config, serverName: 'bad name' }));
});
