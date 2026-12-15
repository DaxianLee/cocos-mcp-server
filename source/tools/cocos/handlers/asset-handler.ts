/**
 * Asset Handler — cocos_asset
 * Merges AssetAdvancedTools (5 tools) into a single intent-level tool.
 * Delegates to existing AssetAdvancedTools instance.
 */

import { ToolResponse } from '../../../types';
import { AssetAdvancedTools } from '../../asset-advanced-tools';
import { validateArgs, ActionDef, guideHint } from '../utils/param-validator';
import type { AssetInfo, IAssetMeta } from '@cocos/creator-types/editor/packages/asset-db/@types/public';
import * as fs from 'fs';
import * as path from 'path';

declare const Editor: any;

type ImageImportType = 'texture' | 'sprite-frame';
const IMAGE_IMPORT_TYPES: ImageImportType[] = ['texture', 'sprite-frame'];

const ACTION_PARAMS: Record<string, ActionDef> = {
    query_info: { required: ['url'] },
    search: { optional: ['type', 'folder'] },
    find_by_name: { required: ['name'], optional: ['type', 'folder'] },
    details: { required: ['url'], optional: ['includeSubAssets'] },
    create: { required: ['url'], optional: ['content', 'overwrite'] },
    copy: { required: ['source', 'target'], optional: ['overwrite'] },
    move: { required: ['source', 'target'], optional: ['overwrite'] },
    delete: { required: ['url'] },
    save: { required: ['url', 'content'] },
    reimport: { required: ['url'] },
    set_image_import_type: { required: ['url', 'importType'], enums: { importType: IMAGE_IMPORT_TYPES } },
    set_image_sprite_frame: { required: ['url'] },
    import: { required: ['sourcePath', 'targetFolder'] },
    import_folder: { required: ['sourcePath', 'targetFolder'] },
    refresh: { optional: ['folder'] },
    dependencies: { required: ['url'], optional: ['deep'] },
    manifest: { optional: ['folder', 'format'] },
    check_ready: {},
    query_path: { required: ['url'] },
    query_uuid: { required: ['url'] },
    query_url: { required: ['uuid'] }
};

export class AssetHandler {
    private assetTools: AssetAdvancedTools;
    private readonly imageImports = new Map<string, Promise<ToolResponse>>();

    constructor() {
        this.assetTools = new AssetAdvancedTools();
    }

    getToolDefinition() {
        return {
            name: 'asset',
            description: 'Asset operations — query/search/create/delete assets, path-UUID conversion. Use set_image_import_type on a source image to switch between texture and sprite-frame in place and retain its Texture2D UUID.',
            inputSchema: {
                type: 'object',
                properties: {
                    action: {
                        type: 'string',
                        enum: [
                            'query_info', 'search', 'find_by_name', 'details',
                            'create', 'copy', 'move', 'delete', 'save', 'reimport', 'import', 'import_folder',
                            'set_image_import_type', 'set_image_sprite_frame',
                            'refresh', 'dependencies', 'manifest', 'check_ready',
                            'query_path', 'query_uuid', 'query_url'
                        ],
                        description: 'Asset action to perform'
                    },
                    url: { type: 'string', description: 'Asset URL, e.g. "db://assets/textures/bg.png"' },
                    uuid: { type: 'string', description: 'Asset UUID' },
                    importType: { type: 'string', enum: IMAGE_IMPORT_TYPES, description: 'Target image import type for set_image_import_type' },
                    type: { type: 'string', description: 'Type filter, e.g. "cc.ImageAsset", "cc.Prefab", "all"', default: 'all' },
                    folder: { type: 'string', description: 'Search folder, e.g. "db://assets/textures"' },
                    name: { type: 'string', description: 'Name pattern for find_by_name, e.g. "player"' },
                    content: { type: 'string', description: 'File content for create/save' },
                    source: { type: 'string', description: 'Source path for copy/move' },
                    target: { type: 'string', description: 'Target path for copy/move' },
                    overwrite: { type: 'boolean', description: 'Overwrite existing file', default: false },
                    sourcePath: { type: 'string', description: 'External file path for import' },
                    targetFolder: { type: 'string', description: 'Target folder for import' },
                    deep: { type: 'boolean', description: 'Deep dependency analysis', default: true },
                    includeSubAssets: { type: 'boolean', description: 'Include sub-assets in details', default: true },
                    format: { type: 'string', description: 'Output format: json or csv', default: 'json' }
                },
                required: ['action']
            }
        };
    }

