import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const root = new URL('../', import.meta.url);
const text = file => readFileSync(new URL(file, root), 'utf8');
const capability = JSON.parse(text('pack.json')).capabilities.find(c => c.id === 'react.foundation');
const base = new URL('.', new URL(capability.skill, root));
const guide = 'references/react-library-reuse.md';

test('React library reuse is linked and indexed with specific terms', () => {
  assert.ok(text(capability.skill).includes('](' + guide + ')'));
  const entries = JSON.parse(text(new URL('references/task-guides.json', base)));
  const { triggers } = entries.find(e => e.file === guide);
  for (const term of ['复用 npm 库', '使用 npm 库', 'React 组件库复用', '防抖 Hook 替换', 'React 工具库选型']) {
    assert.ok(triggers.includes(term) && capability.keywords.includes(term), term);
  }
  for (const task of ['配置 npm 镜像', '调整缓存策略', '增加 React 组件']) {
    assert.ok(!triggers.some(term => task.includes(term)), task);
  }
});

test('visible row example rejects last-wins and reordered output even at the same length', () => {
  const [, example] = text(new URL(guide, base)).match(/^```js\r?\n([\s\S]*?)^```/mu);
  const check = runInNewContext(example + '\n;checkVisibleRows');
  const first = (rows, key) => rows.filter((row, i) => rows.findIndex(other => key(other) === key(row)) === i);
  check(first, assert);
  assert.throws(() => check((rows, key) => first(rows, key).map(row => rows.findLast(other => key(row) === key(other))), assert), assert.AssertionError);
  assert.throws(() => check((rows, key) => first(rows, key).sort((a, b) => a.id - b.id), assert), assert.AssertionError);
});
