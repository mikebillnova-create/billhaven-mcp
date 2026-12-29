import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { createHash } from 'node:crypto'; import { strFromU8, unzipSync } from 'fflate';
// The .mcpb is not in git, so this only runs where a release is made.
test('bundle: same version and same source as the package, and server.json holds its hash', { skip: !fs.existsSync('billhaven.mcpb') }, () => {
  const b = fs.readFileSync('billhaven.mcpb'), z = unzipSync(b), { version } = JSON.parse(fs.readFileSync('package.json', 'utf8')), s = JSON.parse(fs.readFileSync('server.json', 'utf8'));
  for (const f of ['package.json', 'manifest.json']) assert.equal(JSON.parse(strFromU8(z[f])).version, version, f); for (const f of fs.readdirSync('src')) assert.equal(strFromU8(z['src/' + f]), fs.readFileSync('src/' + f, 'utf8'), f);
  assert.equal(s.packages[0].fileSha256, createHash('sha256').update(b).digest('hex')); assert.equal(s.version, version); assert.ok(s.packages[0].identifier.includes(`/v${version}/`));
});