    async execute(args: any): Promise<ToolResponse> {
        const validationError = validateArgs(args, 'asset', ACTION_PARAMS);
        if (validationError) return validationError;

        const { action } = args;

        switch (action) {
            // Query operations
            case 'query_info':
                return this.assetTools.execute('asset_query', { action: 'get_info', assetPath: args.url || args.uuid });
            case 'search':
                return this.assetTools.execute('asset_query', { action: 'get_assets', type: args.type, folder: args.folder });
            case 'find_by_name':
                return this.assetTools.execute('asset_query', { action: 'find_by_name', name: args.name, type: args.type, folder: args.folder });
            case 'details':
                return this.assetTools.execute('asset_query', { action: 'get_details', assetPath: args.url, includeSubAssets: args.includeSubAssets });
            case 'query_path':
                return this.assetTools.execute('asset_query', { action: 'query_path', url: args.url });
            case 'query_uuid':
                return this.assetTools.execute('asset_query', { action: 'query_uuid', url: args.url });
            case 'query_url':
                return this.assetTools.execute('asset_query', { action: 'query_url', uuid: args.uuid });

            // CRUD operations
            case 'create':
                return this.assetTools.execute('asset_operations', { action: 'create', url: args.url, content: args.content, overwrite: args.overwrite });
            case 'copy':
                return this.assetTools.execute('asset_operations', { action: 'copy', source: args.source, target: args.target, overwrite: args.overwrite });
            case 'move':
                return this.assetTools.execute('asset_operations', { action: 'move', source: args.source, target: args.target, overwrite: args.overwrite });
            case 'delete':
                return this.assetTools.execute('asset_operations', { action: 'delete', url: args.url });
            case 'save':
                return this.assetTools.execute('asset_operations', { action: 'save', url: args.url, content: args.content });
            case 'reimport':
                return this.assetTools.execute('asset_operations', { action: 'reimport', url: args.url });
            case 'set_image_import_type':
                return this.setImageImportType(args.url, args.importType);
            case 'set_image_sprite_frame':
                return this.setImageImportType(args.url, 'sprite-frame');
            case 'import':
                return this.assetTools.execute('asset_operations', { action: 'import', sourcePath: args.sourcePath, targetFolder: args.targetFolder });
            case 'import_folder':
                return this.importFolder(args.sourcePath, args.targetFolder);

            // Analysis
            case 'dependencies':
                return this.assetTools.execute('asset_analyze', { action: 'dependencies', url: args.url, deep: args.deep });
            case 'manifest':
                return this.assetTools.execute('asset_analyze', { action: 'manifest', folder: args.folder, format: args.format });

            // System
            case 'check_ready':
                return this.assetTools.execute('asset_system', { action: 'check_ready' });
            case 'refresh':
                return this.assetTools.execute('asset_system', { action: 'refresh', folder: args.folder });

            default:
                return { success: false, error: `Unknown asset action: ${action}`, instruction: guideHint('asset') };
        }
    }

    private async setImageImportType(url: unknown, importType: unknown): Promise<ToolResponse> {
        if (typeof url !== 'string' || !url.startsWith('db://assets/')) {
            return { success: false, error: 'Use the project image URL, e.g. db://assets/textures/bg.png.' };
        }
        if (importType !== 'texture' && importType !== 'sprite-frame') {
            return { success: false, error: 'importType must be "texture" or "sprite-frame".' };
        }

        // Opposite requests for the same image must read the result of the preceding import.
        const previous = this.imageImports.get(url);
        const importing = Promise.resolve(previous).then(() => this.importImage(url, importType));
        this.imageImports.set(url, importing);
        try {
            return await importing;
        } finally {
            if (this.imageImports.get(url) === importing) this.imageImports.delete(url);
        }
    }

