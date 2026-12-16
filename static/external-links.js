// Only open the destinations explicitly linked from the panel.
const destinations = new Set([
    'https://www.vberai.com/zh-CN/studio',
    'https://github.com/DaxianLee/cocos-mcp-server',
    'https://github.com/DaxianLee/cocos-mcp-server/issues',
    'mailto:Aaron@vberai.com',
]);

// The public feed can specify a localized Cocos page. Never open arbitrary feed URLs.
const productPage = /^https:\/\/www\.vberai\.com\/(?:[a-z]{2,3}(?:-[A-Z]{2})?\/)?game-engines\/cocos\/?$/;

module.exports = async function openExternalLink(url) {
    const address = new URL(url).href;
    if (!destinations.has(address) && !productPage.test(address)) throw new Error('Unsupported external link.');
    await require('electron').shell.openExternal(address);
};

module.exports.downloadPage = url => typeof url === 'string' && productPage.test(url)
    ? url : 'https://www.vberai.com/game-engines/cocos';
