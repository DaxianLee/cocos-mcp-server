"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.McpIcon = McpIcon;
const vue_1 = require("vue");
// One stroke weight and a 24px grid for the editor and the tool catalogue.
const paths = {
    server: 'M5 3h14q2 0 2 2v4q0 2-2 2H5q-2 0-2-2V5q0-2 2-2Zm0 10h14q2 0 2 2v4q0 2-2 2H5q-2 0-2-2v-4q0-2 2-2ZM7 7h.1M7 17h.1',
    tools: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    config: 'M8 3v5m8-5v5M5 8h14v3a7 7 0 0 1-7 7 7 7 0 0 1-7-7ZM12 18v4',
    globe: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20Z',
    open: 'M6 18 18 6M6 6h12v12',
    next: 'M4 12h16m-6-6 6 6-6 6',
    down: 'm6 9 6 6 6-6',
    link: 'M9 15 15 9m-7 2-3 3a4 4 0 0 0 6 6l3-3m-4-10 3-3a4 4 0 0 1 6 6l-3 3',
    copy: 'M10 9h9q2 0 2 2v8q0 2-2 2h-9q-2 0-2-2v-8q0-2 2-2Zm5-4V4q0-1-2-1H5Q3 3 3 5v8q0 2 2 2',
    check: 'm4 12 5 5L20 6',
    verified: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM7.5 12l3 3 6-6',
    alert: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 7v6m0 4v-.2',
    notes: 'M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM8 8h8M8 12h8M8 16h4',
    refresh: 'M20 10a8 8 0 0 0-14-3L3 10m0-6v6h6m-5 4a8 8 0 0 0 14 3l3-3m0 6v-6h-6',
    play: 'M6 4q0-2 2-1l13 8q1 1 0 2L8 21q-2 1-2-1Z',
    stop: 'M6 5h12q1 0 1 1v12q0 1-1 1H6q-1 0-1-1V6q0-1 1-1Z',
    settings: 'M3 7h3m6 0h9M3 17h9m6 0h3M6 7a3 3 0 1 0 6 0 3 3 0 1 0-6 0Zm6 10a3 3 0 1 0 6 0 3 3 0 1 0-6 0Z',
    clients: 'M3 4h18v13H3zM8 21h8m-4-4v4',
    power: 'M12 2v9M6 5a9 9 0 1 0 12 0',
    network: 'M9 3h6v5H9zM2 16h7v5H2zm13 0h7v5h-7zM12 8v4m-7 4v-4h14v4',
    search: 'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0Zm-2 6 6 6',
    save: 'M4 3h13l4 4v14H3V3ZM8 3v6h8V3M7 21v-7h10v7',
    contact: 'M21 11a9 8 0 0 1-9 8 10 10 0 0 1-4-.8L3 20l1.6-4.6A7.5 7.5 0 0 1 3 11a9 8 0 0 1 18 0ZM8 11h.1m3.9 0h.1m3.9 0h.1',
    issue: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 10v4m-2-2h4',
    code: 'm7 7-5 5 5 5M17 7l5 5-5 5M14 4l-4 16',
    scene: 'm12 2 10 5-10 5L2 7Zm-10 10 10 5 10-5M2 17l10 5 10-5',
    prefab: 'm12 2 9 5v10l-9 5-9-5V7Zm-9 5 9 5 9-5m-9 5v10',
    component: 'm12 2 5 5-5 5-5-5Zm-5 10 5 5-5 5-5-5Zm10 0 5 5-5 5-5-5Z',
    asset: 'M2 6q0-2 2-2h6l2 3h8q2 0 2 2v9q0 2-2 2H4q-2 0-2-2Z',
    view: 'M2 12Q12-4 22 12 12 28 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
    knowledge: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1Zm0 0v14',
    validate: 'm12 2 8 3v7q0 6-8 10-8-4-8-10V5Zm-4 10 3 3 5-6',
    capture: 'M3 7h4l2-3h6l2 3h4v13H3Zm13 6a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
    animation: 'M3 3h18v18H3zM3 8h18M9 3 6 8m10-5-3 5m-3 4 5 3-5 3Z',
    label: 'M4 7V4h16v3M12 4v16m-4 0h8'
};
const aliases = { node: 'network', editor: 'code', composite: 'scene', builder: 'settings', template: 'tools', spine: 'component' };
function McpIcon({ name }) {
    return (0, vue_1.h)('svg', {
        class: 'vb-icon', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
        'stroke-width': 1.75, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true'
    }, [(0, vue_1.h)('path', { d: paths[name] || paths[aliases[name]] || paths.tools })]);
}