    private async importImage(url: string, importType: ImageImportType): Promise<ToolResponse> {
        const queryImage = (): Promise<AssetInfo | null> => Editor.Message.request('asset-db', 'query-asset-info', url);
        const queryMeta = (uuid: string): Promise<IAssetMeta | null> => Editor.Message.request('asset-db', 'query-asset-meta', uuid);
        const saveMeta = (meta: IAssetMeta): Promise<AssetInfo | null> =>
            Editor.Message.request('asset-db', 'save-asset-meta', meta.uuid, JSON.stringify(meta));
        const waitForAssetDB = () => new Promise(resolve => setTimeout(resolve, 250));

        try {
            const before = await queryImage();
            if (!before || before.url !== url || !before.uuid || before.importer !== 'image' || before.isDirectory || before.readonly) {
                return { success: false, error: `Expected a writable source image at "${url}".` };
            }

            let meta = await queryMeta(before.uuid);
            const readyDeadline = Date.now() + 8000;
            while (meta?.imported === false && !before.invalid && Date.now() < readyDeadline) {
                await waitForAssetDB();
                meta = await queryMeta(before.uuid);
            }
            if (!meta || meta.uuid !== before.uuid || meta.importer !== 'image' || !meta.userData) {
                return { success: false, error: `Creator did not return image import settings for "${url}".` };
            }
            if (!meta.imported && !before.invalid) {
                return { success: false, error: `Timed out waiting for the existing import of "${url}" to finish.` };
            }

            const textureMeta = Object.values(meta.subMetas ?? {}).find(child => child.importer === 'texture');
            const originalTexture = Object.values(before.subAssets ?? {}).find(child => child.type === 'cc.Texture2D');
            if (originalTexture && textureMeta && originalTexture.uuid !== textureMeta.uuid) {
                return { success: false, error: `AssetDB reports conflicting Texture2D UUIDs for "${url}".` };
            }
            const textureUuid = textureMeta?.uuid ?? originalTexture?.uuid;
            const previousImportType: unknown = meta.userData.type;
            const changed = previousImportType !== importType;

            const waitForImport = async (target: unknown) => {
                const deadline = Date.now() + 8000;
                do {
                    const image = await queryImage();
                    if (image && (image.uuid !== before.uuid || image.url !== url || image.file !== before.file)) {
                        throw new Error('The source image identity changed during import.');
                    }
                    if (image?.imported && !image.invalid) {
                        const result = this.importedSubAssets(image, target);
                        const current = await queryMeta(before.uuid);
                        if (result && current?.imported && current.userData?.type === target) {
                            if (textureUuid && result.textureUuid !== textureUuid) {
                                throw new Error(`Expected Texture2D UUID ${textureUuid}, found ${result.textureUuid}.`);
                            }
                            return result;
                        }
                    }
                    await waitForAssetDB();
                } while (Date.now() < deadline);
                throw new Error(`Timed out waiting for the imported sub-assets of "${url}".`);
            };

            let requestedWrite = false;
            try {
                if (changed) {
                    requestedWrite = true;
                    // The original subMetas carry the texture identity and sampler settings.
                    const saved = await saveMeta({ ...meta, userData: { ...meta.userData, type: importType } });
                    if (!saved) throw new Error('Creator could not save the image import settings.');
                } else if (!this.importedSubAssets(before, importType)) {
                    requestedWrite = true;
                    await Editor.Message.request('asset-db', 'reimport-asset', before.uuid);
                }
                const result = await waitForImport(importType);
                return { success: true, data: { url, uuid: before.uuid, previousImportType, importType, changed, ...result } };
            } catch (error) {
                if (!requestedWrite) throw error;
                const reason = error instanceof Error ? error.message : String(error);
                // Only restore the original asset, and never overwrite a third-party type change.
                const image = await queryImage();
                const current = await queryMeta(before.uuid);
                if (image?.uuid !== before.uuid || image.url !== url || image.file !== before.file ||
                    !current || (current.userData?.type !== importType && current.userData?.type !== previousImportType)) {
                    throw new Error(`${reason} The asset changed externally; original settings could not be restored.`);
                }
                try {
                    if (!await saveMeta(meta)) throw new Error('AssetDB rejected the original settings.');
                    await waitForImport(previousImportType);
                } catch (restoreError) {
                    throw new Error(`${reason} Could not verify restoration: ${restoreError instanceof Error ? restoreError.message : String(restoreError)}`);
                }
                throw new Error(`${reason} Original import settings restored.`);
            }
        } catch (error) {
            return { success: false, error: `Could not import "${url}" as ${importType}: ${error instanceof Error ? error.message : String(error)}` };
        }
    }

