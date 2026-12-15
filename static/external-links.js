// Only open the destinations explicitly linked from the panel.
const destinations = new Set([
    'https://www.vberai.com/zh-CN/studio',
    'https://github.com/DaxianLee/cocos-mcp-server',
    'https://github.com/DaxianLee/cocos-mcp-server/issues',
    'mailto:Aaron@vberai.com',
]);

module.exports = async function openExternalLink(url) {
    const address = new URL(url).href;
    if (!destinations.has(address)) throw new Error('Unsupported external link.');
    await require('electron').shell.openExternal(address);
};
