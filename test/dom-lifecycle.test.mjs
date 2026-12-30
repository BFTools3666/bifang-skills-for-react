import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const guide = new URL('../.agents/skills/bifang-react-foundation/references/dom-lifecycle.md', import.meta.url);
const [, example] = readFileSync(guide, 'utf8').match(/^```js\r?\n([\s\S]*?)^```/mu);
function load(hooks = {}) {
  return runInNewContext(example + '\n;({ attach, useWidget })', { AbortController, ...hooks });
}

test('disposing a late instance leaves its replacement intact and ignores stale errors', async () => {
  const { attach } = load();
  const old = Promise.withResolvers();
  const stale = Promise.withResolvers();
  const releases = [];
  const errors = [];
  const report = error => errors.push(error);
  let signal;
  const detach = attach('A', (_, value) => { signal = value; return old.promise; }, report);
  detach();
  assert.equal(signal.aborted, true);
  attach('stale', () => stale.promise, report)();
  const remove = attach('B', async node => () => releases.push(node), report);
  old.resolve(() => releases.push('A'));
  stale.reject('stale');
  await Promise.allSettled([old.promise, stale.promise]);
  assert.deepEqual(releases, ['A']);
  remove();
  assert.deepEqual(releases, ['A', 'B']);
  const cleanup = attach('C', async () => { throw new Error('current'); }, report);
  await Promise.resolve();
  assert.deepEqual(errors.map(error => error.message), ['current']);
  cleanup();
});

// Run from a React Web member to use its declared versions without installing a second copy.
test('React DOM follows a late node through replacement and removal', async t => {
  const local = createRequire(resolve('package.json'));
  try {
    for (const id of ['react', 'react-dom/client', 'jsdom']) local.resolve(id);
  } catch (error) {
    if (error.code !== 'MODULE_NOT_FOUND') throw error;
    return t.skip('Run node --test <absolute-test-path> from a React 19 member with react-dom and jsdom');
  }
  const { window } = new (local('jsdom').JSDOM)('<main></main>');
  globalThis.window = window;
  globalThis.document = window.document;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const { act, createElement, StrictMode, useCallback, useEffect, useRef, useState } = local('react');
  const { useWidget } = load({ useEffect, useState });
  const root = local('react-dom/client').createRoot(document.querySelector('main'));
  t.after(async () => {
    await act(async () => root.unmount());
    window.close();
    delete globalThis.window;
    delete globalThis.document;
    delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  });
  const events = [];
  const live = new Set();
  const start = async node => {
    const instance = { node };
    live.add(instance);
    events.push('+' + node.id);
    return () => {
      live.delete(instance);
      events.push('-' + node.id);
    };
  };
  let once = 0;
  function View({ id }) {
    const host = useRef(null);
    useEffect(() => { if (host.current) once++; }, []);
    const setHost = useWidget(start, assert.fail);
    const ref = useCallback(node => {
      host.current = node;
      setHost(node);
    }, [setHost]);
    return id && createElement('div', { key: id, id, ref });
  }
  for (const id of [null, 'A', 'A', 'B', null]) {
    await act(async () => root.render(createElement(View, { id })));
  }
  assert.equal(once, 0);
  assert.deepEqual(events, ['+A', '-A', '+B', '-B']);

  // Strict Mode may repeat setup. Assert ownership after each commit instead of counting calls.
  for (const id of [null, 'A', 'B', null]) {
    await act(async () => root.render(createElement(StrictMode, null, createElement(View, { id }))));
    assert.deepEqual([...live].map(({ node }) => node.id), id ? [id] : []);
  }
});