    private importedSubAssets(image: AssetInfo, importType: unknown) {
        const children = Object.values(image.subAssets ?? {});
        const texture = children.find(child => child.type === 'cc.Texture2D' && child.imported && !child.invalid);
        const frames = children.filter(child => child.type === 'cc.SpriteFrame');
        const spriteFrames = frames.filter(child => child.imported && !child.invalid)
            .map(({ uuid, url }) => ({ uuid, url }));
        if ((importType === 'texture' || importType === 'sprite-frame') && !texture?.uuid) return null;
        if (importType === 'texture' && frames.length > 0) return null;
        if (importType === 'sprite-frame' && spriteFrames.length === 0) return null;
        return { textureUuid: texture?.uuid, spriteFrames };
    }

    /**
     * Import an entire folder via filesystem copy + asset-db refresh.
     * This triggers the engine's full import pipeline (critical for Spine, DragonBones, etc.)
     * which auto-detects atlas/skel/texture relationships.
     *
     * Usage: {action:"import_folder", sourcePath:"D:/spine/hero", targetFolder:"db://assets/spine/hero"}
     */
    private async importFolder(sourcePath: string, targetFolder: string): Promise<ToolResponse> {
        // Normalize paths
        sourcePath = sourcePath.replace(/\\/g, '/');

        if (!fs.existsSync(sourcePath)) {
            return { success: false, error: `Source folder not found: "${sourcePath}"` };
        }
        const stat = fs.statSync(sourcePath);
        if (!stat.isDirectory()) {
            return { success: false, error: `Source is not a directory: "${sourcePath}". Use action "import" for single files.` };
        }

        // Resolve target to absolute filesystem path
        const projectPath = (globalThis as any).Editor?.Project?.path;
        if (!projectPath) return { success: false, error: 'Cannot determine project path' };

        let targetAbsolute: string;
        if (targetFolder.startsWith('db://assets/')) {
            targetAbsolute = path.join(projectPath, 'assets', targetFolder.replace('db://assets/', ''));
        } else if (targetFolder.startsWith('db://')) {
            targetAbsolute = path.join(projectPath, targetFolder.replace('db://', ''));
        } else {
            targetAbsolute = path.join(projectPath, 'assets', targetFolder);
        }

        try {
            // Recursively copy folder
            const copyCount = this.copyDirRecursive(sourcePath, targetAbsolute);

            // Refresh asset-db to trigger full import pipeline
            const refreshUrl = targetFolder.startsWith('db://') ? targetFolder : `db://assets/${targetFolder}`;
            await Editor.Message.request('asset-db', 'refresh-asset', refreshUrl);

            // Wait for import pipeline to process
            await new Promise(r => setTimeout(r, 2000));

            return {
                success: true,
                message: `✅ Folder imported: ${copyCount} files copied to ${refreshUrl}. Asset pipeline triggered.`,
                data: {
                    sourcePath,
                    targetFolder: refreshUrl,
                    filesCopied: copyCount,
                    note: 'Spine/DragonBones resources imported via folder copy trigger the full import pipeline, ensuring atlas/skel associations are correctly established.'
                }
            };
        } catch (err: any) {
            return { success: false, error: `Folder import failed: ${err.message}` };
        }
    }

    private copyDirRecursive(src: string, dest: string): number {
        if (!fs.existsSync(dest)) {
            fs.mkdirSync(dest, { recursive: true });
        }
        let count = 0;
        const entries = fs.readdirSync(src);
        for (const entry of entries) {
            // Skip .meta files — engine will regenerate them
            if (entry.endsWith('.meta')) continue;
            const srcPath = path.join(src, entry);
            const destPath = path.join(dest, entry);
            const stat = fs.statSync(srcPath);
            if (stat.isDirectory()) {
                count += this.copyDirRecursive(srcPath, destPath);
            } else {
                fs.copyFileSync(srcPath, destPath);
                count++;
            }
        }
        return count;
    }
}
