import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const root = new URL('../', import.meta.url);
const text = file => readFileSync(new URL(file, root), 'utf8');
const capability = JSON.parse(text('pack.json')).capabilities.find(c => c.id === 'react.foundation');
const base = new URL('.', new URL(capability.skill, root));
const guide = 'references/async-consistency.md';
const document = text(new URL(guide, base));
const [, example] = document.match(/^```js\r?\n(function refreshPlan[\s\S]*?)^```/mu);
const refreshPlan = runInNewContext(example + '\n;refreshPlan');

test('deadline scheduling is discoverable from the React skill and its narrow task phrases', () => {
  assert.ok(text(capability.skill).includes('](' + guide + ')'));
  const entries = JSON.parse(text(new URL('references/task-guides.json', base)));
  const { triggers } = entries.find(e => e.file === guide);
  for (const phrase of ['定时器按绝对期限分段唤醒', '按截止时刻分段唤醒', '有效期与失败重试分开调度']) {
    assert.ok(capability.keywords.includes(phrase));
    assert.ok(triggers.includes(phrase));
  }
  for (const task of ['删除组件中的定时器', '修改失败重试按钮的颜色']) {
    assert.ok(!triggers.some(term => task.includes(term)));
  }
});

function fixture() {
  const time = { wall: 0, elapsed: 0 };
  const plan = refreshPlan({
    wallNow: () => time.wall, elapsedNow: () => time.elapsed,
    sliceMs: 60_000, retryMs: [2_000, 5_000],
  });
  return { time, plan };
}

test('only the nearest unprocessed deadline triggers a read, once', () => {
  const { time, plan } = fixture();
  plan.success([undefined, 1, NaN, Infinity], 1);
  assert.equal(plan.takeDelay(), null);
  plan.success([200_000, 130_000, 130_000, 90], 90);
  for (const [wall, delay] of [[0, 60_000], [60_000, 60_000], [120_000, 10_000], [130_000, 0]]) {
    time.wall = wall;
    assert.equal(plan.takeDelay(), delay);
  }
  assert.equal(plan.takeDelay(), null);
  plan.success([130_000, 200_000], 130_000);
  assert.equal(plan.takeDelay(), 60_000);
});

test('clock rollback extends the wait and a suspended page catches up exactly once', () => {
  const { time, plan } = fixture();
  plan.success([80_000], -Infinity);
  time.wall = 60_000;
  assert.equal(plan.takeDelay(), 20_000);
  time.wall = 30_000;
  assert.equal(plan.takeDelay(), 50_000);
  time.wall = 180_000;
  assert.equal(plan.takeDelay(), 0);
  assert.equal(plan.takeDelay(), null);
});

test('retry uses its own elapsed clock and budget, reset only after success', () => {
  const { time, plan } = fixture();
  plan.success([0], -Infinity);
  assert.equal(plan.takeDelay(), 0);
  for (const delay of [2_000, 5_000]) {
    plan.failure(true);
    time.wall += 900_000;
    assert.equal(plan.takeDelay(), delay);
    time.elapsed += delay;
    assert.equal(plan.takeDelay(), 0);
  }
  plan.failure(true);
  assert.equal(plan.takeDelay(), null);
  assert.equal(plan.success([time.wall], 0), true);
  assert.equal(plan.takeDelay(), 0);
  plan.failure(true);
  assert.equal(plan.takeDelay(), 2_000);
  time.elapsed += 2_000;
  assert.equal(plan.takeDelay(), 0);
  plan.failure(false);
  assert.equal(plan.takeDelay(), null);
});

test('a stale snapshot cannot rearm an expired deadline in a tight loop', () => {
  const { time, plan } = fixture();
  time.wall = 100;
  assert.equal(plan.success([100], -Infinity), true);
  for (const delay of [2_000, 5_000, null]) {
    assert.equal(plan.takeDelay(), 0);
    assert.equal(plan.success([100], 99), false);
    plan.failure(true);
    assert.equal(plan.takeDelay(), delay);
    time.elapsed += delay ?? 0;
  }
  assert.equal(plan.success([100, 200], 100), true);
  assert.equal(plan.takeDelay(), 100);
});
