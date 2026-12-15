// Generate the GitHub reference from the same catalogue used by tools/list.
const fs = require('node:fs');
const path = require('node:path');
const { CocosTools } = require('../dist/tools/cocos/cocos-tools');
const labels = {
    scene: '场景 · Scenes', node: '节点 · Nodes', component: '组件 · Components',
    prefab: '预制体 · Prefabs', asset: '资源 · Assets', editor: '编辑器 · Editor',
    view: '视图 · Viewport', composite: '批量操作 · Batch operations',
    knowledge: '知识库 · Knowledge', validate: '检查 · Validation',
    template: '模板 · Templates', capture: '快照与截图 · Capture',
    builder: '层级构建 · Hierarchy builder', animation: '动画 · Animation',
    spine: 'Spine', label: '文本与字体 · Labels and fonts'
};
const tools = new CocosTools().getTools();
const lines = [
    '# vberAI · Cocos MCP', '',
    '[简体中文](../README.md) · [English](../README.EN.md)', '',
    '使用 `tools/list` 查看当前项目启用的工具和参数。下表列出完整目录，点击工具名可查看对应的实现。', '',
    'Use `tools/list` for the enabled tools and their input schemas. Each tool name below links to its implementation.', '',
    '| Tool | Group | Inputs |', '| --- | --- | ---: |'
];
const groups = [];
for (const {name, inputSchema: { properties }} of tools) {
    const key = properties.action ? 'action' : 'topic';
    const values = properties[key].enum;
    const file = name === 'label' ? 'font' : name;
    lines.push(`| [\`cocos_${name}\`](../source/tools/cocos/handlers/${file}-handler.ts) | ${labels[name]} | ${values.length} |`);
    groups.push(`## cocos_${name}`, '', `**\`${key}\`** · ${labels[name]}`, '',
        values.map(value => '\x60' + value + '\x60').join(' · '), '');
}
const output = lines.concat('', ...groups).join('\n');
const file = path.resolve(__dirname, '../docs/tools.md');
if (process.argv.includes('--check')) {
    if (fs.readFileSync(file, 'utf8') !== output) throw Error('Refresh the tool catalogue with npm run docs:tools');
} else fs.writeFileSync(file, output);
