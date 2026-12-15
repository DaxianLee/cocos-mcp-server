/**
 * Centralized asset reference resolver.
 * Accepts db:// paths or UUIDs, returns the correct UUID with proper sub-asset suffixes.
 * Handles: path resolution, sub-asset suffixes (@f9941/@6c48a), existence validation.
 */

import { MCPLogger } from './mcp-logger';

declare const Editor: any;

const SPRITE_FRAME_SUFFIX = '@f9941';
const TEXTURE_SUFFIX = '@6c48a';
const IMAGE_EXTENSIONS = /\.(png|jpe?g|bmp|webp|gif|tga|tif|ico|svg|pvr|pkm|astc|hdr|exr)$/i;

export type AssetType = 'spriteFrame' | 'texture' | 'prefab' | 'audio' | 'material' | 'animation' | 'font' | 'auto';

export interface AssetRefResult {
    uuid: string;
    error?: undefined;
}

export interface AssetRefError {
    uuid?: undefined;
    error: string;
}

/**
 * Resolve an asset reference (db:// path or UUID) to a validated UUID.
 * Automatically handles sub-asset suffixes for spriteFrame/texture types.
 */
export async function resolveAssetRef(
    value: string,
    assetType: AssetType = 'auto'
): Promise<AssetRefResult | AssetRefError> {
    if (!value || typeof value !== 'string') {
        return { error: 'Asset reference must be a non-empty string. Use a db:// path (e.g. "db://assets/textures/icon.png") or a valid UUID.' };
    }

    let uuid = value.trim();
    let resolvedFromPath = false;

    // Step 1: Resolve path to UUID
    if (uuid.startsWith('db://') || (uuid.includes('/') && !uuid.includes('@'))) {
        // Auto-add db:// prefix if it looks like a path but missing prefix
        const dbPath = uuid.startsWith('db://') ? uuid : `db://${uuid}`;

        // Auto-detect asset type from file extension
        if (assetType === 'auto' && IMAGE_EXTENSIONS.test(dbPath)) {
            assetType = 'spriteFrame';
        }

        try {
            const info = await Editor.Message.request('asset-db', 'query-asset-info', dbPath);
            if (info && info.uuid) {
                MCPLogger.info('AssetRefResolver', `Resolved path "${dbPath}" -> UUID "${info.uuid}"`);
                uuid = info.uuid;
                resolvedFromPath = true;
            } else {
                return { error: `Asset not found at path: "${dbPath}". Verify the path exists in the project. Use cocos_asset(action:"query_uuid") to search.` };
            }
        } catch (e: any) {
            return { error: `Failed to resolve asset path "${dbPath}": ${e.message}` };
        }
    }

    // Step 2: Add sub-asset suffix if needed
    if (!uuid.includes('@')) {
        if (assetType === 'spriteFrame') {
            uuid = uuid + SPRITE_FRAME_SUFFIX;
            MCPLogger.info('AssetRefResolver', `Added ${SPRITE_FRAME_SUFFIX} suffix for spriteFrame`);
        } else if (assetType === 'texture') {
            uuid = uuid + TEXTURE_SUFFIX;
            MCPLogger.info('AssetRefResolver', `Added ${TEXTURE_SUFFIX} suffix for texture`);
        } else if (assetType === 'auto' && !resolvedFromPath) {
            // Raw UUID without path context — assume spriteFrame for image-like usage
            // (callers should specify assetType explicitly for best results)
        }
    }

    // Step 3: Validate UUID existence
    // Sub-asset UUIDs (e.g. uuid@f9941 for SpriteFrame) cannot be validated via query-asset-info
    // which only recognizes main asset UUIDs. Skip validation for sub-asset references.
    if (uuid.includes('@')) {
        MCPLogger.info('AssetRefResolver', `Sub-asset UUID "${uuid}" — skipping validation (query-asset-info does not support sub-asset lookup)`);
    } else {
        try {
            const info = await Editor.Message.request('asset-db', 'query-asset-info', uuid);
            if (!info) {
                return { error: `Asset UUID "${uuid}" does not exist. Use db:// paths instead (e.g. "db://assets/textures/icon.png") or query via cocos_asset(action:"query_uuid").` };
            }
        } catch {
            // Validation failed but UUID might still work — proceed with warning
            MCPLogger.warn('AssetRefResolver', `Could not validate UUID "${uuid}" — proceeding anyway`);
        }
    }

    return { uuid };
}
