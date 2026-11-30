import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { inspectFrontendBackend, manifestVersion, renderFrontendBackend, validateFrontendOptions } from '../.agents/skills/bifang-react-foundation/scripts/frontend.mjs';

const identity = { projectId: 'demo', nameZh: '演示项目', nameEn: 'Demo App' };
const backend = { serverMode: 'existing', baseUrls: { dev: 'http://127.0.0.1:9000' } };

test('validateFrontendOptions passes the Harness backend through and checks its own options', () => {
  const local = validateFrontendOptions({ options: {}, backend: { serverMode: 'none', baseUrls: {} }, identity });
  assert.equal(local.serverMode, 'none');
  assert.equal(local.color, '#5B5BD6');
  assert.deepEqual(validateFrontendOptions({ options: {}, backend, identity }).baseUrls, backend.baseUrls);
  assert.throws(() => validateFrontendOptions({ options: { primaryColor: 'red' }, backend, identity }), /#RRGGBB/u);
  for (const key of ['serverMode', 'devBaseUrl', 'unknownKey']) {
    assert.throws(() => validateFrontendOptions({ options: { [key]: 'x' }, backend, identity }), /未知前端选项/u);
  }
});

test('frontend backend hooks read and rewrite stage env files', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bifang-react-env-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const member = path.join(root, path.basename(root) + '_web');
  fs.mkdirSync(member);
  fs.writeFileSync(path.join(member, 'package.json'), '{}');
  fs.writeFileSync(path.join(member, '.env.dev'), 'MODE=dev\nVITE_API_BASE_URL=http://127.0.0.1:9000\n');
  const markers = ['package.json'];
  const relative = path.basename(member);
  assert.deepEqual(inspectFrontendBackend(root, 'web', 'VITE', markers),
    { connected: true, baseUrls: { dev: 'http://127.0.0.1:9000' }, sources: { dev: relative + '/.env.dev' } });
  assert.deepEqual(renderFrontendBackend(root, 'web', 'VITE', markers,
    { dev: 'http://127.0.0.1:9001', beta: 'https://beta.example.test' }), [
    { path: relative + '/.env.dev', content: 'MODE=dev\nVITE_API_BASE_URL=http://127.0.0.1:9001\n' },
    { path: relative + '/.env.beta', content: 'VITE_API_BASE_URL=https://beta.example.test\n' },
  ]);
  assert.equal(inspectFrontendBackend(path.join(root, 'missing'), 'web', 'VITE', markers), null);
});

test('manifestVersion enforces semver and browser extension bounds', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bifang-react-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const writeVersion = version => fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ version }));

  writeVersion('1.2.3');
  assert.equal(manifestVersion(dir), '1.2.3');
  assert.equal(manifestVersion(dir, true), '1.2.3');

  writeVersion('0.0.0');
  assert.equal(manifestVersion(dir, false), '0.0.0');
  assert.throws(() => manifestVersion(dir, true), /有效的三段版本号/u);

  writeVersion('1.70000.0');
  assert.throws(() => manifestVersion(dir, true), /有效的三段版本号/u);
});
