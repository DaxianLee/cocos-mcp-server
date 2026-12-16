import { createHash } from 'crypto';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { isDeepStrictEqual } from 'util';
import { buildServerEntry, ClientType, getConfigFilePath } from './mcp-client-configs';

// A client URL, port or project basename alone cannot identify its owner.
// Keep receipts outside both the shared project and the client's configuration.
export function projectKey(project: string): string {
    if (!project) throw new Error('Project path unavailable');
    const absolute = path.resolve(project);
    return createHash('sha256').update(process.platform === 'win32' ? absolute.toLowerCase() : absolute).digest('hex');
}

function receipt(client: ClientType, name: string): string {
    const file = fs.realpathSync(getConfigFilePath(client));
    const key = createHash('sha256').update(JSON.stringify([file, client, name])).digest('hex');
    return path.join(os.homedir(), '.cocos-mcp', 'client-entries', key + '.json');
}

export function rememberEntry(client: ClientType, name: string, url: string): void {
    const file = receipt(client, name);
    const data = { project: projectKey(Editor.Project.path), url };
    fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
    const pending = file + '.' + process.pid + '.tmp';
    try {
        fs.writeFileSync(pending, JSON.stringify(data), { mode: 0o600, flag: 'wx' });
        fs.renameSync(pending, file);
    } finally {
        fs.rmSync(pending, { force: true });
    }
}

export function forgetEntry(client: ClientType, name: string): void {
    fs.rmSync(receipt(client, name), { force: true });
}

export function ownedUrl(client: ClientType, name: string, entry: unknown): string | undefined {
    if (!entry) return;
    try {
        const { project, url } = JSON.parse(fs.readFileSync(receipt(client, name), 'utf8'));
        if (project !== projectKey(Editor.Project.path) || typeof url !== 'string' ||
            !/^http:\/\/127\.0\.0\.1:\d{1,5}\/mcp$/.test(url)) return;
        // A hand-edited command, URL, headers or other custom options invalidate ownership.
        const expected = buildServerEntry(client, { serverName: name, serverUrl: url });
        if (isDeepStrictEqual(entry, expected)) return url;
    } catch {
        // Missing/unreadable ownership information must never grant write access.
    }
    return;
}
