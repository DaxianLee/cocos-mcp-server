"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.projectKey = projectKey;
exports.rememberEntry = rememberEntry;
exports.forgetEntry = forgetEntry;
exports.ownedUrl = ownedUrl;
const crypto_1 = require("crypto");
const fs = __importStar(require("fs"));
const os = __importStar(require("os"));
const path = __importStar(require("path"));
const util_1 = require("util");
const mcp_client_configs_1 = require("./mcp-client-configs");
// A client URL, port or project basename alone cannot identify its owner.
// Keep receipts outside both the shared project and the client's configuration.
function projectKey(project) {
    if (!project)
        throw new Error('Project path unavailable');
    const absolute = path.resolve(project);
    return (0, crypto_1.createHash)('sha256').update(process.platform === 'win32' ? absolute.toLowerCase() : absolute).digest('hex');
}
function receipt(client, name) {
    const file = fs.realpathSync((0, mcp_client_configs_1.getConfigFilePath)(client));
    const key = (0, crypto_1.createHash)('sha256').update(JSON.stringify([file, client, name])).digest('hex');
    return path.join(os.homedir(), '.cocos-mcp', 'client-entries', key + '.json');
}
function rememberEntry(client, name, url) {
    const file = receipt(client, name);
    const data = { project: projectKey(Editor.Project.path), url };
    fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
    const pending = file + '.' + process.pid + '.tmp';
    try {
        fs.writeFileSync(pending, JSON.stringify(data), { mode: 0o600, flag: 'wx' });
        fs.renameSync(pending, file);
    }
    finally {
        fs.rmSync(pending, { force: true });
    }
}
function forgetEntry(client, name) {
    fs.rmSync(receipt(client, name), { force: true });
}
function ownedUrl(client, name, entry) {
    if (!entry)
        return;
    try {
        const { project, url } = JSON.parse(fs.readFileSync(receipt(client, name), 'utf8'));
        if (project !== projectKey(Editor.Project.path) || typeof url !== 'string' ||
            !/^http:\/\/127\.0\.0\.1:\d{1,5}\/mcp$/.test(url))
            return;
        // A hand-edited command, URL, headers or other custom options invalidate ownership.
        const expected = (0, mcp_client_configs_1.buildServerEntry)(client, { serverName: name, serverUrl: url });
        if ((0, util_1.isDeepStrictEqual)(entry, expected))
            return url;
    }
    catch (_a) {
        // Missing/unreadable ownership information must never grant write access.
    }
    return;
}
