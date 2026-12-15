// Share the bundled PNG with both editor panels.
const { readFileSync } = require('fs');
const { join } = require('path');
module.exports = 'data:image/png;base64,' + readFileSync(join(__dirname, 'icon.png')).toString('base64');
