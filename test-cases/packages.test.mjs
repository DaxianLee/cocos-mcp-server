// Run after npm run package. Every project and install target is temporary.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { unzipSync } from 'fflate';

const root = fileURLToPath(new URL('../', import.meta.url));
const { name, version, editor } = createRequire(import.meta.url)('../package.json');
const prefix = name + '-' + version;
const checksums = readFileSync(join(root, 'releases', prefix + '-SHA256SUMS.txt'), 'utf8').trim().split(/\r?\n/);
const read = (files, path) => Buffer.from(files[path]);

const systems = ['windows', 'macos', 'linux'];
const script = system => 'install-' + system + (system === 'windows' ? '.ps1' : '.sh');
for (const platform of [...systems, 'universal']) {
    const targets = platform === 'universal' ? systems : [platform];
    test(platform + ' ZIP contains a complete portable extension', async t => {
        const filename = prefix + '-' + platform + '.zip';
        const data = readFileSync(join(root, 'releases', filename));
        const digest = createHash('sha256').update(data).digest('hex');
        assert.ok(checksums.includes(digest + '  ' + filename));
        const files = unzipSync(data);
        const paths = Object.keys(files);
        assert.deepEqual(paths.filter(p => !p.includes('/')).sort(), ['INSTALL.txt', 'README.md', ...targets.map(script), 'package.json', 'logo64.png'].sort());
        assert.deepEqual(read(files, 'logo64.png'), read(files, 'static/icon.png'));
        assert.match(read(files, 'INSTALL.txt').toString(), /导入扩展文件夹/);
        for (const file of paths) {
            assert.doesNotMatch(file, /(^\/|\\|:|(^|\/)\.\.(\/|$)|\.(pem|key|p12|pfx|map|log|node|exe|dll)$|\/\.(env|npmrc|git))/i);
            assert.doesNotMatch(file, /\/(?:tests?|__tests__|fixtures?|examples?|benchmarks?|coverage)\//i);
            assert.doesNotMatch(file, /(?:^|\/)node_modules\/(?:typescript|fs-extra)(?:\/|$)|\.tsbuildinfo$/i);
            if (file.includes('/')) assert.match(file, /^(?:dist|i18n|node_modules|scripts|static)\//);
        }
        assert.equal(paths.filter(file => file.startsWith('i18n/')).length, 20);
        const pkg = JSON.parse(read(files, 'package.json'));
        assert.deepEqual([pkg.name, pkg.version, pkg.editor], [name, version, editor]);
        assert.equal(pkg.homepage, 'https://www.vberai.com/zh-CN/studio');
        assert.deepEqual(pkg.contributions.messages['check-update'].methods, ['checkUpdate']);
        assert.ok(files['dist/update-checker.js']);
        assert.ok(read(files, 'static/external-links.js').toString().includes("'" + pkg.homepage + "'"));
        assert.equal(read(files, 'static/template/vue/mcp-server-app.html').toString().split('href="' + pkg.homepage + '"').length, 4);
        assert.ok(!pkg.scripts && !pkg.devDependencies && !pkg.$schema);
        assert.deepEqual(paths.filter(f => f.startsWith('scripts/')), ['scripts/headless-screenshot.js']);
        for (const asset of ['static/icon.png', 'static/studio/lobby-original.webp', 'static/studio/lobby-tropical.webp', 'static/contact/wechat.jpg', 'static/template/vue/mcp-server-app.html']) {
            assert.deepEqual(read(files, asset), readFileSync(join(root, asset)));
        }
        for (const dep of Object.keys(pkg.dependencies)) assert.ok(files['node_modules/' + dep + '/package.json']);
        for (const file of ['dist/main.js', 'dist/scene.js', 'dist/panels/default/index.js', 'dist/panels/tool-manager/index.js']) {
            assert.ok(read(files, file).length);
        }

        for (const target of targets) await t.test(target + ' installer rejects non-projects and protects existing copies', t => {
            const windows = target === 'windows';
            const installer = script(target);
            // Git checks out .ps1 as CRLF, while package.mjs always writes LF to the ZIP.
            const source = readFileSync(join(root, 'scripts', windows ? 'install-windows.ps1' : 'install.sh'), 'utf8');
            assert.deepEqual(read(files, installer), Buffer.from(source.replace(/\r\n/g, '\n')));
            const command = windows ? (process.platform === 'win32' ? 'powershell.exe' : 'pwsh') : 'bash';
            if (spawnSync(command, windows ? ['-NoProfile', '-Command', 'exit 0'] : ['--version']).error?.code === 'ENOENT') {
                t.skip(command + ' unavailable on this host');
                return;
            }
            const work = mkdtempSync(join(tmpdir(), 'cocos-install-'));
            t.after(() => rmSync(work, { recursive: true, force: true }));
            const extracted = join(work, 'ZIP files');
            for (const file of paths) {
                const path = join(extracted, file);
                mkdirSync(dirname(path), { recursive: true });
                writeFileSync(path, files[file]);
            }
            const project = join(work, 'Game 项目');
            const install = () => spawnSync(command, [...(windows ? ['-NoProfile', '-NonInteractive', '-File'] : []),
                join(extracted, installer), project], { cwd: work, encoding: 'utf8' });
            mkdirSync(project);
            assert.notEqual(install().status, 0);
            mkdirSync(join(project, 'assets'));
            writeFileSync(join(project, 'package.json'), '{}');
            const result = install();
            assert.equal(result.status, 0, result.stderr);
            const dir = realpathSync(join(project, 'extensions', name));
            const fromInstall = createRequire(join(dir, 'package.json'));
            for (const dep of Object.keys(pkg.dependencies)) assert.ok(fromInstall.resolve(dep).startsWith(join(dir, 'node_modules')));
            assert.equal(fromInstall('./package.json').version, version);
            // Resolve real entry points from each installed ZIP, with no source checkout on its path.
            assert.equal(typeof fromInstall('./dist/main.js').methods.openPanel, 'function');
            assert.equal(typeof fromInstall('./dist/main.js').methods.checkUpdate, 'function');
            assert.equal(typeof fromInstall('vue').createApp, 'function');
            assert.equal(typeof fromInstall('puppeteer-core').launch, 'function');
            const sentinel = join(dir, 'dist', 'main.js');
            assert.deepEqual(readFileSync(sentinel), read(files, 'dist/main.js'));
            writeFileSync(sentinel, 'preserve');
            assert.notEqual(install().status, 0);
            assert.equal(readFileSync(sentinel, 'utf8'), 'preserve');
        });
    });
}
