"use strict";
/**
 * Version Detector — Runtime Cocos Creator version detection.
 *
 * Detection strategy (resilient to Editor API delayed initialization):
 *   1. load() 阶段尝试首次检测
 *   2. 如果首次检测失败(unknown)，2 秒后自动重试
 *   3. 每次 isV38OrAbove() / getCreatorVersion() 调用时，如果仍是 unknown 则再次尝试
 *   4. 所有来源均失败时，保守默认为 3.8（避免误走降级路径影响主流用户）
 *
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.getCreatorVersion = getCreatorVersion;
exports.initVersionDetector = initVersionDetector;
exports.destroyVersionDetector = destroyVersionDetector;
exports.isAtLeast = isAtLeast;
exports.isV38OrAbove = isV38OrAbove;
exports.getVersionSlug = getVersionSlug;
/** 保守默认值：假设 3.8（主流版本），避免误走降级路径 */
const DEFAULT_VERSION = { major: 3, minor: 8, patch: 0, raw: '3.8.0 (default)', confirmed: false };
const UNKNOWN_VERSION = { major: 0, minor: 0, patch: 0, raw: 'unknown', confirmed: false };
let _cached = null;
let _retryTimer = null;
let _retryCount = 0;
const MAX_RETRIES = 5;
const RETRY_INTERVAL_MS = 2000;
/**
 * Parse a semver-like string "3.8.6" into structured components.
 */
function parseSemver(raw) {
    const match = raw.match(/(\d+)\.(\d+)\.?(\d*)/);
    if (!match)
        return Object.assign(Object.assign({}, UNKNOWN_VERSION), { raw });
    return {
        major: parseInt(match[1], 10),
        minor: parseInt(match[2], 10),
        patch: match[3] ? parseInt(match[3], 10) : 0,
        raw,
        confirmed: true,
    };
}
/**
 * Attempt to detect the Cocos Creator editor version from multiple runtime sources.
 * Returns null if no source yields a valid version.
 */
function tryDetect() {
    var _a, _b, _c, _d, _e;
    // Source 1: Editor.App.version (most reliable, but may be unavailable during early load)
    try {
        const appVersion = (_a = Editor === null || Editor === void 0 ? void 0 : Editor.App) === null || _a === void 0 ? void 0 : _a.version;
        if (appVersion && typeof appVersion === 'string') {
            return parseSemver(appVersion);
        }
    }
    catch (_f) { }
    // Source 2: Editor.versions.editor
    try {
        const editorVersion = (_b = Editor === null || Editor === void 0 ? void 0 : Editor.versions) === null || _b === void 0 ? void 0 : _b.editor;
        if (editorVersion && typeof editorVersion === 'string') {
            return parseSemver(editorVersion);
        }
    }
    catch (_g) { }
    // Source 3: Editor.versions.cocos (engine version, close proxy for editor version)
    try {
        const cocosVersion = (_c = Editor === null || Editor === void 0 ? void 0 : Editor.versions) === null || _c === void 0 ? void 0 : _c.cocos;
        if (cocosVersion && typeof cocosVersion === 'string') {
            return parseSemver(cocosVersion);
        }
    }
    catch (_h) { }
    // Source 4: Project package.json creator.version
    try {
        const path = require('path');
        const fs = require('fs');
        const projectPath = (_d = Editor === null || Editor === void 0 ? void 0 : Editor.Project) === null || _d === void 0 ? void 0 : _d.path;
        if (projectPath) {
            const pkgPath = path.join(projectPath, 'package.json');
            if (fs.existsSync(pkgPath)) {
                const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
                const creatorVersion = (_e = pkg === null || pkg === void 0 ? void 0 : pkg.creator) === null || _e === void 0 ? void 0 : _e.version;
                if (creatorVersion) {
                    return parseSemver(creatorVersion);
                }
            }
        }
    }
    catch (_j) { }
    return null;
}
/**
 * Schedule automatic retry detection if the initial detection failed.
 * Retries up to MAX_RETRIES times at RETRY_INTERVAL_MS intervals.
 */
function scheduleRetry() {
    if (_retryTimer || _retryCount >= MAX_RETRIES)
        return;
    _retryTimer = setTimeout(() => {
        _retryTimer = null;
        _retryCount++;
        if (_cached && _cached.confirmed)
            return; // Already resolved
        const detected = tryDetect();
        if (detected && detected.confirmed) {
            _cached = detected;
            console.log(`[VersionDetector] Retry #${_retryCount} succeeded: ${_cached.raw}`);
        }
        else if (_retryCount < MAX_RETRIES) {
            console.log(`[VersionDetector] Retry #${_retryCount} still unconfirmed, scheduling next retry...`);
            scheduleRetry();
        }
        else {
            // All retries exhausted — apply default
            if (!_cached || !_cached.confirmed) {
                _cached = Object.assign({}, DEFAULT_VERSION);
                console.warn(`[VersionDetector] All ${MAX_RETRIES} retries exhausted. Defaulting to ${_cached.raw}`);
            }
        }
    }, RETRY_INTERVAL_MS);
}
/**
 * Singleton accessor for Creator version info.
 * If version is still unconfirmed, attempts a fresh detection before returning.
 */
function getCreatorVersion() {
    // Lazy re-detection: if we don't have a confirmed version yet, try again now
    if (!_cached || !_cached.confirmed) {
        const detected = tryDetect();
        if (detected && detected.confirmed) {
            _cached = detected;
            console.log(`[VersionDetector] Lazy detection succeeded: ${_cached.raw}`);
        }
    }
    // Return cached (confirmed or unconfirmed) or default
    if (!_cached) {
        _cached = Object.assign({}, DEFAULT_VERSION);
    }
    return _cached;
}
/**
 * Initialize version detection (call from main.ts load).
 * Attempts immediate detection; schedules retries if unsuccessful.
 */
function initVersionDetector() {
    _retryCount = 0;
    const detected = tryDetect();
    if (detected && detected.confirmed) {
        _cached = detected;
        console.log(`[VersionDetector] Cocos Creator version: ${_cached.raw} (confirmed)`);
    }
    else {
        // First attempt failed — store what we got (or null) and schedule retries
        _cached = detected; // may be unconfirmed or null
        const displayRaw = (_cached === null || _cached === void 0 ? void 0 : _cached.raw) || 'unknown';
        console.warn(`[VersionDetector] Initial detection: ${displayRaw} (unconfirmed). Scheduling retries...`);
        scheduleRetry();
    }
    return _cached || Object.assign({}, DEFAULT_VERSION);
}
/**
 * Cleanup: cancel pending retry timers (call from main.ts unload).
 */
function destroyVersionDetector() {
    if (_retryTimer) {
        clearTimeout(_retryTimer);
        _retryTimer = null;
    }
    _cached = null;
    _retryCount = 0;
}
/**
 * Check if the running Creator version is at least major.minor.patch.
 */
function isAtLeast(major, minor, patch = 0) {
    const v = getCreatorVersion();
    if (v.major !== major)
        return v.major > major;
    if (v.minor !== minor)
        return v.minor > minor;
    return v.patch >= patch;
}
/**
 * Returns true when running on Cocos Creator >= 3.8.0.
 */
function isV38OrAbove() {
    return isAtLeast(3, 8);
}
/**
 * Returns the detected major.minor string, e.g. "3.8", "3.7", "3.5".
 * Useful for documentation URLs and path generation.
 */
function getVersionSlug() {
    const v = getCreatorVersion();
    return `${v.major}.${v.minor}`;
}
