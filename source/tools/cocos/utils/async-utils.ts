/**
 * Async utility functions for Cocos MCP operations
 */

/**
 * Wait until a condition is met, with timeout and polling interval.
 * Replaces hardcoded setTimeout patterns throughout the codebase.
 */
export async function waitUntil(
    checkFn: () => Promise<boolean> | boolean,
    timeout: number = 5000,
    interval: number = 200
): Promise<boolean> {
    const startTime = Date.now();
    while (Date.now() - startTime < timeout) {
        const result = await checkFn();
        if (result) return true;
        await sleep(interval);
    }
    return false;
}

/**
 * Simple promise-based sleep
 */
export function sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Execute with timeout - wraps a promise with a timeout guard
 */
export async function withTimeout<T>(
    promise: Promise<T>,
    timeout: number,
    errorMessage: string = 'Operation timed out'
): Promise<T> {
    let timer: ReturnType<typeof setTimeout>;
    const timeoutPromise = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(errorMessage)), timeout);
    });

    try {
        const result = await Promise.race([promise, timeoutPromise]);
        clearTimeout(timer!);
        return result;
    } catch (err) {
        clearTimeout(timer!);
        throw err;
    }
}
