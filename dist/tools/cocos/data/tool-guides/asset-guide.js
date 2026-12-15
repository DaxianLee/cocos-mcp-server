"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.assetGuide = void 0;
exports.assetGuide = {
    desc: 'Asset database operations: query, search, create, copy, move, delete, import, dependencies',
    actions: {
        query_info: {
            desc: 'Get asset info by URL',
            params: {
                url: { type: 'string', req: true, desc: 'Asset URL (e.g. "db://assets/textures/bg.png")' }
            },
            returns: 'Asset metadata: uuid, type, path, library info',
            example: { input: { action: 'query_info', url: 'db://assets/textures/bg.png' } }
        },
        search: {
            desc: 'Search assets by type in folder',
            params: {
                type: { type: 'string', desc: 'Asset type filter (e.g. "cc.ImageAsset", "cc.Prefab", "all")', default: 'all' },
                folder: { type: 'string', desc: 'Folder to search (default: "db://assets")' }
            },
            returns: 'Array of matching assets',
            example: { input: { action: 'search', type: 'cc.Prefab', folder: 'db://assets/prefabs' } }
        },
        find_by_name: {
            desc: 'Find assets by name pattern',
            params: {
                name: { type: 'string', req: true, desc: 'Asset name pattern' },
                type: { type: 'string', desc: 'Asset type filter' },
                folder: { type: 'string', desc: 'Folder to search' }
            },
            returns: 'Array of matching assets',
            example: { input: { action: 'find_by_name', name: 'player', type: 'cc.ImageAsset' } }
        },
        details: {
            desc: 'Get detailed asset info including sub-assets',
            params: {
                url: { type: 'string', req: true, desc: 'Asset URL' },
                includeSubAssets: { type: 'boolean', desc: 'Include sub-assets', default: true }
            },
            returns: 'Full asset details with sub-assets',
            example: { input: { action: 'details', url: 'db://assets/textures/atlas.plist' } }
        },
        create: {
            desc: 'Create a new asset file',
            params: {
                url: { type: 'string', req: true, desc: 'Target URL (e.g. "db://assets/scripts/NewScript.ts")' },
                content: { type: 'string', desc: 'File content' },
                overwrite: { type: 'boolean', desc: 'Overwrite if exists', default: false }
            },
            example: { input: { action: 'create', url: 'db://assets/scripts/GameManager.ts', content: 'import { _decorator } from "cc";\n...' } }
        },
        copy: {
            desc: 'Copy asset to new location',
            params: {
                source: { type: 'string', req: true, desc: 'Source asset URL' },
                target: { type: 'string', req: true, desc: 'Target URL' },
                overwrite: { type: 'boolean', desc: 'Overwrite if exists', default: false }
            },
            example: { input: { action: 'copy', source: 'db://assets/scripts/Template.ts', target: 'db://assets/scripts/Player.ts' } }
        },
        move: {
            desc: 'Move/rename asset',
            params: {
                source: { type: 'string', req: true, desc: 'Source asset URL' },
                target: { type: 'string', req: true, desc: 'Target URL' },
                overwrite: { type: 'boolean', desc: 'Overwrite if exists', default: false }
            },
            example: { input: { action: 'move', source: 'db://assets/old.ts', target: 'db://assets/scripts/new.ts' } }
        },
        delete: {
            desc: 'Delete an asset',
            params: {
                url: { type: 'string', req: true, desc: 'Asset URL to delete' }
            },
            example: { input: { action: 'delete', url: 'db://assets/unused/old-sprite.png' } }
        },
        save: {
            desc: 'Save/overwrite asset content',
            params: {
                url: { type: 'string', req: true, desc: 'Asset URL' },
                content: { type: 'string', req: true, desc: 'New file content' }
            },
            example: { input: { action: 'save', url: 'db://assets/scripts/Config.ts', content: 'export const CONFIG = {...}' } }
        },
        reimport: {
            desc: 'Force reimport an asset',
            params: {
                url: { type: 'string', req: true, desc: 'Asset URL' }
            },
            example: { input: { action: 'reimport', url: 'db://assets/textures/bg.png' } }
        },
        set_image_import_type: {
            desc: 'Switch the source image import type in place. The original image and Texture2D sub-asset keep their UUIDs.',
            params: {
                url: { type: 'string', req: true, desc: 'Source image URL, e.g. "db://assets/textures/bg.png"' },
                importType: { type: 'string', req: true, enum: ['texture', 'sprite-frame'], desc: 'Target image import type' }
            },
            returns: 'uuid (source image), textureUuid (Texture2D), spriteFrames, previousImportType, importType, and changed.',
            notes: ['Switching to texture removes the SpriteFrame sub-asset. Existing SpriteFrame references must be rebound if needed.'],
            example: { input: { action: 'set_image_import_type', url: 'db://assets/textures/bg.png', importType: 'texture' } }
        },
        set_image_sprite_frame: {
            desc: 'Set an existing image to SpriteFrame import in Creator. Keeps the source path and main image UUID.',
            params: {
                url: { type: 'string', req: true, desc: 'Source image URL, e.g. "db://assets/textures/bg.png"' }
            },
            returns: 'Main image UUID and generated SpriteFrame sub-asset UUIDs. Use a sub-asset UUID in a Sprite component.',
            example: { input: { action: 'set_image_sprite_frame', url: 'db://assets/textures/bg.png' } }
        },
        import: {
            desc: 'Import external file into project',
            params: {
                sourcePath: { type: 'string', req: true, desc: 'External file system path' },
                targetFolder: { type: 'string', req: true, desc: 'Target folder in project (e.g. "db://assets/textures")' }
            },
            example: { input: { action: 'import', sourcePath: '/path/to/icon.png', targetFolder: 'db://assets/textures' } }
        },
        refresh: {
            desc: 'Refresh asset database',
            params: {
                folder: { type: 'string', desc: 'Folder to refresh (default: entire db)' }
            },
            example: { input: { action: 'refresh' } }
        },
        dependencies: {
            desc: 'Get asset dependency tree',
            params: {
                url: { type: 'string', req: true, desc: 'Asset URL' },
                deep: { type: 'boolean', desc: 'Deep/recursive analysis', default: true }
            },
            returns: 'Dependency tree',
            example: { input: { action: 'dependencies', url: 'db://assets/prefabs/Player.prefab', deep: true } }
        },
        manifest: {
            desc: 'Get asset manifest/summary for a folder',
            params: {
                folder: { type: 'string', desc: 'Folder (default: "db://assets")' },
                format: { type: 'string', desc: 'Output format', default: 'json' }
            },
            returns: 'Asset manifest with counts by type',
            example: { input: { action: 'manifest', folder: 'db://assets' } }
        },
        check_ready: {
            desc: 'Check if asset database is ready',
            returns: 'Boolean ready state',
            example: { input: { action: 'check_ready' } }
        },
        query_path: {
            desc: 'Get filesystem path for asset URL',
            params: {
                url: { type: 'string', req: true, desc: 'Asset URL' }
            },
            returns: 'Absolute filesystem path',
            example: { input: { action: 'query_path', url: 'db://assets/scripts/Game.ts' } }
        },
        query_uuid: {
            desc: 'Get UUID for asset URL',
            params: {
                url: { type: 'string', req: true, desc: 'Asset URL' }
            },
            returns: 'Asset UUID string',
            example: { input: { action: 'query_uuid', url: 'db://assets/textures/bg.png' } }
        },
        query_url: {
            desc: 'Get asset URL from UUID',
            params: {
                uuid: { type: 'string', req: true, desc: 'Asset UUID' }
            },
            returns: 'Asset URL string',
            example: { input: { action: 'query_url', uuid: 'abc-123-def' } }
        }
    }
};
