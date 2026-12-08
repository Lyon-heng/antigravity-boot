'use strict';

/* 极简 MCP stdio server：只实现 initialize / tools/list / tools/call */

const sw = require('./switch.cjs');

const TOOLS = [
  {
    name: 'ag_boot_status',
    description: '查看当前 Antigravity 启动动画的模板、角色与场景配置',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'ag_boot_list',
    description: '列出所有可选的启动动画模板、角色和场景及其代号',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'ag_boot_switch',
    description: '切换启动动画。只传要改的字段，其余保持原样。下次启动 Antigravity 生效。',
    inputSchema: {
      type: 'object',
      properties: {
        tpl: { type: 'string', description: '模板代号，如 t1 / t5 / t8' },
        char: { type: 'string', description: '角色代号，如 b1_jiki / o5_armor' },
        scene: { type: 'string', description: '场景代号，如 sc2_roof（仅 t4 生效）' },
      },
    },
  },
  {
    name: 'ag_boot_open_panel',
    description: '在浏览器打开可视化切换面板',
    inputSchema: { type: 'object', properties: {} },
  },
];

function textResult(text) {
  return { content: [{ type: 'text', text }] };
}

function callTool(name, args) {
  try {
    if (name === 'ag_boot_status') {
      return textResult(JSON.stringify(sw.readState(), null, 2));
    }
    if (name === 'ag_boot_list') {
      const l = sw.listAll();
      return textResult([
        '模板：' + l.templates.map(x => x[0] + '=' + x[1]).join('、'),
        '角色：' + l.characters.map(x => x[0] + '=' + x[1]).join('、'),
        '场景：' + l.scenes.map(x => x[0] + '=' + x[1]).join('、'),
      ].join('\n'));
    }
    if (name === 'ag_boot_switch') {
      const cur = sw.readState();
      const out = sw.saveState({
        tpl: args.tpl || cur.tpl,
        char: args.char !== undefined ? args.char : cur.char,
        scene: args.scene !== undefined ? args.scene : cur.scene,
      });
      return textResult('已切换为 ' + JSON.stringify(out) + '。请重启 Antigravity，下次启动生效。');
    }
    if (name === 'ag_boot_open_panel') {
      return textResult('面板已打开：' + sw.openPanel());
    }
    return { content: [{ type: 'text', text: '未知工具: ' + name }], isError: true };
  } catch (e) {
    return { content: [{ type: 'text', text: '失败: ' + e.message }], isError: true };
  }
}

function send(obj) { process.stdout.write(JSON.stringify(obj) + '\n'); }

let buf = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', chunk => {
  buf += chunk;
  let i;
  while ((i = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, i).trim();
    buf = buf.slice(i + 1);
    if (!line) continue;
    let msg;
    try { msg = JSON.parse(line); } catch (_) { continue; }

    if (msg.method === 'initialize') {
      send({ jsonrpc: '2.0', id: msg.id, result: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'ag-boot-switcher', version: '1.0.0' },
      }});
      continue;
    }
    if (msg.method === 'notifications/initialized' || msg.method === 'initialized') continue;
    if (msg.method === 'tools/list') {
      send({ jsonrpc: '2.0', id: msg.id, result: { tools: TOOLS } });
      continue;
    }
    if (msg.method === 'tools/call') {
      const name = msg.params && msg.params.name;
      const args = (msg.params && msg.params.arguments) || {};
      send({ jsonrpc: '2.0', id: msg.id, result: callTool(name, args) });
      continue;
    }
    if (msg.id !== undefined) {
      send({ jsonrpc: '2.0', id: msg.id, error: { code: -32601, message: 'Method not found' } });
    }
  }
});
