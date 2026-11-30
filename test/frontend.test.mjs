import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { manifestVersion, validateFrontendOptions } from '../.agents/skills/bifang-react-foundation/scripts/frontend.mjs';

const identity = { projectId: 'demo', nameZh: '演示项目', nameEn: 'Demo App' };
const emptyPlan = { steps: [] };
const withGoPlan = { steps: [{ id: 'go-server.adapter', workspaceRole: 'backend' }] };

test('validateFrontendOptions checks modes, URLs, HTTPS rules and primaryColor', () => {
  const local = validateFrontendOptions({ options: {}, plan: emptyPlan, identity });
  assert.equal(local.serverMode, 'none');
  assert.equal(local.color, '#5B5BD6');

  const autoCreate = validateFrontendOptions({ options: {}, plan: withGoPlan, identity });
  assert.equal(autoCreate.serverMode, 'create');
  assert.equal(autoCreate.baseUrls.dev, 'http://127.0.0.1:8080');

  const existing = validateFrontendOptions({
    options: { serverMode: 'existing', devBaseUrl: 'http://127.0.0.1:9000/', releaseBaseUrl: 'https://api.example.test///' },
    plan: emptyPlan, identity,
  });
  assert.equal(existing.baseUrls.dev, 'http://127.0.0.1:9000');
  assert.equal(existing.baseUrls.release, 'https://api.example.test');

  assert.throws(() => validateFrontendOptions({ options: { serverMode: 'existing' }, plan: emptyPlan, identity }), /需要 devBaseUrl/u);
  assert.throws(() => validateFrontendOptions({ options: { serverMode: 'existing', devBaseUrl: 'not-a-url' }, plan: emptyPlan, identity }), /HTTP\(S\) 地址/u);
  assert.throws(() => validateFrontendOptions({ options: { serverMode: 'existing', devBaseUrl: 'http://127.0.0.1:8080', releaseBaseUrl: 'http://api.example.test' }, plan: emptyPlan, identity }), /HTTPS/u);
  assert.throws(() => validateFrontendOptions({ options: { primaryColor: 'red' }, plan: emptyPlan, identity }), /#RRGGBB/u);
  assert.throws(() => validateFrontendOptions({ options: { unknownKey: true }, plan: emptyPlan, identity }), /未知前端选项/u);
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
