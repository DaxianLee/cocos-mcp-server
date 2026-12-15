// Creator 3.8+ editor messages shared by the tool handlers.
import { getCreatorVersion, getVersionSlug } from './version-detector';

declare const Editor: any;

export async function animationOperation(
    operations: Array<{ funcName: string; args: any[] }>,
    extraArg: any = null
): Promise<any> {
    return Editor.Message.request('scene', 'animation-operation', operations, extraArg);
}

export async function saveClipCache(nodeUuid: string, clipUuid: string): Promise<void> {
    await Editor.Message.request('animator', 'save-clip-cache', nodeUuid, clipUuid);
}

// query-components supplies the registered class name, CID and script asset UUID.
export async function queryComponentsList(): Promise<any> {
    return Editor.Message.request('scene', 'query-components');
}

export async function queryAssets(pattern: string): Promise<any[]> {
    return Editor.Message.request('asset-db', 'query-assets', { pattern });
}

export async function trySetEditClip(clipUuid: string): Promise<boolean> {
    try {
        await Editor.Message.request('scene', 'set-edit-clip', clipUuid);
        return true;
    } catch {
        return false;
    }
}

export async function tryChangeAnimationRoot(nodeUuid: string, clipUuid: string): Promise<boolean> {
    try {
        await Editor.Message.request('scene', 'change-animation-root', nodeUuid, clipUuid);
        return true;
    } catch {
        return false;
    }
}

export function getCreatorAppBundlePaths(): string[] {
    const v = getCreatorVersion();
    const versions = new Set([[v.major, v.minor, v.patch].join('.'), '3.8.6', '3.8.5', '3.8.4']);
    return Array.from(versions, version => '/Applications/Cocos/Creator/' + version +
        '/CocosCreator.app/Contents/Resources/resources/3d/engine/bin/.declarations/cc.d.ts');
}

export function buildVersionedApiDocUrl(className: string, lang: string = 'en'): string {
    const version = getVersionSlug();
    const base = `https://docs.cocos.com/creator/${version}/api/${lang}`;
    return `${base}/class/${className}`;
}

export async function recordAnimation(nodeUuid: string, enable: boolean, clipUuid?: string): Promise<any> {
    if (enable && clipUuid) return Editor.Message.request('scene', 'record-animation', nodeUuid, true, clipUuid);
    return Editor.Message.request('scene', 'record-animation', nodeUuid, enable);
}

export async function saveAnimClip(nodeUuid: string, clipUuid: string): Promise<void> {
    await saveClipCache(nodeUuid, clipUuid);
    await Editor.Message.request('scene', 'save-clip');
}
