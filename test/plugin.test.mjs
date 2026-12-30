import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, statSync } from 'node:fs'; import { handle } from '../plugin/server/mcp.mjs'; import { handle as own } from '../src/mcp.mjs';
const j = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')), ask = (h, method) => h({ jsonrpc: '2.0', id: 1, method, params: {} }).result;
test('plugin, extension and package are the same version with the same tools', () => {
  const v = j('package.json').version; for (const p of ['plugin/package.json', 'plugin/.claude-plugin/plugin.json', 'gemini-extension.json', 'manifest.json', 'server.json']) assert.equal(j(p).version, v, p);
  // The MCP registry looks up this npm version and wants the same mcpName in it.
  const npm = j('server.json').packages.filter((p) => p.registryType === 'npm'); assert.deepEqual(npm.map((p) => [p.identifier, p.version, p.fileSha256]), [[j('package.json').name, v, undefined]]); assert.equal(j('package.json').mcpName, j('server.json').name);
  assert.deepEqual(ask(handle, 'tools/list'), ask(own, 'tools/list')); assert.equal(ask(handle, 'initialize').serverInfo.version, v);
  assert.ok(statSync(new URL('../plugin/server/mcp.mjs', import.meta.url)).size < 256 * 1024); assert.doesNotMatch(readFileSync(new URL('../plugin/skills/billhaven/SKILL.md', import.meta.url), 'utf8'), /npx/);
});
