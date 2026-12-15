"use strict";
/**
 * Async utility functions for Cocos MCP operations
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.waitUntil = waitUntil;
exports.sleep = sleep;
exports.withTimeout = withTimeout;
/**
 * Wait until a condition is met, with timeout and polling interval.
 * Replaces hardcoded setTimeout patterns throughout the codebase.
 */
async function waitUntil(checkFn, timeout = 5000, interval = 200) {
    const startTime = Date.now();
    while (Date.now() - startTime < timeout) {
        const result = await checkFn();
        if (result)
            return true;
        await sleep(interval);
    }
    return false;
}
/**
 * Simple promise-based sleep
 */
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}
/**
 * Execute with timeout - wraps a promise with a timeout guard
 */
async function withTimeout(promise, timeout, errorMessage = 'Operation timed out') {
    let timer;
    const timeoutPromise = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(errorMessage)), timeout);
    });
    try {
        const result = await Promise.race([promise, timeoutPromise]);
        clearTimeout(timer);
        return result;
    }
    catch (err) {
        clearTimeout(timer);
        throw err;
    }
}
