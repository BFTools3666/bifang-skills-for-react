import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { initializeFrontend, inspectFrontendBackend, manifestVersion, renderFrontendBackend, sharedAppAssets, validateFrontendOptions } from '../.agents/skills/bifang-react-foundation/scripts/frontend.mjs';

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

test('offline initialization changes exactly one flag and preserves the schema line endings', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bifang-react-offline-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const host = path.join(root, 'host');
  const schema = 'src/config/environment.schema.ts';
  const overlay = path.join(host, 'local', schema);
  fs.mkdirSync(path.dirname(overlay), { recursive: true });
  fs.mkdirSync(path.join(host, 'seed'));
  fs.writeFileSync(path.join(host, 'seed/package.json'), '{}');
  const initialize = text => {
    fs.writeFileSync(overlay, text);
    const context = { root: fs.mkdtempSync(path.join(root, 'out-')), identity, backend: { serverMode: 'none', baseUrls: {} } };
    const { member } = initializeFrontend(context, 'web', 'VITE', host);
    return fs.readFileSync(path.join(member, schema), 'utf8');
  };
  const flag = 'const REMOTE_API_REQUIRED = true';
  for (const eol of ['\n', '\r\n']) {
    const source = ['// ' + flag, flag, 'export {}', ''].join(eol);
    assert.equal(initialize(source), source.replace(eol + flag, eol + 'const REMOTE_API_REQUIRED = false'));
  }
  assert.throws(() => initialize('// ' + flag + '\n'), /环境配置模板接线点变化/u);
  assert.throws(() => initialize(flag + '\r\n' + flag + '\n'), /环境配置模板接线点变化/u);
});

test('initializeFrontend layers the shared React app under the host seed', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bifang-react-init-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const host = path.join(dir, 'host');
  const write = (relative, content) => {
    fs.mkdirSync(path.dirname(path.join(host, relative)), { recursive: true });
    fs.writeFileSync(path.join(host, relative), content);
  };
  write('seed/package.json', '{"name":"seed"}\n');
  write('seed/.env.dev', 'VITE_API_BASE_URL=\n');
  write('seed/.env.test', 'VITE_API_BASE_URL=\r\n');
  write('seed/src/config/environment.ts', 'export {}\n');
  write('workspace/src/data/api/client/httpUi.test.tsx', 'host\n');
  const context = { root: path.join(dir, 'out'), identity, options: {},
    backend: { serverMode: 'create', baseUrls: { dev: 'http://127.0.0.1:9000', test: 'http://127.0.0.1:9001' } } };
  fs.mkdirSync(context.root);
  const { member } = initializeFrontend(context, 'web', 'VITE', host);

  const shared = relative => fs.readFileSync(path.join(sharedAppAssets, relative), 'utf8');
  const copied = relative => fs.readFileSync(path.join(member, relative), 'utf8');
  for (const relative of ['src/pagination/DataGrid.tsx', 'src/theme/designTokens.ts', 'src/observability/logger.ts']) {
    assert.equal(copied(relative), shared('seed/' + relative));
  }
  assert.equal(copied('src/data/api/system.ts'), shared('workspace/src/data/api/system.ts'));
  assert.equal(copied('src/data/api/client/httpUi.test.tsx'), 'host\n');
  assert.equal(copied('src/data/api/client/httpRuntime.ts'), shared('seed/src/data/api/client/httpRuntime.ts'));
  assert.equal(copied('.env.dev'), 'VITE_API_BASE_URL=http://127.0.0.1:9000\n');
  assert.equal(copied('.env.test'), 'VITE_API_BASE_URL=http://127.0.0.1:9001\r\n');

  write('seed/src/theme/designTokens.ts', 'duplicate\n');
  context.root = path.join(dir, 'again');
  fs.mkdirSync(context.root);
  assert.throws(() => initializeFrontend(context, 'web', 'VITE', host), /宿主种子与共用 React 层重名：src\/theme\/designTokens.ts/u);
});
