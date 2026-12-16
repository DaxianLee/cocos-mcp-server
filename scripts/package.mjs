import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zipSync } from 'fflate';

const root = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(import.meta.url);
const { scripts, devDependencies, $schema, ...manifest } = require('../package.json');
const { name, version } = manifest;
const systems = ['windows', 'linux', 'macos'];
const platforms = [...systems, 'universal'];
const target = process.argv[2] || 'all';
if (target !== 'all' && !platforms.includes(target)) throw new Error('Unknown platform.');
if (!process.env.npm_execpath) throw new Error('Use npm run package.');
const stage = mkdtempSync(join(tmpdir(), 'cocos-mcp-'));
const output = join(root, 'releases');
const prefix = name + '-' + version;
const read = file => readFileSync(join(root, file), 'utf8');
const bytes = data => Buffer.from(data);
const skip = /^(?:\.|package-lock\.json$)|\.(?:map|log|pem|key|p12|pfx|bak|backup|tsbuildinfo)$/i;

function run(script, args, cwd = root) {
    execFileSync(process.execPath, [script, ...args], { cwd, stdio: 'inherit' });
}

function collect(files, directory, relative) {
    for (const item of readdirSync(join(directory, relative), { withFileTypes: true })) {
        if (skip.test(item.name)) continue;
        // npm retains the root TypeScript compiler as Vue's optional peer even with --omit=dev.
        if (relative === 'node_modules' && item.name === 'typescript') continue;
        // Omit development fixtures and example credentials. Keep license and notice files.
        if (relative.startsWith('node_modules/') &&
            (item.isDirectory() ? /^(?:tests?|__tests__|fixtures?|examples?|benchmarks?|coverage|docs)$/i
                : /(?:\.test\.[cm]?[jt]s|^readme(?:\.md)?|^changelog\.md|\.spec\.[cm]?[jt]s|\.d\.[cm]?ts)$/i).test(item.name)) continue;
        const path = relative + '/' + item.name;
        if (item.isDirectory()) collect(files, directory, path);
        else {
            if (!item.isFile() || /\.(node|dll|exe|dylib|so)$/i.test(path)) {
                throw new Error('Non-portable runtime dependency: ' + path);
            }
            // This parser and its research data are only used by development tests.
            if (path === 'dist/tools/cocos/utils/component-knowledge.js') continue;
            files[path] = readFileSync(join(directory, path));
        }
    }
}

try {
    // A clean output directory keeps stale builds and local settings out of every ZIP.
    for (const file of ['package.json', 'package-lock.json']) copyFileSync(join(root, file), join(stage, file));
    run(process.env.npm_execpath, ['ci', '--omit=dev', '--no-bin-links', '--ignore-scripts',
        '--prefer-offline', '--no-audit', '--no-fund'], stage);
    const dist = join(stage, 'dist');
    run(require.resolve('typescript/bin/tsc'), ['-p', 'tsconfig.production.json', '--outDir', dist]);
    run(join(root, 'scripts/validate-schemas.js'), [dist]);
    const files = Object.create(null);
    for (const dir of ['dist', 'node_modules']) collect(files, stage, dir);
    const assets = [
        'static/brand-icon.js', 'static/external-links.js', 'static/panel-i18n.js',
        'static/studio/lobby-original.webp', 'static/studio/lobby-tropical.webp',
        'static/contact/wechat.jpg', 'static/icon.png', 'static/server-art.svg',
        'static/style/default/index.css', 'static/template/default/index.html',
        'static/template/default/tool-manager.html', 'static/template/vue/mcp-server-app.html',
    ];
    for (const locale of readdirSync(join(root, 'i18n'))) {
        if (/^[a-z]{2,3}(-[A-Z]{2})?\.js$/.test(locale)) assets.push('i18n/' + locale);
    }
    for (const asset of assets) files[asset] = readFileSync(join(root, asset));
    files['logo64.png'] = files['static/icon.png'];
    files['scripts/headless-screenshot.js'] = bytes(read('scripts/headless-screenshot.js'));
    files['package.json'] = bytes(JSON.stringify(manifest, null, 4) + '\n');
    const terms = [read('README.md').match(/^### 使用条款[\s\S]+/m), read('README.EN.md').match(/^### License[\s\S]+/m)];
    if (terms.some(section => !section)) throw new Error('Missing license terms.');
    files['README.md'] = bytes(['# vberAI · Cocos MCP ' + version,
        'https://github.com/DaxianLee/cocos-mcp-server', ...terms.map(section => section[0].trim())].join('\n\n') + '\n');
    mkdirSync(output, { recursive: true });
    const sums = [];
    for (const os of target === 'all' ? platforms : [target]) {
        const installers = {};
        for (const system of os === 'universal' ? systems : [os]) {
            const win = system === 'windows';
            const filename = 'install-' + system + (win ? '.ps1' : '.sh');
            installers[filename] = [bytes(read(win ? 'scripts/install-windows.ps1' : 'scripts/install.sh').replace(/\r\n/g, '\n')),
                { os: 3, attrs: (win ? 0o100644 : 0o100755) << 16 }];
        }
        const instructions = [
            'vberAI · Cocos MCP ' + version + '  /  ' + os + '  /  Creator 3.8+',
            '打开项目，选择「扩展 → 扩展管理器」。点左上角导入按钮旁的下拉箭头，选择「导入扩展文件夹」，选中包含 package.json 的解压目录。',
            '也可以直接点击导入按钮选择 ZIP。旧版界面使用「项目 → ＋」。在「已安装扩展」中启用 vberAI · Cocos MCP。',
            'Open your project and choose Extension → Extension Manager. Use the Import drop-down → Import Extension Folder and select the extracted folder containing package.json.',
            'Or click Import to select the ZIP directly (Project → + in older layouts). Enable vberAI · Cocos MCP under Installed Extensions.',
            '无需运行脚本或 npm。No script or npm command is required.',
            '升级前备份旧版并移出 extensions/。Back up and move any previous version outside extensions/ first.',
            'https://github.com/DaxianLee/cocos-mcp-server',
        ];
        const archive = zipSync({ ...files, 'INSTALL.txt': bytes(instructions.join('\r\n') + '\r\n'),
            ...installers
        }, { level: 6, mtime: new Date(2020, 0, 1) });
        const filename = prefix + '-' + os + '.zip';
        writeFileSync(join(output, filename), archive);
        sums.push(createHash('sha256').update(archive).digest('hex') + '  ' + filename);
        console.log('Created ' + filename);
    }
    const checksum = prefix + (target === 'all' ? '' : '-' + target) + '-SHA256SUMS.txt';
    writeFileSync(join(output, checksum), sums.join('\n') + '\n');
} finally {
    rmSync(stage, { recursive: true, force: true });
}
